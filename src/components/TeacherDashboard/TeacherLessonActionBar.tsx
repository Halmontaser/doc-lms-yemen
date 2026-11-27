import React from 'react';
import { 
  FileText, 
  Sparkles, 
  Printer, 
  Radio, 
  Layers, 
  HelpCircle, 
  Video, 
  Lock, 
  Globe2, 
  Edit3 
} from 'lucide-react';
import { LessonPlan } from '../../services/teacherService';

interface TeacherLessonActionBarProps {
  plan: LessonPlan | null;
  isMaster: boolean;
  customCounts: { flashcards: number; questions: number; youtube: number };
  onOpenModal: () => void;
  onPrint: () => void;
  onStartSession?: () => void;
}

export const TeacherLessonActionBar: React.FC<TeacherLessonActionBarProps> = ({
  plan,
  isMaster,
  customCounts,
  onOpenModal,
  onPrint,
  onStartSession
}) => {
  const hasCustomItems = customCounts.flashcards > 0 || customCounts.questions > 0 || customCounts.youtube > 0;

  return (
    <div
      className="w-full bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-500/40 p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-right"
      dir="rtl"
    >
      {/* Right Side: Plain Arabic Title & Simple Status */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/20 border border-blue-200 dark:border-blue-400/40 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
          <FileText size={20} />
        </div>

        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>أدوات المعلم لهذا الدرس 👨‍🏫</span>
          </h3>

          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            {isMaster ? (
              <span className="text-[11px] font-bold text-cyan-800 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles size={11} className="text-cyan-600 dark:text-cyan-400" />
                خطة جاهزة للشرح المباشر
              </span>
            ) : (
              <span className="text-[11px] font-black text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/30 px-2.5 py-0.5 rounded-full">
                نسختك الشخصية المخصصة
              </span>
            )}

            {plan && (
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                plan.is_public
                  ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/30'
                  : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/30'
              }`}>
                {plan.is_public ? <Globe2 size={11} /> : <Lock size={11} />}
                {plan.is_public ? 'مشاركة عامة' : 'خاصة بطلابي'}
              </span>
            )}

            {hasCustomItems && (
              <div className="flex items-center gap-1 text-[11px] text-slate-700 dark:text-slate-300">
                {customCounts.flashcards > 0 && (
                  <span className="bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-200 dark:border-white/10 flex items-center gap-1 font-bold">
                    <Layers size={10} className="text-amber-500" />
                    +{customCounts.flashcards} بطاقة
                  </span>
                )}
                {customCounts.questions > 0 && (
                  <span className="bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-200 dark:border-white/10 flex items-center gap-1 font-bold">
                    <HelpCircle size={10} className="text-sky-500" />
                    +{customCounts.questions} سؤال
                  </span>
                )}
                {customCounts.youtube > 0 && (
                  <span className="bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-200 dark:border-white/10 flex items-center gap-1 font-bold">
                    <Video size={10} className="text-rose-500" />
                    +{customCounts.youtube} فيديو
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Left Side: Clear Plain-Arabic Primary Actions */}
      <div className="flex items-center gap-2 w-full md:w-auto justify-end shrink-0 pt-1 md:pt-0">
        {onStartSession && (
          <button
            type="button"
            onClick={onStartSession}
            className="flex-1 md:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95"
            title="بدء شرح تفاعلي مباشر مع الطلاب"
          >
            <Radio size={15} className="animate-pulse shrink-0" />
            <span>🎥 اشرح الدرس لطلابك</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenModal}
          className="flex-1 md:flex-initial min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/20 active:scale-95"
        >
          <Edit3 size={15} className="shrink-0" />
          <span>📝 تحضير وتعديل</span>
        </button>

        <button
          type="button"
          onClick={onPrint}
          className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
          title="معاينة وطباعة دفتر التحضير A4"
          aria-label="طباعة دفتر التحضير"
        >
          <Printer size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="hidden lg:inline">طباعة</span>
        </button>
      </div>
    </div>
  );
};
