-- Migration: xAPI-Enhanced Student Tracking, Study Sessions, CourseViewer2 Assets & Feature Manager Core
-- Timestamp: 2026-12-07 00:00:00

-- 1. Extend platform_features categories to include 'analytics' and register 'student-tracking' as CORE
DO $$
DECLARE
  v_con_name TEXT;
BEGIN
  SELECT conname INTO v_con_name
  FROM pg_constraint
  WHERE conrelid = 'public.platform_features'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%category%';

  IF v_con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.platform_features DROP CONSTRAINT %I', v_con_name);
  END IF;
END $$;

ALTER TABLE public.platform_features
  ADD CONSTRAINT platform_features_category_check
  CHECK (category IN ('social', 'ai', 'content', 'collaboration', 'gamification', 'analytics'));

INSERT INTO public.platform_features (
  id, name_ar, name_en, description_ar, description_en,
  icon, category, global_state, unlock_cost_gems, requires_subscription,
  min_plan_tier, plan_access_map, sort_order, is_core
)
VALUES (
  'student-tracking',
  'تتبع نشاط وجلسات الطالب',
  'Student Activity & Session Tracking',
  'نظام تتبع الجلسات والأنشطة الدراسية (متصل وبدون إنترنت) عبر xAPI ومزامنته مع لوحة الطالب وولي الأمر وCourseViewer2',
  'Core xAPI-powered student activity and online/offline session tracking synced with CourseViewer2 assets and Parent/Student dashboards',
  'Activity',
  'analytics',
  'enabled',
  0,
  false,
  NULL,
  '{}'::jsonb,
  0,
  true
)
ON CONFLICT (id) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  name_en = EXCLUDED.name_en,
  description_ar = EXCLUDED.description_ar,
  description_en = EXCLUDED.description_en,
  category = EXCLUDED.category,
  is_core = true,
  global_state = CASE WHEN public.platform_features.global_state = 'hidden' THEN 'enabled' ELSE public.platform_features.global_state END,
  updated_at = now();

INSERT INTO public.platform_features (
  id, name_ar, name_en, description_ar, description_en,
  icon, category, global_state, unlock_cost_gems, requires_subscription,
  min_plan_tier, plan_access_map, sort_order, is_core
)
VALUES (
  'contacts',
  'دليل جهات الاتصال والتواصل',
  'Contacts Directory',
  'دليل جهات الاتصال والتواصل',
  'Student, teacher, and parent contacts directory',
  'Users',
  'social',
  'enabled',
  0,
  false,
  NULL,
  '{}'::jsonb,
  9,
  false
)
ON CONFLICT (id) DO NOTHING;

-- 2. Student Study Sessions Table (online/offline/hybrid + CourseViewer2 asset provenance)
CREATE TABLE IF NOT EXISTS public.student_study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_session_id TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  course_slug TEXT,
  unit_code TEXT,
  lesson_code TEXT,
  lesson_id UUID,
  activity_type TEXT NOT NULL DEFAULT 'lesson',
  connectivity_mode TEXT NOT NULL DEFAULT 'online'
    CHECK (connectivity_mode IN ('online', 'offline', 'hybrid')),
  asset_source TEXT NOT NULL DEFAULT 'online_r2'
    CHECK (asset_source IN ('online_r2', 'courseviewer2_localdb', 'cache_storage', 'cloudflare_iframe', 'local_bundle', 'external')),
  platform TEXT NOT NULL DEFAULT 'web'
    CHECK (platform IN ('web', 'mobile_android', 'mobile_ios')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'completed', 'abandoned')),
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  active_seconds INTEGER NOT NULL DEFAULT 0 CHECK (active_seconds >= 0),
  progress_percent NUMERIC DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ DEFAULT now(),
  queued_offline BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_study_sessions_user_started
  ON public.student_study_sessions(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_study_sessions_user_mode
  ON public.student_study_sessions(user_id, connectivity_mode, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_study_sessions_heartbeat
  ON public.student_study_sessions(user_id, status, last_heartbeat_at DESC);

-- 3. Student CourseViewer2 Downloaded Offline Assets Snapshot Table
CREATE TABLE IF NOT EXISTS public.student_courseviewer_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_slug TEXT NOT NULL,
  unit_code TEXT NOT NULL,
  lesson_code TEXT NOT NULL,
  classroom_id TEXT NOT NULL DEFAULT '',
  title TEXT,
  has_classroom BOOLEAN NOT NULL DEFAULT false,
  has_pages BOOLEAN NOT NULL DEFAULT false,
  has_html BOOLEAN NOT NULL DEFAULT false,
  pages_count INTEGER NOT NULL DEFAULT 0,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  is_complete BOOLEAN NOT NULL DEFAULT false,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_slug, unit_code, lesson_code, classroom_id)
);

