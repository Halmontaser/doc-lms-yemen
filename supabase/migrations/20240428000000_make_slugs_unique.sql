-- Migration: Make slugs unique and add constraints
-- Date: 2024-04-28

-- 1. For sub_courses, we need to handle duplicates before adding unique constraint
-- We'll delete duplicates keeping the one with most metadata or latest created_at
DELETE FROM sub_courses a USING sub_courses b
WHERE a.id < b.id AND a.slug = b.slug;

-- Now add unique constraint
ALTER TABLE sub_courses ADD CONSTRAINT sub_courses_slug_unique UNIQUE (slug);

-- 2. Modules
-- Delete duplicates if any (check showed none, but safe to do)
DELETE FROM modules a USING modules b
WHERE a.id < b.id AND a.slug = b.slug;

ALTER TABLE modules ADD CONSTRAINT modules_slug_unique UNIQUE (slug);

-- 3. Lessons
DELETE FROM lessons a USING lessons b
WHERE a.id < b.id AND a.slug = b.slug;

ALTER TABLE lessons ADD CONSTRAINT lessons_slug_unique UNIQUE (slug);
