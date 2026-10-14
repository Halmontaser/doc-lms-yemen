-- Fix English course/lesson subject_code.
--
-- Courses are slugged `eng7p1`…`eng12p1` and classroom data is stored in the R2
-- bucket under `classrooms/eng7p1/…` (see lesson `metadata.classrooms[].path`, which
-- already uses `eng7p1`), but `metadata.subject_code` was seeded as `eng` (no "g").
-- The Cloudflare classroom player receives `subject={subject_code}` and reconstructs
-- the bucket path from it, so the `en*` code 404s and renders the wrong grade.
-- Correct subject_code `en*` → `eng*` and fix the wrong `grade` metadata on the courses.

-- 1. Lesson metadata: nested activity_data.subject_code (run BEFORE the top-level
--    update so the `en*` filter in step 2 still matches).
UPDATE lessons
SET metadata = jsonb_set(
  metadata,
  '{activity_data,subject_code}',
  to_jsonb(regexp_replace(metadata->>'subject_code', '^en', 'eng')),
  true
)
WHERE metadata->>'subject_code' ~ '^en[0-9]+p[0-9]+$'
  AND metadata->'activity_data' IS NOT NULL
  AND jsonb_typeof(metadata->'activity_data') = 'object';

-- 2. Lesson metadata: top-level subject_code
UPDATE lessons
SET metadata = jsonb_set(
  metadata,
  '{subject_code}',
  to_jsonb(regexp_replace(metadata->>'subject_code', '^en', 'eng')),
  true
)
WHERE metadata->>'subject_code' ~ '^en[0-9]+p[0-9]+$';

-- 3. Course metadata: subject_code (= slug) + correct grade level (7..12)
UPDATE courses
SET metadata = jsonb_set(
  jsonb_set(metadata, '{subject_code}', to_jsonb(slug)),
  '{grade}',
  to_jsonb(substring(slug from '^eng([0-9]+)')::int),
  true
)
WHERE slug ~ '^eng[0-9]+p[0-9]+$';
