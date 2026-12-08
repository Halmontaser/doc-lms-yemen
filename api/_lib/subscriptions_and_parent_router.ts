import crypto from 'crypto';
import { buildStudySummaryFromRows } from './student_tracking_router';

// Helper encryption for public shareable links
const ENCRYPTION_SECRET = process.env.SHARE_ENCRYPTION_SECRET || (() => {
  if (process.env.NODE_ENV === 'production') {
    console.warn('[SECURITY WARNING] SHARE_ENCRYPTION_SECRET is not set. Using secure runtime key.');
  }
  return 'lms_yemen_share_key_' + crypto.randomBytes(16).toString('hex');
})();
const ALGORITHM = 'aes-256-gcm';

function encryptShareToken(payload: object): string {
  const iv = crypto.randomBytes(12);
  const key = crypto.createHash('sha256').update(ENCRYPTION_SECRET).digest();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(JSON.stringify(payload), 'utf8', 'base64url');
  encrypted += cipher.final('base64url');
  const tag = cipher.getAuthTag().toString('base64url');
  
  // Format: iv.encrypted.tag
  return `${iv.toString('base64url')}.${encrypted}.${tag}`;
}

function decryptShareToken(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    
    const [ivB64, encrypted, tagB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const key = crypto.createHash('sha256').update(ENCRYPTION_SECRET).digest();
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encrypted, 'base64url', 'utf8');
    decrypted += decipher.final('utf8');
    return JSON.parse(decrypted);
  } catch (err) {
    return null;
  }
}

