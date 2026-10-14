-- Migration: Subscriptions, Points Economy, Gifting, Referrals, Public Share, and Parent Portal
-- Timestamp: 2026-09-12 12:00:00

-- 1. Subscription Plans Table
CREATE TABLE IF NOT EXISTS subscription_plans (
  id VARCHAR(50) PRIMARY KEY,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  billing_cycle VARCHAR(20) NOT NULL DEFAULT 'term', -- 'term', 'annual', 'free'
  price_yer INTEGER NOT NULL DEFAULT 0,
  price_usd NUMERIC(10, 2) NOT NULL DEFAULT 0,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  limits JSONB NOT NULL DEFAULT '{}'::jsonb,
  badge_text TEXT,
  is_school_plan BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert or update default subscription plans
INSERT INTO subscription_plans (id, name_ar, name_en, billing_cycle, price_yer, price_usd, features, limits, badge_text, is_active, sort_order)
VALUES
(
  'pioneer_annual',
  'منحة الرواد الأوائل (5000 مستخدم)',
  'Pioneer Early Adopter Pass',
  'annual',
  0,
  0,
  '[
    "اشتراك سنوي مجاني شامل لمدة 365 يوماً",
    "500 نقطة إنجاز وجوهرة فورية في رصيدك",
    "فتح كافة الدروس والأنشطة بدون أي قيود",
    "وصول غير محدود لبنك المتأهب والفصول الافتراضية",
    "كشف الحلول والشروحات النموذجية لأسئلة الكتاب",
    "مسار إنترنت سريع ذو أولوية (Fast-Lane QoS)"
  ]'::jsonb,
  '{
    "unlimited_lessons": true,
    "classrooms_unlimited": true,
    "almotahib_unlimited": true,
    "book_solutions_unlimited": true,
    "deeptutor_units_limit": 10,
    "traffic_qos_priority": "high"
  }'::jsonb,
  '🌟 رائد المنصة (مجاني 100%)',
  true,
  0
),
(
  'free',
  'الخطة الأساسية (مجاناً)',
  'Free Basic Starter',
  'free',
  0,
  0,
  '[
    "الكتب المدرسية والمحاكيات والملخصات مجاناً 100%",
    "الدرس 1 و 2 من كل وحدة مفتوح دائماً",
    "فتح الدروس اللاحقة بنقاط المذاكرة (25 نقطة)",
    "جلسة تجريبية للفصول الافتراضية والمتأهب",
    "وحدة أو وحدتان في مادة واحدة لـ DeepTutor",
    "إمكانية إهداء واستقبال النقاط من الزملاء"
  ]'::jsonb,
  '{
    "unlimited_lessons": false,
    "free_lessons_per_unit": 2,
    "lesson_unlock_cost": 25,
    "classrooms_unlimited": false,
    "classroom_ticket_cost": 100,
    "almotahib_unlimited": false,
    "almotahib_ticket_cost": 50,
    "book_solutions_unlimited": false,
    "book_solution_cost": 30,
    "deeptutor_units_limit": 2,
    "deeptutor_courses_limit": 1,
    "traffic_qos_priority": "standard"
  }'::jsonb,
  'البداية المجانية',
  true,
  1
),
(
  'term_pass',
  'اشتراك الترم الدراسي (فصلي)',
  'Semester Term Pass',
  'term',
  25000,
  15.00,
  '[
    "أستاذك الخصوصي ومعملك المتكامل بسعر دفتر مدرسي واحد",
    "فتح كافة الدروس والأنشطة لمواد الترم تلقائياً",
    "وصول غير محدود لجميع الفصول الافتراضية للترم",
    "كامل بنك اختبارات المتأهب الوزارية ونماذج الأتمتة",
    "كشف كافة الحلول النموذجية والشروحات لكتب الترم",
    "تطبيقات EngyUp التفاعلية للغة الإنجليزية بالكامل",
    "أولوية مسار الإنترنت السريع عند بطء الشبكة في اليمن"
  ]'::jsonb,
  '{
    "unlimited_lessons": true,
    "classrooms_unlimited": true,
    "almotahib_unlimited": true,
    "book_solutions_unlimited": true,
    "deeptutor_units_limit": 5,
    "traffic_qos_priority": "high"
  }'::jsonb,
  '🔥 الأكثر طلباً للترم',
  true,
  2
),
(
  'annual_pro',
  'الاشتراك السنوي الذهبي VIP',
  'Annual Pro Pass',
  'annual',
  45000,
  28.00,
  '[
    "سنة كاملة من التفوق والاطمئنان لك ولأولادك",
    "كل ميزات المنصة والدروس مفتوحة طوال العام",
    "وصول شامل لكل الفصول الافتراضية والامتحانات الوزارية",
    "كافة الحلول النموذجية لجميع المواد والصفوف",
    "DeepTutor الذكي بأولوية معالجة VIP بدون قيود",
    "تقارير متابعة دورية مفصلة ترسل لواتساب ولي الأمر",
    "مسار إنترنت فائق السرعة والأولوية القصوى (VIP Lane)"
  ]'::jsonb,
  '{
    "unlimited_lessons": true,
    "classrooms_unlimited": true,
    "almotahib_unlimited": true,
    "book_solutions_unlimited": true,
    "deeptutor_units_limit": 50,
    "traffic_qos_priority": "vip"
  }'::jsonb,
  '👑 الباقة الذهبية الشاملة',
  true,
  3
),
(
  'school_standard',
  'باقة المدارس النموذجية',
  'School Institutional Package',
  'annual',
  250000,
  150.00,
  '[
    "ترخيص مؤسسي موحد يغطي جميع طلاب ومعلمي المدرسة",
    "معامل افتراضية متكاملة لتعويض عجز معامل المدارس",
    "وصول شامل لكافة الدروس والأنشطة والامتحانات لجميع الصفوف",
    "لوحة تحكم ذكية لإدارة المقاعد ومتابعة أداء الطلاب والمعلمين",
    "أولوية قصوى لشبكة المدرسة والتحميل الميداني السريع"
  ]'::jsonb,
  '{
    "unlimited_lessons": true,
    "classrooms_unlimited": true,
    "almotahib_unlimited": true,
    "book_solutions_unlimited": true,
    "traffic_qos_priority": "vip",
    "is_school": true
  }'::jsonb,
  '🏫 ترخيص المدارس والمؤسسات',
  true,
  4
)
ON CONFLICT (id) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  name_en = EXCLUDED.name_en,
  billing_cycle = EXCLUDED.billing_cycle,
  price_yer = EXCLUDED.price_yer,
  price_usd = EXCLUDED.price_usd,
  features = EXCLUDED.features,
  limits = EXCLUDED.limits,
  badge_text = EXCLUDED.badge_text,
  updated_at = NOW();

