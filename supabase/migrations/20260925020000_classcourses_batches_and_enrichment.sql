-- Migration: Student Batches, Dual Enrollment Audit, and Course Slug Binding
-- Enables teachers to organize students into reusable batches/sections (شعب ودفعات)
-- Enables dual enrollment: automatic batch enrollment, roster selection, bulk import beside self-join by link
-- Enables binding class courses directly to curriculum course slugs

-- 1. Student Batches (دفعات وشُعب الطلاب المسندة للمعلم)
CREATE TABLE IF NOT EXISTS student_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL, -- e.g. 'شعبة 10/أ - ثانوية الكويت'
  grade TEXT NOT NULL DEFAULT '10',
  school_name TEXT,
  academic_year TEXT DEFAULT '2026-2027',
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_batches_teacher ON student_batches(teacher_id);
CREATE INDEX IF NOT EXISTS idx_student_batches_grade ON student_batches(grade);

-- 2. Batch Students Pivot Table (طلاب الدفعة)
CREATE TABLE IF NOT EXISTS batch_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES student_batches(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  student_name TEXT,
  student_phone TEXT,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(batch_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_batch_students_batch ON batch_students(batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_students_student ON batch_students(student_id);

-- 3. Enhance class_courses with course_slug, course_title
ALTER TABLE class_courses
  ADD COLUMN IF NOT EXISTS course_slug TEXT,
  ADD COLUMN IF NOT EXISTS course_title TEXT;

CREATE INDEX IF NOT EXISTS idx_class_courses_slug ON class_courses(course_slug);

-- 4. Enhance class_students with batch reference and enrollment audit
ALTER TABLE class_students
  ADD COLUMN IF NOT EXISTS batch_id UUID REFERENCES student_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS enrollment_type TEXT DEFAULT 'link' CHECK (enrollment_type IN ('link', 'code', 'batch_auto', 'roster_select', 'csv_import')),
  ADD COLUMN IF NOT EXISTS enrolled_by UUID REFERENCES profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_class_students_batch ON class_students(batch_id);
CREATE INDEX IF NOT EXISTS idx_class_students_enrollment_type ON class_students(enrollment_type);

-- 5. Hardened Row Level Security for Batches
ALTER TABLE student_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE batch_students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers manage their own batches"
  ON student_batches FOR ALL USING (auth.uid() = teacher_id);

CREATE POLICY "Teachers manage their batch students"
  ON batch_students FOR ALL USING (
    EXISTS (SELECT 1 FROM student_batches WHERE id = batch_students.batch_id AND teacher_id = auth.uid())
  );

-- Fix class_students policy for teachers to allow INSERT / UPDATE / DELETE with WITH CHECK
DROP POLICY IF EXISTS "Teachers can manage students in their class" ON class_students;
CREATE POLICY "Teachers can manage students in their class"
  ON class_students FOR ALL
  USING (
    EXISTS (SELECT 1 FROM class_courses WHERE id = class_students.class_course_id AND teacher_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM class_courses WHERE id = class_students.class_course_id AND teacher_id = auth.uid())
  );
