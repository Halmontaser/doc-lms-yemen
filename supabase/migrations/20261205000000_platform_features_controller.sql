-- Migration: Server-Authoritative Tri-State Feature Controller
-- Timestamp: 2026-12-05 00:00:00
-- Tables: platform_features, feature_overrides, feature_audit_log
-- RPC: resolve_user_features

-- 1. Platform Features Registry Table
CREATE TABLE IF NOT EXISTS public.platform_features (
  id VARCHAR(60) PRIMARY KEY,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ar TEXT,
  description_en TEXT,
  icon TEXT NOT NULL DEFAULT 'Sparkles',
  category VARCHAR(30) NOT NULL CHECK (category IN ('social', 'ai', 'content', 'collaboration', 'gamification')),
  global_state VARCHAR(10) NOT NULL DEFAULT 'enabled' CHECK (global_state IN ('enabled', 'locked', 'hidden')),
  unlock_cost_gems INTEGER NOT NULL DEFAULT 0 CHECK (unlock_cost_gems >= 0),
  requires_subscription BOOLEAN NOT NULL DEFAULT false,
  min_plan_tier VARCHAR(50),
  plan_access_map JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_core BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_core_not_hidden CHECK (NOT (is_core = true AND global_state = 'hidden'))
);

-- 2. Granular Feature Overrides Table (user / tenant / role)
CREATE TABLE IF NOT EXISTS public.feature_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_id VARCHAR(60) NOT NULL REFERENCES public.platform_features(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  role_target VARCHAR(30),
  state VARCHAR(10) NOT NULL CHECK (state IN ('enabled', 'locked', 'hidden')),
  reason TEXT,
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_override_has_target CHECK (
    num_nonnulls(user_id, tenant_id, role_target) = 1
  ),
  CONSTRAINT chk_override_role_lowercase CHECK (
    role_target IS NULL OR role_target = LOWER(role_target)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_feature_override_user
  ON public.feature_overrides(feature_id, user_id)
  WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_feature_override_tenant
  ON public.feature_overrides(feature_id, tenant_id)
  WHERE tenant_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_feature_override_role
  ON public.feature_overrides(feature_id, LOWER(role_target))
  WHERE role_target IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_feature_overrides_lookup
  ON public.feature_overrides(feature_id, expires_at);

-- 3. Feature Controller Audit Log Table
CREATE TABLE IF NOT EXISTS public.feature_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_id VARCHAR(60) NOT NULL REFERENCES public.platform_features(id) ON DELETE CASCADE,
  action VARCHAR(30) NOT NULL,
  old_state TEXT,
  new_state TEXT,
  target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('global', 'plan', 'user', 'tenant', 'role')),
  target_id TEXT,
  performed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feature_audit_log_created_at
  ON public.feature_audit_log(created_at DESC);

-- 4. Seed Default 8 Platform Features (idempotent)
INSERT INTO public.platform_features (
  id, name_ar, name_en, description_ar, description_en,
  icon, category, global_state, unlock_cost_gems, requires_subscription,
  min_plan_tier, plan_access_map, sort_order, is_core
)
VALUES
(
  'social-hub',
  'ملتقى الطلاب',
  'Social Hub',
  'مجتمع طلابي تفاعلي، تبادل المذكرات والملخصات المنهجية، الصداقة وإهداء النقاط',
  'Student social feed, resource sharing, friendships, and peer points gifting',
  'MessagesSquare',
  'social',
  'enabled',
  0,
  false,
  NULL,
  '{}'::jsonb,
  1,
  false
),
(
  'chat',
  'المحادثات والتواصل',
  'Chat & Contacts',
  'المحادثات المباشرة الفورية، دليل جهات الاتصال، والتواصل بين الطلاب والمعلمين وأولياء الأمور',
  'Direct messaging and contacts directory across students, teachers, and parents',
  'MessageSquare',
  'social',
  'enabled',
  0,
  false,
  NULL,
  '{}'::jsonb,
  2,
  false
),
(
  'study-party',
  'غرف المذاكرة الجماعية',
  'Study Party',
  'غرف التركيز والاستذكار الفردي والجماعي بمؤقت بومودورو وغرف صوتية وخطة مذاكرة',
  'Solo and peer study focus rooms with Pomodoro timer and low-bandwidth voice',
  'Timer',
  'collaboration',
  'enabled',
  0,
  false,
  NULL,
  '{}'::jsonb,
  3,
  false
),
(
  'deeptutor',
  'المعلم الذكي DeepTutor',
  'DeepTutor AI',
  'مساعد ذكي تفاعلي مرتبط بالمنهج اليمني للإجابة عن الأسئلة وبناء مسار الإتقان',
  'Curriculum-grounded AI tutor for Yemen textbooks with mastery paths',
  'Bot',
  'ai',
  'enabled',
  40,
  true,
  'term_pass',
  '{"free":"locked","free_tier":"locked","term_pass":"enabled","annual_pro":"enabled","school_standard":"enabled","pioneer_annual":"enabled"}'::jsonb,
  4,
  false
),
(
  'classroom',
  'الفصول الافتراضية',
  'Virtual Classrooms',
  'دروس وشروحات مرئية وصوتية تفاعلية متزامنة مع المنهج',
  'Interactive virtual classroom sessions aligned to curriculum lessons',
  'School',
  'content',
  'enabled',
  100,
  true,
  'term_pass',
  '{"free":"locked","free_tier":"locked","term_pass":"enabled","annual_pro":"enabled","school_standard":"enabled","pioneer_annual":"enabled"}'::jsonb,
  5,
  false
),
(
  'almotahib',
  'بنك المتأهب',
  'Almotahib Exam Bank',
  'بنك الاختبارات الوزارية والأتمتة الذكية لمراجعة الاختبارات النهائية',
  'Ministerial automated exam bank and timed practice tests',
  'ShieldCheck',
  'content',
  'enabled',
  50,
  true,
  'term_pass',
  '{"free":"locked","free_tier":"locked","term_pass":"enabled","annual_pro":"enabled","school_standard":"enabled","pioneer_annual":"enabled"}'::jsonb,
  6,
  false
),
(
  'book-solutions',
  'حلول الكتب النموذجية',
  'Book Solutions',
  'كشف الإجابات النموذجية والخطوات التفصيلية لأسئلة الكتاب المدرسي',
  'Model step-by-step solutions for textbook exercises',
  'BookOpenCheck',
  'content',
  'enabled',
  30,
  true,
  'term_pass',
  '{"free":"locked","free_tier":"locked","term_pass":"enabled","annual_pro":"enabled","school_standard":"enabled","pioneer_annual":"enabled"}'::jsonb,
  7,
  false
),
(
  'flashcards',
  'البطاقات التعليمية',
  'Flashcards',
  'بطاقات المراجعة السريعة وتثبيت المفاهيم الأساسية',
  'Spaced repetition flashcards for rapid concept revision',
  'Layers',
  'gamification',
  'enabled',
  0,
  false,
  NULL,
  '{}'::jsonb,
  8,
  false
)
ON CONFLICT (id) DO NOTHING;

-- 5. Tamper-Safe Cascading Resolution RPC
CREATE OR REPLACE FUNCTION public.resolve_user_features(
  p_user_id UUID DEFAULT NULL,
  p_user_role TEXT DEFAULT 'student',
  p_tenant_id UUID DEFAULT NULL,
  p_plan_id TEXT DEFAULT 'free'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_jwt_role TEXT := COALESCE(auth.role(), '');
  v_caller_uid UUID := auth.uid();
  v_user_id UUID := NULL;
  v_user_role TEXT := 'student';
  v_tenant_id UUID := NULL;
  v_plan_id TEXT := 'free';
  v_is_pioneer BOOLEAN := false;
  v_sub_plan TEXT := NULL;
  v_tenant_plan TEXT := NULL;
  v_membership_role TEXT := NULL;
  v_result JSONB := '{}'::jsonb;
  v_feat RECORD;
  v_user_state TEXT;
  v_tenant_state TEXT;
  v_role_state TEXT;
  v_plan_state TEXT;
  v_final_state TEXT;
  v_point_unlocked BOOLEAN := false;
BEGIN
  -- Trust caller-supplied args ONLY for service_role or direct SQL superuser sessions
  IF v_jwt_role = 'service_role'
     OR (v_jwt_role = '' AND v_caller_uid IS NULL AND current_user IN ('postgres', 'supabase_admin')) THEN
    v_user_id := p_user_id;
    v_user_role := LOWER(COALESCE(NULLIF(BTRIM(p_user_role), ''), 'student'));
    v_tenant_id := p_tenant_id;
    v_plan_id := COALESCE(NULLIF(BTRIM(p_plan_id), ''), 'free');
  ELSIF v_jwt_role = 'authenticated' AND v_caller_uid IS NOT NULL THEN
    -- Prevent parameter spoofing when invoked directly by an authenticated client JWT
    v_user_id := v_caller_uid;

    SELECT LOWER(COALESCE(p.role, 'student')), COALESCE(p.is_pioneer, false)
    INTO v_user_role, v_is_pioneer
    FROM public.profiles p
    WHERE p.id = v_user_id;

    v_user_role := COALESCE(v_user_role, 'student');

    IF EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.user_id = v_user_id AND m.role = 'super_admin'
    ) THEN
      v_user_role := 'super_admin';
    END IF;

    -- Verify tenant membership instead of trusting arbitrary p_tenant_id
    IF p_tenant_id IS NOT NULL THEN
      SELECT m.tenant_id, LOWER(m.role)
      INTO v_tenant_id, v_membership_role
      FROM public.memberships m
      WHERE m.user_id = v_user_id AND m.tenant_id = p_tenant_id
      LIMIT 1;
    END IF;

    IF v_tenant_id IS NULL THEN
      SELECT m.tenant_id, LOWER(m.role)
      INTO v_tenant_id, v_membership_role
      FROM public.memberships m
      WHERE m.user_id = v_user_id
      ORDER BY m.created_at ASC
      LIMIT 1;
    END IF;

    IF v_user_role <> 'super_admin' AND v_membership_role IS NOT NULL AND v_membership_role <> '' THEN
      v_user_role := v_membership_role;
    END IF;

    -- Derive effective plan_id from server subscription records
    SELECT s.plan_id
    INTO v_sub_plan
    FROM public.subscriptions s
    WHERE s.user_id = v_user_id
      AND s.status = 'active'
      AND (s.end_date IS NULL OR s.end_date > now())
    ORDER BY s.created_at DESC
    LIMIT 1;

    IF v_sub_plan IS NOT NULL THEN
      v_plan_id := v_sub_plan;
    ELSIF v_is_pioneer THEN
      v_plan_id := 'pioneer_annual';
    ELSIF v_tenant_id IS NOT NULL THEN
      SELECT ts.plan_id
      INTO v_tenant_plan
      FROM public.tenant_subscriptions ts
      WHERE ts.tenant_id = v_tenant_id
        AND ts.status = 'active'
        AND (ts.end_date IS NULL OR ts.end_date > now())
      ORDER BY ts.created_at DESC
      LIMIT 1;
      v_plan_id := COALESCE(v_tenant_plan, 'free');
    ELSE
      v_plan_id := 'free';
    END IF;
  ELSE
    -- Unauthenticated anon or untrusted context: force safe defaults
    v_user_id := NULL;
    v_user_role := 'student';
    v_tenant_id := NULL;
    v_plan_id := 'free';
  END IF;

  FOR v_feat IN
    SELECT * FROM public.platform_features ORDER BY sort_order ASC, id ASC
  LOOP
    IF v_user_role = 'super_admin' THEN
      v_final_state := 'enabled';
    ELSE
      v_user_state := NULL;
      v_tenant_state := NULL;
      v_role_state := NULL;
      v_plan_state := NULL;

      IF v_user_id IS NOT NULL THEN
        SELECT o.state INTO v_user_state
        FROM public.feature_overrides o
        WHERE o.feature_id = v_feat.id
          AND o.user_id = v_user_id
          AND (o.expires_at IS NULL OR o.expires_at > now())
        LIMIT 1;
      END IF;

      IF v_tenant_id IS NOT NULL THEN
        SELECT o.state INTO v_tenant_state
        FROM public.feature_overrides o
        WHERE o.feature_id = v_feat.id
          AND o.tenant_id = v_tenant_id
          AND (o.expires_at IS NULL OR o.expires_at > now())
        LIMIT 1;
      END IF;

      IF v_user_role IS NOT NULL THEN
        SELECT o.state INTO v_role_state
        FROM public.feature_overrides o
        WHERE o.feature_id = v_feat.id
          AND LOWER(o.role_target) = v_user_role
          AND (o.expires_at IS NULL OR o.expires_at > now())
        LIMIT 1;
      END IF;

      IF v_feat.global_state = 'hidden' THEN
        v_final_state := COALESCE(v_user_state, v_tenant_state, v_role_state, 'hidden');
      ELSE
        v_plan_state := v_feat.plan_access_map ->> v_plan_id;
        v_final_state := COALESCE(
          v_user_state,
          v_tenant_state,
          v_role_state,
          v_plan_state,
          v_feat.global_state,
          'enabled'
        );
      END IF;

      -- Honor points unlocks for locked features (never unhides hidden)
      IF v_final_state = 'locked' AND v_user_id IS NOT NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM public.feature_point_unlocks u
          WHERE u.user_id = v_user_id
            AND (
              (v_feat.id = 'deeptutor' AND u.feature_type = 'deeptutor_unit' AND u.target_id IN ('deeptutor', '*'))
              OR (v_feat.id = 'classroom' AND u.feature_type = 'classroom' AND u.target_id IN ('classroom', '*'))
              OR (v_feat.id = 'almotahib' AND u.feature_type = 'almotahib' AND u.target_id IN ('almotahib', '*'))
              OR (v_feat.id = 'book-solutions' AND u.feature_type = 'book_answers' AND u.target_id IN ('book-solutions', '*'))
            )
        ) INTO v_point_unlocked;
        IF v_point_unlocked THEN
          v_final_state := 'enabled';
        END IF;
      END IF;
    END IF;

    v_result := v_result || jsonb_build_object(
      v_feat.id,
      jsonb_build_object(
        'state', v_final_state,
        'name_ar', v_feat.name_ar,
        'name_en', v_feat.name_en,
        'description_ar', COALESCE(v_feat.description_ar, ''),
        'description_en', COALESCE(v_feat.description_en, ''),
        'icon', v_feat.icon,
        'category', v_feat.category,
        'unlock_cost', v_feat.unlock_cost_gems,
        'requires_subscription', v_feat.requires_subscription,
        'is_core', v_feat.is_core,
        'sort_order', v_feat.sort_order
      )
    );
  END LOOP;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_user_features(UUID, TEXT, UUID, TEXT) TO anon, authenticated, service_role;

