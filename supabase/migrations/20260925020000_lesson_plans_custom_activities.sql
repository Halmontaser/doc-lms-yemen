-- Migration: Lesson Plans Extension for Custom Lesson Activities & Bulk Course Mapping
-- Adds course_slug, unit_code, lesson_code, is_master, and custom_activities JSONB column

ALTER TABLE lesson_plans ADD COLUMN IF NOT EXISTS course_slug TEXT;
ALTER TABLE lesson_plans ADD COLUMN IF NOT EXISTS unit_code TEXT;
ALTER TABLE lesson_plans ADD COLUMN IF NOT EXISTS lesson_code TEXT;
ALTER TABLE lesson_plans ADD COLUMN IF NOT EXISTS is_master BOOLEAN DEFAULT false;
ALTER TABLE lesson_plans ADD COLUMN IF NOT EXISTS custom_activities JSONB DEFAULT '{"flashcards":[], "questions":[], "youtube_resources":[]}'::jsonb;

-- Resilient compound index for 0ms lookup
CREATE INDEX IF NOT EXISTS idx_lesson_plans_lookup ON lesson_plans(course_slug, lesson_code, teacher_id);
CREATE INDEX IF NOT EXISTS idx_lesson_plans_is_master ON lesson_plans(is_master) WHERE is_master = true;

-- Multi-tenant RLS Read Policy
DROP POLICY IF EXISTS "Lesson plans read policy" ON lesson_plans;
CREATE POLICY "Lesson plans read policy" ON lesson_plans
  FOR SELECT USING (
    is_public = true 
    OR is_master = true 
    OR teacher_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM class_courses cc
      JOIN class_course_students ccs ON ccs.class_course_id = cc.id
      WHERE cc.teacher_id = lesson_plans.teacher_id
        AND cc.course_slug = lesson_plans.course_slug
        AND ccs.student_id = auth.uid()
    )
  );

-- Teacher Write Policy
DROP POLICY IF EXISTS "Lesson plans write policy" ON lesson_plans;
CREATE POLICY "Lesson plans write policy" ON lesson_plans
  FOR ALL USING (
    teacher_id = auth.uid()
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin')
  );
