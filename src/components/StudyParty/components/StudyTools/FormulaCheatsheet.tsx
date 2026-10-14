import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { SubjectType } from '../../types';
import { FORMULAS_DB } from '../../constants';

interface FormulaCheatsheetProps {
  initialSubject?: SubjectType;
}

export const FormulaCheatsheet: React.FC<FormulaCheatsheetProps> = ({ initialSubject = 'physics' }) => {
  const [formulaSubject, setFormulaSubject] = useState<SubjectType>(initialSubject);

  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="font-bold flex items-center gap-1.5 text-indigo-400">
          <BookOpen className="w-3.5 h-3.5" />
          <span>قوانين المنهج اليمني</span>
        </span>
        <span className="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">ثانوية عامة</span>
      </div>

      {/* Subject Filter Pills */}
      <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-xl text-[11px] font-bold">
        <button
          onClick={() => setFormulaSubject('physics')}
          className={cn(
            "py-1 rounded-lg transition-all text-center",
            formulaSubject === 'physics' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          )}
        >
          فيزياء
        </button>
        <button
          onClick={() => setFormulaSubject('chemistry')}
          className={cn(
            "py-1 rounded-lg transition-all text-center",
            formulaSubject === 'chemistry' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          )}
        >
          كيمياء
        </button>
        <button
          onClick={() => setFormulaSubject('math')}
          className={cn(
            "py-1 rounded-lg transition-all text-center",
            formulaSubject === 'math' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          )}
        >
          رياضيات
        </button>
      </div>

      {/* Formulas List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-right text-xs">
        {FORMULAS_DB[formulaSubject].map((item, idx) => (
          <div key={idx} className="p-3 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-1.5 hover:border-slate-700 transition-all">
            <div className="flex justify-between items-center">
              <h6 className="font-bold text-white text-xs">{item.name}</h6>
              <span className="text-[10px] text-indigo-400 font-mono font-bold bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                {item.unit}
              </span>
            </div>
            <div className="bg-slate-950 p-2 rounded-xl text-center font-mono font-bold text-emerald-400 text-xs border border-slate-800 tracking-wide" dir="ltr">
              {item.formula}
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed">{item.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
