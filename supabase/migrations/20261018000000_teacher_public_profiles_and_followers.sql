-- Migration: Teacher Public Directory & Student Follow Ecosystem
-- Ensures teacher_profiles has is_public flag and correct RLS for cross-tenant discovery and student following

-- 1. Add is_public column to teacher_profiles if not present
ALTER TABLE teacher_profiles ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT true;
CREATE INDEX IF NOT EXISTS idx_teacher_profiles_is_public ON teacher_profiles(is_public);

-- 2. Ensure teacher_followers table exists with unique constraint
CREATE TABLE IF NOT EXISTS public.teacher_followers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (teacher_id, student_id)
);
ALTER TABLE public.teacher_followers ENABLE ROW LEVEL SECURITY;

-- 3. Update RLS policy for teacher_profiles to respect is_public
DROP POLICY IF EXISTS "Public can view teacher profiles" ON teacher_profiles;
CREATE POLICY "Public can view teacher profiles" 
  ON teacher_profiles FOR SELECT 
  USING (is_public = true OR auth.uid() = id);

-- 4. Allow public viewing of teacher basic profile info from profiles table
DROP POLICY IF EXISTS "Public can view public teacher profiles" ON profiles;
CREATE POLICY "Public can view public teacher profiles" 
  ON profiles FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM teacher_profiles
      WHERE teacher_profiles.id = profiles.id
      AND teacher_profiles.is_public = true
    )
  );

-- 5. Follower relationships RLS policies
DROP POLICY IF EXISTS "Anyone can view follower relationships" ON teacher_followers;
CREATE POLICY "Anyone can view follower relationships" 
  ON teacher_followers FOR SELECT USING (true);

DROP POLICY IF EXISTS "Students can follow teachers" ON teacher_followers;
CREATE POLICY "Students can follow teachers" 
  ON teacher_followers FOR INSERT 
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students can unfollow teachers" ON teacher_followers;
CREATE POLICY "Students can unfollow teachers" 
  ON teacher_followers FOR DELETE 
  USING (auth.uid() = student_id);
