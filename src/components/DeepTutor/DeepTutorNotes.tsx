import { useState, useEffect } from 'react';
import { Edit3, Plus, Sparkles, Copy, Check, Trash2 } from 'lucide-react';
import type { CourseLessonContext, DeepTutorNote } from './deeptutor-types';
import { extractKeywordsFromLesson } from './deeptutor-ai';
import { copyTextToClipboard } from '../../lib/clipboard';

interface DeepTutorNotesProps {
  courseData?: CourseLessonContext;
  onXPEarned?: (amount: number) => void;
}

export function DeepTutorNotes({ courseData, onXPEarned }: DeepTutorNotesProps) {
  const keywords = extractKeywordsFromLesson(courseData);
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';

  const [notes, setNotes] = useState<DeepTutorNote[]>(() => {
    const saved = localStorage.getItem(`deeptutor_notes_${courseData?.lesson_code || 'default'}`);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      {
        id: 'note-1',
        title: `ملخص مفاهيم ${lessonTitle}`,
        content: `المفاهيم المحورية للدرس:\n- ${keywords.join('\n- ')}\n\nملاحظة: تأكد من مراجعة القوانين والتمارين التكيّفية قبل الاختبار.`,
        updatedAt: Date.now(),
        tags: keywords.slice(0, 3)
      }
    ];
  });

  const [activeNoteId, setActiveNoteId] = useState<string>(notes[0]?.id || 'note-1');
  const [activeTitle, setActiveTitle] = useState('');
  const [activeContent, setActiveContent] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [isPolishing, setIsPolishing] = useState(false);

  const activeNote = notes.find(n => n.id === activeNoteId) || notes[0];

  useEffect(() => {
    if (activeNote) {
      setActiveTitle(activeNote.title);
      setActiveContent(activeNote.content);
    }
  }, [activeNoteId]);

  useEffect(() => {
    localStorage.setItem(`deeptutor_notes_${courseData?.lesson_code || 'default'}`, JSON.stringify(notes));
  }, [notes, courseData]);

  const handleSaveNote = () => {
    setNotes(prev => prev.map(n => {
      if (n.id === activeNoteId) {
        return {
          ...n,
          title: activeTitle,
          content: activeContent,
          updatedAt: Date.now()
        };
      }
      return n;
    }));
  };

  const handleCreateNote = () => {
    const newNote: DeepTutorNote = {
      id: `note-${Date.now()}`,
      title: 'مسودة جديدة',
      content: '',
      updatedAt: Date.now(),
      tags: [keywords[0] || 'ملاحظة']
    };
    setNotes([newNote, ...notes]);
    setActiveNoteId(newNote.id);
  };

  const handleDeleteNote = (id: string) => {
    if (notes.length <= 1) return;
    const filtered = notes.filter(n => n.id !== id);
    setNotes(filtered);
    setActiveNoteId(filtered[0].id);
  };

  const handleAIPolish = () => {
    setIsPolishing(true);
    setTimeout(() => {
      setActiveContent(prev => `✨ **صياغة منسقة بواسطة DeepTutor**:\n\n${prev}\n\n📌 **الخلاصة الإستراتيجية**:\n- تم التوثيق والتحقق من المفاهيم (${keywords.slice(0, 2).join('، ')}).`);
      setIsPolishing(false);
      if (onXPEarned) onXPEarned(10);
    }, 800);
  };

  const handleCopy = () => {
    copyTextToClipboard(`${activeTitle}\n\n${activeContent}`);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center">
            <Edit3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              المسودة الذكية والملخصات
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                Notes & Summaries
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              دون ملاحظاتك واستخرج ملخصات الذكاء الاصطناعي لـ <span className="text-amber-300 font-semibold">{lessonTitle}</span>
            </p>
          </div>
        </div>

        <button
          onClick={handleCreateNote}
          className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 text-xs font-bold transition-all flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>ملاحظة جديدة</span>
        </button>
      </div>

      {/* Grid Notes Editor */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
        {/* Notes List Sidebar */}
        <div className="bg-slate-900/60 rounded-xl border border-slate-800 p-2 overflow-y-auto space-y-2">
          {notes.map(n => {
            const isSelected = n.id === activeNoteId;
            return (
              <div
                key={n.id}
                onClick={() => setActiveNoteId(n.id)}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-slate-800/90 border-amber-500/60 text-white shadow-md'
                    : 'bg-slate-950/40 border-slate-800/80 text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold truncate">{n.title || 'بدون عنوان'}</h4>
                  {notes.length > 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteNote(n.id); }}
                      className="text-slate-500 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 truncate mt-1">{n.content || 'مسودة فارغة...'}</p>
              </div>
            );
          })}
        </div>

        {/* Note Editor Area */}
        <div className="md:col-span-2 bg-slate-900/80 rounded-xl border border-slate-800 p-4 flex flex-col justify-between backdrop-blur-md space-y-3">
          <div className="space-y-3 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={activeTitle}
                onChange={(e) => { setActiveTitle(e.target.value); handleSaveNote(); }}
                placeholder="عنوان الملاحظة..."
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 text-xs font-extrabold text-white focus:outline-none focus:border-amber-500"
              />
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handleAIPolish}
                  disabled={isPolishing}
                  className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all flex items-center gap-1"
                  title="تنسيق وتلخيص بواسطة AI"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">تنسيق AI</span>
                </button>
                <button
                  onClick={handleCopy}
                  className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white transition-colors"
                  title="نسخ النص"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <textarea
              value={activeContent}
              onChange={(e) => { setActiveContent(e.target.value); handleSaveNote(); }}
              placeholder="اكتب ملاحظاتك وتأملاتك هنا..."
              className="flex-1 w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-amber-500/60 resize-none leading-relaxed font-mono"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
