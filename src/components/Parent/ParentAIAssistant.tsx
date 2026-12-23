import React, { useState } from 'react';
import { Sparkles, Send, Loader2 } from 'lucide-react';
import { aiClient } from '../../services/aiClient';

interface ParentAIAssistantProps {
  childId?: string;
  childName?: string;
  grade?: string | number;
}

export function ParentAIAssistant({ childId, childName, grade }: ParentAIAssistantProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const ask = async () => {
    const q = question.trim();
    if (!q || loading) return;
    setLoading(true);
    setError('');
    setAnswer('');
    try {
      const res = await aiClient.parentAsk({
        childId,
        childName,
        grade: grade ? String(grade) : undefined,
        question: q,
      });
      setAnswer(String((res as any)?.answer || 'لم يتوفر رد حالياً.'));
    } catch (e: any) {
      setError(String(e?.message || 'تعذر الوصول إلى المساعد الذكي حالياً.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-indigo-950/40 border border-indigo-500/25 rounded-3xl p-5 text-right" dir="rtl">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles className="w-5 h-5 text-indigo-400" />
        <h3 className="font-black text-white text-sm">مساعد ولي الأمر الذكي</h3>
      </div>
      <p className="text-xs text-slate-400 mb-3">
        اسأل عن مستوى {childName || 'ابنك'} ونقاط قوته وضعفه ونصائح المتابعة المنزلية.
      </p>
      <textarea
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        rows={2}
        placeholder={childName ? 'مثال: كيف مستوى ' + childName + ' وما الذي أتابعه معه هذا الأسبوع؟' : 'اكتب سؤالك عن ابنك...'}
        className="w-full rounded-xl bg-slate-950/60 border border-white/10 p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50 resize-none"
      />
      <div className="flex justify-end mt-3">
        <button
          type="button"
          onClick={ask}
          disabled={loading || !question.trim()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-black transition-colors"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {loading ? 'جارٍ التحليل...' : 'اسأل'}
        </button>
      </div>
      {error && <p className="text-xs text-rose-400 mt-3">{error}</p>}
      {answer && (
        <div className="mt-3 bg-slate-950/60 border border-indigo-500/20 rounded-xl p-3 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
          {answer}
        </div>
      )}
    </div>
  );
}
