-- Seed dynamic social links & documentation configuration in system_app_config
INSERT INTO public.system_app_config (key, value, description, is_public)
VALUES (
  'social_links',
  '{
    "x": { "enabled": false, "url": "" },
    "facebook": { "enabled": false, "url": "" },
    "telegram": { "enabled": false, "url": "" },
    "youtube": { "enabled": false, "url": "" },
    "instagram": { "enabled": false, "url": "" },
    "tiktok": { "enabled": false, "url": "" },
    "whatsapp": { "enabled": true, "url": "https://wa.me/967777490306" },
    "docs": { "enabled": true, "url": "https://docs.lms-yemen.com" },
    "website": { "enabled": true, "url": "https://lms-yemen.com" }
  }'::jsonb,
  'روابط التواصل الاجتماعي والتوثيق الديناميكية للمنصة والتطبيقات',
  true
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value || COALESCE(public.system_app_config.value, '{}'::jsonb),
    description = EXCLUDED.description,
    is_public = true,
    updated_at = NOW();
