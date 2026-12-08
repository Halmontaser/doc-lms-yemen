import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Layout,
  Loader2,
  RotateCcw,
  Search,
  Send,
  Sliders,
  UserCheck,
  X,
} from 'lucide-react';
import { FeatureAdminService } from '../../services/featureAdminService';
import { featureConfigSyncClient } from '../../features/core/featureConfigSync';
import {
  DEFAULT_UI_SETTINGS,
  type AdminUiSettingsDraftState,
  type AnimationsMode,
  type AnnouncementVariant,
  type DeepTutorMobilePlacement,
  type LessonListDensity,
  type MobileActivityLayout,
  type UiSettingsCore,
  type UiSettingsSchema,
  type UiTargetRole,
  type UserUiMetadataPayload,
} from '../../features/core/uiSettings.types';

interface UiApprovalControllerSectionProps {
  onToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export const UiApprovalControllerSection: React.FC<UiApprovalControllerSectionProps> = ({
  onToast,
}) => {
  const [state, setState] = useState<AdminUiSettingsDraftState>({
    published: DEFAULT_UI_SETTINGS,
    draft: {},
    hasDraft: false,
    publishedUpdatedAt: null,
    draftUpdatedAt: null,
  });
  const [scope, setScope] = useState<'global' | UiTargetRole>('global');
  const [formSchema, setFormSchema] = useState<UiSettingsSchema>(DEFAULT_UI_SETTINGS);
  const [isLocalPreviewing, setIsLocalPreviewing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [loading, setLoading] = useState(true);

  // Per-user UI metadata assignment state
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState<
    Array<{ id: string; full_name: string; username?: string; role: string }>
  >([]);
  const [selectedUser, setSelectedUser] = useState<{
    id: string;
    full_name: string;
    username?: string;
    role: string;
  } | null>(null);
  const [userMeta, setUserMeta] = useState<UserUiMetadataPayload>({});
  const [savingUserMeta, setSavingUserMeta] = useState(false);

  const loadUiState = async () => {
    try {
      const res = await FeatureAdminService.getUiSettingsState(20);
      setState(res);
      setFormSchema(res.hasDraft ? { ...res.published, ...res.draft } : res.published);
    } catch {
      // Keep default fallback when offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUiState();
  }, []);

  useEffect(() => {
    if (userQuery.trim().length < 2) {
      setUserResults([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await FeatureAdminService.searchUsers(userQuery);
        if (!cancelled) setUserResults(res);
      } catch {
        if (!cancelled) setUserResults([]);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [userQuery]);

  const activeScopeValues: UiSettingsCore = useMemo(() => {
    if (scope === 'global') return formSchema;
    const rolePatch = formSchema.roleOverrides?.[scope] || {};
    return {
      ...formSchema,
      ...rolePatch,
      announcementBanner: {
        ...formSchema.announcementBanner,
        ...(rolePatch.announcementBanner || {}),
      },
    };
  }, [formSchema, scope]);

  const updateScopedField = <K extends keyof UiSettingsCore>(key: K, val: UiSettingsCore[K]) => {
    setFormSchema((prev) => {
      if (scope === 'global') {
        return { ...prev, [key]: val };
      }
      return {
        ...prev,
        roleOverrides: {
          ...(prev.roleOverrides || {}),
          [scope]: {
            ...(prev.roleOverrides?.[scope] || {}),
            [key]: val,
          },
        },
      };
    });
  };

  const diffLines = useMemo(() => {
    const diffs: Array<{ label: string; from: string; to: string }> = [];
    const pub = state.published;
    const keys: Array<[keyof UiSettingsCore, string]> = [
      ['lessonListDensity', 'كثافة قائمة الدروس'],
      ['activityLayoutMobile', 'تخطيط الأنشطة (جوال)'],
      ['animationsMode', 'وضع الحركة والتمويه'],
      ['deeptutorMobilePlacement', 'موضع المعلم الذكي'],
      ['showCourseGridModalityIcons', 'أيقونات الوسائط بالمقررات'],
      ['showGuestBannerOnMobile', 'شريط الزوار بالجوال'],
      ['offlineDailyLessonLimit', 'الحد اليومي أوفلاين'],
    ];
    for (const [k, label] of keys) {
      if (JSON.stringify(pub[k]) !== JSON.stringify(formSchema[k])) {
        diffs.push({ label, from: String(pub[k]), to: String(formSchema[k]) });
      }
    }
    if (JSON.stringify(pub.announcementBanner) !== JSON.stringify(formSchema.announcementBanner)) {
      diffs.push({
        label: 'شريط الإعلان العام',
        from: pub.announcementBanner.enabled ? pub.announcementBanner.textAr : 'معطّل',
        to: formSchema.announcementBanner.enabled ? formSchema.announcementBanner.textAr : 'معطّل',
      });
    }
    if (JSON.stringify(pub.roleOverrides || {}) !== JSON.stringify(formSchema.roleOverrides || {})) {
      diffs.push({
        label: 'تخصيصات الأدوار',
        from: `${Object.keys(pub.roleOverrides || {}).length} أدوار`,
        to: `${Object.keys(formSchema.roleOverrides || {}).length} أدوار`,
      });
    }
    return diffs;
  }, [state.published, formSchema]);

  const handleToggleLocalPreview = () => {
    if (isLocalPreviewing) {
      featureConfigSyncClient.clearUiSettingOverrides();
      setIsLocalPreviewing(false);
      onToast('تم إيقاف المعاينة المحلية واستعادة الإعدادات المنشورة', 'info');
      return;
    }
    featureConfigSyncClient.setBulkUiSettingOverrides(activeScopeValues);
    setIsLocalPreviewing(true);
    onToast('تم تفعيل المعاينة الحية على جهازك فقط قبل الاعتماد', 'info');
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      const next = await FeatureAdminService.saveUiSettingsDraft(formSchema);
      setState(next);
      onToast('تم حفظ مسودة الواجهة بنجاح (غير منشورة بعد)', 'success');
    } catch (err: any) {
      onToast(err?.message || 'تعذر حفظ المسودة', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleApprovePublish = async () => {
    setPublishing(true);
    try {
      const next = await FeatureAdminService.approveAndPublishUiSettings(
        formSchema,
        'اعتماد ونشر إعدادات الواجهة من المشرف العام'
      );
      setState(next);
      setFormSchema(next.published);
      if (isLocalPreviewing) {
        featureConfigSyncClient.clearUiSettingOverrides();
        setIsLocalPreviewing(false);
      }
      onToast('تم اعتماد ونشر إعدادات الواجهة لجميع المستخدمين بنجاح ✓', 'success');
    } catch (err: any) {
      onToast(err?.message || 'تعذر اعتماد ونشر الواجهة', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleDiscardDraft = async () => {
    try {
      const next = await FeatureAdminService.discardUiSettingsDraft();
      setState(next);
      setFormSchema(next.published);
      if (isLocalPreviewing) {
        featureConfigSyncClient.clearUiSettingOverrides();
        setIsLocalPreviewing(false);
      }
      onToast('تم تجاهل المسودة والرجوع للنسخة المعتمدة', 'info');
    } catch (err: any) {
      onToast(err?.message || 'تعذر تجاهل المسودة', 'error');
    }
  };

  const handleSelectTargetUser = async (u: {
    id: string;
    full_name: string;
    username?: string;
    role: string;
  }) => {
    setSelectedUser(u);
    setUserResults([]);
    setUserQuery(u.full_name);
    try {
      const existing = await FeatureAdminService.getUserUiMetadata(u.id);
      setUserMeta(existing);
    } catch {
      setUserMeta({});
    }
  };

  const handleSaveTargetUserMeta = async (reset = false) => {
    if (!selectedUser) return;
    setSavingUserMeta(true);
    try {
      const saved = await FeatureAdminService.setUserUiMetadata(selectedUser.id, userMeta, reset);
      setUserMeta(saved);
      onToast(
        reset
          ? `تمت استعادة الإعدادات الافتراضية للمستخدم (${selectedUser.full_name})`
          : `تم اعتماد تفضيلات الواجهة للمستخدم (${selectedUser.full_name})`,
        'success'
      );
    } catch (err: any) {
      onToast(err?.message || 'تعذر حفظ تفضيلات المستخدم', 'error');
    } finally {
      setSavingUserMeta(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Section E: UI Control Draft -> Preview -> Approve Console */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center">
              <Layout className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">
                خامساً: التحكم الديناميكي بالواجهة واعتماد النشر
              </h3>
              <p className="text-xs text-slate-400">
                عدّل، عاين على جهازك، ثم اعتمد النشر الرسمي لجميع الطلاب والمعلمين وأولياء الأمور.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(state.hasDraft || diffLines.length > 0) && (
              <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-black">
                مسودة بانتظار الاعتماد ({diffLines.length || 1})
              </span>
            )}
            {isLocalPreviewing && (
              <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 text-[11px] font-black">
                معاينة محلية نشطة 👁
              </span>
            )}
          </div>
        </div>

        {/* Role Scope Tabs */}
        <div className="flex flex-wrap gap-2 bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
          {(
            [
              { id: 'global', label: 'الكل (الإعداد العام)' },
              { id: 'student', label: 'تخصيص الطلاب' },
              { id: 'teacher', label: 'تخصيص المعلمين' },
              { id: 'parent', label: 'تخصيص أولياء الأمور' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-colors cursor-pointer ${
                scope === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-6 flex items-center justify-center text-slate-400 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>جاري تحميل إعدادات الواجهة...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
              <label className="block text-xs font-bold text-slate-300">كثافة قائمة الدروس</label>
              <select
                value={activeScopeValues.lessonListDensity}
                onChange={(e) => updateScopedField('lessonListDensity', e.target.value as LessonListDensity)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-white"
              >
                <option value="minimal_one_line">صف واحد مضغوط (موصى به للجوال)</option>
                <option value="detailed">بطاقات تفصيلية</option>
              </select>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
              <label className="block text-xs font-bold text-slate-300">تخطيط أنشطة الدرس (جوال)</label>
              <select
                value={activeScopeValues.activityLayoutMobile}
                onChange={(e) => updateScopedField('activityLayoutMobile', e.target.value as MobileActivityLayout)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-white"
              >
                <option value="grid_2col">شبكة عمودين مدمجة</option>
                <option value="compact_list">قائمة عمودية سريعة</option>
              </select>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
              <label className="block text-xs font-bold text-slate-300">وضع الحركة والتمويه</label>
              <select
                value={activeScopeValues.animationsMode}
                onChange={(e) => updateScopedField('animationsMode', e.target.value as AnimationsMode)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-white"
              >
                <option value="reduced">خفيف ومتوازن (موصى به)</option>
                <option value="off">معطّل (أقصى سرعة)</option>
                <option value="full">كامل</option>
              </select>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
              <label className="block text-xs font-bold text-slate-300">موضع المعلم الذكي AI بالجوال</label>
              <select
                value={activeScopeValues.deeptutorMobilePlacement}
                onChange={(e) =>
                  updateScopedField('deeptutorMobilePlacement', e.target.value as DeepTutorMobilePlacement)
                }
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-white"
              >
                <option value="floating">زر عائم بأسفل الدرس</option>
                <option value="header">داخل شريط العنوان</option>
                <option value="hidden">إخفاء بالجوال</option>
              </select>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
              <label className="block text-xs font-bold text-slate-300">حد التحميل اليومي أوفلاين (درس/مادة)</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={activeScopeValues.offlineDailyLessonLimit}
                  onChange={(e) =>
                    updateScopedField(
                      'offlineDailyLessonLimit',
                      Math.min(20, Math.max(0, Number(e.target.value) || 0))
                    )
                  }
                  className="w-24 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-black text-white text-center"
                />
                <span className="text-[11px] text-slate-400">0 = إيقاف التحميل اليومي</span>
              </div>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-2">
              <label className="block text-xs font-bold text-slate-300">خيارات العرض الإضافية</label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeScopeValues.showCourseGridModalityIcons}
                  onChange={(e) => updateScopedField('showCourseGridModalityIcons', e.target.checked)}
                />
                <span>إظهار أيقونات الأنشطة ببطاقات الجوال</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeScopeValues.showGuestBannerOnMobile}
                  onChange={(e) => updateScopedField('showGuestBannerOnMobile', e.target.checked)}
                />
                <span>إظهار شريط تسجيل الزائر بالجوال</span>
              </label>
            </div>

            <div className="md:col-span-2 lg:col-span-3 bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-black text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeScopeValues.announcementBanner.enabled}
                    onChange={(e) =>
                      updateScopedField('announcementBanner', {
                        ...activeScopeValues.announcementBanner,
                        enabled: e.target.checked,
                      })
                    }
                  />
                  <span>تفعيل شريط الإعلان العام أعلى اللوحة وقائمة المقررات</span>
                </label>

                <select
                  value={activeScopeValues.announcementBanner.variant}
                  onChange={(e) =>
                    updateScopedField('announcementBanner', {
                      ...activeScopeValues.announcementBanner,
                      variant: e.target.value as AnnouncementVariant,
                    })
                  }
                  className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-white"
                >
                  <option value="info">معلومة (أزرق)</option>
                  <option value="warning">تنبيه مهم (عنبر)</option>
                  <option value="success">إنجاز / تهنئة (أخضر)</option>
                </select>
              </div>
              <input
                type="text"
                maxLength={280}
                placeholder="نص الإعلان للمستخدمين (يظهر فور الاعتماد والنشر)..."
                value={activeScopeValues.announcementBanner.textAr}
                onChange={(e) =>
                  updateScopedField('announcementBanner', {
                    ...activeScopeValues.announcementBanner,
                    textAr: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
              />
            </div>
          </div>
        )}

        {/* Diff Summary before Approval */}
        {diffLines.length > 0 && (
          <div className="bg-amber-950/35 border border-amber-500/30 rounded-2xl p-4 space-y-2">
            <h4 className="text-xs font-black text-amber-300">ملخص التعديلات المطلوب اعتمادها:</h4>
            <ul className="space-y-1 text-xs text-slate-200">
              {diffLines.map((d) => (
                <li key={d.label} className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{d.label}:</span>
                  <span className="text-slate-400 font-mono">{d.from}</span>
                  <span className="text-amber-400">←</span>
                  <span className="text-emerald-300 font-mono font-bold">{d.to}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Approval Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLocalPreview}
              className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border cursor-pointer ${
                isLocalPreviewing
                  ? 'bg-indigo-600 text-white border-indigo-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-indigo-300 border-indigo-500/30'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isLocalPreviewing ? 'إيقاف المعاينة المحلية' : 'معاينة حية على جهازي فقط'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={savingDraft}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black border border-slate-700 cursor-pointer disabled:opacity-50"
            >
              {savingDraft ? 'جارٍ الحفظ...' : 'حفظ كمسودة'}
            </button>

            {(state.hasDraft || diffLines.length > 0) && (
              <button
                type="button"
                onClick={handleDiscardDraft}
                className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>التراجع للمعتمد</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleApprovePublish}
            disabled={publishing}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black flex items-center gap-2 shadow-lg shadow-emerald-600/25 cursor-pointer"
          >
            {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>اعتماد ونشر الواجهة للجميع ✓</span>
          </button>
        </div>
      </section>

      {/* Section F: Per-User UI Metadata Provisioning */}
      <section className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">
                سادساً: تعيين تفضيلات واجهة لمستخدم محدد (User Metadata)
              </h3>
              <p className="text-xs text-slate-400">
                تفضيلات عرض وأداء فقط — لا تعدّل الصلاحيات أو الباقة أو الميزات المقفلة.
              </p>
            </div>
          </div>
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ابحث بالاسم أو username أو STU-..."
            value={userQuery}
            onChange={(e) => {
              setUserQuery(e.target.value);
              if (selectedUser && e.target.value !== selectedUser.full_name) {
                setSelectedUser(null);
              }
            }}
            className="w-full pr-10 pl-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
          />
          {userResults.length > 0 && !selectedUser && (
            <div className="absolute z-30 mt-1 w-full bg-slate-950 border border-slate-700 rounded-xl shadow-2xl max-h-48 overflow-y-auto">
              {userResults.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSelectTargetUser(u)}
                  className="w-full px-3.5 py-2 text-right hover:bg-slate-800 text-xs text-slate-200 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-bold">{u.full_name}</span>
                  <span className="text-[10px] text-slate-400">{u.role}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {selectedUser && (
          <div className="bg-slate-950/70 border border-indigo-500/30 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-black text-white">
                <Sliders className="w-4 h-4 text-indigo-400" />
                <span>المستخدم المحدد: {selectedUser.full_name}</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] text-slate-300">
                  {selectedUser.role}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedUser(null);
                  setUserQuery('');
                }}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select
                value={userMeta.lessonListDensity || ''}
                onChange={(e) =>
                  setUserMeta((m) => ({
                    ...m,
                    lessonListDensity: (e.target.value || undefined) as LessonListDensity | undefined,
                  }))
                }
                className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
              >
                <option value="">كثافة الدروس: افتراضي النظام</option>
                <option value="minimal_one_line">صف واحد مضغوط</option>
                <option value="detailed">بطاقات تفصيلية</option>
              </select>

              <select
                value={userMeta.activityLayoutMobile || ''}
                onChange={(e) =>
                  setUserMeta((m) => ({
                    ...m,
                    activityLayoutMobile: (e.target.value || undefined) as MobileActivityLayout | undefined,
                  }))
                }
                className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
              >
                <option value="">أنشطة الجوال: افتراضي النظام</option>
                <option value="grid_2col">شبكة عمودين</option>
                <option value="compact_list">قائمة مضغوطة</option>
              </select>

              <select
                value={userMeta.animationsMode || ''}
                onChange={(e) =>
                  setUserMeta((m) => ({
                    ...m,
                    animationsMode: (e.target.value || undefined) as AnimationsMode | undefined,
                  }))
                }
                className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
              >
                <option value="">الحركة والتمويه: افتراضي النظام</option>
                <option value="reduced">خفيف ومتوازن</option>
                <option value="off">معطّل تماماً</option>
                <option value="full">كامل</option>
              </select>

              <select
                value={userMeta.deeptutorMobilePlacement || ''}
                onChange={(e) =>
                  setUserMeta((m) => ({
                    ...m,
                    deeptutorMobilePlacement: (e.target.value || undefined) as DeepTutorMobilePlacement | undefined,
                  }))
                }
                className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
              >
                <option value="">المعلم الذكي: افتراضي النظام</option>
                <option value="floating">زر عائم</option>
                <option value="header">بالشريط العلوي</option>
                <option value="hidden">إخفاء بالجوال</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingUserMeta}
                onClick={() => handleSaveTargetUserMeta(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{savingUserMeta ? 'جارٍ الحفظ...' : 'حفظ واعتماد للمستخدم ✓'}</span>
              </button>
              <button
                type="button"
                disabled={savingUserMeta}
                onClick={() => handleSaveTargetUserMeta(true)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                إعادة للوضع الافتراضي
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
