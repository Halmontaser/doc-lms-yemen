# AI Platform — Master Implementation Plan (Rev 4 — DECISION-LOCKED)

> **Status:** Final plan (decision-locked). Native **TypeScript "LocalDeepTutor"** module — reuses DeepTutor's *ideas* (agent loop, skills, personas, cache, guardrails), but is built in TS on the **existing LMS schema** (structured text + pgvector), with **no PDF parsing / no RAG re-ingestion**.
> **Last updated:** 2026-12-14

---

## 0. The Pivot (final architecture)

Owner decision: do **not** depend on the Python DeepTutor service. Build a **TypeScript engine** specialized for this platform:

- Curriculum is **already structured text** in Supabase (`lessons.metadata.activity_data.content_pages`, questions, exams) + a pgvector table (`lesson_texts` with `embedding vector(1536)` + HNSW index).
- Therefore: **no document parsing, no LlamaIndex/GraphRAG/LightRAG, no PDF ingestion.** Store text records **as-is**; embed once; retrieve via cosine search.
- The engine is **lean**: it only needs **skills** (capabilities/personas/tools) + **cache management** (embeddings/context/response/credits).
- It runs **entirely on Vercel + Supabase** — **no separate Python host** (the Python deeptutor repo stays only as a design reference).

---

## 1. Locked Decisions (from owner)

| # | Decision | Choice |
|---|---|---|
| 1 | Engine | **Native TypeScript** LocalDeepTutor (not the Python service) |
| 2 | Long generations | **Keep Vercel 30s + async jobs** (`ai_jobs` + polling) |
| 3 | Guardrails | **Best-practice guardrails + per-user credit control** (usage gate); `guardrails-ai` for output validation; OpenMAIC-style type-guards for structured outputs |
| 4 | Per-user space | **Shared curriculum + user overlay** (shared text/vectors once; per-user notes/history only) |
| 5 | Credits | **Fiat vouchers** (extend existing voucher redeem) |
| 6 | Classroom media | **Reuse existing R2 images only** (no net-new TTS/audio in v1) |
| 7 | Publish | **Teacher review required** before any AI output is published |
| 8 | Keys | **Platform keys only** (no BYOK at launch) |

---

## 2. Architecture (2 tiers — no Python)

```
┌─ Client (Browser / Android WebView) ─────────────────────────────┐
│  RTL UI · IndexedDB offline queue · <FeatureGuard feature="ai">  │
└──────────────────────────────┬───────────────────────────────────┘
                               │ HTTPS  (/api/*)
┌──────────────────────────────▼───────────────────────────────────┐
│  VERCEL (serverless) — api/server.mjs                            │
│   api/_lib/ai/  =  LocalDeepTutor (TypeScript engine)            │
│   ├─ provider-adapter  (DeepSeek/Gemini/OpenAI/Anthropic/…)      │
│   ├─ skills/           (chat, mastery, lesson_plan, exam,        │
│   │                      classroom, class_mgmt)                  │
│   ├─ cache-manager     (embeddings · context · response · credit)│
│   ├─ guardrails        (usage-gate per-user + output validators) │
│   ├─ credits           (atomic spend + voucher top-up)           │
│   └─ jobs              (async generation + poll)                 │
└──────────────┬───────────────────────────────────────────────────┘
               │ Supabase (REST / RLS / Realtime)  +  LLM provider APIs
┌──────────────▼───────────────────────────────────────────────────┐
│  SUPABASE (Postgres + pgvector + RLS + Realtime)                 │
│   lessons (metadata.activity_data = structured text/questions)   │
│   lesson_texts (embedding vector(1536) + HNSW)  ← REUSE + FIX    │
│   ai_* foundation + ai_jobs + ai_exam_papers + ai_classroom_drafts│
│   question_bank · lesson_plans · class_courses/students/sessions │
└──────────────────────────────────────────────────────────────────┘
```

