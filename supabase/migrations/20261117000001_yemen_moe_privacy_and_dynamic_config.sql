-- Migration: 20261117000001_yemen_moe_privacy_and_dynamic_config.sql
-- Yemen Ministry of Education Educational Data Protection & Dynamic App Configuration

CREATE TABLE IF NOT EXISTS public.system_app_config (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    description TEXT,
    is_public BOOLEAN DEFAULT true,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    consent_type VARCHAR(50) NOT NULL,
    granted BOOLEAN NOT NULL DEFAULT false,
    policy_version VARCHAR(30) NOT NULL,
    ip_or_device_hash VARCHAR(64) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revocation_timestamp TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb
);

ALTER TABLE public.user_consents ALTER COLUMN policy_version TYPE VARCHAR(30);

CREATE INDEX IF NOT EXISTS idx_user_consents_user_id ON public.user_consents(user_id);
CREATE INDEX IF NOT EXISTS idx_user_consents_type ON public.user_consents(consent_type);
CREATE INDEX IF NOT EXISTS idx_user_consents_timestamp ON public.user_consents(timestamp DESC);

ALTER TABLE public.system_app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to public app configs" ON public.system_app_config;
CREATE POLICY "Allow public read access to public app configs"
    ON public.system_app_config FOR SELECT
    USING (is_public = true);

DROP POLICY IF EXISTS "Allow service role full access to system_app_config" ON public.system_app_config;
CREATE POLICY "Allow service role full access to system_app_config"
    ON public.system_app_config FOR ALL
    USING (auth.jwt()->>'role' = 'service_role');

DROP POLICY IF EXISTS "Users can view their own consents" ON public.user_consents;
CREATE POLICY "Users can view their own consents"
    ON public.user_consents FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own consents" ON public.user_consents;
CREATE POLICY "Users can insert their own consents"
    ON public.user_consents FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role has full access to user_consents" ON public.user_consents;
CREATE POLICY "Service role has full access to user_consents"
    ON public.user_consents FOR ALL
    USING (auth.jwt()->>'role' = 'service_role');

-- Seed initial Dynamic Configuration
INSERT INTO public.system_app_config (key, value, description, is_public)
VALUES
  (
    'privacy_charter',
    '{
      "title": "ميثاق الخصوصية وحماية بيانات الطلاب والملكية الفكرية",
      "organization": "وزارة التربية والتعليم - الجمهورية اليمنية 🇾🇪",
      "version": "2026.YEMEN.MOE.1",
      "last_updated": "نوفمبر 2026م",
      "contact_channel": "support@lms-yemen.com",
      "sections": [
        {
          "id": "curriculum_ip",
          "title": "حقوق الملكية الفكرية للمناهج والكتب المدرسية",
          "content": "جميع الكتب والمناهج المدرسية ونماذج الاختبارات الوزارية المنشورة على المنصة هي ملكية فكرية حصرية لوزارة التربية والتعليم بالجمهورية اليمنية ومحمية بموجب القوانين واللوائح التربوية النافذة."
        },
        {
          "id": "student_privacy",
          "title": "حماية بيانات وخصوصية الطلاب والقاصرين",
          "content": "تلتزم المنصة بمبدأ الحد الأدنى من البيانات. يُحظر تماماً أي تتبع إعلاني أو تجاري أو بيع للبيانات. حسابات الطلاب في الصفوف (1 إلى 6) تخضع للإشراف الكامل لولي الأمر."
        },
        {
          "id": "erasure_rights",
          "title": "حق محو الحساب والبيانات الشخصية",
          "content": "يحق للمستخدم أو ولي أمره في أي وقت طلب المحو النهائي والشامل لحسابه وكافة بياناته الشخصية من قواعد البيانات والخوادم دون أي تعقيد."
        }
      ]
    }'::jsonb,
    'وثيقة ميثاق الخصوصية وحماية البيانات المعتمدة لوزارة التربية والتعليم',
    true
  ),
  (
    'consent_toggles',
    '{
      "version": "2026.YEMEN.MOE.1",
      "categories": [
        {
          "id": "essential",
          "title": "الخدمات الأساسية والتوثيق التعليمي",
          "description": "إلزامية لتسجيل الدخول وحفظ السجل الأكاديمي والتقدم الدراسي المعتمد.",
          "required": true,
          "default": true
        },
        {
          "id": "analytics",
          "title": "تحسين الأداء وتشخيص الأعطال البرمجية",
          "description": "اختيارية للمساعدة في قياس سرعة تحميل الدروس وتفادي انقطاع المحتوى في بيئات الإنترنت الضعيفة.",
          "required": false,
          "default": false
        },
        {
          "id": "guidance",
          "title": "الإرشادات والتنبيهات الدراسية المباشرة",
          "description": "اختيارية لاستقبال مواعيد الاختبارات الوزارية وجداول الدروس التفاعلية.",
          "required": false,
          "default": false
        }
      ]
    }'::jsonb,
    'إعدادات وبنود موافقات الخصوصية الاختيارية والإلزامية',
    true
  ),
  (
    'app_update_control',
    '{
      "min_version": "1.0.0",
      "latest_version": "1.0.0",
      "force_update": false,
      "maintenance_mode": false,
      "notice_title": "المدرسة الرقمية الذكية",
      "notice_message": "أهلاً بك في المنصة التعليمية المعتمدة لوزارة التربية والتعليم"
    }'::jsonb,
    'التحكم في تحديثات التطبيق والتنبيهات العامة بدون إعادة نشر الكود',
    true
  ),
  (
    'offline_sync_settings',
    '{
      "max_cached_units": 5,
      "auto_sync_on_wifi": true,
      "cache_retention_days": 60,
      "enable_3d_cache": true
    }'::jsonb,
    'إعدادات التزامن والتخزين غير المتصل بالإنترنت للمناطق ذات الاتصال المحدود',
    true
  )
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description,
    updated_at = NOW();
