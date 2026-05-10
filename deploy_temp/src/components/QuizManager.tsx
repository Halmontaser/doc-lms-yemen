import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Plus, Trash2, Edit2, Save, X, PlusCircle, ListChecks, HelpCircle, AlignLeft, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface Quiz {
  quiz_id: string;
  quiz_title: string;
  description: string;
  passing_score: number;
}

interface Question {
  question_id?: string;
  question_text: string;
  question_type: string;
  options: any[];
  correct_answer: string;
  explanation?: string;
}

interface QuizManagerProps {
  targetId: string;
  targetType: string;
}

export const QuizManager: React.FC<QuizManagerProps> = ({ targetId, targetType }) => {
  const { user, activeTenant } = useAuth();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [quizForm, setQuizForm] = useState({ quiz_title: '', description: '', passing_score: 70 });

  useEffect(() => {
    fetchQuiz();
  }, [targetId, targetType]);

  const fetchQuiz = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .eq('lesson_id', targetId)
        .maybeSingle();

      if (data) {
        setQuiz(data);
        setQuizForm({ quiz_title: data.quiz_title, description: data.description || '', passing_score: data.passing_score });
        
        const { data: qData } = await supabase
          .from('quiz_questions')
          .select('*')
          .eq('quiz_id', data.quiz_id)
          .order('order_index', { ascending: true });
        
        setQuestions(qData || []);
      } else {
        setQuiz(null);
        setQuestions([]);
      }
    } catch (err) {
      console.error('Error fetching quiz:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveQuiz = async () => {
    if (!activeTenant) return;

    try {
      let quizId = quiz?.quiz_id;

      if (quizId) {
        await supabase
          .from('quizzes')
          .update(quizForm)
          .eq('quiz_id', quizId);
      } else {
        const { data, error } = await supabase
          .from('quizzes')
          .insert([{
            ...quizForm,
            tenant_id: activeTenant.id,
            lesson_id: targetId
          }])
          .select()
          .single();
        
        if (error) throw error;
        quizId = data.quiz_id;
      }

      // Save questions
      // Simple approach: delete all and re-insert
      if (quizId) {
        await supabase.from('quiz_questions').delete().eq('quiz_id', quizId);
        if (questions.length > 0) {
          const questionsToInsert = questions.map((q, idx) => {
            const { question_id, ...rest } = q;
            return {
              ...rest,
              quiz_id: quizId,
              order_index: idx
            };
          });
          await supabase.from('quiz_questions').insert(questionsToInsert);
        }
      }

      setEditing(false);
      fetchQuiz();
    } catch (err) {
      console.error('Error saving quiz:', err);
    }
  };

  const addQuestion = () => {
    setQuestions([...questions, {
      question_text: '',
      question_type: 'multiple_choice',
      options: ['', '', '', ''],
      correct_answer: '',
      explanation: ''
    }]);
  };

  const updateQuestion = (idx: number, field: keyof Question, value: any) => {
    const newQuestions = [...questions];
    
    // Handle type change resets
    if (field === 'question_type') {
      if (value === 'true_false') {
        newQuestions[idx] = { ...newQuestions[idx], question_type: value, options: ['True', 'False'], correct_answer: 'True' };
      } else if (value === 'matching') {
        newQuestions[idx] = { ...newQuestions[idx], question_type: value, options: ['Prompt 1::Target 1', 'Prompt 2::Target 2'], correct_answer: 'matching' };
      } else if (value === 'fill_in_the_blank') {
        newQuestions[idx] = { ...newQuestions[idx], question_type: value, options: ['answer1'], correct_answer: 'fill_in_the_blank', question_text: 'The capital of France is [blank].' };
      } else if (value === 'drag_text') {
        newQuestions[idx] = { ...newQuestions[idx], question_type: value, options: ['Paris', 'London'], correct_answer: JSON.stringify(['Paris']), question_text: 'The capital of France is [blank].' };
      } else if (value === 'short_answer') {
        newQuestions[idx] = { ...newQuestions[idx], question_type: value, options: [], correct_answer: '' };
      } else if (value === 'long_answer') {
        newQuestions[idx] = { ...newQuestions[idx], question_type: value, options: [], correct_answer: '' };
      } else {
        newQuestions[idx] = { ...newQuestions[idx], question_type: value, options: ['', '', '', ''], correct_answer: '' };
      }
    } else {
      newQuestions[idx] = { ...newQuestions[idx], [field]: value };
    }
    
    setQuestions(newQuestions);
  };

  const updateOption = (qIdx: number, oIdx: number, value: string) => {
    const newQuestions = [...questions];
    const newOptions = [...newQuestions[qIdx].options];
    newOptions[oIdx] = value;
    newQuestions[qIdx].options = newOptions;
    setQuestions(newQuestions);
  };

  const addOption = (qIdx: number) => {
    const newQuestions = [...questions];
    const q = newQuestions[qIdx];
    if (q.question_type === 'matching') {
      q.options.push(`Prompt ${q.options.length + 1}::Target ${q.options.length + 1}`);
    } else {
      q.options.push('');
    }
    setQuestions(newQuestions);
  };

  const removeOption = (qIdx: number, oIdx: number) => {
    const newQuestions = [...questions];
    newQuestions[qIdx].options = newQuestions[qIdx].options.filter((_, i) => i !== oIdx);
    // Re-adjust correct answer if needed
    if (newQuestions[qIdx].question_type === 'multiple_choice' && !newQuestions[qIdx].options.includes(newQuestions[qIdx].correct_answer)) {
      newQuestions[qIdx].correct_answer = newQuestions[qIdx].options[0] || '';
    }
    setQuestions(newQuestions);
  };

  if (loading) return <div className="p-4">Loading...</div>;

  if (!editing && !quiz) {
    return (
      <div className="p-8 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 text-center">
        <HelpCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-slate-900">No Quiz Created</h3>
        <p className="text-slate-500 mb-6">Add a quiz to this {targetType} to test student knowledge.</p>
        <button
          onClick={() => {
            setEditing(true);
            setQuizForm({ quiz_title: `Quiz for ${targetType}`, description: '', passing_score: 70 });
          }}
          className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-indigo-700 transition-all"
        >
          Create Quiz
        </button>
      </div>
    );
  }

  if (!editing) {
    return (
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900">{quiz.quiz_title}</h3>
            <p className="text-slate-500 text-sm">{questions.length} Questions • {quiz.passing_score}% Passing Score</p>
          </div>
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-2 text-indigo-600 font-bold hover:underline"
          >
            <Edit2 className="w-4 h-4" />
            Edit Quiz
          </button>
        </div>
        <div className="space-y-4">
          {questions.map((q, i) => (
            <div key={i} className="p-4 bg-slate-50 rounded-xl border border-slate-100">
              <p className="font-bold text-slate-900">{i + 1}. {q.question_text}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {q.options.map((opt, oi) => (
                  <div key={oi} className={cn(
                    "text-xs p-2 rounded-lg border",
                    opt === q.correct_answer ? "bg-emerald-50 border-emerald-200 text-emerald-700 font-bold" : "bg-white border-slate-100 text-slate-500"
                  )}>
                    {opt}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">Quiz Settings</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setEditing(false)}
              className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-100 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveQuiz}
              className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
            >
              <Save className="w-4 h-4" />
              Save Quiz
            </button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Quiz Title</label>
            <input
              type="text"
              value={quizForm.quiz_title}
              onChange={(e) => setQuizForm({ ...quizForm, quiz_title: e.target.value })}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Passing Score (%)</label>
            <input
              type="number"
              value={quizForm.passing_score}
              onChange={(e) => setQuizForm({ ...quizForm, passing_score: parseInt(e.target.value) })}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">Questions</h3>
          <button
            onClick={addQuestion}
            className="flex items-center gap-2 text-indigo-600 font-bold hover:bg-indigo-50 px-4 py-2 rounded-xl transition-all"
          >
            <PlusCircle className="w-5 h-5" />
            Add Question
          </button>
        </div>

        {questions.map((q, qIdx) => (
          <motion.div
            key={qIdx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 relative group"
          >
            <div className="absolute top-4 right-4 flex items-center gap-2">
              <select
                value={q.question_type}
                onChange={(e) => updateQuestion(qIdx, 'question_type', e.target.value)}
                className="px-3 py-1.5 text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg outline-none"
              >
                <option value="multiple_choice">Multiple Choice</option>
                <option value="true_false">True / False</option>
                <option value="matching">Matching</option>
                <option value="fill_in_the_blank">Fill in the Blank</option>
                <option value="drag_text">Drag Text</option>
                <option value="short_answer">Short Answer</option>
                <option value="long_answer">Long Answer</option>
              </select>
              <button
                onClick={() => setQuestions(questions.filter((_, i) => i !== qIdx))}
                className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-between items-start gap-3 mb-2 pr-40">
              <span className="w-8 h-8 shrink-0 bg-slate-900 text-white rounded-full flex items-center justify-center font-bold text-sm mt-1">
                {qIdx + 1}
              </span>
              <input
                type="text"
                placeholder="Enter your question..."
                value={q.question_text}
                onChange={(e) => updateQuestion(qIdx, 'question_text', e.target.value)}
                className="flex-1 bg-transparent border-b-2 border-slate-100 focus:border-indigo-500 outline-none py-2 text-lg font-bold text-slate-900 transition-all"
              />
            </div>

            {q.question_type === 'multiple_choice' && (
              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-700">Options & Correct Answer</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-3">
                      <button
                        onClick={() => updateQuestion(qIdx, 'correct_answer', opt)}
                        className={cn(
                          "w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-all",
                          q.correct_answer === opt && opt !== ''
                            ? "bg-emerald-500 border-emerald-500 text-white"
                            : "border-slate-200 hover:border-slate-300"
                        )}
                      >
                        {q.correct_answer === opt && opt !== '' && <ListChecks className="w-4 h-4" />}
                      </button>
                      <input
                        type="text"
                        placeholder={`Option ${oIdx + 1}`}
                        value={opt}
                        onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                        className={cn(
                          "flex-1 px-4 py-2 rounded-xl border outline-none transition-all",
                          q.correct_answer === opt && opt !== ''
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 font-bold"
                            : "border-slate-100 focus:border-indigo-500"
                        )}
                      />
                      <button onClick={() => removeOption(qIdx, oIdx)} className="text-slate-300 hover:text-red-500 rounded p-1">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <button 
                  onClick={() => addOption(qIdx)}
                  className="text-sm text-indigo-600 font-bold flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-4 h-4"/> Add Option
                </button>
              </div>
            )}

            {q.question_type === 'true_false' && (
              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-700">Select Correct Answer</label>
                <div className="flex gap-4">
                  {['True', 'False'].map((opt) => (
                    <button
                      key={opt}
                      onClick={() => updateQuestion(qIdx, 'correct_answer', opt)}
                      className={cn(
                        "flex-1 py-3 rounded-xl border-2 font-bold transition-all flex items-center justify-center gap-2",
                        q.correct_answer === opt
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      )}
                    >
                      {q.correct_answer === opt && <CheckCircle2 className="w-5 h-5"/>}
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {q.question_type === 'matching' && (
              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-700">Matching Pairs</label>
                <div className="space-y-3">
                  {q.options.map((opt, oIdx) => {
                    const [left = '', right = ''] = (opt || '').split('::');
                    return (
                      <div key={oIdx} className="flex items-center gap-3">
                        <input
                          type="text"
                          placeholder="Prompt (Left)"
                          value={left}
                          onChange={(e) => updateOption(qIdx, oIdx, `${e.target.value}::${right}`)}
                          className="flex-1 px-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                        />
                        <span className="font-bold text-slate-300">&rarr;</span>
                        <input
                          type="text"
                          placeholder="Target (Right)"
                          value={right}
                          onChange={(e) => updateOption(qIdx, oIdx, `${left}::${e.target.value}`)}
                          className="flex-1 px-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                        />
                        <button onClick={() => removeOption(qIdx, oIdx)} className="text-slate-300 hover:text-red-500 rounded p-1 shrink-0">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <button 
                  onClick={() => addOption(qIdx)}
                  className="text-sm text-indigo-600 font-bold flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-4 h-4"/> Add Pair
                </button>
              </div>
            )}

            {q.question_type === 'fill_in_the_blank' && (
              <div className="space-y-3">
                <div className="p-3 bg-indigo-50 text-indigo-800 text-sm rounded-lg">
                  Use <strong>[blank]</strong> in your question text above to create spaces for students to fill in. 
                  Provide the correct answer for each blank below.
                </div>
                <label className="block text-sm font-bold text-slate-700">Correct Answers for Blanks</label>
                <div className="space-y-3">
                  {(q.question_text.match(/\[blank\]/g) || []).map((_, bIdx) => (
                    <div key={bIdx} className="flex items-center gap-3">
                      <span className="font-bold text-slate-400 w-20">Blank {bIdx + 1}:</span>
                      <input
                        type="text"
                        placeholder="Correct answer..."
                        value={q.options[bIdx] || ''}
                        onChange={(e) => {
                          const newOpts = [...q.options];
                          newOpts[bIdx] = e.target.value;
                          updateQuestion(qIdx, 'options', newOpts);
                        }}
                        className="flex-1 px-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                      />
                    </div>
                  ))}
                  {(q.question_text.match(/\[blank\]/g) || []).length === 0 && (
                    <p className="text-slate-500 text-sm">No [blank] found in question text.</p>
                  )}
                </div>
              </div>
            )}

            {q.question_type === 'drag_text' && (
              <div className="space-y-3">
                <div className="p-3 bg-indigo-50 text-indigo-800 text-sm rounded-lg">
                  Use <strong>[blank]</strong> in your question text to create spaces for students to fill in.
                </div>
                
                <label className="block text-sm font-bold text-slate-700">Correct Answers (In Order of Blanks)</label>
                <div className="space-y-3 mb-4">
                  {(q.question_text.match(/\[blank\]/g) || []).map((_, bIdx) => {
                    let parsedCorrect = [];
                    try { parsedCorrect = JSON.parse(q.correct_answer || '[]'); } catch { parsedCorrect = []; }
                    return (
                      <div key={bIdx} className="flex items-center gap-3">
                        <span className="font-bold text-slate-400 w-20">Blank {bIdx + 1}:</span>
                        <input
                          type="text"
                          placeholder="Correct answer..."
                          value={parsedCorrect[bIdx] || ''}
                          onChange={(e) => {
                            const newArr = [...parsedCorrect];
                            newArr[bIdx] = e.target.value;
                            updateQuestion(qIdx, 'correct_answer', JSON.stringify(newArr));
                          }}
                          className="flex-1 px-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                        />
                      </div>
                    );
                  })}
                </div>

                <label className="block text-sm font-bold text-slate-700">All Draggable Options (Answers + Distractors)</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-3">
                      <input
                        type="text"
                        placeholder={`Option ${oIdx + 1}`}
                        value={opt}
                        onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                        className="flex-1 px-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                      />
                      <button onClick={() => removeOption(qIdx, oIdx)} className="text-slate-300 hover:text-red-500 rounded p-1">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <button 
                  onClick={() => addOption(qIdx)}
                  className="text-sm text-indigo-600 font-bold flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-4 h-4"/> Add Option
                </button>
              </div>
            )}

            {q.question_type === 'short_answer' && (
              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-700">Correct Answer</label>
                <input
                  type="text"
                  placeholder="Enter the correct short answer..."
                  value={q.correct_answer}
                  onChange={(e) => updateQuestion(qIdx, 'correct_answer', e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                />
              </div>
            )}

            {q.question_type === 'long_answer' && (
              <div className="space-y-3">
                <div className="p-3 bg-amber-50 text-amber-800 text-sm rounded-lg flex gap-2">
                  <HelpCircle className="w-5 h-5 shrink-0" />
                  <p>Long answer questions (essays) will require manual grading. Alternatively, AI grading can evaluate them when integrated.</p>
                </div>
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-slate-100">
              <label className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
                <AlignLeft className="w-4 h-4" /> Explanation (Optional)
              </label>
              <textarea
                placeholder="Explain the correct answer. This will be shown to the student after they submit the quiz..."
                value={q.explanation || ''}
                onChange={(e) => updateQuestion(qIdx, 'explanation', e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none min-h-[80px] resize-y"
              />
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