**No persistent Python service.** LLM calls go server-side from Vercel straight to provider APIs (OpenAI-compatible covers DeepSeek/Groq/OpenRouter/vLLM/Ollama; dedicated Gemini + Anthropic adapters). This removes the hosting question entirely and keeps everything on Supabase + Vercel.

---

## 3. Lean Engine — skills + cache management

### 3.1 Provider adapter (server-side, keys from env/Vault only)

- `provider-adapter.ts` — one `LlmAdapter` interface: `chat`, `chatStream`, `embed`.
- `adapters/openai.ts` — any OpenAI-compatible `/chat/completions` + `/embeddings` (DeepSeek, OpenAI, Groq, OpenRouter, Together, vLLM, Ollama).
- `adapters/gemini.ts` + `adapters/anthropic.ts`.
- Platform keys from `process.env` / Supabase Vault (encrypted at rest) — **no BYOK** in v1.

### 3.2 Skills (the "capabilities" — small TS modules)

A `SkillRegistry` of `{ id, personas, tools, run(ctx) }`:

| Skill | Tools | Output |
|---|---|---|
| `chat` | rag, read_source | streamed tutor answer + citations |
| `mastery` | rag, questions | next objective, graded answer, mastery map |
| `lesson_plan` | read_source | MoE دفتر التحضير JSON |
| `exam` | rag, questions | question_bank items + paper |
| `classroom` | read_source | OpenMAIC DSL (Stage/Scene/Slide) |
| `class_mgmt` | read_source, rag | summaries, groups, schedule |

`web_search` is **disabled**. Grounding is always `rag`/`read_source` over the shared curriculum.

### 3.3 Cache management

| Cache | Key | Purpose |
|---|---|---|
| **Embedding cache** | `hash(content)+model` | never re-embed shared lesson text |
| **Context cache** | `lesson_id+version+role` | assembled context reused across turns |
| **Response/RAG cache** | `query_hash+scope` (TTL) | economize LLM/embedding spend |
| **Credit cache** | `user_id` (in-memory + DB) | fast pre-check before each call |

---

## 4. Guardrails = safety + per-user credit control

