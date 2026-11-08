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
      className="w-full bg-blue-950 border border-blue-500/40 p-3 sm:p-4 rounded-2xl sm:rounded-3xl backdrop-blur-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-right" 
      dir="rtl"
    >
      {/* Right Side: Title & Badges */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-400 shrink-0">
          <FileText size={20} />
        </div>

        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xs sm:text-sm font-black text-white flex items-center gap-1.5">
              <span>دليل المعلم وخطة الدرس الوزارية المعتمدة</span>
              <span className="text-[10px] text-blue-300 font-bold bg-blue-900/60 px-2 py-0.5 rounded-full border border-blue-500/30">
                خاص بالمعلم
              </span>
              <span className="hidden sm:inline-flex text-[10px] text-amber-300 font-bold bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-500/30">
                مسؤولية التدريس وإدارة الأنشطة 👨‍🏫
              </span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1">
            {isMaster ? (
              <span className="text-[10px] font-bold text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles size={11} className="text-cyan-400" />
                خطة نموذجية جاهزة من المنهاج
              </span>
            ) : (
              <span className="text-[10px] font-black text-amber-300 bg-amber-950/60 border border-amber-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                نسختك الشخصية المخصصة
              </span>
            )}

            {plan && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                plan.is_public 
                  ? 'text-emerald-300 bg-emerald-950/60 border border-emerald-500/30' 
                  : 'text-amber-300 bg-amber-950/60 border border-amber-500/30'
              }`}>
                {plan.is_public ? <Globe2 size={10} /> : <Lock size={10} />}
                {plan.is_public ? 'مشاركة عامة' : 'خاصة بطلابي'}
              </span>
            )}

            {hasCustomItems && (
              <div className="flex items-center gap-1 text-[10px] text-slate-300">
                {customCounts.flashcards > 0 && (
                  <span className="bg-slate-800/80 px-1.5 py-0.5 rounded border border-white/10 flex items-center gap-0.5">
                    <Layers size={9} className="text-amber-400" />
                    +{customCounts.flashcards} بطاقة
                  </span>
                )}
                {customCounts.questions > 0 && (
                  <span className="bg-slate-800/80 px-1.5 py-0.5 rounded border border-white/10 flex items-center gap-0.5">
                    <HelpCircle size={9} className="text-sky-400" />
                    +{customCounts.questions} سؤال
                  </span>
                )}
                {customCounts.youtube > 0 && (
                  <span className="bg-slate-800/80 px-1.5 py-0.5 rounded border border-white/10 flex items-center gap-0.5">
                    <Video size={9} className="text-rose-400" />
                    +{customCounts.youtube} فيديو
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Left Side: Actions */}
      <div className="flex items-center gap-2 w-full md:w-auto justify-end shrink-0 pt-1 md:pt-0">
        <button
          onClick={onPrint}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-white/10 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95"
          title="معاينة وطباعة دفتر التحضير A4"
        >
          <Printer size={14} className="text-blue-400" />
          <span className="hidden sm:inline">طباعة A4</span>
        </button>

        {onStartSession && (
          <button
            onClick={onStartSession}
            className="px-3 py-1.5 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 hover:text-white border border-purple-500/30 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95"
            title="بدء حصة تفاعلية مباشرة مع الطلاب"
          >
            <Radio size={14} className="text-purple-400 animate-pulse" />
            <span className="hidden sm:inline">حصة مباشرة</span>
          </button>
        )}

        <button
          onClick={onOpenModal}
          className="flex-1 md:flex-initial px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
        >
          <Edit3 size={14} />
          <span>عرض وتخصيص الخطة والأنشطة</span>
        </button>
      </div>
    </div>
  );
};
