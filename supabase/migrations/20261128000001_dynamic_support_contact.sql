-- Seed dynamic support contact configuration (default WhatsApp: 785662525 / +967785662525)
INSERT INTO public.system_app_config (key, value, description, is_public)
VALUES (
  'support_contact',
  '{
    "whatsapp": "967785662525",
    "whatsapp_local": "785662525",
    "support_email": "support@lms-yemen.com"
  }'::jsonb,
  'رقم واتساب الدعم الفني وبريد التواصل الديناميكي للمنصة والتطبيقات',
  true
)
ON CONFLICT (key) DO NOTHING;
