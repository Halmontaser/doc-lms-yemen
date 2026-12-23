# Plan B — Realtime AI Runtime (TypeScript "LocalDeepTutor")

> **Status:** Plan (not implemented). The **online serving** half of the AI platform.
> **Purpose:** The realtime path that **attaches context**, **interacts with user history**, applies **guardrails + usage/credits control**, and **calls the models we need** — a native TypeScript module on Vercel + Supabase.

---

## 0. One-Liner

**Request → auth/feature-gate → usage-gate (credits/rate/budget) → resolve scope → retrieve context → load history → build prompt → call model (stream) → validate output → settle credits → persist.** Native TS, no Python in the hot path.

---

## 1. Principles (locked)

1. **Reads only.** Never re-embeds, never parses. It consumes Plan A's `ai_curriculum_chunks` + `question_bank` + LMS tables.
2. **Native TS on Vercel.** All model calls are server-side.
3. **Guardrails = usage control + output validation.** Every request passes a per-user usage gate (credits, rate, token budget) before any LLM call; outputs are validated after.
4. **Platform keys only** (no BYOK in v1).
5. **Teacher review required** before publishing any generated artifact.

---

## 2. Components

| Module | File | Responsibility |
|---|---|---|
| Provider adapter | `api/_lib/ai/provider-adapter.ts` + `adapters/{openai,gemini,anthropic}.ts` | `chat`, `chatStream`, `embed` over DeepSeek/OpenAI/Gemini/Anthropic/any OpenAI-compat |
| Context assembler | `api/_lib/ai/context.ts` | scope → `match_curriculum_chunks` → sanitize → prompt |
| History manager | `api/_lib/ai/history.ts` | load/save `ai_conversations` + `ai_messages` |
| Guardrails | `api/_lib/ai/guardrails.ts` | usage-gate middleware + `guardrails-ai` output validators |
| Credits | `api/_lib/ai/credits.ts` | `spend_ai_credits` + voucher top-up |
| Skills | `api/_lib/ai/skills/*.ts` | chat, mastery, lesson_plan, exam, classroom, class_mgmt |
| Jobs | `api/_lib/ai/jobs.ts` | async generation + polling |
| Router | `api/_lib/ai/ai_router.ts` | `/api/ai/*` endpoints + `featureGate.require('ai')` |

---

## 3. Request Lifecycle (the realtime path)

```
1. authenticateUser  →  2. featureGate.require('ai')
3. usage-gate:  credit balance > 0 · within rate limit · within token budget
      └─ fail → 402 (Arabic) BEFORE any LLM call
4. resolve scope:  course/unit/lesson → ai_lesson_map + chunk filters
5. retrieve context:  embed(query) [cached] → match_curriculum_chunks → sanitize
6. load history:  last N ai_messages for this conversation
7. build prompt:  persona + role + hierarchy + chunks + history + query
8. call model:  provider-adapter (chatStream) → SSE to client
9. validate output:  guardrails-ai validators (+ @openmaic/dsl for classrooms)
10. settle:  spend_ai_credits (atomic) + persist ai_messages
```

---

## 4. Endpoints

| Route | Skill | Notes |
|---|---|---|
| `POST /api/ai/chat` | chat | streamed SSE; grounded in lesson chunks |
| `GET  /api/ai/context` | — | returns resolved scope + sanitized context |
| `POST /api/ai/mastery/next` · `/grade` | mastery | adaptive practice |
| `POST /api/ai/lesson-plan` | lesson_plan | AI-grounded plan (async for bulk) |
| `POST /api/ai/exam` | exam | generate items → `question_bank` + `ai_exam_papers` (async) |
| `POST /api/ai/class/*` | class_mgmt | summary / grouping / schedule |
| `POST /api/ai/classroom` | classroom | generate `@openmaic/dsl` scenes (async) |
| `GET  /api/ai/jobs/:id` | — | poll async job status |
| `GET  /api/ai/credits` · `/redeem` | — | balance, ledger, voucher top-up |
| `POST /api/ai/sync` | — | offline history reconciliation |

All gated by `featureGate.require('ai')` in **both** `server.ts` and `api/index.ts`.

