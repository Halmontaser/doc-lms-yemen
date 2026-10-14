import React, { useState } from 'react';
import { FileText, CheckCircle2, Bookmark, AlertCircle, HelpCircle, Trash2 } from 'lucide-react';

export const StudyNotes: React.FC = () => {
  const [studyNotes, setStudyNotes] = useState<string>(() => {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('lms_study_party_notes') || '';
    }
    return '';
  });

  const [lastSaved, setLastSaved] = useState<string>('محفوظ');

  const handleNotesChange = (text: string) => {
    setStudyNotes(text);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('lms_study_party_notes', text);
      setLastSaved('تم الحفظ الآن');
    }
  };

  const insertSnippet = (prefix: string) => {
    const updated = (studyNotes ? studyNotes + '\n' : '') + prefix + ' ';
    handleNotesChange(updated);
  };

  const wordCount = studyNotes.trim() ? studyNotes.trim().split(/\s+/).length : 0;

  return (
    <div className="flex-1 flex flex-col gap-2 min-h-0 text-right">
      {/* Header with save status */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="font-bold flex items-center gap-1.5 text-indigo-400">
          <FileText className="w-3.5 h-3.5" />
          <span>مفكرة المذاكرة السريعة</span>
        </span>
        <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
          <span>{lastSaved}</span>
        </span>
      </div>

      {/* Quick Snippet Inserts */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        <button
          type="button"
          onClick={() => insertSnippet('📌 قانون هـام:')}
          className="px-2 py-1 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/20 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Bookmark className="w-3 h-3" />
          <span>قانون</span>
        </button>

        <button
          type="button"
          onClick={() => insertSnippet('❓ سؤال وزاري متوقع:')}
          className="px-2 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <HelpCircle className="w-3 h-3" />
          <span>سؤال وزاري</span>
        </button>

        <button
          type="button"
          onClick={() => insertSnippet('⚠️ تنبيه للمراجعة:')}
          className="px-2 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <AlertCircle className="w-3 h-3" />
          <span>تنبيه</span>
        </button>

        {studyNotes && (
          <button
            type="button"
            onClick={() => { if (confirm('هل تود مسح الملاحظات؟')) handleNotesChange(''); }}
            className="p-1 hover:bg-slate-800 text-slate-500 hover:text-rose-400 rounded-lg text-[10px] mr-auto cursor-pointer"
            title="مسح المفكرة"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Textarea */}
      <textarea
        value={studyNotes}
        onChange={(e) => handleNotesChange(e.target.value)}
        placeholder="دوّن القوانين، الملاحظات، والأسئلة المشتركة أثناء الجلسة هنا..."
        className="flex-1 w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none leading-relaxed"
      />

      {/* Footer statistics */}
      <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
        <span>{wordCount} كلمة</span>
        <span>{studyNotes.length} حرف</span>
      </div>
    </div>
  );
};
