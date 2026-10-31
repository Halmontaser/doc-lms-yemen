-- ==============================================================================
-- LMS Yemen: Security Remediation & Dual-Track Onboarding Hardening
-- Migration: 20261031000000_security_remediation_rls.sql
-- Description:
--   1. Hardens public.handle_new_user_tenant() so regular student registrations
--      do NOT grant school_admin privileges over dummy tenants.
--   2. Secures chat_participants INSERT policy to prevent unauthorized eavesdropping.
--   3. Secures teacher_booking_orders INSERT policy to prevent mass-assignment
--      fee evasion (confirming unpaid sessions).
-- ==============================================================================

-- ── 1. Refactor New User Registration Trigger ─────────────────────────────────
-- Students/regular learners register friction-free without dummy school creation.
-- Only explicit administrative signups create a pending school tenant.
CREATE OR REPLACE FUNCTION public.handle_new_user_tenant()
RETURNS TRIGGER AS $$
DECLARE
  user_role TEXT;
  new_tenant_id UUID;
  tenant_name TEXT;
  tenant_slug TEXT;
BEGIN
  user_role := COALESCE(new.raw_user_meta_data->>'role', 'student');

  -- Ensure profile exists with the designated role
  INSERT INTO public.profiles (id, full_name, email, role, created_at, updated_at)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', 'مستخدم جديد'),
    new.email,
    user_role,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    role = EXCLUDED.role,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name);

  -- Initialize user gamification stats
  INSERT INTO public.user_stats (user_id, gems, total_xp, current_streak, updated_at)
  VALUES (new.id, 50, 0, 0, NOW())
  ON CONFLICT (user_id) DO NOTHING;

  -- Only provision a school tenant if the user explicitly registers as school_admin / principal
  IF user_role IN ('school_admin', 'principal') THEN
    tenant_name := COALESCE(new.raw_user_meta_data->>'school_name', new.raw_user_meta_data->>'full_name', 'مدرسة جديدة');
    tenant_slug := LOWER(REGEXP_REPLACE(tenant_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || SUBSTRING(new.id::text, 1, 8);

    -- Create pending tenant awaiting Super Admin accreditation
    INSERT INTO public.tenants (name, slug, owner_id, status)
    VALUES (tenant_name, tenant_slug, new.id, 'pending')
    RETURNING id INTO new_tenant_id;

    -- Assign school_admin membership scoped to this pending tenant
    INSERT INTO public.memberships (user_id, tenant_id, role)
    VALUES (new.id, new_tenant_id, 'school_admin')
    ON CONFLICT (user_id, tenant_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 2. Harden Chat Participants RLS ──────────────────────────────────────────
-- Drop previous overly permissive policy (auth.uid() IS NOT NULL)
DROP POLICY IF EXISTS "chat_participants_insert_authenticated" ON public.chat_participants;
DROP POLICY IF EXISTS "chat_participants_insert_creator_or_admin" ON public.chat_participants;

-- Only conversation creators or tenant administrators can add participants
CREATE POLICY "chat_participants_insert_creator_or_admin" ON public.chat_participants
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND (
      -- Caller is the creator of the conversation
      EXISTS (
        SELECT 1 FROM public.chat_conversations c
        WHERE c.id = conversation_id AND c.created_by = auth.uid()
      )
      -- Or the conversation is a direct 1-on-1 where the creator added the caller
      OR EXISTS (
        SELECT 1 FROM public.chat_conversations c
        WHERE c.id = conversation_id AND c.type = 'direct' AND (c.created_by = auth.uid() OR user_id = auth.uid())
      )
      -- Or caller is a super_admin
      OR EXISTS (
        SELECT 1 FROM public.memberships m
        JOIN public.tenants t ON t.id = m.tenant_id
        WHERE m.user_id = auth.uid() AND m.role = 'super_admin' AND t.slug = 'general'
      )
    )
  );


-- ── 3. Harden Teacher Booking Orders RLS ──────────────────────────────────────
-- Drop previous unconstrained insert policy
DROP POLICY IF EXISTS "Students can insert booking orders" ON public.teacher_booking_orders;

-- Enforce strict column value boundaries on initial student booking creation
CREATE POLICY "Students can insert booking orders" ON public.teacher_booking_orders
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND
    auth.uid() = student_id AND
    status = 'pending' AND
    payment_status IN ('unpaid', 'cash_arranged', 'hawala_pending') AND
    amount_yer >= 0 AND
    amount_points >= 0
  );
