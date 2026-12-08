-- ==============================================================================
-- Migration: 20261208000000_feature_ui_config_sync.sql
-- Purpose:
--   1. Seed public 'ui_settings' and superadmin 'ui_settings_draft' in system_app_config
--   2. Extend public.user_learning_preferences with ui_settings JSONB + version
--   3. Create public.system_config_audit_log for non-feature config & user UI metadata audits
--   4. Add platform_features and system_app_config to supabase_realtime safely
-- ==============================================================================

-- 1. Seed dynamic UI settings keys in system_app_config
INSERT INTO public.system_app_config (key, value, description, is_public)
VALUES (
  'ui_settings',
  '{
    "lessonListDensity": "minimal_one_line",
    "activityLayoutMobile": "grid_2col",
    "animationsMode": "reduced",
    "deeptutorMobilePlacement": "floating",
    "showCourseGridModalityIcons": false,
    "showGuestBannerOnMobile": false,
    "offlineDailyLessonLimit": 1,
    "announcementBanner": {
      "enabled": false,
      "textAr": "",
      "variant": "info"
    },
    "roleOverrides": {}
  }'::jsonb,
  'Published global and role-specific dynamic UI settings synced to clients',
  true
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.system_app_config (key, value, description, is_public)
VALUES (
  'ui_settings_draft',
  '{}'::jsonb,
  'Pending SuperAdmin UI settings draft awaiting explicit approval before publish',
  false
)
ON CONFLICT (key) DO NOTHING;

-- 2. Extend user_learning_preferences for structured per-user UI settings
ALTER TABLE public.user_learning_preferences
  ADD COLUMN IF NOT EXISTS ui_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS ui_settings_version bigint NOT NULL DEFAULT 0;

-- Allow authenticated users to read & upsert their own UI preferences cleanly
ALTER TABLE public.user_learning_preferences ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_learning_preferences' AND policyname = 'Users read own learning preferences'
  ) THEN
    CREATE POLICY "Users read own learning preferences"
      ON public.user_learning_preferences FOR SELECT
      USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_learning_preferences' AND policyname = 'Users upsert own learning preferences'
  ) THEN
    CREATE POLICY "Users upsert own learning preferences"
      ON public.user_learning_preferences FOR ALL
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- 3. Dedicated audit table for system config & user UI metadata (avoids feature_audit_log FK constraint)
CREATE TABLE IF NOT EXISTS public.system_config_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_key varchar(120) NOT NULL,
  action varchar(80) NOT NULL,
  target_user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  old_value jsonb NULL,
  new_value jsonb NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_system_config_audit_created
  ON public.system_config_audit_log (created_at DESC);

ALTER TABLE public.system_config_audit_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'system_config_audit_log' AND policyname = 'SuperAdmin read system_config_audit_log'
  ) THEN
    CREATE POLICY "SuperAdmin read system_config_audit_log"
      ON public.system_config_audit_log FOR SELECT
      USING (public.is_super_admin_user(auth.uid()));
  END IF;
END $$;

-- 4. Enable Realtime publication on platform_features & system_app_config idempotently
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'platform_features'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.platform_features;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'system_app_config'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.system_app_config;
    END IF;
  END IF;
END $$;
