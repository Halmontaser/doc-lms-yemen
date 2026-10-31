import { supabase } from '../lib/supabase';
import { SubscriptionPlan, PLATFORM_LAUNCH_DATE } from './subscriptionService';

export interface PointsPolicy {
  // Grace period and emergency access
  isGracePeriodEnabled: boolean;
  gracePeriodMonths: number;
  emergencyFreeAccess: boolean;

  // Earning points matrix (💎)
  lessonCompletionReward: number;
  quizMasteryReward: number;      // score >= 80%
  socialResourceReward: number;   // shared material on social wall
  referralRewardInviter: number;  // +100
  referralRewardInvitee: number;  // +100
  streak7DayBonus: number;        // +150
  dailyLoginReward: number;       // +5
  initialWelcomeGems: number;     // for newly registered students

  // Default spending rates (💎)
  defaultLessonUnlockCost: number;
  defaultClassroomTicketCost: number;
  defaultAlmotahibTicketCost: number;
  defaultBookSolutionCost: number;
  defaultDeeptutorUnitCost: number;

  // Voucher settings
  voucherCodePrefix: string;
  voucherValidityDays: number;
  maxDailyGiftAmount: number;
}

export const DEFAULT_POINTS_POLICY: PointsPolicy = {
  isGracePeriodEnabled: true,
  gracePeriodMonths: 4,
  emergencyFreeAccess: false,

  lessonCompletionReward: 15,
  quizMasteryReward: 40,
  socialResourceReward: 20,
  referralRewardInviter: 100,
  referralRewardInvitee: 100,
  streak7DayBonus: 150,
  dailyLoginReward: 10,
  initialWelcomeGems: 150,

  defaultLessonUnlockCost: 25,
  defaultClassroomTicketCost: 100,
  defaultAlmotahibTicketCost: 50,
  defaultBookSolutionCost: 30,
  defaultDeeptutorUnitCost: 40,

  voucherCodePrefix: 'GIFT-YEM',
  voucherValidityDays: 180,
  maxDailyGiftAmount: 1000
};

export const DEFAULT_ADMIN_PLANS: SubscriptionPlan[] = [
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
  },
  {
    id: 'school_license',
    name_ar: 'ترخيص المدرسة المعتمدة',
    name_en: 'Accredited School License',
    billing_cycle: 'annual',
    price_yer: 8000,
    price_usd: 8,
    badge_text: 'اشتراك مؤسسي 🏫',
    features: [
      'تفعيل جماعي لجميع طلاب ومعلمي المدرسة',
      'لوحة متابعة وتحليلات متقدمة لمدير المدرسة والمعلمين',
      'فصول افتراضية واختبارات خاصة باسم المدرسة',
      'وصول كامل للمناهج والحلول الوزارية',
      'ربط تقارير الطلاب بأرقام هواتف أولياء الأمور عبر واتساب'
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
      deeptutor_units_limit: 100,
      traffic_qos_priority: 'vip'
    },
    is_school_plan: true,
    is_active: true,
    sort_order: 4
  }
];

export const PLAN_PRESETS: { title: string; desc: string; plan: Partial<SubscriptionPlan> }[] = [
  {
    title: 'باقة الترم القياسية',
    desc: 'خطة فصلية مناسبة لطلاب المراحل الانتقالية مع وصول مفتوح للدروس',
    plan: {
      id: 'term_standard',
      name_ar: 'باقة الفصل الدراسي القياسية',
      name_en: 'Standard Term Pass',
      billing_cycle: 'term',
      price_yer: 10000,
      price_usd: 10,
      badge_text: 'فصلي ⭐',
      features: [
        'فتح شامل لدروس ووحدات الترم',
        'حلول كتب الوزارة المعتمدة',
        '5 تذاكر فصول افتراضية'
      ],
      limits: {
        unlimited_lessons: true,
        free_lessons_per_unit: 999,
        lesson_unlock_cost: 0,
        classrooms_unlimited: false,
        classroom_ticket_cost: 50,
        traffic_qos_priority: 'high'
      },
      is_active: true
    }
  },
  {
    title: 'باقة توفير البيانات الريفية 2G',
    desc: 'مخصصة للطلاب في المناطق الريفية والشبكات البطيئة (صوت وملخصات فقط)',
    plan: {
      id: 'low_data_2g_saver',
      name_ar: 'باقة التوفير الريفية (2G خفيف)',
      name_en: 'Rural Low-Data 2G Pass',
      billing_cycle: 'term',
      price_yer: 5000,
      price_usd: 5,
      badge_text: 'توفير 95% بيانات 📶',
      features: [
        'دروس نصية وصوتية خفيفة بدون استهلاك باقات البيانات',
        'غرف الراديو الصوتي Opus فائقة الخفة',
        'توفير ملخصات وأسئلة بدون وسائط ثقيلة'
      ],
      limits: {
        unlimited_lessons: true,
        traffic_qos_priority: 'vip',
        classrooms_unlimited: false,
        classroom_ticket_cost: 0
      },
      is_active: true
    }
  },
  {
    title: 'باقة أسبوع الامتحانات الوزارية',
    desc: 'اشتراك مكثف لمدة أسبوعين يركز على نماذج الاختبارات الوزارية',
    plan: {
      id: 'ministerial_exam_sprint',
      name_ar: 'باقة مراجعة الامتحانات الوزارية',
      name_en: 'Ministerial Exams Sprint',
      billing_cycle: 'term',
      price_yer: 4000,
      price_usd: 4,
      badge_text: 'سبرنت وزاري 🎯',
      features: [
        'وصول فوري لكافة نماذج الامتحانات الوزارية المؤتمتة',
        'كشف حلول وشروحات أسئلة السنوات السابقة',
        'بنك اختبارات المتأهب التفاعلي'
      ],
      limits: {
        almotahib_unlimited: true,
        book_solutions_unlimited: true,
        unlimited_lessons: true
      },
      is_active: true
    }
  }
];

