import React, { useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DeepTutorPage as BaseDeepTutorPage } from '@courseviewer/pages/DeepTutorPage';
import { CourseContextSelector, type SelectedUnitContext } from '../components/CourseContextSelector';
import { motion, AnimatePresence } from 'motion/react';
import {
  Brain, Bookmark, Layers, X, Edit3, Sparkles,
  GraduationCap, BookOpen, ArrowLeft
} from 'lucide-react';

export const DeepTutorPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const courseUrl = searchParams.get('url');
  const hasUrlContext = !!courseUrl;

  const [selectedContexts, setSelectedContexts] = useState<SelectedUnitContext[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isPillExpanded, setIsPillExpanded] = useState(false);

  const handleSelectionChange = useCallback((contexts: SelectedUnitContext[]) => {
    setSelectedContexts(contexts);
  }, []);

  const handleRemoveUnit = useCallback((unitId: string) => {
    setSelectedContexts(prev => prev.filter(c => c.unit_id !== unitId));
  }, []);

  const handleClearAll = useCallback(() => {
    setSelectedContexts([]);
  }, []);

  const contextCount = selectedContexts.length;
  const hasContext = contextCount > 0;

  // ── URL mode: legacy JSON loading ────────────────────────────────
  if (hasUrlContext) {
    return <BaseDeepTutorPage />;
  }

  // ── Session mode: context selected, show full DeepTutor ──────────
  if (hasContext) {
    return (
      <div className="relative min-h-screen">
        <BaseDeepTutorPage selectedContexts={selectedContexts} />

        {/* Floating Context Pill — right side to avoid DeepTutorDock collision */}
        <div className="fixed bottom-5 right-5 z-[9997] flex flex-col items-end gap-2">
          <AnimatePresence>
            {isPillExpanded && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="bg-slate-900/95 border border-slate-700/80 rounded-2xl p-3 shadow-2xl backdrop-blur-xl w-72 max-h-64 overflow-y-auto custom-scrollbar"
                dir="rtl"
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5 text-cyan-400" />
                    السياق المحدد
                  </h4>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleClearAll}
                      className="text-[10px] px-2 py-0.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-colors"
                    >
                      مسح
                    </button>
                    <button onClick={() => setIsPillExpanded(false)} className="p-0.5 rounded text-slate-500 hover:text-white">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {selectedContexts.map(ctx => (
                    <div key={ctx.unit_id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-800/50 border border-slate-700/50 text-xs">
                      <div className="min-w-0">
                        <p className="text-slate-200 font-medium truncate">{ctx.unit_name}</p>
                        <p className="text-[10px] text-slate-500 truncate">{ctx.subject_name}</p>
                      </div>
                      <button
                        onClick={() => handleRemoveUnit(ctx.unit_id)}
                        className="p-1 rounded-full hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 shrink-0 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => { setIsPillExpanded(false); setIsDialogOpen(true); }}
                  className="w-full mt-2 min-h-[32px] text-[11px] rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20 transition-colors flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-3 h-3" />
                  تعديل السياق
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setIsPillExpanded(!isPillExpanded)}
            className="relative flex items-center gap-2 px-3.5 py-2.5 rounded-2xl shadow-2xl border backdrop-blur-xl bg-gradient-to-r from-cyan-600/90 via-indigo-600/90 to-purple-600/90 border-cyan-400/30 text-white shadow-cyan-500/25"
          >
            <Bookmark className="w-4 h-4" />
            <span className="text-xs font-bold">
              {contextCount} {contextCount === 1 ? 'وحدة' : 'وحدات'}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-black">
              {contextCount}
            </span>
          </motion.button>
        </div>

        <CourseContextSelector
          selected={selectedContexts}
          onSelectionChange={handleSelectionChange}
          isOpen={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          maxSelection={5}
        />
      </div>
    );
  }

  // ── Onboarding mode: no context yet, show welcome + selector ─────
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center font-sans dir-rtl p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md"
      >
        {/* Icon */}
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-2xl shadow-cyan-500/30 mx-auto mb-6">
          <Brain className="w-10 h-10 animate-pulse" />
        </div>

        <h1 className="text-2xl font-black text-white mb-2">
          DeepTutor Space
        </h1>
        <p className="text-sm text-slate-400 mb-8 leading-relaxed">
          بيئة التعلم التفاعلية الذكية — اختر الصف، المادة، والوحدات
          التي تريد دراستها وسيقوم المعلم الذكي بمساعدتك.
        </p>

        {/* Step hints */}
        <div className="flex items-center justify-center gap-3 mb-8 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800">
            <GraduationCap className="w-3.5 h-3.5 text-sky-400" />
            الصف
          </span>
          <ArrowLeft className="w-3 h-3 text-slate-700" />
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800">
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            المادة
          </span>
          <ArrowLeft className="w-3 h-3 text-slate-700" />
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800">
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            الوحدة
          </span>
        </div>

        {/* CTA */}
        <button
          onClick={() => setIsDialogOpen(true)}
          className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-sm transition-all shadow-xl shadow-cyan-500/25 active:scale-95 flex items-center gap-2 mx-auto"
        >
          <Sparkles className="w-4 h-4" />
          ابدأ باختيار السياق الدراسي
        </button>

        <p className="text-[11px] text-slate-600 mt-4">
          يمكنك اختيار حتى 5 وحدات من مواد وصفوف مختلفة
        </p>
      </motion.div>

      {/* Dialog */}
      <CourseContextSelector
        selected={selectedContexts}
        onSelectionChange={handleSelectionChange}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        maxSelection={5}
      />
    </div>
  );
};