CREATE INDEX IF NOT EXISTS idx_student_cv_assets_user
  ON public.student_courseviewer_assets(user_id, last_verified_at DESC);

-- 4. Enhance xapi_statements with full xAPI LRS & Offline/CourseViewer2 Provenance
ALTER TABLE public.xapi_statements
  ADD COLUMN IF NOT EXISTS client_statement_id TEXT,
  ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES public.student_study_sessions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verb_iri TEXT,
  ADD COLUMN IF NOT EXISTS object_iri TEXT,
  ADD COLUMN IF NOT EXISTS connectivity_mode TEXT NOT NULL DEFAULT 'online',
  ADD COLUMN IF NOT EXISTS asset_source TEXT NOT NULL DEFAULT 'online_r2',
  ADD COLUMN IF NOT EXISTS course_slug TEXT,
  ADD COLUMN IF NOT EXISTS unit_code TEXT,
  ADD COLUMN IF NOT EXISTS lesson_code TEXT,
  ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS queued_offline BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS context_extensions JSONB NOT NULL DEFAULT '{}'::jsonb;

DO $$
DECLARE
  v_con_name TEXT;
BEGIN
  SELECT conname INTO v_con_name
  FROM pg_constraint
  WHERE conrelid = 'public.xapi_statements'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%verb%';

  IF v_con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.xapi_statements DROP CONSTRAINT %I', v_con_name);
  END IF;
END $$;

ALTER TABLE public.xapi_statements
  ADD CONSTRAINT xapi_statements_verb_check
  CHECK (verb IN (
    'start', 'end', 'score', 'store',
    'initialized', 'experienced', 'interacted', 'progressed',
    'suspended', 'resumed', 'completed', 'passed', 'failed', 'scored', 'synced'
  ));

ALTER TABLE public.xapi_statements
  DROP CONSTRAINT IF EXISTS xapi_statements_connectivity_mode_check;
ALTER TABLE public.xapi_statements
  ADD CONSTRAINT xapi_statements_connectivity_mode_check
  CHECK (connectivity_mode IN ('online', 'offline', 'hybrid'));

ALTER TABLE public.xapi_statements
  DROP CONSTRAINT IF EXISTS xapi_statements_asset_source_check;
