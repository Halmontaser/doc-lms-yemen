# Plan A — Curriculum Vectorization & Content Build (Offline, One-Time)

> **Status:** Plan (not implemented). The **offline batch** half of the AI platform.
> **Purpose:** Use the **original Python DeepTutor** to store, build, and generate the shared curriculum — vectorize every course/lesson and generate questions — **one time**, producing the shared index that Plan B (realtime) reads.

---

## 0. One-Liner

**LMS curriculum → DeepTutor (build + embed + generate questions) → LMS Supabase shared index + question_bank.** Shared, embedded once. No per-user vectors.

---

## 1. Principles (locked)

1. **Shared, embedded once.** The curriculum is identical for every student → one global vector index, zero per-user duplication.
2. **Idempotent + versioned.** Keyed by `(lesson_id, source_kind, chunk_index, content_version, embedding_model)`. Re-run embeds only *changed* lessons, never the whole corpus.
3. **Store text as-is; embed at page/section/question granularity** (not whole-lesson), so retrieval is precise and fits the context window.
4. **DeepTutor (Python) is the worker** — it already ingests the Yemen curriculum and generates questions; LMS Supabase is the **source** (structured text) and the **sink** (vectors + questions).
5. **No RAG "spaces".** One shared index with scope filtering at query time (see Plan B).

---

## 2. Data Flow

```
┌─ LMS SUPABASE (source) ────────────────────────────────┐
│ courses/subcourses/modules/lessons                    │
│   └─ lesson.metadata.activity_data                    │
│        ├─ content_pages[]  (typed lesson text)        │
│        ├─ questions[] / exams                         │
│        └─ flashcards / simulations                    │
└───────────────────────┬───────────────────────────────┘
                        │ extract (TS orchestrator)
┌───────────────────────▼───────────────────────────────┐
│ ORIGINAL DEEPTUTOR (Python worker, localhost:8001)    │
│  ├─ ingest lesson text → knowledge base (136 books    │
│  │    already imported — REUSE scripts/adaptive_lessons)│
│  ├─ embed  (OpenAI/Gemini/… adapters)                 │
│  └─ generate questions (POST /api/v1/questions/generate│
│       · WS /question/generate · /books/deep-dive)     │
└───────────────────────┬───────────────────────────────┘
                        │ write back (TS orchestrator)
┌───────────────────────▼───────────────────────────────┐
│ LMS SUPABASE (sink)                                   │
│  ├─ ai_curriculum_chunks   (shared vectors, HNSW)     │
│  ├─ question_bank          (source='deeptutor')       │
│  └─ curriculum_build_runs  (audit log)                │
└───────────────────────────────────────────────────────┘
```

---

## 3. What DeepTutor Already Gives Us (reuse, don't rebuild)

| Capability | Where in DeepTutor |
|---|---|
| 136 textbooks already imported (modules → knowledge points → questions + KG) | `data/knowledge_bases/grade{9..12}/` |
| Batch import / processing scripts | `scripts/adaptive_lessons/` (`grade9_12_pipeline.py`, `batch_import.py`, `import_from_db.py`, `enrich_all.py`) |
| Embedding adapters (OpenAI/Gemini/Cohere/Jina/Ollama/vLLM) | `deeptutor/services/embedding/adapters/` |
| Question generation | `POST /api/v1/questions/generate`, `WS /question/generate`, `/books/deep-dive` |
| LMS mapping contract | `scripts/adaptive_lessons/LMS_INTEGRATION.md` |

The new work in Plan A is **not** ingestion (already exists) — it's a thin **orchestrator + export bridge** that moves DeepTutor's produced vectors + questions back into LMS Supabase as the canonical shared index.

---

## 4. Pipeline Stages

| Stage | Action | Owner |
|---|---|---|
| **1. Extract** | TS script reads `courses→modules→lessons` + `metadata.activity_data` (page text, questions, exams) and emits a per-lesson JSON manifest (course_id, lesson_id, unit, page texts, existing questions). | TS orchestrator |
| **2. Build** | Send each lesson's text to DeepTutor (reuse import pipeline or REST `/api/v1/learning/create` + `/api/v1/questions/bulk`). | DeepTutor |
| **3. Embed** | Call DeepTutor embedding endpoint for each page/section/question → vectors. | DeepTutor |
| **4. Generate questions** | Call DeepTutor question generation for lessons below a threshold (e.g. < 5 questions), grounded in the lesson. | DeepTutor |
| **5. Write back** | Upsert `ai_curriculum_chunks` (vectors) + `question_bank` (`source='deeptutor'`). | TS orchestrator |
| **6. Verify** | Coverage report + similarity spot-checks. | TS orchestrator |

---

## 5. Schema (the shared index Plan B reads)

