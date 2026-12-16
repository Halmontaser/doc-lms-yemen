-- ============================================================================
-- Migration: AI Platform — Phase 0 Contracts (shared curriculum vector index)
-- Replaces the incomplete `lesson_texts` + broken `match_lesson_text`.
-- DeepSeek = default LLM; OpenAI text-embedding-3-small (1536) = pinned embeddings.
-- ============================================================================

create extension if not exists vector;

-- 1. Shared curriculum chunks — embedded ONCE, shared by all users (no per-user spaces).
create table if not exists public.ai_curriculum_chunks (
  id              uuid primary key default gen_random_uuid(),
  course_slug     text not null,
  lesson_id       uuid not null references public.lessons(id) on delete cascade,
  source_kind     text not null check (source_kind in ('lesson_text','question','exam','flashcard')),
  chunk_index     integer not null,
  content         text not null,
  content_version text not null default 'current',
  embedding_model text not null default 'text-embedding-3-small',
  embedding       vector(1536),
  created_at      timestamptz not null default now(),
  constraint uq_ai_curriculum_chunk
    unique (lesson_id, source_kind, chunk_index, content_version, embedding_model)
);

create index if not exists idx_ai_curriculum_chunks_embedding
  on public.ai_curriculum_chunks using hnsw (embedding vector_cosine_ops);
create index if not exists idx_ai_curriculum_chunks_scope
  on public.ai_curriculum_chunks (course_slug, lesson_id, source_kind);

-- 2. Filtered similarity RPC (single shared index, scoped at query time).
create or replace function public.match_curriculum_chunks(
  p_embedding vector(1536),
  p_match_threshold float default 0.7,
  p_match_count int default 8,
  p_course_slug text default null,
  p_lesson_id uuid default null,
  p_source_kind text default null
)
returns table (
  id uuid,
  lesson_id uuid,
  source_kind text,
  content text,
  similarity float
)
language sql stable
as $$
  select c.id, c.lesson_id, c.source_kind, c.content,
         1 - (c.embedding <=> p_embedding) as similarity
  from public.ai_curriculum_chunks c
  where 1 - (c.embedding <=> p_embedding) > p_match_threshold
    and (p_course_slug is null or c.course_slug = p_course_slug)
    and (p_lesson_id is null or c.lesson_id = p_lesson_id)
    and (p_source_kind is null or c.source_kind = p_source_kind)
  order by c.embedding <=> p_embedding
  limit p_match_count;
$$;

-- 3. Build audit (what was embedded/generated, when, by which model).
create table if not exists public.curriculum_build_runs (
  id                 uuid primary key default gen_random_uuid(),
  started_at         timestamptz not null default now(),
  finished_at        timestamptz,
  status             text not null default 'running' check (status in ('running','succeeded','failed')),
  embedding_model    text not null,
  lessons_total      integer not null default 0,
  chunks_written     integer not null default 0,
  questions_generated integer not null default 0,
  error              text
);

-- 4. Retire the broken RPC (its only reference, api/vector-search.ts, is an unregistered mock).
drop function if exists public.match_lesson_text(vector, float, int, text);

-- 5. RLS: chunks are shared curriculum — readable by all authenticated; written only via service role.
alter table public.ai_curriculum_chunks enable row level security;
drop policy if exists "Authenticated can read curriculum chunks" on public.ai_curriculum_chunks;
create policy "Authenticated can read curriculum chunks"
  on public.ai_curriculum_chunks for select
  to authenticated
  using (true);

alter table public.curriculum_build_runs enable row level security;

grant execute on function public.match_curriculum_chunks(vector, float, int, text, uuid, text)
  to authenticated, service_role;
