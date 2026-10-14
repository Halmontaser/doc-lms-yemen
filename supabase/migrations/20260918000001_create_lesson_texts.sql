-- Enable the pgvector extension if not already enabled
create extension if not exists vector;

-- Create the new lesson_texts table for OCR extracted text and vectors
create table if not exists public.lesson_texts (
  id uuid primary key,
  course_id text not null,
  physical_page_offset integer not null,
  content text not null,
  space_id text,
  embedding vector(1536),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Create an HNSW index for fast similarity search on the separate table
create index on public.lesson_texts using hnsw (embedding vector_cosine_ops);

-- Optional: add RLS policies if needed
-- alter table public.lesson_texts enable row level security;
