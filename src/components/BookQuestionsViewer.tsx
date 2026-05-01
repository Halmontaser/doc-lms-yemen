import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { cn } from '../lib/utils';

export const BookQuestionsViewer = ({ targetId, targetType }: { targetId: string, targetType: string }) => {
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchQuestions = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('activities')
        .select('*')
        .eq('parent_id', targetId)
        .eq('parent_type', targetType);
      
      if (!error && data) {
        // filter for book quiz
        const filtered = data.filter(a => a.data?.variant === 'book quiz');
        setActivities(filtered);
      }
      setLoading(false);
    };
    fetchQuestions();
  }, [targetId, targetType]);

  if (loading) return <div className="p-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600" /></div>;

  if (activities.length === 0) {
    return <div className="p-8 bg-white rounded-2xl border text-center text-slate-500">No book questions available for this section.</div>;
  }

  // we can reuse some rendering logic
  return (
    <div className="space-y-8" dir="rtl">
      {activities.map(activity => (
        <BookQuizActivity key={activity.id} activity={activity} />
      ))}
    </div>
  );
};

const BookQuizActivity = ({ activity }: { activity: any }) => {
  const questions = activity.data?.questions || [];
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  const handleSubmit = () => {
    let corr = 0;
    questions.forEach((q: any, i: number) => {
      if (q.type === 'open') {
        // subjective or we don't score
        corr++;
      } else if (answers[i] === q.correctAnswer) {
        corr++;
      }
    });
    setScore(Math.round((corr / questions.length) * 100));
    setSubmitted(true);
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
      <div className="p-6 border-b bg-slate-50">
        <h3 className="text-xl font-bold">{activity.title}</h3>
      </div>
      <div className="p-6 space-y-8">
        {questions.map((q: any, qIdx: number) => (
          <div key={qIdx} className="space-y-4">
            <h4 className="font-semibold text-slate-800 text-lg flex gap-3 text-right" dir="rtl">
              <span className="text-slate-400">{qIdx + 1}.</span> {q.question}
            </h4>
            
            {(q.type === 'multiple-choice' || q.options?.length > 0) ? (
              <div className="grid gap-3">
                {q.options.map((opt: string, oIdx: number) => {
                  const isSelected = answers[qIdx] === oIdx;
                  const isCorrect = q.correctAnswer === oIdx;
                  let stateClass = "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100";
                  
                  if (submitted) {
                    if (isCorrect) stateClass = "bg-emerald-50 border-emerald-200 text-emerald-700";
                    else if (isSelected && !isCorrect) stateClass = "bg-red-50 border-red-200 text-red-700";
                  } else if (isSelected) {
                    stateClass = "bg-indigo-50 border-indigo-300 text-indigo-700 shadow-sm";
                  }
                  
                  return (
                    <button 
                      key={oIdx}
                      disabled={submitted}
                      onClick={() => setAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                      className={cn("w-full p-4 rounded-xl border font-medium transition-all flex items-center justify-between text-right", stateClass)}
                      dir="rtl"
                    >
                      <span>{opt}</span>
                      {submitted && isCorrect && <CheckCircle className="w-5 h-5 text-emerald-600" />}
                      {submitted && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-red-600" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <textarea 
                  disabled={submitted}
                  value={answers[qIdx] || ''}
                  onChange={e => setAnswers(prev => ({ ...prev, [qIdx]: e.target.value }))}
                  placeholder="اكتب إجابتك هنا..."
                  className="w-full text-right p-4 rounded-xl border border-slate-200 min-h-[100px] outline-none focus:ring-2 focus:ring-indigo-500"
                  dir="rtl"
                />
                {submitted && q.correctAnswer && (
                  <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100 text-right">
                    <span className="font-bold opacity-70 block text-xs mb-1">الإجابة النموذجية:</span>
                    {q.correctAnswer}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      
      {!submitted ? (
        <div className="p-6 border-t bg-slate-50">
          <button 
            onClick={handleSubmit}
            className="w-full py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition"
          >
            تقديم الإجابات
          </button>
        </div>
      ) : (
        <div className="p-6 border-t flex items-center justify-between bg-slate-50 flex-row-reverse">
           <div className="font-bold text-lg">النتيجة: {score}%</div>
           <button onClick={() => { setSubmitted(false); setAnswers({}); setScore(null); }} className="px-6 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-600 hover:bg-slate-100">
             إعادة المحاولة
           </button>
        </div>
      )}
    </div>
  );
};
