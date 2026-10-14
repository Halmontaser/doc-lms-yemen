import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ShieldAlert,
  Zap,
  Gem,
  Gift,
  Award,
  BookOpen,
  Users,
  Settings,
  X,
  Check,
  RotateCcw,
  Sliders,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { SubscriptionPlan } from '../../services/subscriptionService';
import {
  SubscriptionAdminService,
  PointsPolicy,
  DEFAULT_POINTS_POLICY,
  PLAN_PRESETS
} from '../../services/subscriptionAdminService';
import confetti from 'canvas-confetti';

interface SuperadminPlansStudioProps {
  onBackToUserView?: () => void;
}

export const SuperadminPlansStudio: React.FC<SuperadminPlansStudioProps> = ({
  onBackToUserView
}) => {
  const [activeTab, setActiveTab] = useState<'plans' | 'points_policy'>('plans');
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [policy, setPolicy] = useState<PointsPolicy>(DEFAULT_POINTS_POLICY);
  const [loading, setLoading] = useState(true);

  // Edit / Create Plan modal state
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Partial<SubscriptionPlan> | null>(null);
  const [isNewPlan, setIsNewPlan] = useState(false);
  const [newFeatureTag, setNewFeatureTag] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [planErrors, setPlanErrors] = useState<string[]>([]);

  // Policy save state
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(prev => prev?.text === text ? null : prev);
    }, 4000);
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fetchedPlans, fetchedPolicy] = await Promise.all([
        SubscriptionAdminService.getAdminPlans(),
        SubscriptionAdminService.getPointsPolicy()
      ]);
      setPlans(fetchedPlans);
      setPolicy(fetchedPolicy);
    } catch (err) {
      console.error('Failed loading admin plans/policy:', err);
    } finally {
      setLoading(false);
    }
  };

  // ── Plan Handlers ──

  const handleOpenCreateModal = (preset?: Partial<SubscriptionPlan>) => {
    const template: Partial<SubscriptionPlan> = preset || {
      id: `plan_${Date.now().toString().slice(-4)}`,
      name_ar: '',
      name_en: '',
      billing_cycle: 'term',
      price_yer: 10000,
      price_usd: 10,
      badge_text: 'جديد 🚀',
      features: ['فتح شامل للدروس بدون قيود'],
      limits: {
        unlimited_lessons: true,
        free_lessons_per_unit: 2,
        lesson_unlock_cost: 0,
        classrooms_unlimited: false,
        classroom_ticket_cost: 50,
        almotahib_unlimited: true,
        almotahib_ticket_cost: 0,
        book_solutions_unlimited: true,
        book_solution_cost: 0,
        deeptutor_units_limit: 10,
        traffic_qos_priority: 'high'
      },
      is_school_plan: false,
      is_active: true,
      sort_order: (plans.length + 1) * 10
    };

    setEditingPlan(template);
    setIsNewPlan(true);
    setPlanErrors([]);
    setIsPlanModalOpen(true);
  };

  const handleOpenEditModal = (plan: SubscriptionPlan) => {
    setEditingPlan(JSON.parse(JSON.stringify(plan)));
    setIsNewPlan(false);
    setPlanErrors([]);
    setIsPlanModalOpen(true);
  };

  const handleAddFeatureTag = () => {
    if (!newFeatureTag.trim() || !editingPlan) return;
    const currentFeatures = editingPlan.features || [];
    setEditingPlan({
      ...editingPlan,
      features: [...currentFeatures, newFeatureTag.trim()]
    });
    setNewFeatureTag('');
  };

  const handleRemoveFeatureTag = (idx: number) => {
    if (!editingPlan?.features) return;
    const updated = [...editingPlan.features];
    updated.splice(idx, 1);
    setEditingPlan({ ...editingPlan, features: updated });
  };

  const handleSavePlan = async () => {
    if (!editingPlan) return;

    const validation = SubscriptionAdminService.validatePlan(editingPlan);
    if (!validation.valid) {
      setPlanErrors(validation.errors);
      return;
    }

    setSavingPlan(true);
    setPlanErrors([]);
    try {
      const res = await SubscriptionAdminService.savePlan(editingPlan as SubscriptionPlan);
      if (res.success && res.plan) {
        setPlans(prev => {
          const idx = prev.findIndex(p => p.id === res.plan!.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = res.plan!;
            return next;
          }
          return [...prev, res.plan!];
        });
        showToast(isNewPlan ? '✨ تم إنشاء الخطة الجديدة بنجاح!' : '💾 تم تحديث الخطة وحفظ التغييرات بنجاح!');
        confetti({ particleCount: 50, spread: 60 });
        setIsPlanModalOpen(false);
      } else {
        setPlanErrors([res.error || 'فشل حفظ الخطة']);
      }
    } catch (err: any) {
      setPlanErrors([err.message || 'حدث خطأ أثناء الحفظ']);
    } finally {
      setSavingPlan(false);
    }
  };

  const handleTogglePlanActive = async (plan: SubscriptionPlan) => {
    const updated: SubscriptionPlan = { ...plan, is_active: !plan.is_active };
    setPlans(prev => prev.map(p => p.id === plan.id ? updated : p));
    await SubscriptionAdminService.savePlan(updated);
    showToast(`تم ${updated.is_active ? 'تفعيل' : 'تعطيل'} خطة "${plan.name_ar}" بنجاح.`);
  };

  const handleDeletePlan = async (planId: string) => {
    if (!window.confirm('هل أنت متأكد من رغبتك في حذف أو إلغاء تنشيط هذه الخطة؟')) return;
    try {
      await SubscriptionAdminService.deletePlan(planId);
      setPlans(prev => prev.filter(p => p.id !== planId));
      showToast('تم إلغاء الخطة بنجاح');
    } catch (err: any) {
      showToast(err.message || 'فشل حذف الخطة', 'error');
    }
  };

  // ── Points Policy Handlers ──

  const handleSavePolicy = async () => {
    setSavingPolicy(true);
    try {
      const res = await SubscriptionAdminService.updatePointsPolicy(policy);
      if (res.success) {
        setPolicy(res.policy);
        showToast('🎯 تم تطبيق سياسة اقتصاد النقاط والوصول بنجاح!');
        confetti({ particleCount: 60, spread: 70 });
      }
    } catch (err: any) {
      showToast(err.message || 'فشل تحديث سياسة النقاط', 'error');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleResetPolicyDefaults = () => {
    if (!window.confirm('هل تريد إعادة تعيين سياسة النقاط إلى القيم الافتراضية القياسية لمنصة LMS Yemen؟')) return;
    setPolicy(DEFAULT_POINTS_POLICY);
    showToast('تمت استعادة الإعدادات الافتراضية. لا تنس الضغط على حفظ.');
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={cn(
              "fixed top-6 left-1/2 -translate-x-1/2 z-50 px-6 py-3.5 rounded-2xl shadow-2xl font-black text-sm flex items-center gap-3 backdrop-blur-md border border-white/20",
              toastMessage.type === 'success' ? "bg-emerald-600/95 text-white" : "bg-rose-600/95 text-white"
            )}
          >
            {toastMessage.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-200" /> : <AlertCircle className="w-5 h-5 text-rose-200" />}
            <span>{toastMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-3xl border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-black mb-2">
            <Sliders className="w-3.5 h-3.5" />
            <span>لوحة تحكم المدير العام • Superadmin Controller</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white">استوديو إدارة الاشتراكات واقتصاد النقاط</h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
            التحكم الديناميكي الشامل في خطط الاشتراك، أسعار الريال والدولار، مصفوفة اكتساب واستبدال النقاط، وصلاحيات فصول ومناهج اليمن.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0 flex-wrap">
          {onBackToUserView && (
            <button
              onClick={onBackToUserView}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-black transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-emerald-400" />
              <span>معاينة واجهة الطلاب 👁️</span>
            </button>
          )}

          {activeTab === 'plans' && (
            <button
              onClick={() => handleOpenCreateModal()}
              className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black transition-all shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة باقة جديدة 🚀</span>
            </button>
          )}
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex bg-slate-900 p-1.5 rounded-2xl border border-slate-800 w-full sm:w-fit gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab('plans')}
          className={cn(
            "px-6 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap",
            activeTab === 'plans'
              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
              : "text-slate-400 hover:text-white"
          )}
        >
          <CreditCard className="w-4 h-4" />
          <span>باقات الاشتراك ({plans.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('points_policy')}
          className={cn(
            "px-6 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap",
            activeTab === 'points_policy'
              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
              : "text-slate-400 hover:text-white"
          )}
        >
          <Gem className="w-4 h-4 text-cyan-400" />
          <span>سياسة اقتصاد النقاط والوصول</span>
        </button>
      </div>

      {/* ── TAB 1: SUBSCRIPTION PLANS STUDIO ── */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          {/* Quick Presets Drawer */}
          <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-3xl">
            <span className="text-xs font-bold text-slate-400 block mb-2">قوالب باقات جاهزة للإنشاء السريع بضغطة زر:</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PLAN_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => handleOpenCreateModal(preset.plan)}
                  className="p-3 bg-slate-800/60 hover:bg-slate-800 text-right rounded-2xl border border-slate-700/60 transition-all group flex flex-col justify-between cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-black text-white group-hover:text-indigo-400 transition-colors">
                      {preset.title}
                    </span>
                    <Plus className="w-4 h-4 text-emerald-400" />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{preset.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Plans Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={cn(
                  "bg-slate-900 rounded-3xl border-2 p-6 flex flex-col justify-between transition-all relative overflow-hidden",
                  plan.is_active ? "border-slate-800 hover:border-slate-700" : "border-slate-800/40 opacity-60 bg-slate-950"
                )}
              >
                {/* Badge text */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className={cn(
                    "text-[10px] font-black px-2.5 py-0.5 rounded-full border",
                    plan.is_active ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20" : "bg-rose-500/10 text-rose-300 border-rose-500/20"
                  )}>
                    {plan.is_active ? 'نشط ومتاح للطلاب' : 'معطل ومخفي'}
                  </span>

                  {plan.badge_text && (
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {plan.badge_text}
                    </span>
                  )}
                </div>

                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-lg font-black text-white">{plan.name_ar}</h4>
                      <span className="text-xs text-slate-400 font-mono" dir="ltr">{plan.id}</span>
                    </div>
                    <span className="text-xs font-bold text-slate-400 bg-slate-800 px-2 py-1 rounded-lg">
                      {plan.billing_cycle === 'term' ? 'فصلي' : plan.billing_cycle === 'annual' ? 'سنوي' : 'مجاني'}
                    </span>
                  </div>

                  {/* Pricing */}
                  <div className="my-4 p-3 bg-slate-950 rounded-2xl border border-slate-800/80 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px]">السعر بالريال اليمني:</span>
                      <span className="text-base font-black text-emerald-400">{plan.price_yer.toLocaleString()} ريال</span>
                    </div>
                    <div className="text-left" dir="ltr">
                      <span className="text-slate-400 block text-[10px]">USD:</span>
                      <span className="text-base font-black text-cyan-400">${plan.price_usd}</span>
                    </div>
                  </div>

                  {/* Limits summary */}
                  <div className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800 pt-3 mb-4">
                    <div className="flex justify-between">
                      <span className="text-slate-400">الدروس غير محدودة:</span>
                      <span className="font-bold text-white">{plan.limits?.unlimited_lessons ? 'نعم (مجانية)' : `تكلفة ${plan.limits?.lesson_unlock_cost || 25} نقطة`}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">الفصول الافتراضية:</span>
                      <span className="font-bold text-white">{plan.limits?.classrooms_unlimited ? 'مفتوحة دائماً' : `تذكرة ${plan.limits?.classroom_ticket_cost || 100} نقطة`}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">بنك المتأهب:</span>
                      <span className="font-bold text-white">{plan.limits?.almotahib_unlimited ? 'مفتوح' : `${plan.limits?.almotahib_ticket_cost || 50} نقطة`}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">أولوية الإنترنت:</span>
                      <span className={cn(
                        "font-bold text-[11px] uppercase",
                        plan.limits?.traffic_qos_priority === 'vip' ? 'text-amber-400' : 'text-slate-300'
                      )}>
                        {plan.limits?.traffic_qos_priority || 'standard'}
                      </span>
                    </div>
                  </div>

                  {/* Feature chips */}
                  <div className="flex flex-wrap gap-1 mb-4">
                    {(plan.features || []).slice(0, 3).map((feat, fIdx) => (
                      <span key={fIdx} className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md truncate max-w-full">
                        • {feat}
                      </span>
                    ))}
                    {(plan.features || []).length > 3 && (
                      <span className="text-[10px] text-indigo-400 font-bold px-1">
                        +{(plan.features || []).length - 3} مزايا إضافية
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleTogglePlanActive(plan)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                      plan.is_active ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-emerald-600/20 text-emerald-400 border border-emerald-500/30"
                    )}
                  >
                    {plan.is_active ? 'تعطيل' : 'تفعيل'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenEditModal(plan)}
                      className="p-2 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded-xl transition-all border border-indigo-500/30 cursor-pointer"
                      title="تعديل الخطة"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    {plan.id !== 'free' && (
                      <button
                        onClick={() => handleDeletePlan(plan.id)}
                        className="p-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl transition-all border border-rose-500/30 cursor-pointer"
                        title="حذف الخطة"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 2: POINTS ECONOMY POLICY CONTROLLER ── */}
      {activeTab === 'points_policy' && (
        <div className="space-y-6">
          {/* Section A: Promotional Launch & Emergency Overrides */}
          <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">التحكم بفترة الإطلاق الترويجية وبوابات الدفع</h3>
                <p className="text-xs text-slate-400">تطبيق السياسة الذهبية للوصول التعليمي دون حظر الطلاب</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <label className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex items-start justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all">
                <div>
                  <h5 className="font-bold text-white text-sm">تفعيل فترة الإطلاق الترويجية (4 أشهر مجاناً)</h5>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    إتاحة كافة الدروس والأنشطة مجاناً لجميع الطلاب مع عرض تكلفة النقاط كمعلومة قيمة، وحفظ النقاط المكتسبة في المحفظة.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={policy.isGracePeriodEnabled}
                  onChange={(e) => setPolicy({ ...policy, isGracePeriodEnabled: e.target.checked })}
                  className="w-5 h-5 rounded accent-emerald-500 shrink-0 mt-1 cursor-pointer"
                />
              </label>

              <label className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex items-start justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all">
                <div>
                  <h5 className="font-bold text-white text-sm">مفتاح الإتاحة المجانية الشاملة الطارئة (Exam Free Pass)</h5>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    إلغاء أية متطلبات نقاط فوراً لجميع المواد والحلول الوزارية لدعم الطلاب خلال أسابيع الامتحانات الرسمية أو انقطاع الخدمات.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={policy.emergencyFreeAccess}
                  onChange={(e) => setPolicy({ ...policy, emergencyFreeAccess: e.target.checked })}
                  className="w-5 h-5 rounded accent-amber-500 shrink-0 mt-1 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Section B: Earning Matrix */}
          <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">مصفوفة اكتساب النقاط ومكافآت التفوق (Earning Rates)</h3>
                  <p className="text-xs text-slate-400">حدد عدد الجواهر والنقاط 💎 الممنوحة للطالب لقاء كل نشاط تعليمي إيجابي</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">إتمام درس قياسي أو محاكاة:</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={policy.lessonCompletionReward}
                    onChange={(e) => setPolicy({ ...policy, lessonCompletionReward: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-xs text-slate-400 shrink-0 font-bold">💎 نقطة</span>
                </div>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">التفوق في اختبار الوزارة (≥80%):</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={policy.quizMasteryReward}
                    onChange={(e) => setPolicy({ ...policy, quizMasteryReward: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-xs text-slate-400 shrink-0 font-bold">💎 نقطة</span>
                </div>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">مشاركة كنز ومذكرة بالمركز الاجتماعي:</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={policy.socialResourceReward}
                    onChange={(e) => setPolicy({ ...policy, socialResourceReward: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-xs text-slate-400 shrink-0 font-bold">💎 نقطة</span>
                </div>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">مكافأة دعوة صديق (الداعي والمدعو):</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={policy.referralRewardInviter}
                    onChange={(e) => setPolicy({ ...policy, referralRewardInviter: parseInt(e.target.value, 10) || 0, referralRewardInvitee: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-xs text-slate-400 shrink-0 font-bold">💎 نقطة</span>
                </div>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">بونص التزام 7 أيام مذاكرة متواصلة:</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={policy.streak7DayBonus}
                    onChange={(e) => setPolicy({ ...policy, streak7DayBonus: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-xs text-slate-400 shrink-0 font-bold">💎 نقطة</span>
                </div>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">رصيد الترحيب الفوري للطالب الجديد:</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={policy.initialWelcomeGems}
                    onChange={(e) => setPolicy({ ...policy, initialWelcomeGems: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-amber-400 font-bold focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-xs text-slate-400 shrink-0 font-bold">💎 نقطة</span>
                </div>
              </div>
            </div>
          </div>

          {/* Section C: Default Spending Rates */}
          <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
                <Gem className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">تكلفة استبدال النقاط الافتراضية (Spending Matrix)</h3>
                <p className="text-xs text-slate-400">التعريفات القياسية للمواد التي يدفعها الطالب غير المشترك بنقاط المذاكرة</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                <label className="text-xs font-bold text-slate-300 block">فتح درس لاحق بالنقاط:</label>
                <input
                  type="number"
                  min="0"
                  value={policy.defaultLessonUnlockCost}
                  onChange={(e) => setPolicy({ ...policy, defaultLessonUnlockCost: parseInt(e.target.value, 10) || 0 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-cyan-400 font-bold focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                <label className="text-xs font-bold text-slate-300 block">تذكرة فصل افتراضي:</label>
                <input
                  type="number"
                  min="0"
                  value={policy.defaultClassroomTicketCost}
                  onChange={(e) => setPolicy({ ...policy, defaultClassroomTicketCost: parseInt(e.target.value, 10) || 0 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-cyan-400 font-bold focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                <label className="text-xs font-bold text-slate-300 block">تحدي بنك المتأهب:</label>
                <input
                  type="number"
                  min="0"
                  value={policy.defaultAlmotahibTicketCost}
                  onChange={(e) => setPolicy({ ...policy, defaultAlmotahibTicketCost: parseInt(e.target.value, 10) || 0 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-cyan-400 font-bold focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                <label className="text-xs font-bold text-slate-300 block">حلول امتحانات الوزارة:</label>
                <input
                  type="number"
                  min="0"
                  value={policy.defaultBookSolutionCost}
                  onChange={(e) => setPolicy({ ...policy, defaultBookSolutionCost: parseInt(e.target.value, 10) || 0 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-cyan-400 font-bold focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Action Save Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-slate-900 rounded-2xl border border-slate-800">
            <button
              onClick={handleResetPolicyDefaults}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer w-full sm:w-auto justify-center"
            >
              <RotateCcw className="w-4 h-4" />
              <span>استعادة التكوين القياسي الافتراضي</span>
            </button>

            <button
              onClick={handleSavePolicy}
              disabled={savingPolicy}
              className="px-8 py-3 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-black transition-all shadow-xl shadow-indigo-600/30 flex items-center gap-2 cursor-pointer w-full sm:w-auto justify-center disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{savingPolicy ? 'جارٍ حفظ السياسة...' : 'حفظ وتطبيق سياسة النقاط فوراً ✨'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ── PLAN MODAL (CREATE / EDIT) ── */}
      <AnimatePresence>
        {isPlanModalOpen && editingPlan && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPlanModalOpen(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-3xl bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 border border-slate-800 text-right max-h-[90vh] overflow-y-auto space-y-6"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-xl font-black text-white">
                    {isNewPlan ? 'إنشاء باقة اشتراك جديدة 🚀' : `تعديل باقة: ${editingPlan.name_ar}`}
                  </h3>
                  <span className="text-xs text-slate-400">إعداد الأسعار، الحدود، ومصفوفة الصلاحيات</span>
                </div>
                <button
                  onClick={() => setIsPlanModalOpen(false)}
                  className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Validation errors */}
              {planErrors.length > 0 && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold space-y-1">
                  {planErrors.map((err, eIdx) => (
                    <div key={eIdx} className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Form Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-bold">
                {/* ID */}
                <div>
                  <label className="text-slate-300 block mb-1">معرّف الخطة (Code ID):</label>
                  <input
                    type="text"
                    disabled={!isNewPlan}
                    value={editingPlan.id || ''}
                    onChange={(e) => setEditingPlan({ ...editingPlan, id: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                    placeholder="e.g. term_pass_2026"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                    dir="ltr"
                  />
                </div>

                {/* Name AR */}
                <div>
                  <label className="text-slate-300 block mb-1">اسم الباقة (عربي):</label>
                  <input
                    type="text"
                    value={editingPlan.name_ar || ''}
                    onChange={(e) => setEditingPlan({ ...editingPlan, name_ar: e.target.value })}
                    placeholder="مثال: باقة التفوق السنوي VIP"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Name EN */}
                <div>
                  <label className="text-slate-300 block mb-1">اسم الباقة (إنجليزي):</label>
                  <input
                    type="text"
                    value={editingPlan.name_en || ''}
                    onChange={(e) => setEditingPlan({ ...editingPlan, name_en: e.target.value })}
                    placeholder="e.g. Annual VIP Pass"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                    dir="ltr"
                  />
                </div>

                {/* Billing Cycle */}
                <div>
                  <label className="text-slate-300 block mb-1">دورة الفوترة والصلاحية:</label>
                  <select
                    value={editingPlan.billing_cycle || 'term'}
                    onChange={(e) => setEditingPlan({ ...editingPlan, billing_cycle: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="term">فصلي (ترم كامل)</option>
                    <option value="annual">سنوي (عام دراسي كامل)</option>
                    <option value="free">مجاني دائم</option>
                  </select>
                </div>

                {/* Price YER */}
                <div>
                  <label className="text-slate-300 block mb-1">السعر بالريال اليمني (YER):</label>
                  <input
                    type="number"
                    min="0"
                    value={editingPlan.price_yer || 0}
                    onChange={(e) => setEditingPlan({ ...editingPlan, price_yer: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Price USD */}
                <div>
                  <label className="text-slate-300 block mb-1">السعر بالدولار الأمريكي (USD):</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={editingPlan.price_usd || 0}
                    onChange={(e) => setEditingPlan({ ...editingPlan, price_usd: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-cyan-400 font-bold focus:outline-none focus:border-cyan-500"
                  />
                </div>

                {/* Badge text */}
                <div>
                  <label className="text-slate-300 block mb-1">شارة الباقة الترويجية (Badge):</label>
                  <input
                    type="text"
                    value={editingPlan.badge_text || ''}
                    onChange={(e) => setEditingPlan({ ...editingPlan, badge_text: e.target.value })}
                    placeholder="مثال: الأكثر طلباً ⭐ أو توفير 35%"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* QoS Priority */}
                <div>
                  <label className="text-slate-300 block mb-1">أولوية الإنترنت والشبكة (QoS):</label>
                  <select
                    value={editingPlan.limits?.traffic_qos_priority || 'standard'}
                    onChange={(e) => setEditingPlan({
                      ...editingPlan,
                      limits: { ...editingPlan.limits, traffic_qos_priority: e.target.value as any }
                    })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="standard">قياسي (Standard)</option>
                    <option value="high">سريع (High Priority)</option>
                    <option value="vip">فائق VIP (Fast-Lane)</option>
                  </select>
                </div>
              </div>

              {/* Limits Matrix */}
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
                <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                  <Gem className="w-4 h-4 text-cyan-400" />
                  <span>مصفوفة الصلاحيات وحدود النقاط لهذه الباقة:</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!editingPlan.limits?.unlimited_lessons}
                      onChange={(e) => setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, unlimited_lessons: e.target.checked }
                      })}
                      className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                    />
                    <span className="text-white font-bold">وصول غير محدود للدروس (مجاناً)</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!editingPlan.limits?.classrooms_unlimited}
                      onChange={(e) => setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, classrooms_unlimited: e.target.checked }
                      })}
                      className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                    />
                    <span className="text-white font-bold">فصول افتراضية غير محدودة</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!editingPlan.limits?.almotahib_unlimited}
                      onChange={(e) => setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, almotahib_unlimited: e.target.checked }
                      })}
                      className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                    />
                    <span className="text-white font-bold">بنك المتأهب للامتحانات مفتوح</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!editingPlan.limits?.book_solutions_unlimited}
                      onChange={(e) => setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, book_solutions_unlimited: e.target.checked }
                      })}
                      className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                    />
                    <span className="text-white font-bold">حلول كتب الوزارة مفتوحة</span>
                  </label>
                </div>
              </div>

              {/* Feature Chips Management */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">المزايا التسويقية المعروضة للطلاب:</label>
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="text"
                    value={newFeatureTag}
                    onChange={(e) => setNewFeatureTag(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddFeatureTag())}
                    placeholder="اكتب ميزة ثم اضغط إضافة أو Enter..."
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddFeatureTag}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    إضافة ميزة +
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 min-h-12 p-2 bg-slate-950 rounded-2xl border border-slate-800">
                  {(editingPlan.features || []).map((feat, fIdx) => (
                    <span
                      key={fIdx}
                      className="px-2.5 py-1 bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs flex items-center gap-1.5"
                    >
                      <span>{feat}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFeatureTag(fIdx)}
                        className="hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>

                <button
                  type="button"
                  onClick={handleSavePlan}
                  disabled={savingPlan}
                  className="px-7 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black shadow-lg shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingPlan ? 'جارٍ الحفظ...' : 'حفظ الخطة وتفعيلها'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
