import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Filter, X, Calendar, BookOpen, RotateCcw, Check
} from 'lucide-react';
import { formatGrade, subjectCategories } from '../lib/subjectIcons';

export function shortGradeLabel(gNum: number): string {
  return gNum.toString();
}

interface FilterBarProps {
  searchTerm?: string;
  selectedTerm: string;
  selectedStage?: string;
  selectedGrade?: string;
  selectedSubject: string;
  setSelectedTerm: (v: string) => void;
  setSelectedStage?: (v: string) => void;
  setSelectedGrade?: (v: string) => void;
  setSelectedSubject: (v: string) => void;
  availableGradesMap?: Map<number, number>;
  availableSubjectsMap: Map<string, number>;
  filteredCount?: number;
  totalCount?: number;
  userRole?: string;
  /** Optional academic-year selector, rendered above the term filter. */
  yearSelector?: React.ReactNode;
  onClose: () => void;
  onReset: () => void;
}

export function FilterBar({
  selectedTerm, selectedStage = 'all', selectedGrade = 'all', selectedSubject,
  setSelectedTerm, setSelectedSubject,
  availableSubjectsMap,
  filteredCount = 0, userRole, yearSelector, onClose, onReset
}: FilterBarProps) {

  const content = (
    <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4" dir="rtl">
      {/* Clickable backdrop overlay to dismiss on touch */}
      <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md" onClick={onClose} />

      <motion.div
        initial={{ opacity: 0, y: 100 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 100 }}
        transition={{ type: 'spring', damping: 25, stiffness: 250 }}
        className="relative z-10 bg-slate-900 border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[90vh]"
      >
        {/* Mobile drag handle */}
        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-2.5 sm:hidden shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-white/10 flex justify-between items-center bg-slate-950/80 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shadow-md shrink-0">
              <Filter className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base sm:text-xl font-bold text-white">تصفية المناهج</h3>
              <p className="text-slate-400 text-[10px] sm:text-xs">اختر الفصل الدراسي والمادة</p>
            </div>
          </div>
          <button onClick={onClose} className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar space-y-5 sm:space-y-6">

          {/* 0. Academic year (only when more than one year is published) */}
          {yearSelector}

          {/* 1. Term */}
          <div>
            <h4 className="text-xs font-bold text-slate-300 flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              الفصل الدراسي
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: '1', label: 'الفصل الأول 🟢' },
                { id: '2', label: 'الفصل الثاني 🟡' },
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTerm(t.id)}
                  className={`min-h-[44px] p-2.5 rounded-2xl text-xs font-black transition-all text-center border flex items-center justify-center ${
                    selectedTerm === t.id
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-md scale-105'
                      : 'bg-slate-950/60 border-white/5 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>


          {/* 3. Subject */}
          <div>
            <h4 className="text-xs font-bold text-slate-300 flex items-center justify-between mb-2">
              <span className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-400" />
                المادة الدراسية
              </span>
              {selectedGrade !== 'all' && (
                <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                  مواد {formatGrade(parseInt(selectedGrade, 10))}
                </span>
              )}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {subjectCategories.map(cat => {
                const CatIcon = cat.icon;
                const isSelected = selectedSubject === cat.id;
                const count = cat.id === 'all'
                  ? Array.from(availableSubjectsMap.values()).reduce((a, b) => a + b, 0)
                  : (availableSubjectsMap.get(cat.id) || 0);

                if (cat.id !== 'all' && count === 0 && (selectedGrade !== 'all' || selectedStage !== 'all')) return null;

                return (
                  <button
                    key={cat.id}
                    disabled={count === 0}
                    onClick={() => setSelectedSubject(cat.id)}
                    className={`min-h-[44px] flex items-center justify-between p-2.5 rounded-2xl text-xs font-bold text-right transition-all border ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-md font-black'
                        : count === 0
                        ? 'bg-slate-950/20 border-white/5 text-slate-600 cursor-not-allowed opacity-40'
                        : 'bg-slate-950/60 border-white/5 text-slate-300 hover:bg-slate-800 active:bg-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <CatIcon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-amber-300' : 'text-slate-400'}`} />
                      <span className="truncate">{cat.name}</span>
                    </div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black shrink-0 ${isSelected ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky footer */}
        <div className="sticky bottom-0 p-3 sm:p-4 border-t border-white/10 flex items-center justify-between gap-2.5 bg-slate-950/95 backdrop-blur-md shrink-0 pb-6 sm:pb-4 safe-area-bottom">
          <button
            onClick={() => { onReset(); onClose(); }}
            className="min-h-[44px] px-3.5 py-3 rounded-2xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 active:bg-slate-600 transition-colors border border-slate-700/50 shrink-0"
          >
            كافة المناهج
          </button>
          <button
            onClick={onClose}
            className="flex-1 min-h-[44px] py-3 px-4 rounded-2xl text-xs font-bold bg-emerald-500 text-white flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
          >
            <Check className="w-4 h-4 text-white" />
            <span>تطبيق ({filteredCount} منهج)</span>
          </button>
        </div>
      </motion.div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
}