```sql
CREATE TABLE public.ai_curriculum_chunks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id       text NOT NULL,
  lesson_id       uuid REFERENCES lessons(id) ON DELETE CASCADE,
  unit_id         uuid,                       -- nullable, for unit-scope filtering
  source_kind     text NOT NULL CHECK (source_kind IN ('lesson_text','question','exam','flashcard')),
  chunk_index     integer NOT NULL,           -- page/section/question ordinal
  content         text NOT NULL,              -- stored as-is
  content_version text NOT NULL DEFAULT 'current',  -- academic_year / metadata.version
  embedding_model text NOT NULL,              -- pinned (e.g. 'text-embedding-3-small')
  embedding       vector(1536),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, source_kind, chunk_index, content_version, embedding_model)
);
CREATE INDEX ON public.ai_curriculum_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX ON public.ai_curriculum_chunks (course_id, lesson_id, source_kind);

-- One filtered RPC (replaces the broken match_lesson_text):
CREATE OR REPLACE FUNCTION public.match_curriculum_chunks(
  p_embedding vector(1536),
  p_match_threshold float DEFAULT 0.7,
  p_match_count int DEFAULT 8,
  p_course_id text DEFAULT NULL,
  p_lesson_id uuid DEFAULT NULL,
  p_unit_id uuid DEFAULT NULL,
  p_source_kind text DEFAULT NULL
) RETURNS TABLE(id uuid, lesson_id uuid, source_kind text, content text, similarity float)
LANGUAGE sql STABLE AS $$
  SELECT c.id, c.lesson_id, c.source_kind, c.content,
         1 - (c.embedding <=> p_embedding) AS similarity
  FROM public.ai_curriculum_chunks c
  WHERE 1 - (c.embedding <=> p_embedding) > p_match_threshold
    AND (p_course_id IS NULL OR c.course_id = p_course_id)
    AND (p_lesson_id IS NULL OR c.lesson_id = p_lesson_id)
    AND (p_unit_id IS NULL OR c.unit_id = p_unit_id)
    AND (p_source_kind IS NULL OR c.source_kind = p_source_kind)
  ORDER BY c.embedding <=> p_embedding
  LIMIT p_match_count;
$$;

-- Audit of what was built, when, by which model:
CREATE TABLE public.curriculum_build_runs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at     timestamptz NOT NULL DEFAULT now(),
  finished_at    timestamptz,
  status         text NOT NULL DEFAULT 'running' CHECK (status IN ('running','succeeded','failed')),
  embedding_model text NOT NULL,
  lessons_total  int NOT NULL DEFAULT 0,
  chunks_written int NOT NULL DEFAULT 0,
  questions_generated int NOT NULL DEFAULT 0,
  error          text
);
```

> **Supersedes the incomplete `lesson_texts` + broken `match_lesson_text`.** This is one clean shared table + one filtered RPC — no per-user "spaces".

---

## 6. Idempotency & Versioning

- **Skip logic**: before embedding a lesson, query `ai_curriculum_chunks` for `(lesson_id, content_version, embedding_model)`. If present and `content_version` matches, skip.
- **Content change**: when a lesson's text changes (`academic_year`/version bump), re-embed only that lesson (delete its old-version rows, insert new).
- **Embedding model pinning**: `embedding_model` is part of the unique key. Switching models = a new column value, never an in-place overwrite.

---

## 7. Triggering & Scheduling

- **Initial**: one manual run (`npx tsx scripts/vectorize-curriculum.ts`) on the dev machine (Supabase DDL/DNS resolves only there).
- **Incremental**: re-run per subject/course with `--only=<subject_code>` on content change.
- **Scheduled (optional)**: a cron/GitHub Action that checks for `content_version` changes and re-embeds deltas. (Requires the DeepTutor host to be reachable from the runner.)

---

## 8. Outputs (contract for Plan B)

| Output | Consumed by |
|---|---|
| `ai_curriculum_chunks` | Plan B retrieval (`match_curriculum_chunks`) |
| `question_bank` (source='deeptutor') | Plan B exam skill + mastery + citations |
| `ai_lesson_map` (lesson → course/unit ids) | Plan B scope resolution |

---

## 9. Verification

- **Coverage**: every lesson has ≥ `min_chunks` text chunks + ≥ `min_questions` questions (report per subject).
- **Similarity sanity**: for 20 sampled queries, top-k results are same-subject/same-lesson.
- **Idempotency**: running twice writes ~0 new rows (all skipped).
- **Dimension**: every vector is `1536` dims matching `embedding_model`.

```bash
npx tsx scripts/vectorize-curriculum.ts --dry-run --report=vectorize-report.json
```

---

## 10. Files

**Create**
- `scripts/vectorize-curriculum.ts` (extract → DeepTutor embed → write back)
- `scripts/export-deeptutor-questions.ts` (question gen → `question_bank`)
- `supabase/migrations/20261215xxxxxx_ai_curriculum_chunks.sql` (schema §5)
- `tests/vectorize-idempotency.test.ts`

**Reuse (DeepTutor repo)**
- `scripts/adaptive_lessons/*` (existing import + question pipelines)

---

## 11. Open items

1. **Embedding model** — pin `text-embedding-3-small` (1536, matches current `vector(1536)`) or Gemini (`text-embedding-004` = 768, `gemini-embedding-001` = 3072)? Must be decided before the first run.
2. **Chunk granularity** — page vs section vs fixed ~700-token windows? (Recommend: page for lesson text, one-per-question for questions.)
3. **Question generation threshold** — generate only when a lesson has < 5 questions, or regenerate all?
