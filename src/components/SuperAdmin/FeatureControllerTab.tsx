import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  CheckCircle2,
  Lock,
  EyeOff,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
  Building2,
  UserCheck,
  Trash2,
  Plus,
  Clock,
  Search,
  History,
  Crown,
  Loader2,
  Check,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { cn } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';
import { useSubscription } from '../../hooks/useSubscription';
import type { FeatureAccessState } from '../../features/core/types';
import type { SubscriptionPlan } from '../../services/subscriptionService';
import { SubscriptionAdminService } from '../../services/subscriptionAdminService';
import {
  FeatureAdminService,
  type FeatureTenantOption,
  type PlatformFeatureRow,
  type FeatureOverrideRow,
  type FeatureAuditLogRow,
} from '../../services/featureAdminService';
import { UiApprovalControllerSection } from './UiApprovalControllerSection';

const STATE_OPTIONS: Array<{
  value: FeatureAccessState;
  label: string;
  badgeClass: string;
}> = [
  { value: 'enabled', label: 'مفعّل ✅', badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  { value: 'locked', label: 'مقفل 🔒', badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  { value: 'hidden', label: 'مخفي 👁️‍🗨️', badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
];

const STATE_SHORT_LABELS: Record<FeatureAccessState, string> = {
  enabled: 'مفعّل',
  locked: 'مقفل',
  hidden: 'مخفي',
};

const CATEGORY_LABELS: Record<string, string> = {
  analytics: 'التحليلات والتتبع',
  social: 'التواصل والمجتمع',
  collaboration: 'المذاكرة الجماعية',
  ai: 'الذكاء الاصطناعي',
  content: 'المحتوى والمناهج',
  gamification: 'التحفيز والمراجعة',
};

const ROLE_TARGETS = [
  { id: 'student', label: 'الطلاب (student)' },
  { id: 'teacher', label: 'المعلمون (teacher)' },
  { id: 'parent', label: 'أولياء الأمور (parent)' },
  { id: 'school_admin', label: 'مديرو المدارس (school_admin)' },
  { id: 'supervisor', label: 'الموجهون الوزاريون (supervisor)' },
];

export const FeatureControllerTab: React.FC = () => {
  const { user, activeTenant } = useAuth();
  const { entitlements } = useSubscription();

  const [features, setFeatures] = useState<PlatformFeatureRow[]>([]);
  const [costDrafts, setCostDrafts] = useState<Record<string, number>>({});
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [tenants, setTenants] = useState<FeatureTenantOption[]>([]);
  const [overrides, setOverrides] = useState<FeatureOverrideRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<FeatureAuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Override Manager Form State
  const [targetType, setTargetType] = useState<'user' | 'tenant' | 'role'>('user');
  const [selectedFeatureId, setSelectedFeatureId] = useState<string>('deeptutor');
  const [overrideState, setOverrideState] = useState<FeatureAccessState>('enabled');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [selectedRoleTarget, setSelectedRoleTarget] = useState<string>('student');
  const [overrideReason, setOverrideReason] = useState<string>('');
  const [overrideExpiry, setOverrideExpiry] = useState<string>('');
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [userSearchResults, setUserSearchResults] = useState<
    Array<{ id: string; full_name: string; username?: string; role: string }>
  >([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [creatingOverride, setCreatingOverride] = useState(false);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [featRows, planRows, tenantRows, overrideRows, logRows] = await Promise.all([
        FeatureAdminService.getAllFeatures(),
        SubscriptionAdminService.getAdminPlans(),
        FeatureAdminService.getTenants(),
        FeatureAdminService.getOverrides(),
        FeatureAdminService.getAuditLog(50),
      ]);
      setFeatures(featRows);
      const nextDrafts: Record<string, number> = {};
      for (const f of featRows) {
        nextDrafts[f.id] = f.unlock_cost_gems;
      }
      setCostDrafts(nextDrafts);
      setPlans(planRows);
      setTenants(tenantRows);
      setOverrides(overrideRows);
      setAuditLogs(logRows);
      setSelectedFeatureId((prev) =>
        featRows.length > 0 && !featRows.some((f) => f.id === prev) ? featRows[0].id : prev
      );
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل بيانات التحكم بالميزات', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (targetType !== 'user' || userSearchQuery.trim().length < 2) {
      setUserSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearchingUsers(true);
    const t = setTimeout(async () => {
      const res = await FeatureAdminService.searchUsers(userSearchQuery);
      if (!cancelled) {
        setUserSearchResults(res);
        setSearchingUsers(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [targetType, userSearchQuery]);

  const handleForceRefresh = async () => {
    setRefreshing(true);
    try {
      await FeatureAdminService.forceRefreshAll(
        user?.id,
        'super_admin',
        activeTenant?.id,
        entitlements?.planId || 'free'
      );
      await loadAll();
      showToast('تم تحديث الكاش وإعادة المزامنة مع الخادم بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث الكاش', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const handleUpdateFeature = async (
    featureId: string,
    updates: Parameters<typeof FeatureAdminService.updateFeature>[1]
  ) => {
    setSavingId(featureId);
    try {
      const updated = await FeatureAdminService.updateFeature(featureId, updates, user?.id);
      setFeatures((prev) => prev.map((f) => (f.id === featureId ? updated : f)));
      setCostDrafts((prev) => ({ ...prev, [featureId]: updated.unlock_cost_gems }));
      const logs = await FeatureAdminService.getAuditLog(50);
      setAuditLogs(logs);
      showToast(`تم حفظ تحديثات "${updated.name_ar}"`, 'success');
      if (updates.global_state === 'enabled') {
        try {
          confetti({ particleCount: 25, spread: 45, origin: { y: 0.7 } });
        } catch {
          // ignore
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'فشل تحديث الميزة', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handlePlanCellChange = async (
    feature: PlatformFeatureRow,
    planId: string,
    nextState: FeatureAccessState
  ) => {
    const nextMap = { ...(feature.plan_access_map || {}), [planId]: nextState };
    await handleUpdateFeature(feature.id, { plan_access_map: nextMap });
  };

  const handleCreateOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFeatureId) return;

    if (targetType === 'user' && !selectedUserId) {
      showToast('يرجى اختيار مستخدم من نتائج البحث', 'error');
      return;
    }
    if (targetType === 'tenant' && !selectedTenantId) {
      showToast('يرجى اختيار مدرسة من القائمة', 'error');
      return;
    }

    setCreatingOverride(true);
    try {
      await FeatureAdminService.createOverride({
        feature_id: selectedFeatureId,
        user_id: targetType === 'user' ? selectedUserId : null,
        tenant_id: targetType === 'tenant' ? selectedTenantId : null,
        role_target: targetType === 'role' ? selectedRoleTarget : null,
        state: overrideState,
        reason: overrideReason.trim() || null,
        expires_at: overrideExpiry ? new Date(overrideExpiry).toISOString() : null,
        created_by: user?.id || null,
      });

      const [nextOverrides, nextLogs] = await Promise.all([
        FeatureAdminService.getOverrides(),
        FeatureAdminService.getAuditLog(50),
      ]);
      setOverrides(nextOverrides);
      setAuditLogs(nextLogs);
      setOverrideReason('');
      setOverrideExpiry('');
      setSelectedUserId('');
      setUserSearchQuery('');
      showToast('تم إضافة الاستثناء المخصص وتحديث الصلاحيات فوراً', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر إنشاء الاستثناء', 'error');
    } finally {
      setCreatingOverride(false);
    }
  };

  const handleDeleteOverride = async (overrideId: string) => {
    try {
      await FeatureAdminService.deleteOverride(overrideId, user?.id);
      setOverrides((prev) => prev.filter((o) => o.id !== overrideId));
      const nextLogs = await FeatureAdminService.getAuditLog(50);
      setAuditLogs(nextLogs);
      showToast('تم حذف الاستثناء وإعادة القاعدة الافتراضية', 'info');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف الاستثناء', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[320px] flex flex-col items-center justify-center gap-3 text-slate-400" dir="rtl">
        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
        <span className="text-sm font-bold">جارٍ تحميل مصفوفة التحكم بالميزات والصلاحيات...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 text-right" dir="rtl">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className={cn(
              'fixed top-5 left-5 z-50 px-4 py-3 rounded-2xl border shadow-2xl flex items-center gap-2.5 text-xs font-black',
              toast.type === 'success' && 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200',
              toast.type === 'error' && 'bg-rose-950/95 border-rose-500/40 text-rose-200',
              toast.type === 'info' && 'bg-slate-900/95 border-indigo-500/40 text-indigo-200'
            )}
          >
            {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <Check className="w-4 h-4" />}
            <span>{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
            <Sliders className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white">مركز التحكم بالميزات والصلاحيات الثلاثي</h2>
            <p className="text-xs text-slate-400">
              تحكم مركزي فوري في إتاحة أو قفل أو إخفاء الميزات على مستوى المنصة والباقات والمدارس والأفراد.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-300">
            {features.length} ميزة مسجلة
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-bold text-amber-700 dark:text-amber-300">
            {overrides.length} استثناء نشط
          </span>
          <button
            onClick={handleForceRefresh}
            disabled={refreshing}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
            <span>تحديث الكاش الفوري</span>
          </button>
        </div>
      </div>

      {/* Section A: Global Feature Matrix */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>أولاً: التحكم العام بالميزات (Global Matrix)</span>
          </h3>
          <span className="text-[11px] font-bold text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 px-3 py-1 rounded-xl">
            المتحكم بالميزات هو المرجع الإلزامي لجميع الميزات الحالية والمستقبلية (الميزات الأساسية محمية من الإخفاء)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {features.map((feat) => {
            const isSaving = savingId === feat.id;
            return (
              <motion.div
                key={feat.id}
                layout
                className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm h-full"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 min-h-[44px]">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-black text-white">{feat.name_ar}</h4>
                        {feat.is_core && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                            أساسية
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 font-mono">{feat.id}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                      {CATEGORY_LABELS[feat.category] || feat.category}
                    </span>
                  </div>

                  {/* Tri-State Toggle */}
                  <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                    {STATE_OPTIONS.map((opt) => {
                      const active = feat.global_state === opt.value;
                      const disabled = isSaving || (feat.is_core && opt.value === 'hidden');
                      return (
                        <button
                          key={opt.value}
                          disabled={disabled}
                          title={
                            feat.is_core && opt.value === 'hidden'
                              ? 'الميزات الأساسية محمية من الإخفاء'
                              : undefined
                          }
                          onClick={() => handleUpdateFeature(feat.id, { global_state: opt.value })}
                          className={cn(
                            'py-2 px-2 rounded-lg text-[11px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                            active
                              ? opt.badgeClass + ' border'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                          )}
                        >
                          {opt.value === 'enabled' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {opt.value === 'locked' && <Lock className="w-3.5 h-3.5" />}
                          {opt.value === 'hidden' && <EyeOff className="w-3.5 h-3.5" />}
                          <span>{opt.label.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Points Cost & Subscription Flag */}
                <div className="grid grid-cols-2 items-end gap-3 pt-1">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">تكلفة الفتح (💎)</span>
                    <input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={costDrafts[feat.id] ?? feat.unlock_cost_gems}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setCostDrafts((prev) => ({ ...prev, [feat.id]: val }));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          (e.currentTarget as HTMLInputElement).blur();
                        }
                      }}
                      onBlur={() => {
                        const val = Math.max(0, Number(costDrafts[feat.id] ?? feat.unlock_cost_gems) || 0);
                        if (val !== feat.unlock_cost_gems) {
                          void handleUpdateFeature(feat.id, { unlock_cost_gems: val });
                        }
                      }}
                      className="w-full h-9 bg-slate-950 border border-slate-800 rounded-xl px-3 text-xs font-mono tabular-nums text-center text-white focus:outline-none focus:border-indigo-500"
                    />
                  </label>

                  <label className="h-9 flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 cursor-pointer">
                    <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1 whitespace-nowrap">
                      <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      يتطلب باقة
                    </span>
                    <input
                      type="checkbox"
                      checked={feat.requires_subscription}
                      onChange={(e) =>
                        handleUpdateFeature(feat.id, { requires_subscription: e.target.checked })
                      }
                      className="accent-amber-500 w-4 h-4 shrink-0"
                    />
                  </label>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Section B: Plan Access Matrix */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-400" />
            <span>ثانياً: مصفوفة صلاحيات الباقات (Plan Access Matrix)</span>
          </h3>
          <span className="text-[11px] text-slate-400">الباقات غير المحددة تتبع الحالة العامة تلقائياً</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-3 px-3 font-black">الميزة</th>
                {plans.map((p) => (
                  <th key={p.id} className="py-3 px-3 font-black whitespace-nowrap">
                    <div>{p.name_ar}</div>
                    <div className="text-[10px] font-mono text-slate-500">{p.id}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {features.map((feat) => (
                <tr key={feat.id} className="hover:bg-slate-800/30">
                  <td className="py-3 px-3 font-bold text-white whitespace-nowrap">{feat.name_ar}</td>
                  {plans.map((p) => {
                    const currentVal = feat.plan_access_map?.[p.id] || '';
                    return (
                      <td key={p.id} className="py-2.5 px-3">
                        <select
                          value={currentVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) {
                              const nextMap = { ...(feat.plan_access_map || {}) };
                              delete nextMap[p.id];
                              void handleUpdateFeature(feat.id, { plan_access_map: nextMap });
                            } else {
                              void handlePlanCellChange(feat, p.id, val as FeatureAccessState);
                            }
                          }}
                          className={cn(
                            'bg-slate-950 border rounded-lg pl-7 pr-3 py-1.5 min-w-[125px] text-xs font-bold focus:outline-none',
                            currentVal === 'enabled' && 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
                            currentVal === 'locked' && 'border-amber-500/40 text-amber-700 dark:text-amber-300',
                            currentVal === 'hidden' && 'border-rose-500/40 text-rose-700 dark:text-rose-300',
                            !currentVal && 'border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                          )}
                        >
                          <option value="">تلقائي ({STATE_SHORT_LABELS[feat.global_state]})</option>
                          <option value="enabled">مفعّل ✅</option>
                          <option value="locked">مقفل 🔒</option>
                          {!feat.is_core && <option value="hidden">مخفي 👁️</option>}
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section C: Override Manager */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-emerald-400" />
            <span>ثالثاً: مدير الاستثناءات المخصصة (User / School / Role Overrides)</span>
          </h3>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            {overrides.length} استثناء
          </span>
        </div>

        <form onSubmit={handleCreateOverride} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 bg-slate-50 dark:bg-slate-950/70 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-slate-300">نوع المستهدف</span>
            <select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as 'user' | 'tenant' | 'role')}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="user">مستخدم محدد (طالب / معلم)</option>
              <option value="tenant">مدرسة محددة</option>
              <option value="role">دور وظيفي كامل</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-slate-300">الميزة</span>
            <select
              value={selectedFeatureId}
              onChange={(e) => setSelectedFeatureId(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            >
              {features.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name_ar} ({f.id})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-slate-300">الحالة المطلوبة</span>
            <select
              value={overrideState}
              onChange={(e) => setOverrideState(e.target.value as FeatureAccessState)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="enabled">تفعيل ✅</option>
              <option value="locked">قفل 🔒</option>
              {!features.find((f) => f.id === selectedFeatureId)?.is_core && (
                <option value="hidden">إخفاء 👁️‍🗨️</option>
              )}
            </select>
          </label>

          {targetType === 'user' && (
            <div className="space-y-1.5 lg:col-span-2 relative">
              <span className="text-xs font-bold text-slate-300">بحث عن مستخدم (الاسم / اسم المستخدم)</span>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={userSearchQuery}
                  onChange={(e) => {
                    setUserSearchQuery(e.target.value);
                    setSelectedUserId('');
                  }}
                  placeholder="ابحث باسم الطالب أو المعلم..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pr-9 pl-3 py-2 text-xs text-white"
                />
              </div>
              {searchingUsers && <p className="text-[11px] text-slate-400">جارٍ البحث...</p>}
              {userSearchResults.length > 0 && !selectedUserId && (
                <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 max-h-40 overflow-y-auto shadow-lg">
                  {userSearchResults.map((u) => (
                    <button
                      type="button"
                      key={u.id}
                      onClick={() => {
                        setSelectedUserId(u.id);
                        setUserSearchQuery(`${u.full_name} (${u.role})`);
                        setUserSearchResults([]);
                      }}
                      className="w-full px-3 py-2 text-right text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                    >
                      <span>{u.full_name}</span>
                      <span className="text-[10px] text-slate-400">{u.role}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {targetType === 'tenant' && (
            <label className="space-y-1.5 lg:col-span-2">
              <span className="text-xs font-bold text-slate-300">اختر المدرسة</span>
              <select
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="">-- اختر مدرسة --</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.slug ? `(${t.slug})` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          {targetType === 'role' && (
            <label className="space-y-1.5 lg:col-span-2">
              <span className="text-xs font-bold text-slate-300">اختر الدور الوظيفي</span>
              <select
                value={selectedRoleTarget}
                onChange={(e) => setSelectedRoleTarget(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              >
                {ROLE_TARGETS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-slate-300">تاريخ الانتهاء (اختياري)</span>
            <input
              type="datetime-local"
              value={overrideExpiry}
              onChange={(e) => setOverrideExpiry(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
          </label>

          <label className="space-y-1.5 lg:col-span-2">
            <span className="text-xs font-bold text-slate-300">سبب الاستثناء (اختياري)</span>
            <input
              type="text"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="مثال: مكافأة تفوق أو تجربة لمدرسة معتمدة..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={creatingOverride}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              {creatingOverride ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>إضافة الاستثناء</span>
            </button>
          </div>
        </form>

        {/* Active Overrides Table */}
        <div className="space-y-2">
          {overrides.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">لا توجد استثناءات مخصصة حالياً.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              {overrides.map((ov) => (
                <div
                  key={ov.id}
                  className="p-3.5 bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 font-bold">
                      {ov.feature_id}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                      {ov.user_id && <UserCheck className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />}
                      {ov.tenant_id && <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
                      {ov.role_target && <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
                      <span>
                        {ov.user_name || ov.tenant_name || ov.role_target || 'مستهدف'}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full border font-bold text-[11px]',
                        ov.state === 'enabled' && 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
                        ov.state === 'locked' && 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-300',
                        ov.state === 'hidden' && 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-300'
                      )}
                    >
                      {STATE_OPTIONS.find((s) => s.value === ov.state)?.label || ov.state}
                    </span>
                    {ov.reason && <span className="text-slate-400">• {ov.reason}</span>}
                    {ov.expires_at && (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1',
                          new Date(ov.expires_at).getTime() <= Date.now()
                            ? 'text-rose-400 font-bold'
                            : 'text-slate-500'
                        )}
                      >
                        <Clock className="w-3 h-3" />
                        {new Date(ov.expires_at).getTime() <= Date.now()
                          ? 'منتهي الصلاحية: '
                          : 'ينتهي: '}
                        {new Date(ov.expires_at).toLocaleDateString('ar-YE')}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => handleDeleteOverride(ov.id)}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-bold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section D: Audit Log */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-400" />
            <span>رابعاً: سجل التغييرات التدقيقي (Audit Log)</span>
          </h3>
          <span className="text-[11px] text-slate-400">آخر {auditLogs.length} عملية</span>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">لا توجد تغييرات مسجلة بعد.</p>
        ) : (
          <div className="max-h-80 overflow-y-auto overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
            <table className="w-full text-right text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-950 sticky top-0 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-black">الوقت</th>
                  <th className="py-2.5 px-3 font-black">المسؤول</th>
                  <th className="py-2.5 px-3 font-black">الميزة</th>
                  <th className="py-2.5 px-3 font-black">الإجراء</th>
                  <th className="py-2.5 px-3 font-black">من → إلى</th>
                  <th className="py-2.5 px-3 font-black">الهدف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap leading-relaxed">
                      {new Date(log.created_at).toLocaleString('ar-YE')}
                    </td>
                    <td className="py-2.5 px-3 text-slate-900 dark:text-slate-200 font-bold">
                      {log.performer_name || 'المشرف العام'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-indigo-700 dark:text-indigo-300">{log.feature_id}</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{log.action}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {log.old_state || '—'} → {log.new_state || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                      {log.target_type}: {log.target_id || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <UiApprovalControllerSection onToast={showToast} />
    </div>
  );
};