export class SubscriptionAdminService {
  private static STORAGE_KEY_PLANS = 'lms_admin_plans_cache';
  private static STORAGE_KEY_POLICY = 'lms_points_policy_cache';

  /**
   * Validate plan before saving
   */
  static validatePlan(plan: Partial<SubscriptionPlan>): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!plan.id || !plan.id.trim()) {
      errors.push('معرّف الخطة (ID) مطلوب.');
    } else if (!/^[a-z0-9_-]+$/i.test(plan.id)) {
      errors.push('معرّف الخطة يجب أن يحتوي على أحرف إنجليزية وأرقام وشرطات فقط.');
    }

    if (!plan.name_ar || !plan.name_ar.trim()) {
      errors.push('اسم الخطة باللغة العربية مطلوب.');
    }

    if (plan.price_yer !== undefined && plan.price_yer < 0) {
      errors.push('السعر بالريال اليمني لا يمكن أن يكون سالباً.');
    }

    if (plan.price_usd !== undefined && plan.price_usd < 0) {
      errors.push('السعر بالدولار لا يمكن أن يكون سالباً.');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  private static getStorage(): Storage | null {
    if (typeof localStorage !== 'undefined') return localStorage;
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    return null;
  }

  private static resolveApiUrl(path: string): string | null {
    if (typeof window !== 'undefined' && window.location && window.location.origin) {
      return `${window.location.origin}${path}`;
    }
    return null;
  }

  private static async safeParseJson(res: Response): Promise<any> {
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    try {
      return await res.json();
    } catch {
      return null;
    }
  }

  /**
   * Fetch all subscription plans (active and inactive) for administration
   */
  static async getAdminPlans(): Promise<SubscriptionPlan[]> {
    // 1. Try backend API if origin is available
    const apiUrl = this.resolveApiUrl('/api/admin/subscription-plans');
    if (apiUrl) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        const res = await fetch(apiUrl, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        const json = await this.safeParseJson(res);
        if (json?.plans && Array.isArray(json.plans) && json.plans.length > 0) {
          this.cachePlans(json.plans);
          return json.plans;
        }
      } catch (err) {
        console.warn('[SubscriptionAdmin] API call failed, falling back:', err);
      }
    }

    // 2. Direct Supabase query
    try {
      const { data, error } = await supabase
        .from('subscription_plans')
        .select('*')
        .order('sort_order', { ascending: true });

      if (!error && data && data.length > 0) {
        const local = this.getCachedPlans();
        const mergedMap = new Map<string, SubscriptionPlan>();
        data.forEach((p: any) => mergedMap.set(p.id, p));
        local.forEach((p: any) => mergedMap.set(p.id, p));
        const combined = Array.from(mergedMap.values());
        this.cachePlans(combined);
        return combined;
      }
    } catch (dbErr) {
      console.warn('[SubscriptionAdmin] Supabase direct query failed:', dbErr);
    }

    // 3. LocalStorage or default presets
    return this.getCachedPlans();
  }

  /**
   * Save or update a subscription plan
   */
  static async savePlan(plan: SubscriptionPlan): Promise<{ success: boolean; plan?: SubscriptionPlan; error?: string }> {
    const validation = this.validatePlan(plan);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(' | ') };
    }

    const payload: SubscriptionPlan = {
      ...plan,
      features: Array.isArray(plan.features) ? plan.features : [],
      limits: plan.limits || {},
      is_active: plan.is_active !== undefined ? plan.is_active : true,
      sort_order: plan.sort_order !== undefined ? plan.sort_order : 10
    };

    // 1. Try Backend API if origin is available
    const apiUrl = this.resolveApiUrl('/api/admin/subscription-plans');
    if (apiUrl) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify(payload)
        });

        const json = await this.safeParseJson(res);
        if (json?.success && json?.plan) {
          this.updateLocalPlan(json.plan);
          return { success: true, plan: json.plan };
        }
      } catch (e) {
        console.warn('[SubscriptionAdmin] Backend API save failed, trying Supabase direct:', e);
      }
    }

    // 2. Try Supabase direct upsert
    try {
      const { data, error } = await supabase
        .from('subscription_plans')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .single();

      if (!error && data) {
        this.updateLocalPlan(data);
        return { success: true, plan: data as SubscriptionPlan };
      }
    } catch (dbErr) {
      console.warn('[SubscriptionAdmin] Supabase upsert error:', dbErr);
    }

    // 3. Fallback to resilient local state
    this.updateLocalPlan(payload);
    return { success: true, plan: payload };
  }

  /**
   * Delete or deactivate plan
   */
  static async deletePlan(planId: string, hardDelete: boolean = false): Promise<{ success: boolean; error?: string }> {
    const apiUrl = this.resolveApiUrl(`/api/admin/subscription-plans/${planId}?hard=${hardDelete}`);
    if (apiUrl) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        const res = await fetch(apiUrl, {
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });

        if (res.ok) {
          this.removeLocalPlan(planId);
          return { success: true };
        }
      } catch (e) {
        console.warn('[SubscriptionAdmin] API delete failed:', e);
      }
    }

    // Direct Supabase
    try {
      if (hardDelete) {
        await supabase.from('subscription_plans').delete().eq('id', planId);
      } else {
        await supabase.from('subscription_plans').update({ is_active: false }).eq('id', planId);
      }
    } catch (dbErr) {
      // Local fallback
    }

    this.removeLocalPlan(planId);
    return { success: true };
  }

  /**
   * Get points economy policy
   */
  static async getPointsPolicy(): Promise<PointsPolicy> {
    const apiUrl = this.resolveApiUrl('/api/admin/points-policy');
    if (apiUrl) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        const res = await fetch(apiUrl, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        const json = await this.safeParseJson(res);
        if (json?.policy) {
          this.cachePolicy(json.policy);
          return json.policy;
        }
      } catch (err) {
        // fallback
      }
    }

    return this.getCachedPolicy();
  }

  /**
   * Update points economy policy
   */
  static async updatePointsPolicy(policy: Partial<PointsPolicy>): Promise<{ success: boolean; policy: PointsPolicy }> {
    const current = await this.getPointsPolicy();
    const merged: PointsPolicy = { ...current, ...policy };

    const apiUrl = this.resolveApiUrl('/api/admin/points-policy');
    if (apiUrl) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify(merged)
        });
        const json = await this.safeParseJson(res);
        if (json?.policy) {
          this.cachePolicy(json.policy);
          return { success: true, policy: json.policy };
        }
      } catch (e) {
        console.warn('[SubscriptionAdmin] API policy update failed:', e);
      }
    }

    this.cachePolicy(merged);
    return { success: true, policy: merged };
  }

  // --- Local Cache Helpers ---

  private static cachePlans(plans: SubscriptionPlan[]): void {
    const storage = this.getStorage();
    if (storage) {
      storage.setItem(this.STORAGE_KEY_PLANS, JSON.stringify(plans));
      if (typeof window !== 'undefined' && window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('lms_plans_updated', { detail: { plans } }));
      }
    }
  }

  private static getCachedPlans(): SubscriptionPlan[] {
    const storage = this.getStorage();
    if (storage) {
      const saved = storage.getItem(this.STORAGE_KEY_PLANS);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          // ignore
        }
      }
    }
    return DEFAULT_ADMIN_PLANS;
  }

  private static updateLocalPlan(plan: SubscriptionPlan): void {
    const current = this.getCachedPlans();
    const idx = current.findIndex(p => p.id === plan.id);
    let updated: SubscriptionPlan[];
    if (idx >= 0) {
      updated = [...current];
      updated[idx] = plan;
    } else {
      updated = [...current, plan];
    }
    this.cachePlans(updated);
  }

  private static removeLocalPlan(planId: string): void {
    const current = this.getCachedPlans();
    const updated = current.filter(p => p.id !== planId);
    this.cachePlans(updated);
  }

  private static cachePolicy(policy: PointsPolicy): void {
    const storage = this.getStorage();
    if (storage) {
      storage.setItem(this.STORAGE_KEY_POLICY, JSON.stringify(policy));
      // Also synchronize with lms_admin_points_policy for isSubscriptionEnforced() in subscriptionService
      storage.setItem('lms_admin_points_policy', JSON.stringify(policy));
      if (typeof window !== 'undefined' && window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('lms_points_policy_updated', { detail: { policy } }));
      }
    }
  }

  private static getCachedPolicy(): PointsPolicy {
    const storage = this.getStorage();
    if (storage) {
      const saved = storage.getItem(this.STORAGE_KEY_POLICY);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          // ignore
        }
      }
    }
    return DEFAULT_POINTS_POLICY;
  }
}