The guardrails layer does two jobs (the owner's "control credit for every user"):

1. **Usage gate (per-user, per-request)** — middleware before every skill run:
   - pre-check credit balance (atomic read of `ai_credit_balances`);
   - enforce per-user rate limit + per-turn token budget;
   - reject with 402 (Arabic) when balance = 0 or budget exceeded — **no LLM call is made**.
2. **Output validation** — `guardrails-ai` validators for structured outputs (lesson plan schema, exam item rules, OpenMAIC DSL) + the `@openmaic/dsl` type-guards pattern; input sanitization + banned-phrase filter (ported from DeepTutor's `guards.py` idea).

Policy config: `ai_guardrails.yaml` (editable without touching engine code).

---

## 5. Data Model (reuse + fix + add)

### 5.1 Reuse & FIX the existing vector table

`lesson_texts` already has `embedding vector(1536)` + HNSW index + `space_id`. It needs:

- **fix the broken RPC** — `match_lesson_text` currently does `join activities on activities.id = lesson_texts.id` (bogus). Replace with a clean `match_lesson_chunks` RPC that filters by `space_id`/lesson and cosine-similarity.
- **link lessons properly** — add `lesson_id uuid`, `source_kind` (`lesson_text|question|exam`), `chunk_index`, `content_version`, `embedding_model`.
- **backfill** — one script embeds existing lesson text + questions once (`scripts/backfill-ai-embeddings.ts`), store records as-is.

> This is the "vector table already exists" the owner referenced — we reuse it, not rebuild a new vector store.

### 5.2 Foundation + artifacts (same as Rev 3)

`ai_lesson_map` (course/unit/lesson → `space_id`/lesson ref), `ai_conversations`, `ai_messages`, `ai_credit_balances`, `ai_credit_transactions`, `ai_jobs`, `ai_exam_papers`, `ai_classroom_drafts` + `lesson_plans.generated_by_ai`. (No `user_llm_configs` in v1 — platform keys only.)

---

## 6. Five Capabilities (TS-native, unchanged from Rev 3)

1. **AI Tutor** — `POST /api/ai/chat` (SSE) + `/api/ai/mastery/*`; grounded in `lesson_texts` vectors.
2. **Class Management** — summaries/groups/schedule from `class_courses` + `student_tracking`.
3. **Lesson Plan** — AI-grounded generator pre-fills `LessonPlannerTab` → MoE A4 print (deterministic `lessonPlanGenerator.ts` stays as offline fallback).
4. **Exam** — generate items → `question_bank` (`source='deeptutor'`) → `ai_exam_papers`.
5. **OpenMAIC Classroom** — generate `@openmaic/dsl` scenes → validate → `ai_classroom_drafts` → preview → publish via `map-classrooms.ts`.

Teacher review is required before publish for capabilities 2–5.

---

## 7. Feature Manager Wiring (mandatory)

Add `'ai'` to `FeatureId` + `FEATURES_CONFIG` + `PLATFORM_FEATURE_IDS` + `src/features/ai/manifest.ts` + `src/features/index.ts`; `<FeatureGuard feature="ai">` frontend; `featureGate.require('ai')` backend in **both** `server.ts` + `api/index.ts`; seed `platform_features`.

---

## 8. Phased Rollout (urgent-first)

| Phase | Deliverable | Exit criteria |
|---|---|---|
| **0. Core engine** | provider adapter + `ai_router` + credits ledger + `spend_ai_credits` + `ai_jobs` + Feature Manager wiring + embed backfill | LLM callable via gateway; tests green |
| **1. AI Tutor** | `/api/ai/chat` (SSE) + context + vector RAG + history | Tutor answers grounded in lesson text; 402 on empty balance |
| **2. Lesson Plan** | `/api/ai/lesson-plan` + `LessonPlannerTab` prefill + A4 print | Teacher generates MoE plan <30s |
| **3. Exam** | `/api/ai/exam` (async) + `ai_exam_papers` + review UI | Teacher reviews/publishes a paper |
| **4. Class Mgmt** | `/api/ai/class/*` summaries/groups/schedule | Teacher gets class-wide insights |
| **5. Classroom** | `/api/ai/classroom` scene gen + DSL validate + preview | Teacher generates + previews + publishes |
| **6. Guardrails harden** | `guardrails-ai` validators + voucher top-up + consumption UI | All outputs validated; usage audited |

---

## 9. Files to Create / Change

**Create**
- `supabase/migrations/20261215xxxxxx_ai_platform_core.sql` (fix `lesson_texts` linkage + corrected RPC + foundation + jobs/artifacts + seed)
- `api/_lib/ai/{provider-adapter,adapters/{openai,gemini,anthropic},embedding,cache-manager,guardrails,credits,sanitize,ai_router,jobs}.ts`
- `api/_lib/ai/skills/{chat,mastery,lesson_plan,exam,classroom,class_mgmt}.ts`
- `src/features/ai/{manifest,index,types}.ts` + components + hooks
- `src/pages/AICenterPage.tsx`, `src/services/aiClient.ts`
- `scripts/backfill-ai-embeddings.ts`
- `tests/ai-*.test.ts`

**Change**
- `src/features/core/{types,features.config}.ts`, `src/features/index.ts`
- `server.ts` + `api/index.ts`
- `src/components/TeacherDashboard/{LessonPlannerTab,QuizExamStudioTab,ClassCoursesTab}.tsx`
- `vercel.json` (maxDuration for jobs/SSE), `run_migrations.js`, `PROGRESS_LOG.md`, `HANDOFF.md`, `AGENT.md`

---

## 10. Verification

```bash
npm run test:tracking
npm run test:features
npm run build:api
npx tsc --noEmit
npx tsx run_migrations.js --only=20261215   # local only
```

---

## 11. Remaining open items (minor)

1. **Credit pricing** — credits per 1k tokens in/out per model (need a small cost table).
2. **Default model** — DeepSeek vs Gemini as the platform default for v1.
3. **Voucher SKU** — confirm the fiat voucher denomination(s) for AI credits.
