import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft, Play, MessageCircle, Loader2, FileText, HelpCircle, Gamepad2, Check, X } from 'lucide-react';
import { cn } from '../lib/utils';

interface TeacherAction {
  type: string;
  text: string;
  id: string;
}

interface Scene {
  id: string;
  title: string;
  type: 'slide' | 'quiz' | 'interactive';
  order: number;
  teacherActions: TeacherAction[];
  content?: {
    type: string;
    canvas?: {
      elements?: Array<{
        type: string;
        content: string;
        left: number;
        top: number;
        width: number;
        height: number;
      }>;
    };
    questions?: Array<{
      id: string;
      text: string;
      options: string[];
      correct: number;
    }>;
    url?: string;
  };
}

interface ClassroomData {
  id: string;
  stage: { languageDirective?: string; style?: string };
  scenes: Scene[];
}

interface Props {
  classroomUrl: string;
  classroomId?: string;
  onComplete?: () => void;
}

export const OpenMAICClassroom: React.FC<Props> = ({ classroomUrl, classroomId, onComplete }) => {
  const [data, setData] = useState<ClassroomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentScene, setCurrentScene] = useState(0);
  const [showSpeech, setShowSpeech] = useState(true);
  const [speechIdx, setSpeechIdx] = useState(0);
  const [selectedQuiz, setSelectedQuiz] = useState<Record<string, number>>({});
  const [quizRevealed, setQuizRevealed] = useState<Record<string, boolean>>({});
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);

    const targetFetchUrl = (classroomUrl.startsWith('http://') || classroomUrl.startsWith('https://'))
      ? `/api/proxy?url=${encodeURIComponent(classroomUrl)}`
      : classroomUrl;

    // Handle ZIP URLs (from R2) — extract classroom.json using jszip
    if (classroomUrl.endsWith('.zip') || classroomUrl.endsWith('.maic.zip')) {
      import('jszip').then(({ default: JSZip }) =>
        fetch(targetFetchUrl)
          .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); })
          .then(blob => JSZip.loadAsync(blob))
          .then(async zip => {
            const jf = zip.file(/(classroom|manifest)\.json$/i)[0];
            if (!jf) throw new Error('No classroom.json in ZIP');
            const d = JSON.parse(await jf.async('string')) as ClassroomData;
            setData(d);
            setLoading(false);
          })
      ).catch(e => { setError(e.message); setLoading(false); });
      return;
    }

    // JSON URL
    fetch(targetFetchUrl)
      .then(r => { if (!r.ok) throw new Error('Failed to load'); return r.json(); })
      .then(d => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [classroomUrl]);

  const scenes = data?.scenes || [];
  const scene = scenes[currentScene];
  const teacherActions = scene?.teacherActions || [];
  const totalScenes = scenes.length;
  const progressPct = totalScenes > 0 ? Math.round(((currentScene + 1) / totalScenes) * 100) : 0;

  const goNext = () => {
    if (currentScene < totalScenes - 1) {
      setCurrentScene(c => c + 1);
      setShowSpeech(true);
      setSpeechIdx(0);
      setSelectedQuiz({});
      setQuizRevealed({});
    } else if (!completed) {
      setCompleted(true);
      onComplete?.();
    }
  };
  const goPrev = () => {
    if (currentScene > 0) {
      setCurrentScene(c => c - 1);
      setShowSpeech(true);
      setSpeechIdx(0);
    }
  };

  // Get teacher avatar
  const teacherAvatar = data?.stage?.style === 'interactive'
    ? '/avatars/teacher.png'
    : undefined;

  // Render slide canvas elements
  const renderSlide = (content: Scene['content']) => {
    const elements = content?.canvas?.elements || [];
    if (elements.length === 0) return null;
    // Sort by top position
    const sorted = [...elements].sort((a, b) => a.top - b.top);
    return (
      <div className="relative w-full bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm" style={{ aspectRatio: '16/9', maxHeight: '60vh' }}>
        {sorted.map((el, i) => (
          <div
            key={i}
            className="absolute px-2"
            style={{
              left: `${(el.left / 1000) * 100}%`,
              top: `${(el.top / 1000) * 100}%`,
              width: `${(el.width / 1000) * 100}%`,
            }}
            dangerouslySetInnerHTML={{ __html: el.content }}
          />
        ))}
      </div>
    );
  };

  // Render quiz
  const renderQuiz = (content: Scene['content']) => {
    const questions = content?.questions || [];
    return (
      <div className="space-y-4">
        {questions.map((q, qi) => {
          const selected = selectedQuiz[q.id];
          const revealed = quizRevealed[q.id];
          const isCorrect = selected === q.correct;
          return (
            <div key={q.id} className="bg-white rounded-2xl p-5 border-2 border-slate-200 text-right">
              <p className="font-bold text-slate-800 mb-3">{q.text}</p>
              <div className="space-y-2">
                {q.options.map((opt, oi) => {
                  let btnClass = "w-full text-right p-3 rounded-xl border-2 transition-all font-medium ";
                  if (!revealed) {
                    btnClass += selected === oi ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-slate-200 hover:border-indigo-200";
                  } else {
                    if (oi === q.correct) btnClass += "border-emerald-400 bg-emerald-50 text-emerald-700";
                    else if (selected === oi) btnClass += "border-red-400 bg-red-50 text-red-700";
                    else btnClass += "border-slate-100 text-slate-400";
                  }
                  return (
                    <button
                      key={oi}
                      disabled={revealed}
                      onClick={() => setSelectedQuiz(prev => ({ ...prev, [q.id]: oi }))}
                      className={btnClass}
                    >
                      {opt}
                      {revealed && oi === q.correct && <Check size={16} className="inline mr-2 text-emerald-500" />}
                      {revealed && selected === oi && oi !== q.correct && <X size={16} className="inline mr-2 text-red-500" />}
                    </button>
                  );
                })}
              </div>
              {selected !== undefined && !revealed && (
                <button onClick={() => setQuizRevealed(prev => ({ ...prev, [q.id]: true }))} className="mt-3 px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm">
                  تحقق من الإجابة
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );

  if (error) return (
    <div className="text-center py-16 text-red-500">فشل تحميل المحتوى: {error}</div>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6" dir="rtl">
      {/* ── Header: Title + Progress ── */}
      <div className="text-center space-y-2">
        <h2 className="text-xl font-black text-slate-800">{scene?.title || 'الدرس التفاعلي'}</h2>
        <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
          <span>المشهد {currentScene + 1} من {totalScenes}</span>
          <div className="w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
            <motion.div className="h-full bg-indigo-500 rounded-full" animate={{ width: `${progressPct}%` }} />
          </div>
          <span>{progressPct}%</span>
        </div>
      </div>

      {/* ── Teacher Speech Bubble ── */}
      <AnimatePresence mode="wait">
        {showSpeech && teacherActions.length > 0 && (
          <motion.div
            key={`${currentScene}-${speechIdx}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex items-start gap-4 flex-row-reverse"
          >
            {/* Teacher Avatar */}
            <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center shrink-0 shadow-sm border-2 border-indigo-200">
              <span className="text-2xl">👩‍🏫</span>
            </div>
            {/* Speech Bubble */}
            <div className="flex-1 bg-indigo-50 rounded-2xl rounded-tr-none p-5 border-2 border-indigo-100 relative">
              <div className="absolute top-0 right-0 w-0 h-0 border-l-[12px] border-l-transparent border-b-[12px] border-b-indigo-100 -translate-y-full" />
              <p className="text-slate-700 text-base leading-relaxed font-medium">
                {teacherActions[Math.min(speechIdx, teacherActions.length - 1)]?.text}
              </p>
              {speechIdx < teacherActions.length - 1 && (
                <button
                  onClick={() => setSpeechIdx(i => i + 1)}
                  className="mt-3 px-4 py-1.5 bg-indigo-600 text-white text-sm font-bold rounded-xl flex items-center gap-1"
                >
                  <MessageCircle size={14} />
                  متابعة
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Scene Content ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentScene}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
        >
          {/* Slide */}
          {scene?.type === 'slide' && renderSlide(scene.content)}

          {/* Quiz */}
          {scene?.type === 'quiz' && renderQuiz(scene.content)}

          {/* Interactive — iframe */}
          {scene?.type === 'interactive' && scene.content?.url && (
            <div className="bg-white rounded-2xl overflow-hidden border-2 border-slate-200 shadow-sm">
              <iframe src={scene.content.url} className="w-full h-[60vh] border-0" allowFullScreen />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ── Completed State ── */}
      {completed && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-center py-8">
          <div className="text-6xl mb-4">🎉</div>
          <h3 className="text-2xl font-black text-emerald-600">أحسنت! أكملت الدرس</h3>
        </motion.div>
      )}

      {/* ── Navigation ── */}
      {!completed && (
        <div className="flex items-center justify-between pt-4 flex-row-reverse">
          <button
            onClick={goPrev}
            disabled={currentScene === 0}
            className="px-6 py-3 bg-white border-2 border-slate-200 text-slate-600 rounded-2xl font-bold disabled:opacity-30 flex items-center gap-2"
          >
            <ChevronRight size={20} />
            السابق
          </button>

          <div className="flex gap-2">
            {scenes.map((_, i) => (
              <button
                key={i}
                onClick={() => { setCurrentScene(i); setShowSpeech(true); setSpeechIdx(0); }}
                className={cn(
                  "w-3 h-3 rounded-full transition-all",
                  i === currentScene ? "bg-indigo-600 scale-125" : "bg-slate-300 hover:bg-slate-400"
                )}
              />
            ))}
          </div>

          <button
            onClick={goNext}
            className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold flex items-center gap-2 shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
          >
            {currentScene === totalScenes - 1 ? 'إنهاء' : 'التالي'}
            <ChevronLeft size={20} />
          </button>
        </div>
      )}
    </div>
  );
};
