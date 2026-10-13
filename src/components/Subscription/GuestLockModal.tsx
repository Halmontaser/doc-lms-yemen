import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, Sparkles, UserPlus, ArrowRight, BookOpen, CheckCircle2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface GuestLockModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  lessonName?: string;
  unitName?: string;
  onGoToFirstLesson?: () => void;
}

export const GuestLockModal: React.FC<GuestLockModalProps> = ({
  isOpen,
  onClose,
  title = 'هذا الدرس متاح للطلاب المسجلين',
  description = 'لقد قمت بتجربة الدرس الأول مجاناً! أنشئ حسابك المجاني في ثوانٍ لمتابعة كافة دروس ووحدات المقرر وتتبع إنجازاتك.',
  lessonName,
  unitName,
  onGoToFirstLesson
}) => {
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handleSignUp = () => {
    const currentPath = window.location.pathname + window.location.search;
    navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
  };

  const handleLogin = () => {
    const currentPath = window.location.pathname + window.location.search;
    navigate(`/auth?mode=login&redirect=${encodeURIComponent(currentPath)}`);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md" dir="rtl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-md bg-gradient-to-b from-slate-900 to-slate-950 border border-emerald-500/30 rounded-3xl p-6 shadow-2xl text-slate-100 overflow-hidden"
        >
          {/* Subtle Background Glow */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-4 left-4 p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header Icon */}
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-amber-400 shadow-lg shadow-emerald-950/50">
                <Lock className="w-8 h-8 text-amber-400" />
              </div>
              <span className="absolute -bottom-1 -right-1 p-1 bg-emerald-500 text-slate-950 rounded-full shadow-md">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 mb-2">
              <span>وضع الطالب الزائر — المعاينة المجانية</span>
            </span>

            <h3 className="text-lg font-black text-white mb-2 leading-tight">
              {title}
            </h3>

            {(lessonName || unitName) && (
              <div className="mb-3 px-3 py-1.5 rounded-xl bg-slate-800/60 border border-white/5 text-xs text-slate-300">
                {unitName && <span className="text-emerald-400 font-bold">{unitName} • </span>}
                {lessonName && <span className="text-slate-200">{lessonName}</span>}
              </div>
            )}

            <p className="text-xs text-slate-300 leading-relaxed mb-5">
              {description}
            </p>

            {/* Feature Highlights */}
            <div className="w-full space-y-2 mb-6 text-right bg-slate-950/60 p-3.5 rounded-2xl border border-white/5 text-[11px]">
              <div className="flex items-center gap-2 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>الوصول غير المحدود لجميع دروس ووحدات المنهج الوطني</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>حفظ تقدمك الدراسي ونتائج الاختبارات والشهادات</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>كسب الجواهر (Gems) وحضور الفصول الافتراضية التفاعلية</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="w-full space-y-2.5">
              <button
                onClick={handleSignUp}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-98 transition-all cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>إنشاء حساب مجاني في ثوانٍ 🚀</span>
              </button>

              <div className="flex items-center gap-2 w-full">
                {onGoToFirstLesson && (
                  <button
                    onClick={() => {
                      onClose();
                      onGoToFirstLesson();
                    }}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors border border-white/5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                    <span>الدرس الأول المجاني</span>
                  </button>
                )}

                <button
                  onClick={handleLogin}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors border border-white/10 cursor-pointer"
                >
                  <span>تسجيل الدخول</span>
                  <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