ALTER TABLE public.xapi_statements
  ADD CONSTRAINT xapi_statements_asset_source_check
  CHECK (asset_source IN ('online_r2', 'courseviewer2_localdb', 'cache_storage', 'cloudflare_iframe', 'local_bundle', 'external'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_xapi_statements_client_statement_id
  ON public.xapi_statements(client_statement_id)
  WHERE client_statement_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_xapi_statements_user_occurred
  ON public.xapi_statements(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_xapi_statements_session
  ON public.xapi_statements(session_id)
  WHERE session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_xapi_statements_user_mode
  ON public.xapi_statements(user_id, connectivity_mode, occurred_at DESC);

-- 5. Tamper-Safe Actor Resolution & Upgraded xAPI Lite RPC Functions
CREATE OR REPLACE FUNCTION public.resolve_xapi_actor_id(p_user_id UUID DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_jwt_role TEXT := COALESCE(auth.role(), '');
  v_uid UUID := auth.uid();
BEGIN
  IF v_jwt_role = 'service_role'
     OR (v_jwt_role = '' AND v_uid IS NULL AND current_user IN ('postgres', 'supabase_admin')) THEN
    RETURN COALESCE(p_user_id, v_uid);
  END IF;
  RETURN v_uid;
END;
$$;

DROP FUNCTION IF EXISTS public.xapi_start(TEXT, TEXT, UUID, JSONB, BOOLEAN);
CREATE OR REPLACE FUNCTION public.xapi_start(
  p_activity_id TEXT,
  p_activity_type TEXT DEFAULT NULL,
  p_tenant_id UUID DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_is_public BOOLEAN DEFAULT false,
  p_user_id UUID DEFAULT NULL,
  p_client_statement_id TEXT DEFAULT NULL,
  p_session_id UUID DEFAULT NULL,
  p_connectivity_mode TEXT DEFAULT 'online',
  p_asset_source TEXT DEFAULT 'online_r2',
  p_occurred_at TIMESTAMPTZ DEFAULT NULL,
  p_verb_iri TEXT DEFAULT 'http://adlnet.gov/expapi/verbs/initialized',
  p_object_iri TEXT DEFAULT NULL,
  p_context_extensions JSONB DEFAULT '{}'::jsonb
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := public.resolve_xapi_actor_id(p_user_id);
  v_id UUID;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authenticated actor required for xapi_start';
  END IF;

  IF p_client_statement_id IS NOT NULL THEN
    SELECT id INTO v_id FROM public.xapi_statements WHERE client_statement_id = p_client_statement_id LIMIT 1;
    IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  END IF;

  INSERT INTO public.xapi_statements (
    user_id, tenant_id, verb, activity_id, activity_type, metadata, is_public,
    client_statement_id, session_id, connectivity_mode, asset_source,
    course_slug, unit_code, lesson_code, occurred_at, synced_at, queued_offline,
    verb_iri, object_iri, context_extensions
  ) VALUES (
    v_actor,
    p_tenant_id,
    'start',
    p_activity_id,
    p_activity_type,
    COALESCE(p_metadata, '{}'::jsonb),
    COALESCE(p_is_public, false),
    p_client_statement_id,
    p_session_id,
    COALESCE(NULLIF(p_connectivity_mode, ''), 'online'),
    COALESCE(NULLIF(p_asset_source, ''), 'online_r2'),
    p_metadata ->> 'course_slug',
    p_metadata ->> 'unit_code',
    p_metadata ->> 'lesson_code',
    COALESCE(p_occurred_at, now()),
    now(),
    COALESCE(p_connectivity_mode, 'online') = 'offline',
    COALESCE(p_verb_iri, 'http://adlnet.gov/expapi/verbs/initialized'),
    p_object_iri,
    COALESCE(p_context_extensions, '{}'::jsonb)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

DROP FUNCTION IF EXISTS public.xapi_end(TEXT, TEXT, BOOLEAN, BOOLEAN, INTERVAL, UUID, JSONB, BOOLEAN);
CREATE OR REPLACE FUNCTION public.xapi_end(
  p_activity_id TEXT,
  p_activity_type TEXT DEFAULT NULL,
  p_success BOOLEAN DEFAULT NULL,
  p_completion BOOLEAN DEFAULT NULL,
  p_duration INTERVAL DEFAULT NULL,
  p_tenant_id UUID DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_is_public BOOLEAN DEFAULT false,
  p_user_id UUID DEFAULT NULL,
  p_client_statement_id TEXT DEFAULT NULL,
  p_session_id UUID DEFAULT NULL,
  p_connectivity_mode TEXT DEFAULT 'online',
  p_asset_source TEXT DEFAULT 'online_r2',
  p_occurred_at TIMESTAMPTZ DEFAULT NULL,
  p_verb_iri TEXT DEFAULT 'http://adlnet.gov/expapi/verbs/completed',
  p_object_iri TEXT DEFAULT NULL,
  p_context_extensions JSONB DEFAULT '{}'::jsonb
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := public.resolve_xapi_actor_id(p_user_id);
  v_id UUID;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authenticated actor required for xapi_end';
  END IF;

  IF p_client_statement_id IS NOT NULL THEN
    SELECT id INTO v_id FROM public.xapi_statements WHERE client_statement_id = p_client_statement_id LIMIT 1;
    IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  END IF;

  INSERT INTO public.xapi_statements (
    user_id, tenant_id, verb, activity_id, activity_type, success, completion, duration,
    metadata, is_public, client_statement_id, session_id, connectivity_mode, asset_source,
    course_slug, unit_code, lesson_code, occurred_at, synced_at, queued_offline,
    verb_iri, object_iri, context_extensions
  ) VALUES (
    v_actor,
    p_tenant_id,
    'end',
    p_activity_id,
    p_activity_type,
    p_success,
    p_completion,
    p_duration,
    COALESCE(p_metadata, '{}'::jsonb),
    COALESCE(p_is_public, false),
    p_client_statement_id,
    p_session_id,
    COALESCE(NULLIF(p_connectivity_mode, ''), 'online'),
    COALESCE(NULLIF(p_asset_source, ''), 'online_r2'),
    p_metadata ->> 'course_slug',
    p_metadata ->> 'unit_code',
    p_metadata ->> 'lesson_code',
    COALESCE(p_occurred_at, now()),
    now(),
    COALESCE(p_connectivity_mode, 'online') = 'offline',
    COALESCE(p_verb_iri, 'http://adlnet.gov/expapi/verbs/completed'),
    p_object_iri,
    COALESCE(p_context_extensions, '{}'::jsonb)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

DROP FUNCTION IF EXISTS public.xapi_score(TEXT, NUMERIC, NUMERIC, TEXT, UUID, JSONB, BOOLEAN);
CREATE OR REPLACE FUNCTION public.xapi_score(
  p_activity_id TEXT,
  p_score NUMERIC,
  p_max_score NUMERIC DEFAULT 100,
  p_activity_type TEXT DEFAULT NULL,
  p_tenant_id UUID DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_is_public BOOLEAN DEFAULT false,
  p_user_id UUID DEFAULT NULL,
  p_client_statement_id TEXT DEFAULT NULL,
  p_session_id UUID DEFAULT NULL,
  p_connectivity_mode TEXT DEFAULT 'online',
  p_asset_source TEXT DEFAULT 'online_r2',
  p_occurred_at TIMESTAMPTZ DEFAULT NULL,
  p_verb_iri TEXT DEFAULT 'http://adlnet.gov/expapi/verbs/scored',
  p_object_iri TEXT DEFAULT NULL,
  p_context_extensions JSONB DEFAULT '{}'::jsonb
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := public.resolve_xapi_actor_id(p_user_id);
  v_id UUID;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authenticated actor required for xapi_score';
  END IF;

  IF p_client_statement_id IS NOT NULL THEN
    SELECT id INTO v_id FROM public.xapi_statements WHERE client_statement_id = p_client_statement_id LIMIT 1;
    IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  END IF;

  INSERT INTO public.xapi_statements (
    user_id, tenant_id, verb, activity_id, activity_type, score, max_score,
    metadata, is_public, client_statement_id, session_id, connectivity_mode, asset_source,
    course_slug, unit_code, lesson_code, occurred_at, synced_at, queued_offline,
    verb_iri, object_iri, context_extensions
  ) VALUES (
    v_actor,
    p_tenant_id,
    'score',
    p_activity_id,
    p_activity_type,
    p_score,
    COALESCE(p_max_score, 100),
    COALESCE(p_metadata, '{}'::jsonb),
    COALESCE(p_is_public, false),
    p_client_statement_id,
    p_session_id,
    COALESCE(NULLIF(p_connectivity_mode, ''), 'online'),
    COALESCE(NULLIF(p_asset_source, ''), 'online_r2'),
    p_metadata ->> 'course_slug',
    p_metadata ->> 'unit_code',
    p_metadata ->> 'lesson_code',
    COALESCE(p_occurred_at, now()),
    now(),
    COALESCE(p_connectivity_mode, 'online') = 'offline',
    COALESCE(p_verb_iri, 'http://adlnet.gov/expapi/verbs/scored'),
    p_object_iri,
    COALESCE(p_context_extensions, '{}'::jsonb)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

DROP FUNCTION IF EXISTS public.xapi_store(TEXT, TEXT, TEXT, UUID, JSONB, BOOLEAN);
CREATE OR REPLACE FUNCTION public.xapi_store(
  p_activity_id TEXT,
  p_verb TEXT,
  p_activity_type TEXT DEFAULT NULL,
  p_tenant_id UUID DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_is_public BOOLEAN DEFAULT false,
  p_user_id UUID DEFAULT NULL,
  p_client_statement_id TEXT DEFAULT NULL,
  p_session_id UUID DEFAULT NULL,
  p_connectivity_mode TEXT DEFAULT 'online',
  p_asset_source TEXT DEFAULT 'online_r2',
  p_occurred_at TIMESTAMPTZ DEFAULT NULL,
  p_verb_iri TEXT DEFAULT NULL,
  p_object_iri TEXT DEFAULT NULL,
  p_context_extensions JSONB DEFAULT '{}'::jsonb,
  p_score NUMERIC DEFAULT NULL,
  p_max_score NUMERIC DEFAULT NULL,
  p_success BOOLEAN DEFAULT NULL,
  p_completion BOOLEAN DEFAULT NULL,
  p_duration INTERVAL DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := public.resolve_xapi_actor_id(p_user_id);
  v_id UUID;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authenticated actor required for xapi_store';
  END IF;

  IF p_client_statement_id IS NOT NULL THEN
    SELECT id INTO v_id FROM public.xapi_statements WHERE client_statement_id = p_client_statement_id LIMIT 1;
    IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  END IF;

  INSERT INTO public.xapi_statements (
    user_id, tenant_id, verb, activity_id, activity_type,
    score, max_score, success, completion, duration,
    metadata, is_public, client_statement_id, session_id, connectivity_mode, asset_source,
    course_slug, unit_code, lesson_code, occurred_at, synced_at, queued_offline,
    verb_iri, object_iri, context_extensions
  ) VALUES (
    v_actor,
    p_tenant_id,
    COALESCE(NULLIF(p_verb, ''), 'store'),
    p_activity_id,
    p_activity_type,
    p_score,
    p_max_score,
    p_success,
    p_completion,
    p_duration,
    COALESCE(p_metadata, '{}'::jsonb),
    COALESCE(p_is_public, false),
    p_client_statement_id,
    p_session_id,
    COALESCE(NULLIF(p_connectivity_mode, ''), 'online'),
    COALESCE(NULLIF(p_asset_source, ''), 'online_r2'),
    p_metadata ->> 'course_slug',
    p_metadata ->> 'unit_code',
    p_metadata ->> 'lesson_code',
    COALESCE(p_occurred_at, now()),
    now(),
    COALESCE(p_connectivity_mode, 'online') = 'offline',
    p_verb_iri,
    p_object_iri,
    COALESCE(p_context_extensions, '{}'::jsonb)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.xapi_start TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.xapi_end TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.xapi_score TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.xapi_store TO authenticated, service_role;

-- 6. Parent Authorization Helper & RLS Policies
CREATE OR REPLACE FUNCTION public.is_parent_of_student(
  p_parent_id UUID,
  p_student_id UUID
) RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(p_parent_id IS NOT NULL AND p_student_id IS NOT NULL, false) AND (
    EXISTS (
      SELECT 1 FROM public.parent_student ps
      WHERE ps.parent_id = p_parent_id AND ps.student_id = p_student_id
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles pr
      WHERE pr.id = p_student_id AND pr.parent_id = p_parent_id
    )
  );
$$;

REVOKE ALL ON FUNCTION public.is_parent_of_student(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_parent_of_student(UUID, UUID) TO authenticated, service_role;

ALTER TABLE public.student_study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_courseviewer_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own study sessions" ON public.student_study_sessions;
CREATE POLICY "Students manage own study sessions"
  ON public.student_study_sessions FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Parents can view child study sessions" ON public.student_study_sessions;
CREATE POLICY "Parents can view child study sessions"
  ON public.student_study_sessions FOR SELECT
  TO authenticated
  USING (public.is_parent_of_student(auth.uid(), user_id));

DROP POLICY IF EXISTS "Students manage own courseviewer assets" ON public.student_courseviewer_assets;
CREATE POLICY "Students manage own courseviewer assets"
  ON public.student_courseviewer_assets FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Parents can view child courseviewer assets" ON public.student_courseviewer_assets;
CREATE POLICY "Parents can view child courseviewer assets"
  ON public.student_courseviewer_assets FOR SELECT
  TO authenticated
  USING (public.is_parent_of_student(auth.uid(), user_id));

DROP POLICY IF EXISTS "Parents can view child xapi_statements" ON public.xapi_statements;
CREATE POLICY "Parents can view child xapi_statements"
  ON public.xapi_statements FOR SELECT
  TO authenticated
  USING (public.is_parent_of_student(auth.uid(), user_id));

DROP POLICY IF EXISTS "Parents can view child user_progress" ON public.user_progress;
CREATE POLICY "Parents can view child user_progress"
  ON public.user_progress FOR SELECT
  TO authenticated
  USING (public.is_parent_of_student(auth.uid(), user_id));

DROP POLICY IF EXISTS "Parents can view child activity_progress" ON public.activity_progress;
CREATE POLICY "Parents can view child activity_progress"
  ON public.activity_progress FOR SELECT
  TO authenticated
  USING (public.is_parent_of_student(auth.uid(), user_id));

-- 7. Realtime Publication for Live Parent Tracking
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.student_study_sessions;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.xapi_statements;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 8. Parent Notification Trigger on Completed / Offline-Synced Study Session
CREATE OR REPLACE FUNCTION public.notify_parents_on_xapi_session()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent RECORD;
  v_student_name TEXT;
  v_minutes INTEGER;
  v_mode_label TEXT;
  v_title TEXT;
  v_msg TEXT;
BEGIN
  IF NEW.status = 'completed' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'completed') THEN
    SELECT COALESCE(full_name, username, 'الطالب') INTO v_student_name
    FROM public.profiles
    WHERE id = NEW.user_id;

    v_minutes := GREATEST(1, ROUND(COALESCE(NEW.active_seconds, NEW.duration_seconds, 60) / 60.0));
    v_mode_label := CASE NEW.connectivity_mode
      WHEN 'offline' THEN 'بدون إنترنت (CourseViewer2) وتمت المزامنة'
      WHEN 'hybrid' THEN 'متصل وأوفلاين'
      ELSE 'متصل بالإنترنت'
    END;

    v_title := 'إنجاز جلسة مذاكرة جديدة 📚';
    v_msg := format(
      'أتم %s جلسة مذاكرة (%s) لمدة %s دقيقة%s.',
      v_student_name,
      v_mode_label,
      v_minutes,
      CASE WHEN COALESCE(NEW.lesson_code, '') <> '' THEN ' في الدرس ' || NEW.lesson_code ELSE '' END
    );

    FOR v_parent IN
      SELECT DISTINCT p_id AS parent_id FROM (
        SELECT ps.parent_id AS p_id FROM public.parent_student ps WHERE ps.student_id = NEW.user_id
        UNION
        SELECT pr.parent_id AS p_id FROM public.profiles pr WHERE pr.id = NEW.user_id AND pr.parent_id IS NOT NULL
      ) sub
    LOOP
      BEGIN
        PERFORM public.send_app_notification(
          v_parent.parent_id,
          v_title,
          v_msg,
          'course',
          '/dashboard',
          jsonb_build_object(
            'studentId', NEW.user_id,
            'sessionId', NEW.id,
            'connectivityMode', NEW.connectivity_mode,
            'assetSource', NEW.asset_source,
            'durationMinutes', v_minutes,
            'courseSlug', NEW.course_slug,
            'lessonCode', NEW.lesson_code
          ),
          NEW.user_id,
          NEW.client_session_id,
          NEW.tenant_id
        );
      EXCEPTION WHEN OTHERS THEN
        INSERT INTO public.notifications (user_id, actor_id, title, message, type, link, data, reference_id)
        VALUES (
          v_parent.parent_id,
          NEW.user_id,
          v_title,
          v_msg,
          'course',
          '/dashboard',
          jsonb_build_object('studentId', NEW.user_id, 'connectivityMode', NEW.connectivity_mode),
          NEW.client_session_id
        );
      END;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_student_session_sync_notify_parents ON public.student_study_sessions;
CREATE TRIGGER on_student_session_sync_notify_parents
  AFTER INSERT OR UPDATE ON public.student_study_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_parents_on_xapi_session();
