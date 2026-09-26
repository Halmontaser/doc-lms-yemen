-- Migration: Universal ClassCourses & Interactive ClassSessions
-- Enables teachers to create classes for courses with limited duration, open across Yemen (not locked to tenant)
-- Enables interactive live sessions using low-bandwidth voice and StudyParty features

-- 1. ClassCourses Table (فصول المقررات وشعب المواد)
CREATE TABLE IF NOT EXISTS class_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  grade TEXT NOT NULL DEFAULT '10',
  term TEXT DEFAULT '1',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '120 days'),
  max_students INTEGER DEFAULT 60,
  is_public BOOLEAN DEFAULT true, -- Cross-tenant, open across Yemen!
  tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL, -- Nullable! Not locked to tenant
  invite_code TEXT UNIQUE NOT NULL,
  description TEXT,
  cover_image TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_class_courses_teacher ON class_courses(teacher_id);
CREATE INDEX IF NOT EXISTS idx_class_courses_code ON class_courses(invite_code);
CREATE INDEX IF NOT EXISTS idx_class_courses_subject ON class_courses(subject, grade);

-- 2. ClassStudents Table (الطلاب المسجلون في الفصل)
CREATE TABLE IF NOT EXISTS class_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_course_id UUID NOT NULL REFERENCES class_courses(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'completed', 'dropped')),
  enrolled_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(class_course_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_class_students_class ON class_students(class_course_id);
CREATE INDEX IF NOT EXISTS idx_class_students_student ON class_students(student_id);

-- 3. ClassSessions Table (الحصص والجلسات التفاعلية المباشرة للفصل)
CREATE TABLE IF NOT EXISTS class_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_course_id UUID NOT NULL REFERENCES class_courses(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  scheduled_at TIMESTAMPTZ DEFAULT NOW(),
  duration_minutes INTEGER DEFAULT 60,
  session_type TEXT DEFAULT 'study_party' CHECK (session_type IN ('study_party', 'voice_room', 'openmaic_interactive', 'exam_review')),
  is_private BOOLEAN DEFAULT false,
  access_code TEXT,
  share_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(10), 'hex'),
  network_profile TEXT DEFAULT '3g_saver' CHECK (network_profile IN ('2g_voice', '3g_saver', 'wifi_standard')),
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
  active_peers_count INTEGER DEFAULT 0,
  recording_url TEXT,
  materials JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_class_sessions_class ON class_sessions(class_course_id);
CREATE INDEX IF NOT EXISTS idx_class_sessions_token ON class_sessions(share_token);
CREATE INDEX IF NOT EXISTS idx_class_sessions_status ON class_sessions(status);

-- Enable RLS
ALTER TABLE class_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_sessions ENABLE ROW LEVEL SECURITY;

-- Policies for class_courses
CREATE POLICY "Public can view active class_courses"
  ON class_courses FOR SELECT USING (is_public = true OR auth.uid() = teacher_id OR EXISTS (
    SELECT 1 FROM class_students WHERE class_course_id = class_courses.id AND student_id = auth.uid()
  ));

CREATE POLICY "Teachers can manage their own class_courses"
  ON class_courses FOR ALL USING (auth.uid() = teacher_id);

-- Policies for class_students
CREATE POLICY "Anyone can view class student memberships"
  ON class_students FOR SELECT USING (true);

CREATE POLICY "Students can enroll themselves"
  ON class_students FOR INSERT WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Students can unenroll themselves"
  ON class_students FOR DELETE USING (auth.uid() = student_id);

CREATE POLICY "Teachers can manage students in their class"
  ON class_students FOR ALL USING (EXISTS (
    SELECT 1 FROM class_courses WHERE id = class_students.class_course_id AND teacher_id = auth.uid()
  ));

-- Policies for class_sessions
CREATE POLICY "Anyone can view public sessions or sessions in their class"
  ON class_sessions FOR SELECT USING (
    is_private = false 
    OR auth.uid() = teacher_id 
    OR share_token IS NOT NULL
    OR EXISTS (
      SELECT 1 FROM class_students WHERE class_course_id = class_sessions.class_course_id AND student_id = auth.uid()
    )
  );

CREATE POLICY "Teachers manage their class sessions"
  ON class_sessions FOR ALL USING (auth.uid() = teacher_id);
