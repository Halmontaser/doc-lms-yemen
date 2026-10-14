-- Enable the pgvector extension to work with embedding vectors
create extension if not exists vector;

-- Note: The lesson_texts table (which stores the vectors) and its HNSW index
-- are created in 20260918000001_create_lesson_texts.sql

-- Create a function to search for matching lesson text
create or replace function match_lesson_text(
  query_embedding vector(1536),
  match_threshold float,
  match_count int,
  filter_space_id text default null
)
returns table (
  id uuid,
  content text,
  space_id text,
  similarity float
)
language sql stable
as $$
  select
    lesson_texts.id,
    lesson_texts.content as content,
    activities.data->>'space_id' as space_id,
    1 - (lesson_texts.embedding <=> query_embedding) as similarity
  from lesson_texts
  left join activities on activities.id = lesson_texts.id
  where 1 - (lesson_texts.embedding <=> query_embedding) > match_threshold
    and (filter_space_id is null or activities.data->>'space_id' = filter_space_id)
  order by lesson_texts.embedding <=> query_embedding
  limit match_count;
$$;
