import React, { useState, useMemo } from 'react';
import { BookOpen, Search, Copy, Check, Sparkles } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { SubjectType } from '../../types';
import { FORMULAS_DB } from '../../constants';
import { copyTextToClipboard } from '../../../../lib/clipboard';

interface FormulaCheatsheetProps {
  initialSubject?: SubjectType;
}

export const FormulaCheatsheet: React.FC<FormulaCheatsheetProps> = ({ initialSubject = 'physics' }) => {
  const [formulaSubject, setFormulaSubject] = useState<SubjectType>(initialSubject);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedFormula, setCopiedFormula] = useState<string | null>(null);

  const filteredFormulas = useMemo(() => {
    const list = FORMULAS_DB[formulaSubject] || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(item => 
      item.name.toLowerCase().includes(q) || 
      item.formula.toLowerCase().includes(q) || 
      item.note.toLowerCase().includes(q)
    );
  }, [formulaSubject, searchQuery]);

  const handleCopy = (formulaText: string) => {
    copyTextToClipboard(formulaText);
    setCopiedFormula(formulaText);
    setTimeout(() => setCopiedFormula(null), 1800);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-2.5 text-right">
      {/* Header */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="font-bold flex items-center gap-1.5 text-indigo-400">
          <BookOpen className="w-3.5 h-3.5" />
          <span>بنك القوانين الوزارية</span>
        </span>
        <span className="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
          المنهج اليمني 🇾🇪
        </span>
      </div>

      {/* Subject Filter Pills */}
      <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-xl text-[11px] font-bold">
        <button
          onClick={() => { setFormulaSubject('physics'); setSearchQuery(''); }}
          className={cn(
            "py-1.5 rounded-lg transition-all text-center cursor-pointer",
            formulaSubject === 'physics' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          )}
        >
          فيزياء
        </button>
        <button
          onClick={() => { setFormulaSubject('chemistry'); setSearchQuery(''); }}
          className={cn(
            "py-1.5 rounded-lg transition-all text-center cursor-pointer",
            formulaSubject === 'chemistry' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          )}
        >
          كيمياء
        </button>
        <button
          onClick={() => { setFormulaSubject('math'); setSearchQuery(''); }}
          className={cn(
            "py-1.5 rounded-lg transition-all text-center cursor-pointer",
            formulaSubject === 'math' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          )}
        >
          رياضيات
        </button>
      </div>

      {/* Live Search Input */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          placeholder="ابحث عن قانون (مثال: كولوم، نيوتن، أوم)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
        />
      </div>

      {/* Formulas List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
        {filteredFormulas.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-xs">
            لا توجد قوانين مطابقة للبحث
          </div>
        ) : (
          filteredFormulas.map((item, idx) => {
            const isCopied = copiedFormula === item.formula;
            return (
              <div 
                key={idx} 
                className="p-3 bg-slate-900/90 rounded-2xl border border-slate-800 space-y-1.5 hover:border-slate-700 transition-all group"
              >
                <div className="flex justify-between items-center">
                  <h6 className="font-bold text-white text-xs">{item.name}</h6>
                  <span className="text-[10px] text-indigo-300 font-mono font-bold bg-indigo-500/15 px-2 py-0.5 rounded border border-indigo-500/30">
                    {item.unit}
                  </span>
                </div>

                <div className="relative bg-slate-950 p-2.5 rounded-xl text-center font-mono font-bold text-emerald-400 text-xs border border-slate-800/90 tracking-wider flex items-center justify-between" dir="ltr">
                  <span className="w-full text-center">{item.formula}</span>
                  <button
                    onClick={() => handleCopy(item.formula)}
                    className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
                    title="نسخ القانون"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" />}
                  </button>
                </div>

                <p className="text-[10px] text-slate-400 leading-relaxed">{item.note}</p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