-- 2. Tenant Subscriptions Table (School licenses)
CREATE TABLE IF NOT EXISTS tenant_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  plan_id VARCHAR(50) REFERENCES subscription_plans(id),
  max_seats INTEGER NOT NULL DEFAULT 50,
  active_seats INTEGER NOT NULL DEFAULT 0,
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date TIMESTAMPTZ NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Subscriptions Table (Create if not exists and ensure columns)
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  plan_name TEXT NOT NULL DEFAULT 'free',
  plan_id VARCHAR(50) DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'active',
  start_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  end_date TIMESTAMP WITH TIME ZONE,
  payment_method VARCHAR(50) DEFAULT 'kuraimi',
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'subscriptions' AND column_name = 'plan_id') THEN
    ALTER TABLE subscriptions ADD COLUMN plan_id VARCHAR(50) DEFAULT 'free';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'subscriptions' AND column_name = 'payment_method') THEN
    ALTER TABLE subscriptions ADD COLUMN payment_method VARCHAR(50) DEFAULT 'kuraimi';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'subscriptions' AND column_name = 'metadata') THEN
    ALTER TABLE subscriptions ADD COLUMN metadata JSONB DEFAULT '{}'::jsonb;
  END IF;
END $$;

-- 4. Alter Profiles Table with Pioneer and Referral columns
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'is_pioneer') THEN
    ALTER TABLE profiles ADD COLUMN is_pioneer BOOLEAN DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'pioneer_number') THEN
    ALTER TABLE profiles ADD COLUMN pioneer_number INTEGER NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'referral_code') THEN
    ALTER TABLE profiles ADD COLUMN referral_code VARCHAR(50) NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'whatsapp_phone') THEN
    ALTER TABLE profiles ADD COLUMN whatsapp_phone TEXT NULL;
  END IF;
END $$;

