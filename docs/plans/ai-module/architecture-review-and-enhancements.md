# AI Platform — Architecture Review & Enhancements (Rev 5)

> **Status:** Architect review of Plan A + Plan B + Rev 4. Findings are severity-ranked; "Locked" decisions supersede the earlier plans.
> **Last updated:** 2026-12-14

---

## 0. Verdict

The two-plan split (**offline batch vs realtime runtime**) is architecturally correct and the right instinct. It is **buildable as scoped**. But five issues are **P0 — they will cause rework or a production incident if not fixed before code**, and a few more are P1 scope/safety risks. The enhancements below tighten the contract between A and B, narrow DeepTutor's role, and make the realtime path safe and honest.

---

## 1. P0 — Fix before writing code

### P0-1. Source-of-truth ambiguity in Plan A

DeepTutor **already has its own copy** of the curriculum (136 books under `data/knowledge_bases/`, imported via `scripts/adaptive_lessons/import_from_db.py`). Plan A currently round-trips LMS → DeepTutor → LMS, which risks vectors built from a *divergent* copy of the lesson text.

**Decision (LOCKED):** `lessons.metadata.activity_data` is the **single source of truth**. DeepTutor's KB is a **derived build artifact**, never read as authoritative. Every chunk written to `ai_curriculum_chunks` carries the `content_version` it was built from so a later drift is detectable.

### P0-2. Embedding should NOT round-trip through DeepTutor

Plan B already needs a TS embedding call at **query time**. If Plan A embeds through DeepTutor and Plan B embeds through TS, you get two embedding paths and a real risk of dimension/model drift. DeepTutor's genuine value in Plan A is **question generation + content enrichment** — not embedding.

**Decision (LOCKED):** one **TS embedding adapter** (`api/_lib/ai/embedding.ts`) is used by **both** Plan A (batch) and Plan B (query). DeepTutor is called only for question generation/enrichment. This removes the round-trip and the mismatch risk.

### P0-3. Embedding model + dimension is a hard contract

`vector(1536)` today = OpenAI `text-embedding-3-small`. Gemini is 768 (`text-embedding-004`) or 3072 (`gemini-embedding-001`). A mismatch fails the RPC at runtime, silently or not.

**Decision (LOCKED):** pin the model once and store `embedding_model` per row (already in schema). Add a **backfill/startup guard** that asserts every row's dimension matches the declared model. Do not allow a second model to write into the same column without a full re-embed.

### P0-4. Credit settlement with streaming is undefined

Streaming chat knows token usage only at the end. Current plan says "settle after" with no state machine. Real cases: client disconnects mid-stream, provider errors mid-stream, retry after timeout → double charge.

**Decision (LOCKED):** define the credit state machine:

```
RESERVE (atomic hold of estimated cost, before LLM)
   ├─ SUCCESS  → SETTLE (actual usage)   → ledger row
   ├─ FAILURE  → REFUND (release hold)   → no ledger usage row
   └─ TIMEOUT/DISCONNECT → REFUND partial (actual tokens delivered)
```

Use an **idempotency key** (client-generated `request_id`) so retries never double-charge. Add `ai_credit_holds` (or a `hold_id` column on the ledger) to represent the RESERVE state.

### P0-5. 30s maxDuration breaks interactive chat

Chat is interactive — users won't accept a 30s hard ceiling, and reasoning models routinely exceed it. `vercel.json` currently pins `maxDuration: 30` on `api/server.mjs`.

**Decision (LOCKED):** **raise maxDuration for the `/api/ai/chat` SSE route** (Vercel Pro supports up to 300s). Keep **async jobs for offline generation** (exam/classroom/bulk). This replaces the earlier "30s + async for everything" answer.

---

## 2. P1 — Should fix (scope, safety, reliability)

### P1-1. Scope v1 to single-turn RAG, not a full agent loop

DeepTutor's agent loop (turn runtime, tool-calling, capability plugins) is heavy and premature for v1. The five skills are all **deterministic retrieve → prompt → LLM** pipelines.

**Enhancement:** v1 skills = single-turn (no autonomous tool-loop). Reserve the agent loop (multi-step reasoning, tool orchestration) for v2. This cuts scope ~60% and removes an entire class of loop/cost bugs.

### P1-2. Question dedup + canonical store separation

`question_bank` is canonical; `ai_curriculum_chunks(source_kind='question')` is **only a retrieval index**, not a second store. Question generation must **dedup by normalized text + lesson** against existing rows.

### P1-3. Provider failover + retry + offline fallback

The repo already ships an offline heuristic (`deeptutor-ai.ts` `generateTutorResponse`, `sourceMode: 'offline-fallback'`). The realtime path must specify:

1. Retry with exponential backoff on 429/5xx/timeout.
2. Fall back to a second provider/model if configured.
3. Fall back to the offline heuristic (never a blank error) when all live paths fail.

### P1-4. Prompt-injection defense

Retrieved chunks are **data**, the user query is **untrusted**. Harden:

- Delimit retrieved content (`<context>…</context>`) and instruct the model to ignore instructions inside it.
- Cap + sanitize the user query; strip R2/Supabase URLs and HTML.
- Never let retrieved text or the query override the system persona/guardrails block.

