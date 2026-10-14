import { supabase } from '../lib/supabase';

export interface SubscriptionPlan {
  id: string;
  name_ar: string;
  name_en: string;
  billing_cycle: 'term' | 'annual' | 'free';
  price_yer: number;
  price_usd: number;
  features: string[];
  limits: {
    unlimited_lessons?: boolean;
    free_lessons_per_unit?: number;
    lesson_unlock_cost?: number;
    classrooms_unlimited?: boolean;
    classroom_ticket_cost?: number;
    almotahib_unlimited?: boolean;
    almotahib_ticket_cost?: number;
    book_solutions_unlimited?: boolean;
    book_solution_cost?: number;
    deeptutor_units_limit?: number;
    traffic_qos_priority?: 'vip' | 'high' | 'standard';
    [key: string]: any;
  };
  badge_text?: string;
  is_school_plan?: boolean;
  is_active?: boolean;
  sort_order?: number;
}

export interface UserEntitlements {
  userId: string;
  planId: string;
  planName: string;
  planBadge?: string;
  isSubscribed: boolean;
  isPioneer: boolean;
  pioneerNumber?: number;
  isSchoolSubscriber: boolean;
  schoolName?: string;
  endDate?: string | null;
  gemsBalance: number;
  unlockedLessons: string[];
  unlockedFeatures: {
    classrooms: string[];
    almotahib: string[];
    bookAnswers: string[];
    deeptutorUnits: string[];
  };
  trafficPriority: 'vip' | 'high' | 'standard';
  referralCode?: string;
}

/**
 * 4-Month Promotional Grace Period Policy
 * Subscription gating & point paywalls are kept optional/soft during the first 4 months of platform launch.
 * Enforcement is applied only after the 4-month promotional period expires, or when explicitly turned ON.
 */
export const PLATFORM_LAUNCH_DATE = new Date('2026-09-01T00:00:00Z');
export const PROMOTIONAL_GRACE_MONTHS = 4;
export const GRACE_PERIOD_EXPIRY = new Date(PLATFORM_LAUNCH_DATE.getTime() + PROMOTIONAL_GRACE_MONTHS * 30 * 24 * 60 * 60 * 1000);

export function isSubscriptionEnforced(): boolean {
  // Allow manual toggle via localStorage for testing / admin preview
  const manual = typeof localStorage !== 'undefined' ? localStorage.getItem('lms_subscription_enforced') : null;
  if (manual !== null) return manual === 'true';

  // Check dynamic Superadmin points policy if cached
  if (typeof localStorage !== 'undefined') {
    try {
      const cachedPolicyStr = localStorage.getItem('lms_admin_points_policy');
      if (cachedPolicyStr) {
        const policy = JSON.parse(cachedPolicyStr);
        // Emergency Ministerial Exam Pass grants free access to everyone
        if (policy.emergencyFreeAccess) return false;
        // Grace period toggle from superadmin controller
        if (policy.isGracePeriodEnabled === false) return true;
      }
    } catch {
      // ignore
    }
  }

  // Environment variable override if specified
  const env = (import.meta as any).env?.VITE_ENFORCE_SUBSCRIPTION;
  if (env === 'true') return true;
  if (env === 'false') return false;

  // By default, during the 4-month promotional period, enforcement is disabled
  return new Date() > GRACE_PERIOD_EXPIRY;
}

export function getGracePeriodStatus(): {
  isGracePeriod: boolean;
  remainingDays: number;
  expiryDate: Date;
} {
  const now = new Date();
  const diffMs = GRACE_PERIOD_EXPIRY.getTime() - now.getTime();
  const remainingDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  return {
    isGracePeriod: !isSubscriptionEnforced(),
    remainingDays,
    expiryDate: GRACE_PERIOD_EXPIRY
  };
}

