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
  Info,
  Building2,
  Download,
  Copy,
  Printer,
  ShieldCheck,
  Search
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
import { superAdminService, NationalSchoolItem } from '../../services/superAdminService';
import { PrintableVouchersSheet } from './PrintableVouchersSheet';
import confetti from 'canvas-confetti';
import { copyTextToClipboard } from '../../lib/clipboard';

interface SuperadminPlansStudioProps {
  onBackToUserView?: () => void;
}

export const SuperadminPlansStudio: React.FC<SuperadminPlansStudioProps> = ({
  onBackToUserView
}) => {
  const [activeTab, setActiveTab] = useState<'plans' | 'school_licenses' | 'bulk_vouchers' | 'points_policy'>('plans');
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [policy, setPolicy] = useState<PointsPolicy>(DEFAULT_POINTS_POLICY);
  const [schools, setSchools] = useState<NationalSchoolItem[]>([]);
  const [loading, setLoading] = useState(true);

  // School license modal state
  const [selectedSchoolForLicense, setSelectedSchoolForLicense] = useState<NationalSchoolItem | null>(null);
  const [assigningPlanId, setAssigningPlanId] = useState('school_license');
  const [assigningMaxSeats, setAssigningMaxSeats] = useState(500);
  const [assigningDurationDays, setAssigningDurationDays] = useState(365);
  const [savingLicense, setSavingLicense] = useState(false);

  // Bulk vouchers state
  const [voucherType, setVoucherType] = useState<'subscription' | 'points'>('subscription');
  const [voucherPlanId, setVoucherPlanId] = useState('term_pass');
  const [voucherPointsAmount, setVoucherPointsAmount] = useState(100);
  const [voucherCount, setVoucherCount] = useState(25);
  const [voucherDuration, setVoucherDuration] = useState(120);
  const [voucherPrefix, setVoucherPrefix] = useState('LMS-SCH');
  const [generatedBatchCodes, setGeneratedBatchCodes] = useState<string[]>([]);
  const [generatingVouchers, setGeneratingVouchers] = useState(false);
  const [vouchersRegistry, setVouchersRegistry] = useState<any[]>([]);
  const [registryFilter, setRegistryFilter] = useState<'all' | 'subscription' | 'points'>('all');
  const [registrySearch, setRegistrySearch] = useState('');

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
  const [showPrintSheet, setShowPrintSheet] = useState(false);
  const [simScenario, setSimScenario] = useState<'conservative' | 'standard' | 'peak_exam'>('standard');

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
      const [fetchedPlans, fetchedPolicy, fetchedSchools, fetchedVouchers] = await Promise.all([
        SubscriptionAdminService.getAdminPlans(),
        SubscriptionAdminService.getPointsPolicy(),
        superAdminService.getSchools(),
        superAdminService.getVouchersList()
      ]);
      setPlans(fetchedPlans);
      setPolicy(fetchedPolicy);
      setSchools(fetchedSchools);
      setVouchersRegistry(fetchedVouchers);
    } catch (err) {
      console.error('Failed loading admin plans/policy:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAssignLicense = async () => {
    if (!selectedSchoolForLicense) return;
    setSavingLicense(true);
    try {
      await superAdminService.assignSchoolSubscription(
        selectedSchoolForLicense.id || selectedSchoolForLicense.slug,
        assigningPlanId,
        assigningMaxSeats,
        assigningDurationDays
      );
      showToast(`🎯 تم اعتماد ترخيص (${assigningPlanId}) لمدرسة ${selectedSchoolForLicense.name} بنجاح!`);
      confetti({ particleCount: 50, spread: 60 });
      setSelectedSchoolForLicense(null);
      loadData();
    } catch (e: any) {
      showToast(e.message || 'فشل تحديث ترخيص المدرسة', 'error');
    } finally {
      setSavingLicense(false);
    }
  };

  const handleGenerateBulkVouchers = async () => {
    setGeneratingVouchers(true);
    try {
      if (voucherType === 'points') {
        const res = await superAdminService.generateBulkPointVouchers(
          voucherPointsAmount,
          voucherCount,
          voucherPrefix || 'PTS-YEM'
        );
        if (res.success && res.codes) {
          setGeneratedBatchCodes(res.codes);
          showToast(`🎉 تم توليد ${res.codes.length} كرت نقاط (${voucherPointsAmount} 💎) بنجاح!`);
          confetti({ particleCount: 70, spread: 80 });
          const updated = await superAdminService.getVouchersList();
          setVouchersRegistry(updated);
        }
      } else {
        const res = await superAdminService.generateBulkSubscriptionVouchers(
          voucherPlanId,
          voucherCount,
          voucherDuration,
          voucherPrefix
        );
        if (res.success && res.codes) {
          setGeneratedBatchCodes(res.codes);
          showToast(`🎉 تم توليد ${res.codes.length} كود تفعيل اشتراك بنجاح!`);
          confetti({ particleCount: 70, spread: 80 });
          const updated = await superAdminService.getVouchersList();
          setVouchersRegistry(updated);
        }
      }
    } catch (e: any) {
      showToast(e.message || 'فشل توليد أكواد التفعيل', 'error');
    } finally {
      setGeneratingVouchers(false);
    }
  };

  const exportVouchersToCSV = () => {
    if (generatedBatchCodes.length === 0) return;
    const headers = ['م', 'كود التفعيل (Voucher Code)', 'الباقة', 'المدة (يوم)', 'تاريخ التوليد'];
    const rows = generatedBatchCodes.map((code, idx) => [
      idx + 1,
      `"${code}"`,
      `"${voucherPlanId}"`,
      voucherDuration,
      `"${new Date().toISOString().slice(0, 10)}"`
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `vouchers_${voucherPrefix}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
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
          onClick={() => setActiveTab('school_licenses')}
          className={cn(
            "px-6 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap",
            activeTab === 'school_licenses'
              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
              : "text-slate-400 hover:text-white"
          )}
        >
          <Building2 className="w-4 h-4 text-emerald-400" />
          <span>تراخيص المدارس والكوتة ({schools.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('bulk_vouchers')}
          className={cn(
            "px-6 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap",
            activeTab === 'bulk_vouchers'
              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
              : "text-slate-400 hover:text-white"
          )}
        >
          <Gift className="w-4 h-4 text-amber-400" />
          <span>كروت الشحن بالجملة</span>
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

      {/* ── TAB: SCHOOL LICENSES & QUOTAS ── */}
      {activeTab === 'school_licenses' && (
        <div className="space-y-6">
          <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <span>إدارة تراخيص المدارس وكوتة مقاعد الطلاب</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                تحديد حزم التراخيص المعتمدة وسقف مقاعد الطلاب (Max Seats) لكل مدرسة ومتابعة الاستهلاك.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {schools.map(school => (
              <div key={school.id || school.slug} className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-4 hover:border-slate-700 transition-all">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-white">{school.name}</h4>
                    <span className="text-[11px] text-slate-400">{school.governorate} • {school.city}</span>
                  </div>
                  <span className={cn(
                    "text-[10px] font-black px-2.5 py-1 rounded-full border",
                    school.accreditation_status === 'certified' 
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                  )}>
                    {school.accreditation_status === 'certified' ? 'معتمدة رسمياً' : 'قيد التدقيق'}
                  </span>
                </div>

                <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800/80 space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-300">
                    <span className="text-slate-400">الباقة الحالية:</span>
                    <span className="font-bold text-indigo-400 font-mono">{school.plan_tier || 'school_license'}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-300">
                    <span className="text-slate-400">إجمالي الطلاب المسجلين:</span>
                    <span className="font-bold text-white font-mono">{school.total_students || 0} طالب</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-300">
                    <span className="text-slate-400">المعلمون المعتمدون:</span>
                    <span className="font-bold text-white font-mono">{school.total_teachers || 0} معلم</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSelectedSchoolForLicense(school);
                    setAssigningPlanId(school.plan_tier || 'school_license');
                    setAssigningMaxSeats(school.total_students ? Math.max(school.total_students + 100, 500) : 500);
                  }}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/20"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>تعديل الباقة والكوتة ⚙️</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB: BULK VOUCHERS STUDIO ── */}
      {activeTab === 'bulk_vouchers' && (
        <div className="space-y-6">
          <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
            <div>
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Gift className="w-5 h-5 text-amber-400" />
                <span>استوديو توليد كروت الشحن الورقية والرقمية بالجملة (Bulk Vouchers)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                توليد دفعات كروت التفعيل للمقاصف والمكتبات المدرسية مع تصدير مباشر لملفات Excel/CSV وطباعة A4.
              </p>
            </div>

            {/* Voucher Type Toggle */}
            <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-2xl w-fit border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setVoucherType('subscription');
                  setVoucherPrefix('LMS-SCH');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                  voucherType === 'subscription'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>كروت اشتراكات باقات</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setVoucherType('points');
                  setVoucherPrefix('PTS-YEM');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                  voucherType === 'points'
                    ? 'bg-cyan-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Gem className="w-3.5 h-3.5" />
                <span>كروت شحن نقاط 💎 (Gems)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
              {voucherType === 'subscription' ? (
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">الخطة المستهدفة:</label>
                  <select
                    value={voucherPlanId}
                    onChange={(e) => setVoucherPlanId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="term_pass">باقة الفصل الدراسي (ترم كامل)</option>
                    <option value="annual_pro">باقة التفوق السنوية VIP</option>
                    <option value="school_license">ترخيص المدرسة الشامل</option>
                    <option value="low_data_2g_saver">باقة التوفير الريفية 2G</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">رصيد النقاط (💎):</label>
                  <select
                    value={voucherPointsAmount}
                    onChange={(e) => setVoucherPointsAmount(parseInt(e.target.value, 10))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 font-bold"
                  >
                    <option value={50}>50 نقطة (شحن خفيف)</option>
                    <option value={100}>100 نقطة (شحن دراسي قياسي)</option>
                    <option value={250}>250 نقطة (حزمة تفوق)</option>
                    <option value={500}>500 نقطة (شحن VIP ذهبي)</option>
                    <option value={1000}>1,000 نقطة (حزمة مؤسسية كبرى)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">عدد الكروت المطلوبة:</label>
                <select
                  value={voucherCount}
                  onChange={(e) => setVoucherCount(parseInt(e.target.value, 10))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value={10}>10 كروت</option>
                  <option value={25}>25 كرت (دفعة صفية)</option>
                  <option value={50}>50 كرت (دفعة مقصف)</option>
                  <option value={100}>100 كرت (دفعة مدرسة)</option>
                  <option value={250}>250 كرت (حزمة كبرى)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">مدة الصلاحية (بالأيام):</label>
                <input
                  type="number"
                  value={voucherDuration}
                  onChange={(e) => setVoucherDuration(parseInt(e.target.value, 10) || 120)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">بادئة الكود (Prefix):</label>
                <input
                  type="text"
                  value={voucherPrefix}
                  onChange={(e) => setVoucherPrefix(e.target.value.toUpperCase())}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white uppercase focus:outline-none focus:border-amber-500 font-mono"
                  placeholder={voucherType === 'points' ? 'PTS-YEM' : 'LMS-ROWAD'}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3">
              <button
                onClick={handleGenerateBulkVouchers}
                disabled={generatingVouchers}
                className={`px-6 py-2.5 disabled:opacity-50 text-slate-950 font-black rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg ${
                  voucherType === 'points'
                    ? 'bg-cyan-500 hover:bg-cyan-400 shadow-cyan-500/20'
                    : 'bg-amber-500 hover:bg-amber-400 shadow-amber-500/20'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {generatingVouchers 
                    ? 'جارٍ توليد الأكواد...' 
                    : voucherType === 'points' 
                      ? `توليد ${voucherCount} كرت نقاط (${voucherPointsAmount} 💎) 🚀` 
                      : 'توليد الدفعة الآن 🚀'}
                </span>
              </button>

              {generatedBatchCodes.length > 0 && (
                <>
                  <button
                    onClick={exportVouchersToCSV}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
                  >
                    <Download className="w-4 h-4 text-emerald-400" />
                    <span>تصدير CSV ({generatedBatchCodes.length})</span>
                  </button>
                  <button
                    onClick={() => setShowPrintSheet(true)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
                  >
                    <Printer className="w-4 h-4 text-sky-400" />
                    <span>طباعة شبكة الكروت (A4)</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {generatedBatchCodes.length > 0 && (
            <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">الأكواد المنشأة في الدفعة الحالية ({generatedBatchCodes.length}):</span>
                <span className="text-[11px] text-amber-400 font-mono">جاهزة للنسخ أو التصدير</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-72 overflow-y-auto p-1">
                {generatedBatchCodes.map((code, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      copyTextToClipboard(code);
                      showToast(`تم نسخ الكود: ${code}`);
                    }}
                    className="p-2.5 bg-slate-950 border border-slate-800 hover:border-amber-500/50 rounded-xl text-center cursor-pointer transition-all group"
                  >
                    <span className="text-xs font-mono font-bold text-slate-200 group-hover:text-amber-400 block truncate">
                      {code}
                    </span>
                    <span className="text-[9px] text-slate-500 block mt-0.5">انقر للنسخ</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── VOUCHERS REGISTRY TABLE ── */}
          <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h4 className="text-base font-black text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-amber-400" />
                  <span>سجل الكروت والتفعيل الموحد (Vouchers Registry)</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {vouchersRegistry.length} كرت
                  </span>
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  متابعة حالة الكروت الموزعة للمدارس والطلاب مع إمكانية البحث والفلترة والنسخ
                </p>
              </div>

              {/* Filter and Search Bar */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
                  {(['all', 'subscription', 'points'] as const).map(tab => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setRegistryFilter(tab)}
                      className={cn(
                        "px-3 py-1 rounded-lg transition-all cursor-pointer",
                        registryFilter === tab
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-white"
                      )}
                    >
                      {tab === 'all' ? 'الكل' : tab === 'subscription' ? 'كروت باقات 🎟️' : 'كروت نقاط 💎'}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={registrySearch}
                    onChange={(e) => setRegistrySearch(e.target.value)}
                    placeholder="بحث بالكود أو الباقة..."
                    className="bg-slate-950 border border-slate-800 text-white rounded-xl pr-8 pl-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500 w-44"
                  />
                  {registrySearch && (
                    <button
                      onClick={() => setRegistrySearch('')}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Vouchers Table */}
            {(() => {
              const filtered = vouchersRegistry.filter(v => {
                if (registryFilter === 'subscription' && v.voucher_type !== 'subscription') return false;
                if (registryFilter === 'points' && v.voucher_type !== 'points') return false;
                if (registrySearch.trim()) {
                  const q = registrySearch.toLowerCase().trim();
                  return (v.code && v.code.toLowerCase().includes(q)) ||
                         (v.plan_id && v.plan_id.toLowerCase().includes(q));
                }
                return true;
              });

              if (filtered.length === 0) {
                return (
                  <div className="p-8 text-center bg-slate-950/50 rounded-2xl border border-slate-800/80 space-y-2">
                    <Gift className="w-8 h-8 text-slate-600 mx-auto" />
                    <p className="text-xs font-bold text-slate-400">لا توجد كروت مطابقة لمعايير البحث الحالية.</p>
                  </div>
                );
              }

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-bold">
                        <th className="pb-3 pr-2">كود الكرت (Voucher Code)</th>
                        <th className="pb-3 px-3">النوع</th>
                        <th className="pb-3 px-3">القيمة / الباقة</th>
                        <th className="pb-3 px-3">تاريخ التوليد</th>
                        <th className="pb-3 px-3">الحالة</th>
                        <th className="pb-3 pl-2 text-left">إجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-medium">
                      {filtered.map(voucher => (
                        <tr key={voucher.id || voucher.code} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 pr-2">
                            <span className="font-mono font-bold text-amber-400 tracking-wider">
                              {voucher.code}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            {voucher.voucher_type === 'points' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-[11px] font-bold">
                                <Gem className="w-3 h-3" />
                                <span>شحن نقاط</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[11px] font-bold">
                                <CreditCard className="w-3 h-3" />
                                <span>باقة اشتراك</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-200">
                            {voucher.voucher_type === 'points' ? (
                              <span className="font-bold text-cyan-300 font-mono">
                                +{voucher.amount || 100} 💎
                              </span>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="font-bold text-white block">
                                  {voucher.plan_id === 'term_pass' ? 'باقة الترم الدراسي' :
                                   voucher.plan_id === 'annual_pro' ? 'الباقة السنوية VIP' :
                                   voucher.plan_id === 'school_license' ? 'ترخيص المدرسة' :
                                   voucher.plan_id || 'اشتراك قياسي'}
                                </span>
                                {voucher.duration_days && (
                                  <span className="text-[10px] text-slate-500 block font-mono">
                                    صلاحية {voucher.duration_days} يوم
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">
                            {voucher.created_at ? voucher.created_at.slice(0, 10) : '2026-10-31'}
                          </td>
                          <td className="py-3 px-3">
                            {voucher.is_redeemed ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-bold">
                                <Check className="w-3 h-3" />
                                <span>تم الاستخدام ({voucher.redeemed_at ? voucher.redeemed_at.slice(0, 10) : 'مفعل'})</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                                <Sparkles className="w-3 h-3" />
                                <span>متاح للاستخدام 🟢</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 pl-2 text-left">
                            <button
                              onClick={() => {
                                copyTextToClipboard(voucher.code);
                                showToast(`تم نسخ الكود: ${voucher.code}`);
                              }}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-all cursor-pointer"
                              title="نسخ الكود"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ── MODAL: ASSIGN SCHOOL LICENSE & QUOTA ── */}
      {selectedSchoolForLicense && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <span>ترخيص مدرسة: {selectedSchoolForLicense.name}</span>
              </h3>
              <button
                onClick={() => setSelectedSchoolForLicense(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">اختر باقة الترخيص:</label>
                <select
                  value={assigningPlanId}
                  onChange={(e) => setAssigningPlanId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="school_license">ترخيص المدارس المعتمدة الكامل (School License)</option>
                  <option value="school_starter">باقة البداية المدرسية (School Starter)</option>
                  <option value="pro">باقة التفوق المدرسية Pro</option>
                  <option value="enterprise">ترخيص المدارس الكبرى Enterprise</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">كوتة مقاعد الطلاب المرخصة (Max Seats):</label>
                <input
                  type="number"
                  value={assigningMaxSeats}
                  onChange={(e) => setAssigningMaxSeats(parseInt(e.target.value, 10) || 100)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                  placeholder="مثال: 500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">مدة الترخيص (بالأيام):</label>
                <input
                  type="number"
                  value={assigningDurationDays}
                  onChange={(e) => setAssigningDurationDays(parseInt(e.target.value, 10) || 365)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setSelectedSchoolForLicense(null)}
                className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
              >
                إلغاء
              </button>
              <button
                onClick={handleAssignLicense}
                disabled={savingLicense}
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-emerald-500/20"
              >
                {savingLicense ? 'جارٍ الحفظ...' : 'اعتماد وتفعيل الترخيص 🌟'}
              </button>
            </div>
          </motion.div>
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

          {/* Section D: Points Economy & Inflation Simulator */}
          {(() => {
            const multipliers = {
              conservative: { lessons: 1, quizzes: 0.5, unlocks: 0.5, tickets: 0.1, label: 'نشاط محافظ (درس يومياً)' },
              standard: { lessons: 2, quizzes: 1, unlocks: 1, tickets: 0.2, label: 'نشاط قياسي (درسان + اختبار)' },
              peak_exam: { lessons: 4, quizzes: 2, unlocks: 2, tickets: 0.5, label: 'موسم الامتحانات (نشاط مكثف)' }
            }[simScenario];

            const dailyEarned = Math.round((policy.lessonCompletionReward * multipliers.lessons) + (policy.quizMasteryReward * multipliers.quizzes));
            const dailyBurned = Math.max(1, Math.round((policy.defaultLessonUnlockCost * multipliers.unlocks) + (policy.defaultClassroomTicketCost * multipliers.tickets)));
            const economyRatio = parseFloat((dailyEarned / dailyBurned).toFixed(2));
            const isHealthy = economyRatio >= 1.0 && economyRatio <= 2.5;

            return (
              <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-white">مُحاكي التدفق المالي والتوازن الاقتصادي للنقاط</h3>
                      <p className="text-xs text-slate-400">تحليل فوري لمعدل الاكتساب مقابل معدل الحرق لمنع التضخم وفق دليل المنصة</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <div className="bg-slate-950 p-1 rounded-xl border border-slate-800 flex items-center gap-1 text-[11px]">
                      {(['conservative', 'standard', 'peak_exam'] as const).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setSimScenario(sc)}
                          className={cn(
                            "px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer",
                            simScenario === sc
                              ? "bg-cyan-600 text-white shadow-sm"
                              : "text-slate-400 hover:text-white"
                          )}
                        >
                          {sc === 'conservative' ? 'محافظ' : sc === 'standard' ? 'قياسي' : 'موسم الامتحانات'}
                        </button>
                      ))}
                    </div>
                    <span className={cn(
                      "text-xs font-black px-3 py-1 rounded-full border",
                      isHealthy
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                        : economyRatio > 2.5
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                          : "bg-rose-500/10 text-rose-400 border-rose-500/30"
                    )}>
                      {isHealthy
                        ? "اقتصاد متوازن ومثالي (Healthy) 🟢"
                        : economyRatio > 2.5
                          ? "مخاطر تضخم في النقاط (Inflation Risk) ⚠️"
                          : "شح نقاط قد يثبط الطلاب (Deflation) 🟡"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1 text-center">
                    <span className="text-[11px] text-slate-400 block font-bold">معدل الاكتساب اليومي للطالب:</span>
                    <span className="text-xl font-black text-amber-400 font-mono">
                      +{dailyEarned} 💎
                    </span>
                    <span className="text-[10px] text-slate-500 block">({multipliers.label})</span>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1 text-center">
                    <span className="text-[11px] text-slate-400 block font-bold">معدل الحرق والاستهلاك اليومي:</span>
                    <span className="text-xl font-black text-cyan-400 font-mono">
                      -{dailyBurned} 💎
                    </span>
                    <span className="text-[10px] text-slate-500 block">({multipliers.unlocks} دروس + {multipliers.tickets} تذاكر)</span>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-1 text-center">
                    <span className="text-[11px] text-slate-400 block font-bold">معامل التوازن الاقتصادي (Ratio):</span>
                    <span className="text-xl font-black text-emerald-400 font-mono">
                      {economyRatio}x
                    </span>
                    <span className="text-[10px] text-slate-500 block">المعيار الموصى به: 1.2x إلى 2.0x</span>
                  </div>
                </div>
              </div>
            );
          })()}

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

      {/* Printable Vouchers A4 Grid Sheet Portal */}
      <PrintableVouchersSheet
        isOpen={showPrintSheet}
        onClose={() => setShowPrintSheet(false)}
        vouchers={generatedBatchCodes.map((code, idx) => ({
          code,
          planName: plans.find(p => p.id === voucherPlanId)?.name_ar || 'باقة التفوق الفصلي والامتحانات',
          schoolName: schools.find(s => s.slug && voucherPrefix.toLowerCase().includes(s.slug.toLowerCase()))?.name || 'مدارس الجمهورية اليمنية',
          serialNumber: `SN-${String(idx + 1).padStart(4, '0')}`
        }))}
        schoolName={schools.find(s => s.slug && voucherPrefix.toLowerCase().includes(s.slug.toLowerCase()))?.name || 'مدارس الجمهورية اليمنية'}
        planName={plans.find(p => p.id === voucherPlanId)?.name_ar || 'باقة التفوق الفصلي والامتحانات'}
        batchId={`BATCH-${voucherPrefix}-${new Date().getFullYear()}`}
      />
    </div>
  );
};
