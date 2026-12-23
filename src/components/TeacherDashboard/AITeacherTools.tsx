import React, { useState } from 'react';
import { Sparkles, Wand2, Loader2, X } from 'lucide-react';
import { aiClient } from '../../services/aiClient';

type ToolId = 'presentation' | 'rubric' | 'flashcards' | 'worksheet' | 'assessment';

const TOOLS: Array<{ id: ToolId; label: string; hint: string }> = [
  { id: 'presentation', label: 'عرض تقديمي', hint: 'شرائح الدرس' },
  { id: 'rubric', label: 'سلم تقدير', hint: 'روبرك 0-3' },
  { id: 'flashcards', label: 'بطاقات تعليمية', hint: 'مصطلحات' },
  { id: 'worksheet', label: 'ورقة عمل', hint: '3 مستويات' },
  { id: 'assessment', label: 'تصحيح إجابة', hint: 'تقييم 0-4' },
];

export function AITeacherTools() {
  const [openTool, setOpenTool] = useState<ToolId | null>(null);
  const [inputA, setInputA] = useState('');
  const [inputB, setInputB] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    if (!openTool || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      let out: any;
      switch (openTool) {
        case 'presentation':
          out = await aiClient.generatePresentation({ topic: inputA.trim(), slides: 6 });
          break;
        case 'rubric':
          out = await aiClient.generateRubric({ question: inputA.trim() });
          break;
        case 'flashcards':
          out = await aiClient.generateFlashcards({ count: 8 });
          break;
        case 'worksheet':
          out = await aiClient.generateWorksheet({ title: inputA.trim() });
          break;
        case 'assessment':
          out = await aiClient.assessOpenAnswer({ question: inputA.trim(), answer: inputB.trim() });
          break;
      }
      setResult(out);
    } catch (e: any) {
      setError(String(e?.message || 'تعذر إنشاء المحتوى حالياً.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-500/25 bg-white dark:bg-slate-900 p-4" dir="rtl">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="w-4 h-4 text-indigo-500" />
        <h4 className="text-sm font-black text-slate-900 dark:text-white">أدوات المعلم الذكية</h4>
      </div>
      <div className="flex flex-wrap gap-2">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setOpenTool(openTool === t.id ? null : t.id);
              setResult(null);
              setError('');
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-950 text-slate-700 dark:text-slate-200 transition-colors text-right"
          >
            <span>{t.label}</span>
            <span className="block text-[10px] font-normal opacity-70">{t.hint}</span>
          </button>
        ))}
      </div>
      {openTool && (
        <div className="mt-3 space-y-2 border-t border-slate-200 dark:border-slate-700 pt-3">
          <textarea
            value={inputA}
            onChange={(e) => setInputA(e.target.value)}
            rows={2}
            placeholder={openTool === 'assessment' ? 'نص السؤال المفتوح' : 'الموضوع أو السؤال (مثال: الجاذبية الكونية)'}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:border-indigo-500"
          />
          {openTool === 'assessment' && (
            <textarea
              value={inputB}
              onChange={(e) => setInputB(e.target.value)}
              rows={3}
              placeholder="إجابة الطالب"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:border-indigo-500"
            />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={run}
              disabled={loading || !inputA.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-black"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              {loading ? 'جارٍ التوليد...' : 'توليد'}
            </button>
            <button
              type="button"
              onClick={() => setOpenTool(null)}
              className="px-3 py-2 rounded-xl text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {error && <p className="text-xs text-rose-500">{error}</p>}
          {result && renderResult(openTool, result)}
        </div>
      )}
    </div>
  );
}

function renderResult(tool: ToolId, r: any) {
  if (!r) return null;
  if (tool === 'presentation') {
    return (
      <div className="space-y-2">
        <p className="text-sm font-black text-slate-900 dark:text-white">{r.title || ''}</p>
        {(r.slides || []).map((s: any, i: number) => (
          <div key={i} className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{s.title}</p>
            <ul className="text-xs text-slate-600 dark:text-slate-300 list-disc pr-4 mt-1 space-y-0.5">
              {(s.points || []).map((p: string, j: number) => (
                <li key={j}>{p}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }
  if (tool === 'rubric') {
    return (
      <div className="space-y-2">
        {(r.levels || []).map((l: any, i: number) => (
          <div key={i} className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
            <p className="text-xs font-black text-slate-800 dark:text-slate-100">
              {l.score} — {l.criteria}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{l.description}</p>
          </div>
        ))}
      </div>
    );
  }
  if (tool === 'flashcards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {(r.flashcards || []).map((f: any, i: number) => (
          <div key={i} className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
            <p className="text-xs font-black text-slate-800 dark:text-slate-100">{f.front}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{f.back}</p>
          </div>
        ))}
      </div>
    );
  }
  if (tool === 'worksheet') {
    return (
      <div className="space-y-2">
        {(r.worksheets || []).map((w: any, i: number) => (
          <div key={i} className="rounded-lg bg-slate-50 dark:bg-slate-800 p-2.5">
            <p className="text-xs font-black text-slate-800 dark:text-slate-100">
              {w.level} — {w.title}
            </p>
            {(w.exercises || []).map((x: any, j: number) => (
              <p key={j} className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                {x.question}
                {x.hint ? ' (تلميح: ' + x.hint + ')' : ''}
              </p>
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-3 space-y-1.5">
      <p className="text-sm font-black text-slate-800 dark:text-slate-100">الدرجة: {r.score} / 4</p>
      {r.feedback && <p className="text-xs text-slate-600 dark:text-slate-300">{r.feedback}</p>}
      {(r.correctPoints || []).length > 0 && (
        <p className="text-xs text-emerald-600 dark:text-emerald-400">
          نقاط صحيحة ذكرها الطالب: {(r.correctPoints || []).join('، ')}
        </p>
      )}
    </div>
  );
}
