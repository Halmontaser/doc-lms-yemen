-- Ensure live dynamic configs reflect Play Production stage, updated WhatsApp contact,
-- and strictly non-governmental entity status per Google Play Misleading Claims policy.

UPDATE public.system_app_config
SET value = jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            value,
            '{release_stage}', '"production"'::jsonb
          ),
          '{latest_version}', '"1.0.15"'::jsonb
        ),
        '{version_code}', '21'::jsonb
      ),
      '{notice_message}', '"منصة تعليمية تقنية مستقلة لمذاكرة المناهج الدراسية في اليمن مع دعم العمل دون إنترنت."'::jsonb
    ),
    updated_at = NOW()
WHERE key = 'app_update_control';

UPDATE public.system_app_config
SET value = jsonb_set(
      value,
      '{organization}', '"منصة المدرسة الرقمية الذكية (مبادرة تعليمية تقنية مستقلة - اليمن)"'::jsonb
    ),
    updated_at = NOW()
WHERE key = 'privacy_charter';

UPDATE public.system_app_config
SET value = jsonb_set(
      value,
      '{whatsapp}', '{"enabled": true, "url": "https://wa.me/967785662525"}'::jsonb
    ),
    updated_at = NOW()
WHERE key = 'social_links';