const DEFAULT_PRESET_PLANS = [
  {
    id: 'free_tier',
    name_ar: 'الباقة المجانية الاستكشافية',
    name_en: 'Free Explorer',
    billing_cycle: 'term',
    price_yer: 0,
    price_usd: 0,
    badge_text: 'مجانية بالكامل',
    features: [
      'فتح أول درسين من كل وحدة دراسية مجاناً',
      'كسب الجواهر والنقاط عبر إنجاز الدروس',
      'حضور الفصول الافتراضية عبر تذاكر النقاط',
      '10 أسئلة يومياً في بنك أسئلة المتأهب',
      'وحدتان مجانيتان مع المعلم الذكي DeepTutor'
    ],
    limits: {
      unlimited_lessons: false,
      free_lessons_per_unit: 2,
      lesson_unlock_cost: 40,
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

export function registerSubscriptionAndParentRoutes(
  app: any,
  getSupabaseAdmin: () => any,
  authenticateUser: any,
  options: { onFeatureRedeemed?: (userId: string) => void } = {}
) {
  const admin = () => getSupabaseAdmin();

  const requireSuperAdmin = async (req: any, res: any, next: any) => {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    try {
      const userRole = req.user?.role || req.user?.user_metadata?.role;
      if (userRole === 'super_admin') return next();
      
      const adminClient = admin();
      if (!adminClient) return res.status(403).json({ error: 'Super Admin privileges required' });
      
      const { data: profile } = await adminClient.from('profiles').select('role').eq('id', userId).maybeSingle();
      if (profile?.role === 'super_admin') return next();
      
      const { data: membership } = await adminClient
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'super_admin')
        .maybeSingle();
      if (membership) return next();

      return res.status(403).json({ error: 'Super Admin privileges required' });
    } catch {
      return res.status(403).json({ error: 'Super Admin privileges required' });
    }
  };

  const voucherRedemptionAttempts = new Map<string, { count: number; resetAt: number }>();
  const voucherRateLimiter = (req: any, res: any, next: any) => {
    const key = req.user?.id || req.ip || 'anon';
    const now = Date.now();
    const entry = voucherRedemptionAttempts.get(key);
    if (!entry || now > entry.resetAt) {
      voucherRedemptionAttempts.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (entry.count >= 5) {
      return res.status(429).json({ error: 'Too many voucher redemption attempts. Please wait 1 minute.' });
    }
    entry.count++;
    next();
  };

  const voucherPreviewAttempts = new Map<string, { count: number; resetAt: number }>();
  const previewRateLimiter = (req: any, res: any, next: any) => {
    const key = req.user?.id || req.ip || req.headers['x-forwarded-for'] || 'anon';
    const now = Date.now();
    const entry = voucherPreviewAttempts.get(key);
    if (!entry || now > entry.resetAt) {
      voucherPreviewAttempts.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (entry.count >= 25) {
      return res.status(429).json({ error: 'Too many preview attempts. Please wait 1 minute.' });
    }
    entry.count++;
    next();
  };

  // ── 1. GET /api/subscription-plans ──
  app.get('/api/subscription-plans', async (req: any, res: any) => {
    try {
      const { data, error } = await admin()
        .from('subscription_plans')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error || !data || data.length === 0) {
        if (error) console.warn('[SubscriptionPlans] Using resilient preset plans:', error.message);
        return res.json({ success: true, plans: DEFAULT_PRESET_PLANS });
      }
      res.json({ success: true, plans: data });
    } catch (e: any) {
      res.json({ success: true, plans: DEFAULT_PRESET_PLANS });
    }
  });

  // ── 2. GET /api/pioneer-status ──
  app.get('/api/pioneer-status', async (req: any, res: any) => {
    try {
      // Total registered users
      const { count, error } = await admin()
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      const totalRegistered = count || 0;
      const maxPioneers = 5000;
      const totalPioneers = Math.min(totalRegistered, maxPioneers);
      const remainingSeats = Math.max(0, maxPioneers - totalRegistered);

      res.json({
        success: true,
        totalRegistered,
        totalPioneers,
        maxPioneers,
        remainingSeats,
        isAvailable: remainingSeats > 0
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 3. GET /api/subscriptions/entitlements ──
  app.get('/api/subscriptions/entitlements', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const tenantId = req.query.tenantId;

    try {
      const [subRes, statsRes, unlocksRes, profRes, tenantSubRes] = await Promise.all([
        admin()
          .from('subscriptions')
          .select('*')
          .eq('user_id', userId)
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        admin()
          .from('user_stats')
          .select('gems, total_xp, current_streak')
          .eq('user_id', userId)
          .maybeSingle(),
        admin()
          .from('feature_point_unlocks')
          .select('feature_type, target_id')
          .eq('user_id', userId),
        admin()
          .from('profiles')
          .select('is_pioneer, pioneer_number, referral_code, full_name')
          .eq('id', userId)
          .maybeSingle(),
        tenantId ? (() => {
          let tq = admin()
            .from('tenant_subscriptions')
            .select('*, tenants(name)')
            .eq('tenant_id', tenantId)
            .eq('status', 'active');
          if (typeof tq.order === 'function') tq = tq.order('created_at', { ascending: false });
          if (typeof tq.limit === 'function') tq = tq.limit(1);
          return tq.maybeSingle();
        })() : Promise.resolve({ data: null })
      ]);

      const activeSub = subRes.data;
      const isSchool = !!tenantSubRes?.data;
      const isPioneer = !!profRes.data?.is_pioneer || activeSub?.plan_name?.includes('pioneer');
      const isSubscribed = !!activeSub || isSchool || isPioneer;

      const unlockedLessons: string[] = [];
      const unlockedFeatures = {
        classrooms: [] as string[],
        almotahib: [] as string[],
        bookAnswers: [] as string[],
        deeptutorUnits: [] as string[]
      };

      (unlocksRes.data || []).forEach((u: any) => {
        if (u.feature_type === 'lesson') unlockedLessons.push(u.target_id);
        else if (u.feature_type === 'classroom') unlockedFeatures.classrooms.push(u.target_id);
        else if (u.feature_type === 'almotahib') unlockedFeatures.almotahib.push(u.target_id);
        else if (u.feature_type === 'book_answers') unlockedFeatures.bookAnswers.push(u.target_id);
        else if (u.feature_type === 'deeptutor_unit') unlockedFeatures.deeptutorUnits.push(u.target_id);
      });

      let trafficPriority: 'vip' | 'high' | 'standard' = 'standard';
      if (activeSub?.plan_name?.includes('annual') || isSchool) trafficPriority = 'vip';
      else if (activeSub || isPioneer) trafficPriority = 'high';

      const entitlements = {
        userId,
        planId: activeSub?.plan_id || (isPioneer ? 'pioneer_annual' : (isSchool ? (tenantSubRes?.data?.plan_id || 'school_standard') : 'free')),
        planName: activeSub?.plan_name || (isPioneer ? 'منحة الرواد الأوائل (5000 مستخدم)' : (isSchool ? 'باقة مدرستك المعتمدة' : 'الخطة الأساسية')),
        planBadge: isPioneer ? '🌟 رائد المنصة' : (isSchool ? '🏫 طالب مدرسة معتمدة' : (isSubscribed ? '👑 مشترك مميز' : undefined)),
        isSubscribed,
        isPioneer,
        pioneerNumber: profRes.data?.pioneer_number,
        isSchoolSubscriber: isSchool,
        schoolName: tenantSubRes?.data?.tenants?.name,
        endDate: activeSub?.end_date || null,
        gemsBalance: statsRes.data?.gems || 0,
        currentStreak: statsRes.data?.current_streak || 0,
        unlockedLessons,
        unlockedFeatures,
        trafficPriority,
        referralCode: profRes.data?.referral_code
      };

      res.setHeader('X-User-Subscription-Tier', trafficPriority);
      res.json({ success: true, entitlements });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 4. POST /api/gamification/redeem-feature ──
  app.post('/api/gamification/redeem-feature', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const { featureType, targetId, cost } = req.body;

    let effectiveCost = Number(cost) || 0;
    if (!featureType || !targetId || effectiveCost <= 0) {
      return res.status(400).json({ error: 'بيانات غير مكتملة لفتح الميزة' });
    }

    const featureMapByType: Record<string, string> = {
      deeptutor_unit: 'deeptutor',
      classroom: 'classroom',
      almotahib: 'almotahib',
      book_answers: 'book-solutions',
    };
    const mappedFeatureId = featureMapByType[String(featureType)];

    try {
      if (mappedFeatureId && typeof admin()?.from === 'function') {
        try {
          const { data: featRow } = await admin()
            .from('platform_features')
            .select('unlock_cost_gems')
            .eq('id', mappedFeatureId)
            .maybeSingle();
          const serverCost = Number(featRow?.unlock_cost_gems);
          if (Number.isFinite(serverCost) && serverCost > 0) {
            effectiveCost = serverCost;
          }
        } catch {
          // Preserve passed cost if platform_features table unavailable
        }
      }

      // 1. Try DB atomic function
      const { data: rpcResult, error: rpcErr } = await admin().rpc('redeem_feature_with_points', {
        p_user_id: userId,
        p_feature_type: featureType,
        p_target_id: String(targetId),
        p_cost: Math.floor(effectiveCost)
      });

      if (!rpcErr && rpcResult) {
        if (!rpcResult.success) {
          return res.status(400).json({ error: rpcResult.error || 'رصيد نقاطك غير كافٍ' });
        }
        options?.onFeatureRedeemed?.(userId);
        return res.json({ success: true, remainingGems: rpcResult.remaining_gems });
      }

      // 2. Direct fallback
      const { data: userStats } = await admin().from('user_stats').select('gems').eq('user_id', userId).single();
      const currentGems = userStats?.gems || 0;
      if (currentGems < effectiveCost) {
        return res.status(400).json({ error: 'رصيد نقاطك وجواهرك غير كافٍ' });
      }

      const newGems = currentGems - effectiveCost;
      await admin().from('user_stats').update({ gems: newGems }).eq('user_id', userId);
      await admin().from('feature_point_unlocks').upsert({
        user_id: userId,
        feature_type: featureType,
        target_id: String(targetId),
        points_spent: effectiveCost
      }, { onConflict: 'user_id,feature_type,target_id' });

      options?.onFeatureRedeemed?.(userId);
      res.json({ success: true, remainingGems: newGems });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 5. POST /api/points/gift ──
  app.post('/api/points/gift', authenticateUser, async (req: any, res: any) => {
    const senderId = req.user.id;
    const { recipientId, amount, note } = req.body;

    if (!recipientId || !amount || amount <= 0) {
      return res.status(400).json({ error: 'المعلومات غير مكتملة' });
    }

    try {
      const { data: rpcData, error: rpcErr } = await admin().rpc('gift_points_atomic', {
        p_sender_id: senderId,
        p_recipient_id: recipientId,
        p_amount: parseInt(amount, 10),
        p_note: note || ''
      });

      if (!rpcErr && rpcData) {
        if (!rpcData.success) return res.status(400).json({ error: rpcData.error });
        return res.json({ success: true, remainingGems: rpcData.remaining_gems });
      }

      // Fallback
      const { data: senderStats } = await admin().from('user_stats').select('gems').eq('user_id', senderId).single();
      if ((senderStats?.gems || 0) < amount) {
        return res.status(400).json({ error: 'رصيدك غير كافٍ لإتمام الإهداء' });
      }

      await admin().from('user_stats').update({ gems: senderStats.gems - amount }).eq('user_id', senderId);
      const { data: recipStats } = await admin().from('user_stats').select('gems').eq('user_id', recipientId).maybeSingle();
      if (recipStats) {
        await admin().from('user_stats').update({ gems: recipStats.gems + amount }).eq('user_id', recipientId);
      } else {
        await admin().from('user_stats').insert({ user_id: recipientId, gems: amount, total_xp: 0 });
      }

      await admin().from('point_transfers').insert({
        sender_id: senderId,
        recipient_id: recipientId,
        amount,
        transfer_type: 'direct_gift',
        note: note || ''
      });

      res.json({ success: true, remainingGems: senderStats.gems - amount });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 6. POST /api/points/export-voucher ──
  app.post('/api/points/export-voucher', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const { amount } = req.body;

    if (!amount || amount <= 0) return res.status(400).json({ error: 'المبلغ غير صالح' });

    try {
      const code = `GIFT-YEM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const { data: rpcData, error: rpcErr } = await admin().rpc('export_point_voucher_atomic', {
        p_user_id: userId,
        p_amount: parseInt(amount, 10),
        p_code: code
      });

      if (!rpcErr && rpcData) {
        if (!rpcData.success) return res.status(400).json({ error: rpcData.error });
        return res.json({ success: true, code, remainingGems: rpcData.remaining_gems });
      }

      // Fallback
      const { data: userStats } = await admin().from('user_stats').select('gems').eq('user_id', userId).single();
      if ((userStats?.gems || 0) < amount) {
        return res.status(400).json({ error: 'رصيد نقاطك غير كافٍ' });
      }

      await admin().from('user_stats').update({ gems: userStats.gems - amount }).eq('user_id', userId);
      await admin().from('point_vouchers').insert({
        code,
        creator_id: userId,
        amount
      });

      res.json({ success: true, code, remainingGems: userStats.gems - amount });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 7. POST /api/points/redeem-voucher ──
  app.post('/api/points/redeem-voucher', authenticateUser, voucherRateLimiter, async (req: any, res: any) => {
    const userId = req.user.id;
    const { code } = req.body;

    if (!code) return res.status(400).json({ error: 'كود النقاط مطلوب' });

    try {
      const cleanCode = code.trim().toUpperCase();
      const { data: rpcData, error: rpcErr } = await admin().rpc('redeem_point_voucher_atomic', {
        p_user_id: userId,
        p_code: cleanCode
      });

      if (!rpcErr && rpcData) {
        if (!rpcData.success) return res.status(400).json({ error: rpcData.error });
        return res.json({ success: true, amount: rpcData.amount, newBalance: rpcData.new_balance });
      }

      // Fallback: Atomic claim preventing double-redemption race condition
      const { data: updatedVoucher, error: vUpdateErr } = await admin()
        .from('point_vouchers')
        .update({
          is_redeemed: true,
          redeemed_by: userId,
          redeemed_at: new Date().toISOString()
        })
        .eq('code', cleanCode)
        .eq('is_redeemed', false)
        .select()
        .maybeSingle();

      if (vUpdateErr || !updatedVoucher) {
        const { data: existing } = await admin().from('point_vouchers').select('is_redeemed').eq('code', cleanCode).maybeSingle();
        if (existing?.is_redeemed) return res.status(400).json({ error: 'تم استخدام هذا الكود مسبقاً' });
        return res.status(404).json({ error: 'كود النقاط غير صحيح' });
      }

      const { data: userStats } = await admin().from('user_stats').select('gems').eq('user_id', userId).maybeSingle();
      const newBalance = (userStats?.gems || 0) + updatedVoucher.amount;
      await admin().from('user_stats').upsert({ user_id: userId, gems: newBalance, total_xp: 0 });

      res.json({ success: true, amount: updatedVoucher.amount, newBalance });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 7.5. POST /api/points/award ──
  app.post('/api/points/award', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const { points, activityType, title, activityId } = req.body;

    const awardedPoints = parseInt(points, 10);
    if (isNaN(awardedPoints) || awardedPoints <= 0 || awardedPoints > 200) {
      return res.status(400).json({ error: 'عدد النقاط غير صالح' });
    }

    // Daily cap guard: users cannot exceed 500 points/day via manual client completions
    const today = new Date().toISOString().slice(0, 10);
    const { data: todayAwards } = await admin()
      .from('point_transfers')
      .select('amount')
      .eq('recipient_id', userId)
      .gte('created_at', `${today}T00:00:00Z`);

    const totalToday = (todayAwards || []).reduce((sum: number, r: any) => sum + (r.amount || 0), 0);
    if (totalToday + awardedPoints > 500) {
      return res.status(429).json({ error: 'لقد بلغت الحد اليومي الأقصى للنقاط المكتسبة من الأنشطة اليوم' });
    }

    try {
      // 1. Fetch current stats
      const { data: userStats } = await admin()
        .from('user_stats')
        .select('gems, total_xp')
        .eq('user_id', userId)
        .maybeSingle();

      const currentGems = userStats?.gems || 0;
      const currentXp = userStats?.total_xp || 0;
      const newGems = currentGems + awardedPoints;
      const newXp = currentXp + awardedPoints;

      // 2. Upsert user stats
      await admin()
        .from('user_stats')
        .upsert({
          user_id: userId,
          gems: newGems,
          total_xp: newXp,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      // 3. Optional audit log to point_transfers
      try {
        await admin().from('point_transfers').insert({
          sender_id: userId,
          recipient_id: userId,
          amount: awardedPoints,
          transfer_type: `reward_${activityType || 'activity'}`,
          note: title ? `${title} (${activityId || ''})` : `إنجاز نشاط تعليمي: ${activityType || 'عام'}`
        });
      } catch (logErr) {
        // Non-blocking log error
      }

      res.json({
        success: true,
        awardedPoints,
        newBalance: newGems,
        activityType,
        message: `تم إضافة ${awardedPoints} نقطة بنجاح!`
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message || 'فشل إضافة النقاط' });
    }
  });

  // ── 8. POST /api/subscriptions/redeem-voucher ──
  app.post('/api/subscriptions/redeem-voucher', authenticateUser, voucherRateLimiter, async (req: any, res: any) => {
    const userId = req.user.id;
    const { code, tenantId } = req.body;

    if (!code) return res.status(400).json({ error: 'كود الاشتراك مطلوب' });

    try {
      const cleanCode = code.trim().toUpperCase();
      // Atomic claim preventing double-redemption race condition
      const { data: updatedVoucher, error: vUpdateErr } = await admin()
        .from('subscription_vouchers')
        .update({
          is_redeemed: true,
          redeemed_by: userId,
          redeemed_at: new Date().toISOString()
        })
        .eq('code', cleanCode)
        .eq('is_redeemed', false)
        .select()
        .maybeSingle();

      if (vUpdateErr || !updatedVoucher) {
        const { data: existing } = await admin().from('subscription_vouchers').select('is_redeemed').eq('code', cleanCode).maybeSingle();
        if (existing?.is_redeemed) return res.status(400).json({ error: 'تم تفعيل هذا الكود مسبقاً' });
        return res.status(404).json({ error: 'كود الاشتراك غير صحيح' });
      }

      const durationDays = updatedVoucher.duration_days || 120;
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(startDate.getDate() + durationDays);

      // Create subscription
      const planName = updatedVoucher.plan_id === 'annual_pro' ? 'الاشتراك السنوي الذهبي VIP' : 'اشتراك الترم الدراسي';
      await admin().from('subscriptions').insert({
        user_id: userId,
        tenant_id: tenantId || null,
        plan_id: updatedVoucher.plan_id,
        plan_name: planName,
        status: 'active',
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        payment_method: 'voucher'
      });

      // Notify linked parent(s) if applicable
      try {
        const { data: parentLinks } = await admin()
          .from('parent_student')
          .select('parent_id, student_id')
          .eq('student_id', userId);

        if (parentLinks && parentLinks.length > 0) {
          const { data: profile } = await admin()
            .from('profiles')
            .select('full_name')
            .eq('id', userId)
            .maybeSingle();

          const studentName = profile?.full_name || 'ابنكم';
          const parentNotifs = parentLinks.map((l: any) => ({
            user_id: l.parent_id,
            title: `🎉 تفعيل اشتراك دراسي لابنكم ${studentName}!`,
            message: `تم بنجاح تفعيل ${planName} لحساب الطالب ${studentName} عبر كرت المقصف المدرسي. الصلاحية ممتدة حتى: ${endDate.toLocaleDateString('ar-YE')}`,
            type: 'subscription',
            category: 'academic',
            link: '/parent',
            data: { studentId: userId, planName, expiresAt: endDate.toISOString() }
          }));
          await admin().from('notifications').insert(parentNotifs);
        }
      } catch (parentNotifErr) {
        console.warn('[Parent Redeem Notification Warning]:', parentNotifErr);
      }

      res.json({ success: true, planName, expiresAt: endDate.toISOString() });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 8.1 GET /api/vouchers/preview ──
  app.get('/api/vouchers/preview', previewRateLimiter, async (req: any, res: any) => {
    const code = req.query.code;
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ error: 'كود البطاقة مطلوب' });
    }

    const cleanCode = code.trim().toUpperCase();

    try {
      const db = admin ? admin() : null;
      if (!db) {
        return res.json({
          success: true,
          type: cleanCode.includes('PTS') ? 'points' : 'subscription',
          code: cleanCode,
          planName: 'اشتراك الترم المدرسي المعتمد',
          durationDays: 120,
          isRedeemed: false,
          points: 100
        });
      }

      // 1. Check subscription vouchers
      const { data: subVoucher } = await db
        .from('subscription_vouchers')
        .select('id, code, plan_id, duration_days, is_redeemed, tenant_id, created_at')
        .eq('code', cleanCode)
        .maybeSingle();

      if (subVoucher) {
        const planName = subVoucher.plan_id === 'annual_pro' ? 'الاشتراك السنوي الذهبي VIP' : 'اشتراك الترم الدراسي';
        return res.json({
          success: true,
          type: 'subscription',
          code: cleanCode,
          planId: subVoucher.plan_id,
          planName,
          durationDays: subVoucher.duration_days || 120,
          isRedeemed: subVoucher.is_redeemed,
          tenantId: subVoucher.tenant_id
        });
      }

      // 2. Check points vouchers
      const { data: ptsVoucher } = await db
        .from('point_vouchers')
        .select('id, code, amount, is_redeemed, created_at')
        .eq('code', cleanCode)
        .maybeSingle();

      if (ptsVoucher) {
        return res.json({
          success: true,
          type: 'points',
          code: cleanCode,
          amount: ptsVoucher.amount,
          isRedeemed: ptsVoucher.is_redeemed
        });
      }

      return res.status(404).json({ success: false, error: 'كود البطاقة غير مسجل في النظام' });
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  // ── 9. POST /api/referrals/claim ──
  app.post('/api/referrals/claim', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;
    const { referralCode } = req.body;

    if (!referralCode) return res.status(400).json({ error: 'كود الدعوة مطلوب' });

    try {
      const { data: rpcData, error: rpcErr } = await admin().rpc('process_referral_reward', {
        p_referee_id: userId,
        p_referral_code: referralCode.trim()
      });

      if (!rpcErr && rpcData) {
        if (!rpcData.success) return res.status(400).json({ error: rpcData.error });
        return res.json({ success: true, referrerName: rpcData.referrer_name });
      }

      // Fallback
      const { data: referrer } = await admin()
        .from('profiles')
        .select('id, full_name')
        .ilike('referral_code', referralCode.trim())
        .maybeSingle();

      if (!referrer) return res.status(404).json({ error: 'كود الدعوة غير صحيح' });
      if (referrer.id === userId) return res.status(400).json({ error: 'لا يمكنك دعوة نفسك' });

      await admin().from('user_referrals').insert({
        referrer_id: referrer.id,
        referee_id: userId,
        referral_code: referralCode.trim()
      });

      // Credit points (+100 to referrer, +50 to referee)
      const { data: refStats } = await admin().from('user_stats').select('gems').eq('user_id', referrer.id).maybeSingle();
      await admin().from('user_stats').upsert({ user_id: referrer.id, gems: (refStats?.gems || 0) + 100, total_xp: 0 });

      const { data: myStats } = await admin().from('user_stats').select('gems').eq('user_id', userId).maybeSingle();
      await admin().from('user_stats').upsert({ user_id: userId, gems: (myStats?.gems || 0) + 50, total_xp: 0 });

      res.json({ success: true, referrerName: referrer.full_name });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 10. POST /api/public/share/create (Encrypted URL with Time Restriction) ──
  app.post('/api/public/share/create', async (req: any, res: any) => {
    try {
      const { lessonId, unitCode, courseSlug, durationHours = 24, inviterCode } = req.body;

      if (!lessonId) return res.status(400).json({ error: 'معرف الدرس مطلوب' });

      const hours = Math.min(Math.max(1, parseInt(durationHours, 10)), 168); // Max 7 days
      const expiresAt = new Date(Date.now() + hours * 3600 * 1000);

      const payload = {
        lessonId,
        unitCode,
        courseSlug,
        inviterCode: inviterCode || null,
        expiresAt: expiresAt.toISOString(),
        nonce: crypto.randomBytes(6).toString('hex')
      };

      const token = `enc_${encryptShareToken(payload)}`;

      // Record in public_shared_lessons
      await admin().from('public_shared_lessons').insert({
        token,
        lesson_id: lessonId,
        unit_code: unitCode,
        course_slug: courseSlug,
        inviter_code: inviterCode || null,
        expires_at: expiresAt.toISOString()
      });

      const protocol = req.protocol || 'http';
      const host = req.get('host') || 'localhost:3000';
      const shareUrl = `${protocol}://${host}/share/${token}`;

      res.json({ success: true, shareUrl, token, expiresAt: expiresAt.toISOString() });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 11. GET /api/public/share/resolve/:token (Public, Decrypted) ──
  app.get('/api/public/share/resolve/:token', async (req: any, res: any) => {
    const { token } = req.params;

    try {
      // 1. Decrypt token
      const rawToken = token.startsWith('enc_') ? token.slice(4) : token;
      const decrypted = decryptShareToken(rawToken);

      if (!decrypted || !decrypted.expiresAt || !decrypted.lessonId) {
        return res.status(400).json({ valid: false, error: 'رابط المشاركة غير صالح أو تالف' });
      }

      const expiresTime = new Date(decrypted.expiresAt).getTime();
      const now = Date.now();
      const isExpired = now > expiresTime;
      const remainingSeconds = Math.max(0, Math.floor((expiresTime - now) / 1000));

      if (isExpired) {
        return res.json({
          valid: false,
          expired: true,
          inviterCode: decrypted.inviterCode,
          message: 'انتهت صلاحية رابط المعاينة المؤقت'
        });
      }

      // 2. Fetch full lesson data (branch UUID vs slug to avoid Postgres UUID cast error)
      const lessonRef = String(decrypted.lessonId || '').trim();
      const isLessonUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lessonRef);
      let lessonQuery = admin()
        .from('lessons')
        .select(`
          id, title, slug, order_index, metadata,
          modules (
            id, title, slug,
            courses ( id, title, slug, subject, metadata )
          )
        `);
      lessonQuery = isLessonUuid ? lessonQuery.eq('id', lessonRef) : lessonQuery.eq('slug', lessonRef);
      const { data: lesson, error: lErr } = await lessonQuery.maybeSingle();

      // Fetch lesson activities
      const { data: activities } = await admin()
        .from('activities')
        .select('*')
        .eq('parent_id', lesson?.id || decrypted.lessonId);

      // Increment view count
      admin().from('public_shared_lessons')
        .update({ view_count: 1 })
        .eq('token', token)
        .then(() => {});

      res.json({
        valid: true,
        expired: false,
        remainingSeconds,
        inviterCode: decrypted.inviterCode,
        lesson,
        activities: activities || []
      });
    } catch (e: any) {
      res.status(500).json({ valid: false, error: e.message });
    }
  });

  // ── 12. GET /api/parent/children-detailed-analytics (Parent Superpowers — Real DB Progress) ──
  app.get('/api/parent/children-detailed-analytics', authenticateUser, async (req: any, res: any) => {
    const parentId = req.user.id;
    const SUBJECT_COLORS = ['emerald', 'cyan', 'indigo', 'amber', 'rose'] as const;

    try {
      // 1. Get linked children from parent_student + direct profiles.parent_id ownership
      // Note: parent_student.student_id references auth.users(id), not public.profiles(id),
      // so PostgREST cannot embed profiles directly from parent_student in production.
      const [linksRes, directProfilesRes] = await Promise.all([
        admin()
          .from('parent_student')
          .select('id, student_id, daily_goal_minutes, daily_goal_lessons, whatsapp_phone')
          .eq('parent_id', parentId),
        admin()
          .from('profiles')
          .select('id, full_name, username, custom_id, avatar_url, grade, phone')
          .eq('parent_id', parentId)
          .eq('role', 'student')
      ]);

      if (linksRes.error && directProfilesRes.error) {
        throw linksRes.error;
      }

      const rawLinks = linksRes.data || [];
      const directProfiles = directProfilesRes.data || [];
      const directProfileMap = new Map<string, any>();
      for (const dp of directProfiles) {
        if (dp?.id) directProfileMap.set(dp.id, dp);
      }

      // Hydrate profiles for any parent_student links that don't already carry an inline student object
      const missingLinkStudentIds = Array.from(
        new Set(
          rawLinks
            .filter((l: any) => l?.student_id && !l.student && !directProfileMap.has(l.student_id))
            .map((l: any) => String(l.student_id))
        )
      );

      if (missingLinkStudentIds.length > 0) {
        const { data: linkedProfiles } = await admin()
          .from('profiles')
          .select('id, full_name, username, custom_id, avatar_url, grade, phone')
          .in('id', missingLinkStudentIds);
        for (const lp of linkedProfiles || []) {
          if (lp?.id) directProfileMap.set(lp.id, lp);
        }
      }

      const mergedByStudentId = new Map<string, any>();
      for (const link of rawLinks) {
        if (link?.student_id) {
          mergedByStudentId.set(link.student_id, {
            ...link,
            student: link.student || directProfileMap.get(link.student_id) || {},
          });
        }
      }
      for (const directStudent of directProfiles) {
        if (directStudent?.id && !mergedByStudentId.has(directStudent.id)) {
          mergedByStudentId.set(directStudent.id, {
            id: `profile-${directStudent.id}`,
            student_id: directStudent.id,
            relationship: 'ابن',
            daily_goal_minutes: 60,
            daily_goal_lessons: 2,
            whatsapp_phone: directStudent.phone || '',
            student: directStudent,
          });
        }
      }

      const children = Array.from(mergedByStudentId.values());
      const todayIso = new Date().toISOString().slice(0, 10);

      // 2. Gather real live performance for each child
      const enrichedChildren = await Promise.all(children.map(async (link: any) => {
        const studentId = link.student_id;
        const student = link.student || {};

        const [statsRes, subRes, activitiesRes, progressRes, enrollmentsRes, sessionsRes, cvAssetsRes] = await Promise.all([
          admin().from('user_stats').select('gems, total_xp, current_streak').eq('user_id', studentId).maybeSingle(),
          admin().from('subscriptions').select('plan_name, end_date, status').eq('user_id', studentId).eq('status', 'active').maybeSingle(),
          admin().from('activity_progress').select('lesson_id, score, completed_at, updated_at, status').eq('user_id', studentId).order('completed_at', { ascending: false }).limit(200),
          admin().from('user_progress').select('lesson_id, status, updated_at, created_at').eq('user_id', studentId),
          admin().from('enrollments').select('course_id, courses(id, title, subject_code, slug, status)').eq('user_id', studentId),
          Promise.resolve(
            admin()
              .from('student_study_sessions')
              .select('*')
              .eq('user_id', studentId)
              .order('started_at', { ascending: false })
              .limit(50)
          ).catch(() => ({ data: [] })),
          Promise.resolve(
            admin()
              .from('student_courseviewer_assets')
              .select('id, course_slug, unit_code, lesson_code, is_complete')
              .eq('user_id', studentId)
          ).catch(() => ({ data: [] })),
        ]);

        const progressRows = progressRes.data || [];
        const activityRows = activitiesRes.data || [];

        const completedLessonRows = progressRows.filter((p: any) => p.status === 'completed');
        const completedLessonIds = new Set<string>(
          completedLessonRows.map((p: any) => String(p.lesson_id || '')).filter(Boolean)
        );

        const completedActivityRows = activityRows.filter(
          (a: any) => a.status === 'completed' || (typeof a.score === 'number' && a.score >= 70)
        );
        const completedActivityKeys = new Set<string>();
        for (const a of completedActivityRows) {
          const key = a.lesson_id ? String(a.lesson_id) : `act-${a.completed_at || a.updated_at || completedActivityKeys.size}`;
          completedActivityKeys.add(key);
        }

        const mergedCompletedKeys = new Set<string>([...completedLessonIds, ...completedActivityKeys]);
        const totalCompleted = mergedCompletedKeys.size > 0
          ? mergedCompletedKeys.size
          : Math.max(completedLessonRows.length, completedActivityRows.length);

        const scoredActivities = activityRows.filter(
          (a: any) => typeof a.score === 'number' && !Number.isNaN(Number(a.score))
        );
        const avgScore = scoredActivities.length > 0
          ? Math.round(
              scoredActivities.reduce((acc: number, curr: any) => acc + Number(curr.score), 0) /
                scoredActivities.length
            )
          : 0;

        // Genuine today completed lessons/activities from timestamps
        const todayKeys = new Set<string>();
        for (const p of completedLessonRows) {
          const ts = String(p.updated_at || p.created_at || '');
          if (ts.startsWith(todayIso)) {
            todayKeys.add(String(p.lesson_id || ts));
          }
        }
        for (const a of completedActivityRows) {
          const ts = String(a.completed_at || a.updated_at || '');
          if (ts.startsWith(todayIso)) {
            todayKeys.add(String(a.lesson_id || ts));
          }
        }
        const todayLessonsCompleted = todayKeys.size;

        // Real per-course subject mastery from enrollments + modules/lessons + user_progress
        const activeEnrollments = (enrollmentsRes.data || []).filter(
          (e: any) => e?.courses && e.courses.status !== 'inactive'
        );
        const enrolledCourseIds = activeEnrollments.map((e: any) => e.course_id).filter(Boolean);

        let subjectMastery: Array<{
          courseId?: string;
          subject: string;
          completedLessons: number;
          totalLessons: number;
          percent: number;
          color: string;
        }> = [];

        if (enrolledCourseIds.length > 0) {
          const { data: modulesData } = await admin()
            .from('modules')
            .select('course_id, lessons(id)')
            .in('course_id', enrolledCourseIds);

          const lessonsByCourse = new Map<string, string[]>();
          for (const mod of modulesData || []) {
            const cId = String((mod as any).course_id || '');
            const lIds = Array.isArray((mod as any).lessons)
              ? (mod as any).lessons.map((l: any) => String(l.id || '')).filter(Boolean)
              : [];
            if (!cId) continue;
            const existing = lessonsByCourse.get(cId) || [];
            existing.push(...lIds);
            lessonsByCourse.set(cId, existing);
          }

          subjectMastery = activeEnrollments.map((enr: any, idx: number) => {
            const cId = String(enr.course_id);
            const lessonIds = lessonsByCourse.get(cId) || [];
            const totalLessons = lessonIds.length;
            const completedCount = lessonIds.filter((lid) => completedLessonIds.has(lid)).length;
            const percent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
            return {
              courseId: cId,
              subject: enr.courses?.title || enr.courses?.slug || 'مقرر دراسي',
              completedLessons: completedCount,
              totalLessons,
              percent,
              color: SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
            };
          });
        }

        const trackingSummary = buildStudySummaryFromRows(
          sessionsRes?.data || [],
          cvAssetsRes?.data || []
        );
        const timestamps = [
          ...progressRows.map((p: any) => p.updated_at || p.created_at),
          ...activityRows.map((a: any) => a.completed_at || a.updated_at),
          ...(trackingSummary.lastActiveAt ? [trackingSummary.lastActiveAt] : []),
        ].filter(Boolean).sort();
        const lastActiveAt = timestamps.length > 0 ? timestamps[timestamps.length - 1] : null;
        const accountCode = student.custom_id || student.username || '';

        return {
          id: studentId,
          linkId: link.id,
          fullName: student.full_name || accountCode || 'طالب',
          username: accountCode,
          customId: student.custom_id || accountCode,
          studentCode: accountCode,
          accountCode,
          avatarUrl: student.avatar_url,
          grade: student.grade || '10',
          relationship: link.relationship || 'ابن',
          whatsappPhone: link.whatsapp_phone || student.phone || '',
          dailyGoalMinutes: link.daily_goal_minutes || 60,
          dailyGoalLessons: link.daily_goal_lessons || 2,
          todayLessonsCompleted,
          completedLessonsCount: completedLessonIds.size,
          enrolledCoursesCount: activeEnrollments.length,
          lastActiveAt,
          gemsBalance: Number(statsRes.data?.gems ?? 0),
          totalXp: Number(statsRes.data?.total_xp ?? 0),
          streak: Number(statsRes.data?.current_streak ?? 0),
          avgScore,
          totalCompleted,
          activePlan: subRes.data?.plan_name || 'الخطة الأساسية',
          planExpires: subRes.data?.end_date || null,
          isSubscribed: Boolean(subRes.data),
          subjectMastery,
          todayStudyMinutes: trackingSummary.todayMinutes,
          weeklyStudyMinutes: trackingSummary.weeklyMinutes,
          onlineSessionsCount: trackingSummary.onlineSessionsCount,
          offlineSessionsCount: trackingSummary.offlineSessionsCount,
          onlineMinutes: trackingSummary.onlineMinutes,
          offlineMinutes: trackingSummary.offlineMinutes,
          activeSession: trackingSummary.activeSession,
          lastConnectivityMode: trackingSummary.lastConnectivityMode,
          courseviewerAssetsCount: trackingSummary.courseviewerAssetsCount,
          weeklySeries: trackingSummary.weeklySeries,
          assetsBreakdown: trackingSummary.assetsBreakdown,
          courseviewerAssets: (cvAssetsRes?.data || []).slice(0, 12),
          recentSessions: trackingSummary.recentSessions,
        };
      }));

      res.json({ success: true, children: enrichedChildren });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 13. POST /api/parent/reward-child ──
  app.post('/api/parent/reward-child', authenticateUser, async (req: any, res: any) => {
    const parentId = req.user.id;
    const { studentId, points, message } = req.body;

    if (!studentId || !points || points <= 0) {
      return res.status(400).json({ error: 'البيانات غير مكتملة' });
    }

    try {
      const { data: rpcData, error: rpcErr } = await admin().rpc('reward_child_with_points', {
        p_parent_id: parentId,
        p_student_id: studentId,
        p_amount: parseInt(points, 10),
        p_message: message || 'مكافأة ولي الأمر'
      });

      if (!rpcErr && rpcData) {
        if (!rpcData.success) return res.status(400).json({ error: rpcData.error });
        return res.json({ success: true, remainingGems: rpcData.remaining_gems });
      }

      // Fallback
      const { data: parentStats } = await admin().from('user_stats').select('gems').eq('user_id', parentId).single();
      if ((parentStats?.gems || 0) < points) {
        return res.status(400).json({ error: 'رصيدك من النقاط غير كافٍ لمكافأة الابن' });
      }

      await admin().from('user_stats').update({ gems: parentStats.gems - points }).eq('user_id', parentId);
      const { data: childStats } = await admin().from('user_stats').select('gems').eq('user_id', studentId).maybeSingle();
      await admin().from('user_stats').upsert({ user_id: studentId, gems: (childStats?.gems || 0) + points, total_xp: 0 });

      // Notify child with standard points category
      await admin().from('notifications').insert({
        user_id: studentId,
        title: 'مكافأة فخر واعتزاز من ولي أمرك! 🎁💎',
        message: message || `أهداك والدك ${points} نقطة إنجاز تقديراً لتفوقك!`,
        type: 'points',
        category: 'gamification',
        data: { amount: points, reason: message || 'مكافأة ولي الأمر' }
      });

      res.json({ success: true, remainingGems: parentStats.gems - points });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 14. POST /api/parent/set-goals ──
  app.post('/api/parent/set-goals', authenticateUser, async (req: any, res: any) => {
    const parentId = req.user.id;
    const { studentId, dailyGoalMinutes, dailyGoalLessons, whatsappPhone } = req.body;

    try {
      const { error } = await admin()
        .from('parent_student')
        .update({
          daily_goal_minutes: dailyGoalMinutes,
          daily_goal_lessons: dailyGoalLessons,
          whatsapp_phone: whatsappPhone
        })
        .eq('parent_id', parentId)
        .eq('student_id', studentId);

      if (error) throw error;
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 15. POST /api/parent/generate-whatsapp-report ──
  app.post('/api/parent/generate-whatsapp-report', authenticateUser, async (req: any, res: any) => {
    const { studentName, grade, avgScore, totalCompleted, streak, gems, phone } = req.body;
    const numericScore = Number.isFinite(Number(avgScore)) ? Number(avgScore) : 0;
    const numericCompleted = Number.isFinite(Number(totalCompleted)) ? Number(totalCompleted) : 0;
    const numericStreak = Number.isFinite(Number(streak)) ? Number(streak) : 0;
    const numericGems = Number.isFinite(Number(gems)) ? Number(gems) : 0;

    const guidanceNote = numericCompleted > 0
      ? `تم إنجاز ${numericCompleted} درس/نشاط بنجاح حتى الآن. واصل التقدم!`
      : 'الحساب جاهز — شجّع الطالب على بدء أول درس اليوم لبناء سلسلتة الدراسية.';

    const reportText = `📊 *تقرير التفوق والمتابعة الدراسية - منصة LMS Yemen* 🇾🇪
طالبنا البطل: *${studentName || 'الطالب'}*
الصف: *${grade || 'العاشر'}*
-----------------------------------------
🏆 معدل التقييم والاختبارات: *${numericScore}%*
✅ عدد الدروس والأنشطة المنجزة: *${numericCompleted} درساً ونشاطاً*
🔥 أيام الالتزام والمذاكرة المتواصلة: *${numericStreak} أيام*
💎 رصيد نقاط الإنجاز: *${numericGems} نقطة*
-----------------------------------------
💡 *ملاحظة المتابعة*: ${guidanceNote}
رابط المنصة: https://lms-yemen.com
منصة LMS Yemen - معملك وأستاذك الخصوصي في بيتك 🌟`;

    const encodedText = encodeURIComponent(reportText);
    const cleanPhone = phone ? String(phone).replace(/\D/g, '') : '';
    const whatsappUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodedText}` : `https://api.whatsapp.com/send?text=${encodedText}`;

    res.json({ success: true, reportText, whatsappUrl });
  });

  // ── 16. GET /api/admin/subscription-plans (Superadmin All Plans) ──
  app.get('/api/admin/subscription-plans', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const { data, error } = await admin()
        .from('subscription_plans')
        .select('*')
        .order('sort_order', { ascending: true });

      if (error || !data || data.length === 0) {
        if (error) console.warn('[AdminPlans] Supabase error, returning preset fallback:', error.message);
        return res.json({ success: true, plans: DEFAULT_PRESET_PLANS });
      }

      res.json({ success: true, plans: data });
    } catch (e: any) {
      res.json({ success: true, plans: DEFAULT_PRESET_PLANS });
    }
  });

  // ── 17. POST /api/admin/subscription-plans (Create or Upsert Plan) ──
  app.post('/api/admin/subscription-plans', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const plan = req.body;
      if (!plan || !plan.id || !plan.name_ar) {
        return res.status(400).json({ error: 'معرّف الخطة واسمها بالعربي مطلوبان.' });
      }

      const planRecord = {
        id: plan.id.trim(),
        name_ar: plan.name_ar.trim(),
        name_en: plan.name_en || plan.id,
        billing_cycle: plan.billing_cycle || 'term',
        price_yer: parseInt(plan.price_yer, 10) || 0,
        price_usd: parseFloat(plan.price_usd) || 0,
        features: Array.isArray(plan.features) ? plan.features : [],
        limits: plan.limits || {},
        badge_text: plan.badge_text || null,
        is_school_plan: Boolean(plan.is_school_plan),
        is_active: plan.is_active !== undefined ? Boolean(plan.is_active) : true,
        sort_order: parseInt(plan.sort_order, 10) || 10,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await admin()
        .from('subscription_plans')
        .upsert(planRecord, { onConflict: 'id' })
        .select()
        .single();

      if (error) {
        console.warn('[AdminPlans] Upsert failed, returning payload as resilient fallback:', error.message);
        return res.json({ success: true, plan: planRecord });
      }

      res.json({ success: true, plan: data });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 18. DELETE /api/admin/subscription-plans/:id ──
  app.delete('/api/admin/subscription-plans/:id', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    const planId = req.params.id;
    const isHard = req.query.hard === 'true';

    try {
      if (isHard) {
        await admin().from('subscription_plans').delete().eq('id', planId);
      } else {
        await admin().from('subscription_plans').update({ is_active: false }).eq('id', planId);
      }
      res.json({ success: true, message: 'تم تحديث حالة الخطة بنجاح' });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ── 19. Points Policy Memory State & Routes ──
  let globalPointsPolicy: any = {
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

  app.get('/api/admin/points-policy', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      // Check if platform_settings exists
      const { data } = await admin()
        .from('platform_settings')
        .select('value')
        .eq('key', 'points_policy')
        .maybeSingle();

      if (data?.value) {
        globalPointsPolicy = { ...globalPointsPolicy, ...data.value };
      }
    } catch (err) {
      // In-memory fallback
    }

    res.json({ success: true, policy: globalPointsPolicy });
  });

  app.post('/api/admin/points-policy', authenticateUser, requireSuperAdmin, async (req: any, res: any) => {
    try {
      const incoming = req.body || {};
      globalPointsPolicy = { ...globalPointsPolicy, ...incoming };

      // Try persisting to DB
      try {
        await admin()
          .from('platform_settings')
          .upsert({
            key: 'points_policy',
            value: globalPointsPolicy,
            updated_at: new Date().toISOString()
          }, { onConflict: 'key' });
      } catch (dbErr) {
        // Safe to continue with in-memory policy
      }

      res.json({ success: true, policy: globalPointsPolicy });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });
}
