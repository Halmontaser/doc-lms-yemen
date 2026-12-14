-- Store exam_type, teaching_mode, school_name, and extended authoring fields inside JSONB metadata rather than separate columns
ALTER TABLE IF EXISTS public.quizzes
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

ALTER TABLE IF EXISTS public.lesson_plans
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