-- 6. Row Level Security
ALTER TABLE public.platform_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read platform_features" ON public.platform_features;
CREATE POLICY "Public can read platform_features"
  ON public.platform_features
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "SuperAdmin full access on platform_features" ON public.platform_features;
CREATE POLICY "SuperAdmin full access on platform_features"
  ON public.platform_features
  FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    OR EXISTS (SELECT 1 FROM public.memberships WHERE user_id = auth.uid() AND role = 'super_admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    OR EXISTS (SELECT 1 FROM public.memberships WHERE user_id = auth.uid() AND role = 'super_admin')
  );

DROP POLICY IF EXISTS "Users can read own feature_overrides" ON public.feature_overrides;
CREATE POLICY "Users can read own feature_overrides"
  ON public.feature_overrides
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "SuperAdmin full access on feature_overrides" ON public.feature_overrides;
CREATE POLICY "SuperAdmin full access on feature_overrides"
  ON public.feature_overrides
  FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    OR EXISTS (SELECT 1 FROM public.memberships WHERE user_id = auth.uid() AND role = 'super_admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    OR EXISTS (SELECT 1 FROM public.memberships WHERE user_id = auth.uid() AND role = 'super_admin')
  );

DROP POLICY IF EXISTS "SuperAdmin can read feature_audit_log" ON public.feature_audit_log;
CREATE POLICY "SuperAdmin can read feature_audit_log"
  ON public.feature_audit_log
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    OR EXISTS (SELECT 1 FROM public.memberships WHERE user_id = auth.uid() AND role = 'super_admin')
  );

DROP POLICY IF EXISTS "SuperAdmin can insert feature_audit_log" ON public.feature_audit_log;
CREATE POLICY "SuperAdmin can insert feature_audit_log"
  ON public.feature_audit_log
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    OR EXISTS (SELECT 1 FROM public.memberships WHERE user_id = auth.uid() AND role = 'super_admin')
  );
