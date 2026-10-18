-- Migration: Teacher Reviews CRUD & Moderation
-- Enhances teacher_reviews table with update tracking, cached student metadata, and author/moderator RLS policies

-- 1. Ensure columns exist for update tracking and fast avatar/name display
ALTER TABLE IF EXISTS public.teacher_reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE IF EXISTS public.teacher_reviews ADD COLUMN IF NOT EXISTS student_name TEXT;
ALTER TABLE IF EXISTS public.teacher_reviews ADD COLUMN IF NOT EXISTS student_avatar TEXT;

-- 2. Indexes for fast retrieval by teacher, student, and date
CREATE INDEX IF NOT EXISTS idx_teacher_reviews_teacher_id ON public.teacher_reviews(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_reviews_student_id ON public.teacher_reviews(student_id);
CREATE INDEX IF NOT EXISTS idx_teacher_reviews_created_at ON public.teacher_reviews(created_at DESC);

-- 3. Enable RLS
ALTER TABLE public.teacher_reviews ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies
-- SELECT: anyone can view teacher reviews
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.teacher_reviews;
CREATE POLICY "Anyone can view reviews" 
  ON public.teacher_reviews FOR SELECT 
  USING (true);

-- INSERT: authenticated students can create a review
DROP POLICY IF EXISTS "Students can post reviews" ON public.teacher_reviews;
CREATE POLICY "Students can post reviews" 
  ON public.teacher_reviews FOR INSERT 
  WITH CHECK (auth.uid() = student_id);

-- UPDATE: student authors can update their own review
DROP POLICY IF EXISTS "Students can update their own reviews" ON public.teacher_reviews;
CREATE POLICY "Students can update their own reviews" 
  ON public.teacher_reviews FOR UPDATE 
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- DELETE: student authors can delete their review, or teacher profile owner can delete for moderation
DROP POLICY IF EXISTS "Students or teachers can delete reviews" ON public.teacher_reviews;
CREATE POLICY "Students or teachers can delete reviews" 
  ON public.teacher_reviews FOR DELETE 
  USING (
    auth.uid() = student_id 
    OR auth.uid() = teacher_id
    OR EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'superadmin')
    )
  );
