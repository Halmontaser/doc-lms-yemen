-- Migration: Class Courses & Student Roster Enhancements
-- Adds start_date, end_date, is_active, is_published to class_courses
-- Adds student_code, is_registered, student_phone, school_name, batch_name to class_students and batch_students

-- 1. class_courses enhancements
ALTER TABLE class_courses
  ADD COLUMN IF NOT EXISTS start_date TEXT,
  ADD COLUMN IF NOT EXISTS end_date TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_class_courses_is_active ON class_courses(is_active);
CREATE INDEX IF NOT EXISTS idx_class_courses_is_published ON class_courses(is_published);

-- 2. class_students enhancements
DO $$
BEGIN
  ALTER TABLE class_students ALTER COLUMN student_id DROP NOT NULL;
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE class_students
  ADD COLUMN IF NOT EXISTS student_code TEXT,
  ADD COLUMN IF NOT EXISTS is_registered BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS student_name TEXT,
  ADD COLUMN IF NOT EXISTS student_phone TEXT,
  ADD COLUMN IF NOT EXISTS school_name TEXT,
  ADD COLUMN IF NOT EXISTS batch_name TEXT;

CREATE INDEX IF NOT EXISTS idx_class_students_code ON class_students(student_code);
CREATE INDEX IF NOT EXISTS idx_class_students_registered ON class_students(is_registered);

-- 3. batch_students enhancements
DO $$
BEGIN
  ALTER TABLE batch_students ALTER COLUMN student_id DROP NOT NULL;
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE batch_students
  ADD COLUMN IF NOT EXISTS student_code TEXT,
  ADD COLUMN IF NOT EXISTS is_registered BOOLEAN DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_batch_students_code ON batch_students(student_code);
CREATE INDEX IF NOT EXISTS idx_batch_students_registered ON batch_students(is_registered);
