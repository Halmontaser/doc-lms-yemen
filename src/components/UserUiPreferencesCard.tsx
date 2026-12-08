import React from 'react';
import { Check, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { useDynamicFeature, useUserUiMetadata } from '../features/core/useDynamicFeatures';
import type {
  AnimationsMode,
  DeepTutorMobilePlacement,
  LessonListDensity,
  MobileActivityLayout,
} from '../features/core/uiSettings.types';

export const UserUiPreferencesCard: React.FC = () => {
  const { metadata, effectiveSettings, saving, localOnly, error, updateMetadata, resetMetadata } =
    useUserUiMetadata();
  const deepTutorFeature = useDynamicFeature('deeptutor');

  const density = metadata.lessonListDensity || effectiveSettings.lessonListDensity;
  const mobileLayout = metadata.activityLayoutMobile || effectiveSettings.activityLayoutMobile;
  const animMode = metadata.animationsMode || effectiveSettings.animationsMode;
  const tutorPlacement = metadata.deeptutorMobilePlacement || effectiveSettings.deeptutorMobilePlacement;

  return (
    <div className="bg-slate-900/90 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden" dir="rtl">
      <div className="p-6 md:p-8 border-b border-slate-800/80 bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-sky-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-sky-600/30">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-black text-white">تخصيص الواجهة والأداء على أجهزتك</h3>
            <p className="text-xs text-slate-400">
              يتم حفظ تفضيلاتك وتطبيقها تلقائياً على المتصفح وتطبيق الأندرويد.
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-[11px] font-black border flex items-center gap-1.5 ${
            saving
              ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
              : localOnly
                ? 'bg-slate-800 border-slate-700 text-slate-300'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
          }`}
        >
          {saving ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>جارٍ المزامنة...</span>
            </>
          ) : localOnly ? (
            <span>محفوظ محلياً على هذا الجهاز</span>
          ) : (
            <>
              <Check className="w-3 h-3" />
              <span>متزامن مع حسابك</span>
            </>
          )}
        </span>
      </div>

      <div className="p-6 md:p-8 space-y-6">
        {error && (
          <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/30 text-amber-200 text-xs font-bold">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Lesson list density */}
          <div className="space-y-2">
            <label className="block text-xs font-black text-slate-300">عرض قائمة الدروس</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'minimal_one_line', label: 'مضغوط (سطر واحد)' },
                  { id: 'detailed', label: 'تفصيلي' },
                ] as Array<{ id: LessonListDensity; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void updateMetadata({ lessonListDensity: opt.id })}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-black transition-colors cursor-pointer ${
                    density === opt.id
                      ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile activity layout */}
          <div className="space-y-2">
            <label className="block text-xs font-black text-slate-300">تخطيط أنشطة الدرس (جوال)</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'grid_2col', label: 'شبكة عمودين' },
                  { id: 'compact_list', label: 'قائمة سريعة' },
                ] as Array<{ id: MobileActivityLayout; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void updateMetadata({ activityLayoutMobile: opt.id })}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-black transition-colors cursor-pointer ${
                    mobileLayout === opt.id
                      ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Animations mode */}
          <div className="space-y-2">
            <label className="block text-xs font-black text-slate-300">مستوى الحركة والتمويه (الأداء)</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'reduced', label: 'خفيف (الأسرع)' },
                  { id: 'off', label: 'بدون حركة' },
                  { id: 'full', label: 'عادي' },
                ] as Array<{ id: AnimationsMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void updateMetadata({ animationsMode: opt.id })}
                  className={`px-2.5 py-2.5 rounded-xl border text-xs font-black transition-colors cursor-pointer ${
                    animMode === opt.id
                      ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* DeepTutor placement (Feature Manager gated) */}
          {deepTutorFeature.isVisible && (
            <div className="space-y-2">
              <label className="block text-xs font-black text-slate-300">موضع المعلم الذكي AI بالجوال</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'floating', label: 'زر عائم' },
                    { id: 'header', label: 'الشريط' },
                    { id: 'hidden', label: 'إخفاء' },
                  ] as Array<{ id: DeepTutorMobilePlacement; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void updateMetadata({ deeptutorMobilePlacement: opt.id })}
                    className={`px-2.5 py-2.5 rounded-xl border text-xs font-black transition-colors cursor-pointer ${
                      tutorPlacement === opt.id
                        ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-800">
          <button
            type="button"
            disabled={saving}
            onClick={() => void resetMetadata()}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
        </div>
      </div>
    </div>
  );
};
