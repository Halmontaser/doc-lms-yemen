-- ==============================================================================
-- تحديث سياسات الأمان (RLS Policies) لجدول الأنشطة (activities)
-- ==============================================================================

-- 1. التأكد من تفعيل Row Level Security على الجدول
ALTER TABLE "public"."activities" ENABLE ROW LEVEL SECURITY;

-- 2. سياسة القراءة (SELECT): السماح للجميع (الطلاب والمعلمين) بقراءة وعرض الأنشطة
DROP POLICY IF EXISTS "Allow read access for all users" ON "public"."activities";
CREATE POLICY "Allow read access for all users" 
ON "public"."activities" 
FOR SELECT 
USING (true);

-- 3. سياسة الإضافة (INSERT): السماح للمستخدمين المسجلين بإنشاء أنشطة ذكية
DROP POLICY IF EXISTS "Allow insert for authenticated users" ON "public"."activities";
CREATE POLICY "Allow insert for authenticated users" 
ON "public"."activities" 
FOR INSERT 
WITH CHECK (auth.role() = 'authenticated');

-- 4. سياسة التعديل (UPDATE): السماح للمستخدمين المسجلين بتعديل الأنشطة
DROP POLICY IF EXISTS "Allow update for authenticated users" ON "public"."activities";
CREATE POLICY "Allow update for authenticated users" 
ON "public"."activities" 
FOR UPDATE 
USING (auth.role() = 'authenticated') 
WITH CHECK (auth.role() = 'authenticated');

-- 5. سياسة الحذف (DELETE): السماح للمستخدمين المسجلين بحذف الأنشطة
DROP POLICY IF EXISTS "Allow delete for authenticated users" ON "public"."activities";
CREATE POLICY "Allow delete for authenticated users" 
ON "public"."activities" 
FOR DELETE 
USING (auth.role() = 'authenticated');


-- ==============================================================================
-- ⚠️ ملاحظة هامة لبيئة التطوير المحلية (Local Dev Mode):
-- ==============================================================================
-- إذا كنت تعمل محلياً باستخدام "وضع المطور" (Dev Mode) لتخطي تسجيل الدخول بـ Google،
-- فإن الطلبات المرسلة إلى Supabase ستكون بصفة مجهولة (anon).
-- 
-- إذا أردت أن تعمل ميزة الذكاء الاصطناعي ويتم الحفظ فعلياً في قاعدة البيانات أثناء وضع المطور،
-- قم بتظليل وتشغيل السطر التالي (لا تنسَ حذفه عند الرفع للإنتاج!):

-- CREATE POLICY "Allow insert for DEV testing" ON "public"."activities" FOR INSERT WITH CHECK (true);
