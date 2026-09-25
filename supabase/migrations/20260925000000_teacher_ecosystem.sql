-- Migration: Teacher Ecosystem, Workflow & Promotion Portal
-- Tables: teacher_profiles, lesson_plans, teacher_sessions, teacher_followers, teacher_reviews

-- 1. Teacher Profiles Extension Table
CREATE TABLE IF NOT EXISTS teacher_profiles (
  id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  specialization TEXT NOT NULL DEFAULT 'عام', -- e.g. الرياضيات, الفيزياء, etc.
  grades_taught TEXT[] DEFAULT ARRAY['10', '11', '12']::TEXT[],
  bio TEXT,
  governorate TEXT DEFAULT 'صنعاء',
  school_name TEXT,
  whatsapp_number TEXT,
  reputation_points INTEGER DEFAULT 100,
  badge_tier TEXT DEFAULT 'novice' CHECK (badge_tier IN ('novice', 'verified', 'master', 'pioneer')),
  is_verified BOOLEAN DEFAULT false,
  slug TEXT UNIQUE,
  social_links JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for slug search and public profile lookup
CREATE INDEX IF NOT EXISTS idx_teacher_profiles_slug ON teacher_profiles(slug);

-- 2. Lesson Plans Table (دفتر التحضير وخطة الدرس)
CREATE TABLE IF NOT EXISTS lesson_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
  course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
  lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL,
  unit_id UUID,
  title TEXT NOT NULL,
  grade TEXT NOT NULL DEFAULT '10',
  subject TEXT NOT NULL,
  term TEXT DEFAULT '1',
  duration_minutes INTEGER DEFAULT 45,
  learning_objectives TEXT[] DEFAULT ARRAY[]::TEXT[],
  teaching_strategies TEXT[] DEFAULT ARRAY[]::TEXT[],
  teaching_aids TEXT[] DEFAULT ARRAY[]::TEXT[],
  lesson_flow JSONB DEFAULT '{"intro": "", "activities": "", "summary": ""}'::jsonb,
  evaluation TEXT,
  homework TEXT,
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_plans_teacher ON lesson_plans(teacher_id);
CREATE INDEX IF NOT EXISTS idx_lesson_plans_course ON lesson_plans(course_id);

-- 3. Teacher Interactive Sessions & Classrooms (الفصول والجلسات المباشرة)
CREATE TABLE IF NOT EXISTS teacher_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
  course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
  lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT NOT NULL,
  grade TEXT NOT NULL DEFAULT '10',
  session_type TEXT NOT NULL DEFAULT 'openmaic' CHECK (session_type IN ('openmaic', 'study_party', 'live_voice', 'exam_review')),
  is_private BOOLEAN DEFAULT false,
  access_code TEXT,
  share_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(12), 'hex'),
  scheduled_at TIMESTAMPTZ DEFAULT NOW(),
  duration_minutes INTEGER DEFAULT 60,
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
  participant_count INTEGER DEFAULT 0,
  classroom_url TEXT,
  materials JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_teacher_sessions_teacher ON teacher_sessions(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_sessions_token ON teacher_sessions(share_token);
CREATE INDEX IF NOT EXISTS idx_teacher_sessions_status ON teacher_sessions(status);

-- 4. Teacher Followers Table (متابعو المعلم)
CREATE TABLE IF NOT EXISTS teacher_followers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(teacher_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_teacher_followers_teacher ON teacher_followers(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_followers_student ON teacher_followers(student_id);

-- 5. Teacher Reviews & Testimonials Table (تقييمات وآراء الطلاب)
CREATE TABLE IF NOT EXISTS teacher_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(teacher_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_teacher_reviews_teacher ON teacher_reviews(teacher_id);

-- Enable RLS on all new tables
ALTER TABLE teacher_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_followers ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_reviews ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- teacher_profiles
CREATE POLICY "Public can view teacher profiles" 
  ON teacher_profiles FOR SELECT USING (true);

CREATE POLICY "Teachers can insert their own profile" 
  ON teacher_profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Teachers can update their own profile" 
  ON teacher_profiles FOR UPDATE USING (auth.uid() = id);

-- lesson_plans
CREATE POLICY "Anyone can view public lesson plans" 
  ON lesson_plans FOR SELECT USING (is_public = true OR auth.uid() = teacher_id);

CREATE POLICY "Teachers manage their own lesson plans" 
  ON lesson_plans FOR ALL USING (auth.uid() = teacher_id);

-- teacher_sessions
CREATE POLICY "Anyone can view public or active sessions" 
  ON teacher_sessions FOR SELECT USING (is_private = false OR auth.uid() = teacher_id);

CREATE POLICY "Teachers manage their own sessions" 
  ON teacher_sessions FOR ALL USING (auth.uid() = teacher_id);

-- teacher_followers
CREATE POLICY "Anyone can view follower relationships" 
  ON teacher_followers FOR SELECT USING (true);

CREATE POLICY "Students can follow/unfollow teachers" 
  ON teacher_followers FOR ALL USING (auth.uid() = student_id);

-- teacher_reviews
CREATE POLICY "Anyone can view reviews" 
  ON teacher_reviews FOR SELECT USING (true);

CREATE POLICY "Students can post/manage their own reviews" 
  ON teacher_reviews FOR ALL USING (auth.uid() = student_id);