-- 5. Feature Point Unlocks Table (Gated lessons and features unlocked with study points)
CREATE TABLE IF NOT EXISTS feature_point_unlocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  feature_type VARCHAR(50) NOT NULL, -- 'lesson', 'classroom', 'almotahib', 'book_answers', 'deeptutor_unit'
  target_id TEXT NOT NULL,           -- lesson_id, unit_code, exam_id
  points_spent INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_user_feature_target UNIQUE(user_id, feature_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_feature_unlocks_user ON feature_point_unlocks(user_id, feature_type);

-- 6. Point Transfers Table (P2P Gifting between students)
CREATE TABLE IF NOT EXISTS point_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  transfer_type VARCHAR(50) NOT NULL DEFAULT 'direct_gift', -- 'direct_gift', 'voucher_export', 'voucher_redeem', 'parent_reward'
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Point Vouchers Table (Tradeable / Sellable Point Recharge Cards)
CREATE TABLE IF NOT EXISTS point_vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(100) UNIQUE NOT NULL,
  creator_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  is_redeemed BOOLEAN DEFAULT FALSE,
  redeemed_by UUID REFERENCES auth.users(id),
  redeemed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Subscription Vouchers Table (Prepaid Term & Annual Subscription Cards)
CREATE TABLE IF NOT EXISTS subscription_vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(100) UNIQUE NOT NULL,
  plan_id VARCHAR(50) REFERENCES subscription_plans(id),
  duration_days INTEGER NOT NULL DEFAULT 120, -- 120 for term, 365 for annual
  is_redeemed BOOLEAN DEFAULT FALSE,
  redeemed_by UUID REFERENCES auth.users(id),
  redeemed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. User Referrals Table
CREATE TABLE IF NOT EXISTS user_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  referee_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  referral_code VARCHAR(50) NOT NULL,
  referrer_reward INTEGER DEFAULT 100,
  referee_reward INTEGER DEFAULT 50,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Public Shared Lessons Table (Encrypted Public Preview Links with Time Restrictions)
CREATE TABLE IF NOT EXISTS public_shared_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT UNIQUE NOT NULL,
  lesson_id TEXT NOT NULL,
  unit_code TEXT,
  course_slug TEXT,
  creator_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  inviter_code TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  view_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shared_lessons_token ON public_shared_lessons(token);

-- 11. Parent Student Enhancements (Daily study goals & WhatsApp)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'parent_student' AND column_name = 'daily_goal_minutes') THEN
    ALTER TABLE parent_student ADD COLUMN daily_goal_minutes INTEGER DEFAULT 60;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'parent_student' AND column_name = 'daily_goal_lessons') THEN
    ALTER TABLE parent_student ADD COLUMN daily_goal_lessons INTEGER DEFAULT 2;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'parent_student' AND column_name = 'whatsapp_phone') THEN
    ALTER TABLE parent_student ADD COLUMN whatsapp_phone TEXT;
  END IF;
END $$;

-- 12. Parent Linking Codes Table
CREATE TABLE IF NOT EXISTS parent_linking_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  code VARCHAR(10) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '48 hours'),
  is_used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ════════════════════════════════════════════════════════════════════
-- ATOMIC DATABASE FUNCTIONS (Protected with Row-Level Locks)
-- ════════════════════════════════════════════════════════════════════

-- A. Atomic Feature/Lesson Unlock with Points
CREATE OR REPLACE FUNCTION redeem_feature_with_points(
  p_user_id UUID,
  p_feature_type TEXT,
  p_target_id TEXT,
  p_cost INTEGER
)
RETURNS JSONB AS $$
DECLARE
  v_current_gems INTEGER;
  v_new_gems INTEGER;
