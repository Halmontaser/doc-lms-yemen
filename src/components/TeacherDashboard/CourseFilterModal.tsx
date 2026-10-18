import React, { useEffect } from 'react';
import { X, Check, Filter, Layers, BookOpen, Sparkles, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { StageTier, STAGE_TIERS } from '../../utils/curriculumTaxonomy';

export interface CourseFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedStage: StageTier;
  onSelectStage: (stage: StageTier) => void;
  selectedSpecialization?: string;
  onSelectSpecialization?: (spec: string) => void;
  scopeMode?: 'assigned' | 'all';
  onSelectScopeMode?: (mode: 'assigned' | 'all') => void;
  title?: string;
  description?: string;
  onApply?: () => void;
}

const COMMON_SPECIALIZATIONS = [
  'الفيزياء والرياضيات',
  'الفيزياء',
  'الرياضيات',
  'الكيمياء',
  'الأحياء والعلوم',
  'اللغة العربية',
  'اللغة الإنجليزية',
  'القرآن الكريم والتربية الإسلامية',
  'الاجتماعيات والتاريخ',
  'الحاسوب وتكنولوجيا المعلومات'
];

export const CourseFilterModal: React.FC<CourseFilterModalProps> = ({
  isOpen,
  onClose,
  selectedStage,
  onSelectStage,
  selectedSpecialization,
  onSelectSpecialization,
  scopeMode = 'assigned',
  onSelectScopeMode,
  title = 'تصفية المرحلة والتخصص الدراسي',
  description = 'اختر المرحلة التعليمية ومادة التخصص لتصفية المقررات المعروضة بدقة.',
  onApply
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleApply = () => {
    if (onApply) onApply();
    onClose();
  };

  return (
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto cursor-pointer" 
        dir="rtl"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 my-8 text-right cursor-default"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center border border-sky-500/20">
                <Filter className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">{title}</h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">{description}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scope Mode (If applicable: Assigned courses vs All curriculum) */}
          {onSelectScopeMode && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">نطاق عرض المقررات:</span>
              <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={() => onSelectScopeMode('assigned')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    scopeMode === 'assigned'
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30 font-black'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>مقررات تخصصي فقط</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectScopeMode('all')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    scopeMode === 'all'
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30 font-black'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>كافة مناهج المرحلة</span>
                </button>
              </div>
            </div>
          )}

          {/* Stage Tier Selector */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">المرحلة الدراسية:</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['secondary', 'middle', 'primary', 'all'] as StageTier[]).map(stageKey => {
                const info = STAGE_TIERS[stageKey];
                const isSelected = selectedStage === stageKey;
                return (
                  <button
                    key={stageKey}
                    type="button"
                    onClick={() => onSelectStage(stageKey)}
                    className={`p-3 rounded-2xl text-right transition-all cursor-pointer border flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 text-sky-950 dark:text-white shadow-md shadow-sky-500/10 ring-1 ring-sky-500/30'
                        : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg">{info.icon}</span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white">{info.title}</h4>
                      <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-0.5">{info.scopeLabel}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Specialization Selection (Optional) */}
          {onSelectSpecialization && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">مادة التخصص:</span>
              <div className="flex items-center gap-1.5 flex-wrap max-h-36 overflow-y-auto p-1 scrollbar-none">
                {COMMON_SPECIALIZATIONS.map(spec => {
                  const isCurrent = selectedSpecialization === spec;
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => onSelectSpecialization(spec)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        isCurrent
                          ? 'bg-sky-600 text-white border-sky-500 shadow-sm font-black'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/60 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {spec}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
            <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
              يتم تطبيق الفلترة فورياً على الجدول وقوائم المقررات.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-sky-600/30 flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>تطبيق الفلترة</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
