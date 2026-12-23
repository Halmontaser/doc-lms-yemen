-- ============================================================================
-- Migration: AI Artifact Cache + unit-scoped conversation history
-- Caches deterministic per-lesson/course artifacts (mind map, mastery plan,
-- practice questions, lesson summary) so the LLM runs once and every later
-- user is served from cache (no tokens, no credits, near-zero latency).
-- ============================================================================

create table if not exists public.ai_generated_cache (
  cache_key  text primary key,
  task       text,
  scope_key  text,
  payload    jsonb not null,
  model      text,
  hit_count  integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_generated_cache_task
  on public.ai_generated_cache (task);

create index if not exists idx_ai_generated_cache_scope
  on public.ai_generated_cache (scope_key);

-- Conversation history is already linked to user + course + lesson; add the
-- unit dimension so it can be scoped to a unit as well.
alter table public.ai_conversations add column if not exists unit_code text;

create index if not exists idx_ai_conversations_user_scope
  on public.ai_conversations (user_id, course_slug, unit_code, lesson_code);