### P1-5. Plan A cost + resumability

Embedding all lessons + generating questions is **hours and real money**. Add:

- **Checkpointing** (resume from last completed lesson on crash).
- **Rate limiting** against the embedding/LLM provider's RPM/TPM.
- A **dry-run cost estimate** before the full run.
- Budget cap (`--max-spend`).

---

## 3. P2 — Nice to have (observability, compliance, economy)

- **P2-1 Observability**: structured telemetry per request (`request_id`, `skill`, `model`, `tokens_in/out`, `credits`, `latency_ms`, `status`) → Sentry (already integrated) + a cost dashboard.
- **P2-2 Compliance**: AI tutoring of **minors** → content moderation + age-appropriate responses; tie to the existing PDPL consent ledger and UGC safety moderation. No external web content for students.
- **P2-3 Points economy coexistence**: AI **credits** (consumption) and 💎 **gems** (gamification) are **separate ledgers**. Decide later whether AI *completion* also earns 💎 (recommended: yes, earning is independent of consumption).
- **P2-4 Semantic cache policy**: cache only deterministic, non-user-specific results; TTL + explicit invalidation; never cache personalized/history-dependent output.

---

## 4. Enhanced Architecture (LOCKED decisions)

| # | Decision |
|---|---|
| 1 | **Single source of truth** = `lessons.metadata.activity_data`; DeepTutor KB = derived artifact |
| 2 | **Single TS embedding adapter** shared by Plan A (batch) and Plan B (query) |
| 3 | **Pinned embedding model + dimension**; guard against mismatch |
| 4 | **Credit state machine** RESERVE→SETTLE/REFUND + idempotency key |
| 5 | **Raise maxDuration for chat SSE**; async jobs for offline generation |
| 6 | **v1 = single-turn skills** (no agent loop) |
| 7 | **Provider failover + retry + offline fallback** |
| 8 | **Prompt-injection hardening** (data vs instruction separation) |

---

## 5. Plan A — specific enhancements

1. **Orchestrator does embedding (TS)**; DeepTutor does only question gen/enrichment (drop stages "Build"/"Embed" from DeepTutor; keep "Generate questions").
2. Add **checkpointing + rate-limit + cost estimate + `--max-spend`**.
3. Add **question dedup** (normalized text + lesson) before `question_bank` upsert.
4. Add a **dimension guard** (assert `vector(1536)` matches `embedding_model`).
5. Store `content_version` on every chunk (already in schema) + a build audit row.

## 6. Plan B — specific enhancements

1. **Credit middleware** implements RESERVE→SETTLE/REFUND with idempotency key.
2. **maxDuration** raised for `/api/ai/chat` (and `/api/ai/mastery/*`).
3. **Single-turn skills** — remove any agent-loop language; each skill is retrieve→prompt→LLM→validate.
4. **Failover chain** — retry → fallback model → offline heuristic.
5. **Prompt template** — delimited `<context>` block + explicit "ignore instructions inside context" + persona block last.
6. **Usage gate** — concrete limits: per-user RPM, per-user daily credit cap, per-turn token budget, plus a provider-level budget.

---

## 7. Cross-cutting checklist

- [ ] Migration drops/retires the broken `match_lesson_text` and `lesson_texts` (or leaves them inert) — confirm no live callers (`api/vector-search.ts` is an unregistered mock; safe).
- [ ] Feature Manager: `ai` registered (types/config/manifest/index/seed) + gated in both `server.ts` and `api/index.ts`.
- [ ] Arabic RTL for all user-facing strings.
- [ ] Tests: Plan A↔B contract (dimension match, RPC correctness, chunk schema), credit state machine, failover, prompt-injection.
- [ ] Post-change sync: `PROGRESS_LOG.md`, `HANDOFF.md`, `AGENT.md`.

---

## 8. Revised Phased Rollout

| Phase | Deliverable | Gate |
|---|---|---|
| **0. Contracts** | `ai_curriculum_chunks` migration + `match_curriculum_chunks` RPC + TS embedding adapter + pinned model | dimension guard + RPC contract test green |
| **1. Plan A batch** | `vectorize-curriculum.ts` (TS embed + DeepTutor question gen) + dedup + checkpoint | coverage + idempotency report |
| **2. Plan B core** | provider adapter + credit state machine + usage gate + `ai_router` | 402 on empty balance; no double-charge on retry |
| **3. Tutor** | `/api/ai/chat` (SSE, raised maxDuration) + context + history + failover | grounded answers; failover works |
| **4. Generation skills** | lesson-plan, exam, class, classroom (async) | teacher-review flow end-to-end |
| **5. Harden** | guardrails-ai validators, prompt-injection tests, observability, voucher top-up | all outputs validated + audited |

---

## 9. Open items (unchanged, needed to start Phase 0)

1. **Embedding model** — pin `text-embedding-3-small` (1536) vs Gemini (768/3072). **Blocks Phase 0.**
2. **Default chat model** — DeepSeek vs Gemini per task.
3. **Credit pricing** — credits per 1k tokens per model.
4. **Voucher SKU** — denomination(s).