---

## 5. Models & Cost

- **Provider adapter** normalizes DeepSeek / OpenAI / Groq / OpenRouter / vLLM / Ollama (OpenAI-compat) + Gemini + Anthropic.
- **Default model** (to confirm): DeepSeek (`deepseek-chat`) for cost, Gemini (`gemini-3-flash-preview`) for Arabic quality, or route by task (chat→cheap, generation→strong).
- **Cost table** (constant in `credits.ts`): credits per 1k tokens in/out × per-model multiplier.
- **Embedding** uses the *same* pinned model as Plan A (`embedding_model` column) — never mismatch dimensions.

---

## 6. Data Model (Plan B owns)

`ai_conversations`, `ai_messages`, `ai_credit_balances`, `ai_credit_transactions`, `ai_jobs`, `ai_exam_papers`, `ai_classroom_drafts` + `lesson_plans.generated_by_ai` (see Rev 4 §5.2). RLS owner-only; only service role touches keys/ledger.

---

## 7. Guardrails = per-user usage control + output safety

| Layer | Mechanism |
|---|---|
| **Usage gate** | pre-check `ai_credit_balances` (atomic) + per-user rate limit + per-turn token budget → 402 before LLM |
| **Input sanitization** | strip HTML/R2 URLs; banned-phrase filter (ported from DeepTutor `guards.py` idea) |
| **Output validation** | `guardrails-ai` validators for lesson-plan / exam / classroom DSL; `@openmaic/dsl` type-guards for classrooms |
| **Audit** | `ai_credit_transactions` + `ai_jobs.usage` + telemetry (`requestId`, `status`, `latencyMs`, tokens) |

Policy config: `ai_guardrails.yaml` (extensible without touching engine code).

---

## 8. History & Sync

- **Authoritative** = Supabase `ai_conversations`/`ai_messages`.
- **Offline** = IndexedDB `lms-ai-db` + localStorage mirror (reuse `trackingQueueStorage` pattern); `POST /api/ai/sync` reconciles on reconnect.
- History is injected as `last N messages` in the prompt (token-budgeted).

---

## 9. Frontend (Arabic RTL)

`src/features/ai/` — `AIChat`, `AICredits`, `AIHistory`, `AILessonPlan`, `AIExam`, `AIClassRoom`; `src/pages/AICenterPage.tsx` (`<FeatureGuard feature="ai">`). Reuse `DeepTutorChat`/persona types.

---

## 10. Feature Manager Wiring (mandatory)

Add `'ai'` to `FeatureId` + `FEATURES_CONFIG` + `PLATFORM_FEATURE_IDS` + `src/features/ai/manifest.ts` + `src/features/index.ts`; gate frontend + backend; seed `platform_features`.

---

## 11. Phases

| Phase | Deliverable | Exit criteria |
|---|---|---|
| **0. Core** | provider adapter + credits + usage-gate + `ai_router` + Feature Manager | LLM callable; 402 on empty balance; tests green |
| **1. Tutor** | `/api/ai/chat` (SSE) + context retrieval + history | Tutor answers grounded in chunks; persists + syncs |
| **2. Lesson Plan** | `/api/ai/lesson-plan` + `LessonPlannerTab` prefill + A4 print | MoE plan <30s |
| **3. Exam** | `/api/ai/exam` (async) + `ai_exam_papers` + review UI | Teacher reviews/publishes |
| **4. Class Mgmt** | `/api/ai/class/*` | Class insights + actions |
| **5. Classroom** | `/api/ai/classroom` + DSL validate + preview | Teacher previews/publishes |
| **6. Harden** | `guardrails-ai` validators + voucher top-up + consumption UI | All outputs validated; usage audited |

---

## 12. Verification

```bash
npm run test:tracking
npm run test:features
npm run build:api
npx tsc --noEmit
npx tsx run_migrations.js --only=20261215   # local only
```

---

## 13. Open items

1. **Default model** — DeepSeek vs Gemini per task.
2. **Credit pricing** — credits per 1k tokens per model.
3. **Voucher SKU** — denomination(s) for AI-credit vouchers.
