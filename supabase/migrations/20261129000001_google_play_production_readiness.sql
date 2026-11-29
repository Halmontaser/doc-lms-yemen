-- Migration: 20261129000001_google_play_production_readiness.sql
-- Google Play Closed Testing Cohort, Arabic Feedback Persistence & Telemetry Vitals

CREATE TABLE IF NOT EXISTS public.google_play_testers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email_hash VARCHAR(64) NOT NULL UNIQUE,
    masked_email VARCHAR(160) NOT NULL,
    display_name VARCHAR(120),
    governorate VARCHAR(80),
    device_model VARCHAR(120),
    android_version VARCHAR(40),
    app_version VARCHAR(30) NOT NULL DEFAULT '1.0.5',
    opt_in_source VARCHAR(50) NOT NULL DEFAULT 'web_download',
    status VARCHAR(24) NOT NULL DEFAULT 'opted_in'
        CHECK (status IN ('invited', 'opted_in', 'active', 'dropped')),
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.google_play_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tester_id UUID REFERENCES public.google_play_testers(id) ON DELETE SET NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    rating_offline INT CHECK (rating_offline BETWEEN 1 AND 5),
    rating_speed INT CHECK (rating_speed BETWEEN 1 AND 5),
    rating_arabic_ui INT CHECK (rating_arabic_ui BETWEEN 1 AND 5),
    category VARCHAR(32) NOT NULL DEFAULT 'suggestion'
        CHECK (category IN ('offline', 'performance', 'ui_rtl', 'bug', 'suggestion')),
    message TEXT NOT NULL,
    device_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(24) NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'reviewed', 'fixed_in_release')),
    resolved_in_version VARCHAR(30),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mobile_telemetry_events (
    id VARCHAR(120) PRIMARY KEY,
    event_type VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    level VARCHAR(20) NOT NULL,
    app_version VARCHAR(30),
    os VARCHAR(24),
    duration_ms INT,
    latency_ms INT,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gp_testers_status_enrolled
    ON public.google_play_testers(status, enrolled_at DESC);
CREATE INDEX IF NOT EXISTS idx_gp_feedback_status_created
    ON public.google_play_feedback(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mobile_telemetry_created
    ON public.mobile_telemetry_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mobile_telemetry_level
    ON public.mobile_telemetry_events(level);

ALTER TABLE public.google_play_testers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_play_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mobile_telemetry_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access to google_play_testers" ON public.google_play_testers;
CREATE POLICY "Service role full access to google_play_testers"
    ON public.google_play_testers FOR ALL
    USING (auth.jwt()->>'role' = 'service_role');

DROP POLICY IF EXISTS "Service role full access to google_play_feedback" ON public.google_play_feedback;
CREATE POLICY "Service role full access to google_play_feedback"
    ON public.google_play_feedback FOR ALL
    USING (auth.jwt()->>'role' = 'service_role');

DROP POLICY IF EXISTS "Service role full access to mobile_telemetry_events" ON public.mobile_telemetry_events;
CREATE POLICY "Service role full access to mobile_telemetry_events"
    ON public.mobile_telemetry_events FOR ALL
    USING (auth.jwt()->>'role' = 'service_role');

-- Update dynamic app_update_control for Closed Testing -> Production Graduation lifecycle
INSERT INTO public.system_app_config (key, value, description, is_public)
VALUES (
    'app_update_control',
    '{
      "release_stage": "closed_testing",
      "min_version": "1.0.3",
      "latest_version": "1.0.5",
      "version_code": 11,
      "force_update": false,
      "maintenance_mode": false,
      "rollout_fraction": 1.0,
      "google_group_email": "lms-yemen-testers@googlegroups.com",
      "testing_opt_in_url": "https://play.google.com/apps/testing/com.lmsyemen.expo",
      "store_url": "https://play.google.com/store/apps/details?id=com.lmsyemen.expo",
      "closed_testing_started_at": null,
      "notice_title": "المدرسة الرقمية الذكية",
      "notice_message": "أهلاً بك في النسخة التجريبية المعتمدة لوزارة التربية والتعليم"
    }'::jsonb,
    'التحكم الديناميكي في دورة إطلاق Google Play والتحديثات والتنبيهات بدون إعادة نشر الكود',
    true
)
ON CONFLICT (key) DO UPDATE
SET value = public.system_app_config.value || EXCLUDED.value,
    description = EXCLUDED.description,
    updated_at = NOW();