BEGIN
  -- Lock user_stats row FOR UPDATE to prevent race conditions
  SELECT gems INTO v_current_gems
  FROM user_stats
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_current_gems IS NULL THEN
    v_current_gems := 0;
  END IF;

  IF v_current_gems < p_cost THEN
    RETURN jsonb_build_object('success', false, 'error', 'رصيد نقاطك غير كافٍ للفتح');
  END IF;

  -- Deduct gems
  v_new_gems := v_current_gems - p_cost;
  UPDATE user_stats SET gems = v_new_gems WHERE user_id = p_user_id;

  -- Insert unlock record (ON CONFLICT DO NOTHING)
  INSERT INTO feature_point_unlocks (user_id, feature_type, target_id, points_spent)
  VALUES (p_user_id, p_feature_type, p_target_id, p_cost)
  ON CONFLICT (user_id, feature_type, target_id) DO NOTHING;

  RETURN jsonb_build_object(
    'success', true,
    'remaining_gems', v_new_gems,
    'feature_type', p_feature_type,
    'target_id', p_target_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- B. Atomic Direct Gifting between Students
CREATE OR REPLACE FUNCTION gift_points_atomic(
  p_sender_id UUID,
  p_recipient_id UUID,
  p_amount INTEGER,
  p_note TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
  v_sender_gems INTEGER;
  v_new_sender_gems INTEGER;
  v_recip_gems INTEGER;
BEGIN
  IF p_sender_id = p_recipient_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'لا يمكنك إهداء النقاط لنفسك');
  END IF;

  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'المبلغ يجب أن يكون أكبر من صفر');
  END IF;

  -- Lock sender row
  SELECT gems INTO v_sender_gems
  FROM user_stats
  WHERE user_id = p_sender_id
  FOR UPDATE;

  IF v_sender_gems IS NULL OR v_sender_gems < p_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'رصيدك غير كافٍ لإتمام الإهداء');
  END IF;

  -- Deduct from sender
  v_new_sender_gems := v_sender_gems - p_amount;
  UPDATE user_stats SET gems = v_new_sender_gems WHERE user_id = p_sender_id;

  -- Lock and add to recipient (create row if missing)
  INSERT INTO user_stats (user_id, gems, total_xp)
  VALUES (p_recipient_id, p_amount, 0)
  ON CONFLICT (user_id) DO UPDATE SET gems = user_stats.gems + p_amount;

  -- Log transfer
  INSERT INTO point_transfers (sender_id, recipient_id, amount, transfer_type, note)
  VALUES (p_sender_id, p_recipient_id, p_amount, 'direct_gift', p_note);

  RETURN jsonb_build_object('success', true, 'remaining_gems', v_new_sender_gems);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- C. Atomic Export Point Voucher Code
CREATE OR REPLACE FUNCTION export_point_voucher_atomic(
  p_user_id UUID,
  p_amount INTEGER,
  p_code TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_user_gems INTEGER;
  v_new_gems INTEGER;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'العدد يجب أن يكون أكبر من صفر');
  END IF;

  SELECT gems INTO v_user_gems
  FROM user_stats
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_user_gems IS NULL OR v_user_gems < p_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'رصيد نقاطك غير كافٍ لتوليد الكود');
  END IF;

  -- Deduct gems
  v_new_gems := v_user_gems - p_amount;
  UPDATE user_stats SET gems = v_new_gems WHERE user_id = p_user_id;

  -- Create voucher
  INSERT INTO point_vouchers (code, creator_id, amount)
  VALUES (p_code, p_user_id, p_amount);

  -- Log transfer
  INSERT INTO point_transfers (sender_id, amount, transfer_type, note)
  VALUES (p_user_id, p_amount, 'voucher_export', 'توليد كود قسيمة نقاط: ' || p_code);

  RETURN jsonb_build_object('success', true, 'code', p_code, 'remaining_gems', v_new_gems);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- D. Atomic Redeem Point Voucher Code
CREATE OR REPLACE FUNCTION redeem_point_voucher_atomic(
  p_user_id UUID,
  p_code TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_voucher RECORD;
  v_new_gems INTEGER;
BEGIN
  -- Select and lock voucher
  SELECT * INTO v_voucher
  FROM point_vouchers
  WHERE code = TRIM(p_code)
  FOR UPDATE;

  IF v_voucher IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'كود النقاط غير صحيح');
  END IF;

  IF v_voucher.is_redeemed THEN
    RETURN jsonb_build_object('success', false, 'error', 'تم استخدام هذا الكود مسبقاً');
  END IF;

  -- Mark redeemed
  UPDATE point_vouchers
  SET is_redeemed = TRUE,
      redeemed_by = p_user_id,
      redeemed_at = NOW()
  WHERE id = v_voucher.id;

  -- Credit to user
  INSERT INTO user_stats (user_id, gems, total_xp)
  VALUES (p_user_id, v_voucher.amount, 0)
  ON CONFLICT (user_id) DO UPDATE SET gems = user_stats.gems + v_voucher.amount;

  SELECT gems INTO v_new_gems FROM user_stats WHERE user_id = p_user_id;

  -- Log transfer
  INSERT INTO point_transfers (sender_id, recipient_id, amount, transfer_type, note)
  VALUES (v_voucher.creator_id, p_user_id, v_voucher.amount, 'voucher_redeem', 'شحن قسيمة نقاط: ' || p_code);

  RETURN jsonb_build_object('success', true, 'amount', v_voucher.amount, 'new_balance', v_new_gems);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- E. Atomic Process Referral Reward (+100 Inviter, +50 Invitee)
