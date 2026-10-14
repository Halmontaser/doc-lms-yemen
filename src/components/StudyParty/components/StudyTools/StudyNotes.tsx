import React, { useState } from 'react';
import { FileText } from 'lucide-react';

export const StudyNotes: React.FC = () => {
  const [studyNotes, setStudyNotes] = useState<string>(() => {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('lms_study_party_notes') || '';
    }
    return '';
  });

  const handleNotesChange = (text: string) => {
    setStudyNotes(text);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('lms_study_party_notes', text);
    }
  };

  return (
    <div className="flex-1 flex flex-col gap-2 min-h-0">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="font-bold flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-indigo-400" />
          <span>مفكرة المذاكرة السريعة</span>
        </span>
        <span className="text-[10px] text-emerald-400">حفظ تلقائي</span>
      </div>
      <textarea
        value={studyNotes}
        onChange={(e) => handleNotesChange(e.target.value)}
        placeholder="دوّن القوانين، الملاحظات والأسئلة المشتركة أثناء الاجتماع هنا..."
        className="flex-1 w-full bg-slate-900 border border-slate-700 rounded-2xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
      />
    </div>
  );
};