export const subscriptionService = {
  /**
   * Fetch active subscription plans with multi-tier resilience:
   * 1. API Endpoint (/api/subscription-plans)
   * 2. Direct Supabase Query
   * 3. Local Superadmin Plans Cache (localStorage)
   * 4. Safe Default Bundled Plans (Senior Resilience)
   */
  async getPlans(): Promise<SubscriptionPlan[]> {
    try {
      const response = await fetch('/api/subscription-plans');
      if (response.ok && (response.headers.get('content-type') || '').includes('application/json')) {
        const json = await response.json();
        if (Array.isArray(json.plans) && json.plans.length > 0) return json.plans;
      }
    } catch (e) {
      console.warn('Could not fetch plans from API, checking supabase direct...', e);
    }

    // Direct supabase fallback
    try {
      const { data } = await supabase
        .from('subscription_plans')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (data && data.length > 0) return data as SubscriptionPlan[];
    } catch (e) {
      console.warn('Could not query supabase subscription_plans directly:', e);
    }

    // Local admin cache fallback
    if (typeof localStorage !== 'undefined') {
      try {
        const cached = localStorage.getItem('lms_admin_plans_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.filter((p: SubscriptionPlan) => p.is_active);
          }
        }
      } catch {
        // ignore
      }
    }

    // Hardened defaults for offline/disconnected environments
    return [
      {
        id: 'free',
        name_ar: 'الخطة الأساسية المجانية',
        name_en: 'Free Starter Plan',
        billing_cycle: 'free',
        price_yer: 0,
        price_usd: 0,
        badge_text: 'مجاناً للجميع 🎁',
        features: [
          'الكتب المدرسية والمحاكيات التفاعلية مجاناً',
          'الدرس 1 و 2 من كل وحدة متاح بدون شروط',
          'فتح الدروس اللاحقة بنقاط المذاكرة (25 نقطة)',
          'جلسة تجريبية للفصول الافتراضية والمتأهب',
          'وحدة تجريبية للمعلم الذكي DeepTutor',
          'إمكانية إهداء واستقبال النقاط من الزملاء'
        ],
        limits: {
          unlimited_lessons: false,
          free_lessons_per_unit: 2,
          lesson_unlock_cost: 25,
          classrooms_unlimited: false,
          classroom_ticket_cost: 100,
          almotahib_unlimited: false,
          almotahib_ticket_cost: 50,
          book_solutions_unlimited: false,
          book_solution_cost: 30,
          deeptutor_units_limit: 2,
          traffic_qos_priority: 'standard'
        },
        is_school_plan: false,
        is_active: true,
        sort_order: 1
      },
      {
        id: 'term_pass',
        name_ar: 'باقة الفصل الدراسي (ترم كامل)',
        name_en: 'Term Pass',
        billing_cycle: 'term',
        price_yer: 12000,
        price_usd: 12,
        badge_text: 'الأكثر اختياراً ⭐',
        features: [
          'فتح شامل لكافة دروس ووحدات الترم بدون نقاط',
          '10 تذاكر حضور فصول افتراضية تفاعلية',
          'وصول كامل لبنك أسئلة المتأهب لجميع المواد',
          'كشف الإجابات والشروحات النموذجية لكتب الوزارة',
          'المعلم الذكي DeepTutor لجميع وحدات الفصل',
          'مسار إنترنت ذو أولوية لتخفيف التقطيع'
        ],
        limits: {
          unlimited_lessons: true,
          free_lessons_per_unit: 999,
          lesson_unlock_cost: 0,
          classrooms_unlimited: false,
          classroom_ticket_cost: 0,
          almotahib_unlimited: true,
          almotahib_ticket_cost: 0,
          book_solutions_unlimited: true,
          book_solution_cost: 0,
          deeptutor_units_limit: 30,
          traffic_qos_priority: 'high'
        },
        is_school_plan: false,
        is_active: true,
        sort_order: 2
      },
      {
        id: 'annual_pro',
        name_ar: 'باقة التفوق السنوية VIP (عام كامل)',
        name_en: 'Annual VIP Pass',
        billing_cycle: 'annual',
        price_yer: 22000,
        price_usd: 22,
        badge_text: 'توفير 35% 🏷️',
        features: [
          'وصول غير محدود طوال العام الدراسي كاملاً',
          'فصول افتراضية مباشرة غير محدودة مع المعلمين',
          'أستاذ خصوصي ذكي DeepTutor بلا حدود 24/7',
          'حلول تفصيلية لكافة اختبارات الثانوية والأساسي',
          'شريحة أولويات إنترنت VIP لسرعات الاتصال الضعيفة',
          'شهادة إتمام معتمدة مع تقارير دورية لأولياء الأمور'
        ],
        limits: {
          unlimited_lessons: true,
          free_lessons_per_unit: 999,
          lesson_unlock_cost: 0,
          classrooms_unlimited: true,
          classroom_ticket_cost: 0,
          almotahib_unlimited: true,
          almotahib_ticket_cost: 0,
          book_solutions_unlimited: true,
          book_solution_cost: 0,
          deeptutor_units_limit: 999,
          traffic_qos_priority: 'vip'
        },
        is_school_plan: false,
        is_active: true,
        sort_order: 3
      }
    ];
  },

  /**
   * Fetch user entitlements, points balance, and unlocks
   */
  async getEntitlements(userId: string, tenantId?: string): Promise<UserEntitlements> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      if (token) {
        const res = await fetch(`/api/subscriptions/entitlements${tenantId ? `?tenantId=${tenantId}` : ''}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const json = await res.json();
          if (json.entitlements) return json.entitlements;
        }
      }
    } catch (e) {
      console.warn('API entitlements failed, querying supabase direct:', e);
    }

    // Direct fallback from Supabase
    const [subRes, statsRes, unlocksRes, profRes, tenantSubRes] = await Promise.all([
      supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('user_stats')
        .select('gems, total_xp')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('feature_point_unlocks')
        .select('feature_type, target_id')
        .eq('user_id', userId),
      supabase
        .from('profiles')
        .select('is_pioneer, pioneer_number, referral_code')
        .eq('id', userId)
        .maybeSingle(),
      tenantId ? supabase
        .from('tenant_subscriptions')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('status', 'active')
        .maybeSingle() : Promise.resolve({ data: null })
    ]);

    const activeSub = subRes.data;
    const isSchool = !!tenantSubRes?.data;
    const isPioneer = !!profRes?.data?.is_pioneer || activeSub?.plan_name === 'pioneer_annual';
    const isSubscribed = !!activeSub || isSchool || isPioneer;

    const unlockedLessons: string[] = [];
    const unlockedFeatures = {
      classrooms: [] as string[],
      almotahib: [] as string[],
      bookAnswers: [] as string[],
      deeptutorUnits: [] as string[]
    };

    (unlocksRes.data || []).forEach(u => {
      if (u.feature_type === 'lesson') unlockedLessons.push(u.target_id);
      else if (u.feature_type === 'classroom') unlockedFeatures.classrooms.push(u.target_id);
      else if (u.feature_type === 'almotahib') unlockedFeatures.almotahib.push(u.target_id);
      else if (u.feature_type === 'book_answers') unlockedFeatures.bookAnswers.push(u.target_id);
      else if (u.feature_type === 'deeptutor_unit') unlockedFeatures.deeptutorUnits.push(u.target_id);
    });

    let trafficPriority: 'vip' | 'high' | 'standard' = 'standard';
    if (activeSub?.plan_name?.includes('annual') || isSchool) trafficPriority = 'vip';
    else if (activeSub || isPioneer) trafficPriority = 'high';

    let referralCode = profRes?.data?.referral_code;
    
    // Auto-generate referral code if missing
    if (!referralCode && userId !== 'demo-current-user') {
      const uniqueCode = `YEMEN-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      try {
        await supabase.from('profiles').update({ referral_code: uniqueCode }).eq('id', userId);
        referralCode = uniqueCode;
      } catch (e) {
        console.warn('Failed to auto-generate referral code', e);
      }
    }

    return {
      userId,
      planId: activeSub?.plan_id || (isPioneer ? 'pioneer_annual' : (isSchool ? 'school_standard' : 'free')),
      planName: activeSub?.plan_name || (isPioneer ? 'منحة الرواد الأوائل' : (isSchool ? 'باقة مدرستك' : 'الخطة الأساسية')),
      planBadge: isPioneer ? '🌟 رائد المنصة' : (isSchool ? '🏫 طالب مدرسة معتمدة' : (isSubscribed ? '👑 مشترك مميز' : undefined)),
      isSubscribed,
      isPioneer,
      pioneerNumber: profRes?.data?.pioneer_number || undefined,
      isSchoolSubscriber: isSchool,
      endDate: activeSub?.end_date || null,
      gemsBalance: statsRes.data?.gems || 0,
      unlockedLessons,
      unlockedFeatures,
      trafficPriority,
      referralCode: referralCode || undefined
    };
  },

  /**
   * Unlock a lesson or feature using study points (Gems)
   */
  async redeemFeatureWithPoints(
    featureType: 'lesson' | 'classroom' | 'almotahib' | 'book_answers' | 'deeptutor_unit',
    targetId: string,
    cost: number
  ): Promise<{ success: boolean; remainingGems?: number; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return { success: false, error: 'يجب تسجيل الدخول أولاً' };

      const res = await fetch('/api/gamification/redeem-feature', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ featureType, targetId, cost })
      });

      const json = await res.json();
      return json;
    } catch (e: any) {
      return { success: false, error: e.message || 'فشل استبدال النقاط' };
    }
  },

  /**
   * Award points for educational activities (quizzes, simulations, lessons, contributions)
   */
  async awardPoints(
    points: number,
    activityType: string,
    title?: string,
    activityId?: string
  ): Promise<{ success: boolean; awardedPoints?: number; newBalance?: number; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        // Local resilient fallback for guest/offline exploration
        const currentLocal = parseInt(localStorage.getItem('lms_gems_cache') || '150', 10);
        const newLocal = currentLocal + points;
        localStorage.setItem('lms_gems_cache', String(newLocal));
        window.dispatchEvent(new CustomEvent('lms_points_updated', { detail: { newBalance: newLocal, awarded: points } }));
        return { success: true, awardedPoints: points, newBalance: newLocal };
      }

      const res = await fetch('/api/points/award', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ points, activityType, title, activityId })
      });

      const json = await res.json();
      if (json.success && typeof json.newBalance === 'number') {
        localStorage.setItem('lms_gems_cache', String(json.newBalance));
        window.dispatchEvent(new CustomEvent('lms_points_updated', { detail: { newBalance: json.newBalance, awarded: points } }));
      }
      return json;
    } catch (e: any) {
      console.warn('Network award points failed, applying resilient local cache:', e);
      const currentLocal = parseInt(localStorage.getItem('lms_gems_cache') || '150', 10);
      const newLocal = currentLocal + points;
      localStorage.setItem('lms_gems_cache', String(newLocal));
      window.dispatchEvent(new CustomEvent('lms_points_updated', { detail: { newBalance: newLocal, awarded: points } }));
      return { success: true, awardedPoints: points, newBalance: newLocal };
    }
  },

  /**
   * Gift points directly to a classmate or friend
   */
  async giftPoints(
    recipientId: string,
    amount: number,
    note?: string
  ): Promise<{ success: boolean; remainingGems?: number; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return { success: false, error: 'يجب تسجيل الدخول أولاً' };

      const res = await fetch('/api/points/gift', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ recipientId, amount, note })
      });

      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'فشل إهداء النقاط' };
    }
  },

  /**
   * Generate an exportable point voucher code for sharing or selling
   */
  async exportPointVoucher(
    amount: number
  ): Promise<{ success: boolean; code?: string; remainingGems?: number; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return { success: false, error: 'يجب تسجيل الدخول أولاً' };

      const res = await fetch('/api/points/export-voucher', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ amount })
      });

      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'فشل توليد كود النقاط' };
    }
  },

  /**
   * Redeem a point voucher code
   */
  async redeemPointVoucher(
    code: string
  ): Promise<{ success: boolean; amount?: number; newBalance?: number; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return { success: false, error: 'يجب تسجيل الدخول أولاً' };

      const res = await fetch('/api/points/redeem-voucher', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ code })
      });

      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'فشل شحن كود النقاط' };
    }
  },

  /**
   * Redeem a subscription voucher card (e.g. from bookstore or school)
   */
  async redeemSubscriptionVoucher(
    code: string,
    tenantId?: string
  ): Promise<{ success: boolean; planName?: string; expiresAt?: string; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return { success: false, error: 'يجب تسجيل الدخول أولاً' };

      const res = await fetch('/api/subscriptions/redeem-voucher', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ code, tenantId })
      });

      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'فشل تفعيل كود الاشتراك' };
    }
  },

  /**
   * Generate an encrypted public shareable link for a lesson with time restriction
   */
  async createPublicSharedLesson(
    lessonId: string,
    unitCode?: string,
    courseSlug?: string,
    durationHours: number = 24
  ): Promise<{ success: boolean; shareUrl?: string; token?: string; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const res = await fetch('/api/public/share/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ lessonId, unitCode, courseSlug, durationHours })
      });

      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'فشل إنشاء الرابط المشفر' };
    }
  },

  /**
   * Resolve an encrypted public share token
   */
  async resolvePublicShareToken(token: string): Promise<any> {
    try {
      const res = await fetch(`/api/public/share/resolve/${token}`);
      return await res.json();
    } catch (e: any) {
      return { valid: false, error: e.message };
    }
  },

  /**
   * Parent rewards child with points
   */
  async parentRewardChild(
    studentId: string,
    points: number,
    message?: string
  ): Promise<{ success: boolean; remainingGems?: number; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return { success: false, error: 'يجب تسجيل الدخول أولاً' };

      const res = await fetch('/api/parent/reward-child', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ studentId, points, message })
      });

      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'فشل مكافأة الابن' };
    }
  },

  /**
   * Format WhatsApp Share link
   */
  buildWhatsAppShareLink(phone: string, text: string): string {
    const cleanPhone = phone.replace(/[^\d]/g, '');
    const encodedText = encodeURIComponent(text);
    if (cleanPhone) {
      return `https://wa.me/${cleanPhone}?text=${encodedText}`;
    }
    return `https://api.whatsapp.com/send?text=${encodedText}`;
  }
};
