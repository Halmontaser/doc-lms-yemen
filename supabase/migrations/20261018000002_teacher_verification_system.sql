-- Migration: Teacher Verification System & Social Accreditation
-- Adds verification_status, verified_at, and accreditation_number columns to teacher_profiles

ALTER TABLE IF EXISTS public.teacher_profiles ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'unverified' CHECK (verification_status IN ('verified', 'pending', 'unverified'));
ALTER TABLE IF EXISTS public.teacher_profiles ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.teacher_profiles ADD COLUMN IF NOT EXISTS accreditation_number TEXT;

-- Update existing verified profiles to have verification_status = 'verified'
UPDATE public.teacher_profiles 
SET verification_status = 'verified', 
    verified_at = COALESCE(verified_at, now()),
    accreditation_number = COALESCE(accreditation_number, 'MOE-YE-2026-' || SUBSTRING(id::text, 1, 8))
WHERE is_verified = true;

-- Indexes for fast filtering
CREATE INDEX IF NOT EXISTS idx_teacher_profiles_verification_status ON public.teacher_profiles(verification_status);
CREATE INDEX IF NOT EXISTS idx_teacher_profiles_verified ON public.teacher_profiles(is_verified);