CREATE OR REPLACE FUNCTION process_referral_reward(
  p_referee_id UUID,
  p_referral_code TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_referrer RECORD;
BEGIN
  -- Find referrer by code
  SELECT id, full_name INTO v_referrer
  FROM profiles
  WHERE UPPER(referral_code) = UPPER(TRIM(p_referral_code));

  IF v_referrer IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'كود الدعوة غير صحيح');
  END IF;

  IF v_referrer.id = p_referee_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'لا يمكنك دعوة نفسك');
  END IF;

  -- Ensure referee hasn't already been referred
  IF EXISTS (SELECT 1 FROM user_referrals WHERE referee_id = p_referee_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'لقد استخدمت كود دعوة مسبقاً');
  END IF;

  -- Insert referral record
  INSERT INTO user_referrals (referrer_id, referee_id, referral_code, referrer_reward, referee_reward)
  VALUES (v_referrer.id, p_referee_id, p_referral_code, 100, 50);

  -- Reward referrer (+100)
  INSERT INTO user_stats (user_id, gems, total_xp)
  VALUES (v_referrer.id, 100, 0)
  ON CONFLICT (user_id) DO UPDATE SET gems = user_stats.gems + 100;

  -- Reward referee (+50)
  INSERT INTO user_stats (user_id, gems, total_xp)
  VALUES (p_referee_id, 50, 0)
  ON CONFLICT (user_id) DO UPDATE SET gems = user_stats.gems + 50;

  RETURN jsonb_build_object('success', true, 'referrer_name', v_referrer.full_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- F. Atomic Parent Rewards Child with Points
CREATE OR REPLACE FUNCTION reward_child_with_points(
  p_parent_id UUID,
  p_student_id UUID,
  p_amount INTEGER,
  p_message TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
  v_parent_gems INTEGER;
  v_new_parent_gems INTEGER;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'النقاط يجب أن تكون أكبر من صفر');
  END IF;

  -- Verify relationship
  IF NOT EXISTS (
    SELECT 1 FROM parent_student
    WHERE parent_id = p_parent_id AND student_id = p_student_id
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'الطالب غير مربوط بحسابك كابن');
  END IF;

  -- Check parent balance
  SELECT gems INTO v_parent_gems
  FROM user_stats
  WHERE user_id = p_parent_id
  FOR UPDATE;

  IF v_parent_gems IS NULL OR v_parent_gems < p_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'رصيدك غير كافٍ لمكافأة الابن');
  END IF;

  -- Deduct from parent
  v_new_parent_gems := v_parent_gems - p_amount;
  UPDATE user_stats SET gems = v_new_parent_gems WHERE user_id = p_parent_id;

  -- Add to student
  INSERT INTO user_stats (user_id, gems, total_xp)
  VALUES (p_student_id, p_amount, 0)
  ON CONFLICT (user_id) DO UPDATE SET gems = user_stats.gems + p_amount;

  -- Log transfer
  INSERT INTO point_transfers (sender_id, recipient_id, amount, transfer_type, note)
  VALUES (p_parent_id, p_student_id, p_amount, 'parent_reward', p_message);

  RETURN jsonb_build_object('success', true, 'remaining_gems', v_new_parent_gems);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ════════════════════════════════════════════════════════════════════

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view active subscription plans" ON subscription_plans;
CREATE POLICY "Public can view active subscription plans" ON subscription_plans FOR SELECT USING (is_active = true);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own subscriptions" ON subscriptions;
CREATE POLICY "Users can view their own subscriptions" ON subscriptions FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Admins can view all subscriptions" ON subscriptions;
CREATE POLICY "Admins can view all subscriptions" ON subscriptions FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM memberships 
    WHERE user_id = auth.uid() 
    AND role IN ('super_admin', 'school_admin')
  )
);

ALTER TABLE tenant_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their tenant subscriptions" ON tenant_subscriptions FOR SELECT USING (
  tenant_id IN (SELECT tenant_id FROM memberships WHERE user_id = auth.uid())
);

ALTER TABLE feature_point_unlocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own feature unlocks" ON feature_point_unlocks FOR SELECT USING (auth.uid() = user_id);

ALTER TABLE point_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own point transfers" ON point_transfers FOR SELECT USING (
  auth.uid() = sender_id OR auth.uid() = recipient_id
);

ALTER TABLE point_vouchers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view vouchers they created or redeemed" ON point_vouchers FOR SELECT USING (
  auth.uid() = creator_id OR auth.uid() = redeemed_by
);

ALTER TABLE public_shared_lessons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view valid public shared lessons" ON public_shared_lessons FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create shared lessons" ON public_shared_lessons FOR INSERT WITH CHECK (auth.uid() = creator_id);
