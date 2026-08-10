import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen, MonitorPlay, Layers, HelpCircle, X, FileText, Loader2, Video,
  Gamepad2, Presentation, PenTool, Users, ClipboardCheck, Beaker, Monitor,
  Eye, EyeOff, ChevronDown, ChevronUp, GraduationCap, Globe, CheckCircle2
} from 'lucide-react';
import { generateHtmlUrl, generateClassroomUrl } from '../lib/utils';
import { ClassroomViewer as OpenMAICViewer } from '@openmaic/viewer';
import type { ClassroomData } from '@openmaic/viewer';
import { loadClassroomFromZip, revokeClassroomUrls } from '../lib/manifest-loader';

// ─── Shared Empty / Placeholder States ────────────────────────────
export function EmptyState({ icon: Icon, message, color }: { icon: any; message: string; color: string }) {
  return (
    <div className="w-full min-h-[400px] flex flex-col items-center justify-center text-slate-400 space-y-4">
      <Icon size={52} className={color} />
      <p className="text-lg font-bold text-slate-400">{message}</p>
    </div>
  );
}

export function PlaceholderSection({ icon: Icon, title, message, color }: { icon: any; title: string; message: string; color: string }) {
  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-[450px] text-center space-y-4">
      <div className={"w-24 h-24 rounded-3xl flex items-center justify-center bg-slate-800/80 border border-white/10 shadow-xl " + color}>
        <Icon size={48} />
      </div>
      <h2 className="text-xl font-black text-white">{title}</h2>
      <p className="text-slate-400 text-sm max-w-md">{message}</p>
    </div>
  );
}

// ─── Printed Pages Viewer ─────────────────────────────────────────
export function PrintedPagesViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  if (!data.subject_code || !data.unit_code || !data.lesson_code || !data.start_page || !data.end_page) {
    return <EmptyState icon={FileText} message="لا توجد صفحات للكتاب في هذا الدرس" color="text-slate-400" />;
  }
  const url = `/api/printed-pages?subject=${encodeURIComponent(data.subject_code)}&unit=${encodeURIComponent(data.unit_code)}&lesson=${encodeURIComponent(data.lesson_code)}&start=${data.start_page}&end=${data.end_page}&bucket=${encodeURIComponent(customBuckets.printed || '')}`;
  return (
    <div className="w-full h-full min-h-[calc(100vh-120px)] relative bg-slate-950 border-0 overflow-hidden">
      <iframe src={url} className="w-full h-full border-0" title="Printed Pages" />
    </div>
  );
}

// ─── HTML Viewer (File & View) ────────────────────────────────────
export function HtmlViewer({ data, customBuckets = {}, mode = 'file' }: { data: any; customBuckets?: Record<string, string>; mode?: 'file' | 'view' }) {
  const [loading, setLoading] = useState(true);
  const [iframeKey, setIframeKey] = useState(0);
  const [zoom, setZoom] = useState(100);

  const url = generateHtmlUrl(data, customBuckets.html || '');
  const fallbackUrl = (data.subject_code && data.unit_code && data.lesson_code)
    ? `${customBuckets.html || import.meta.env.VITE_R2_HTML_BUCKET_URL || 'https://pub-a7d6ac391654484ad48d9a264e93d51.r2.dev'}/${data.subject_code}/${data.unit_code}/${data.lesson_code}/index.html`
    : '';

  const targetUrl = url || fallbackUrl;

  if (!targetUrl) {
    return <EmptyState icon={Monitor} message="رابط المحتوى التفاعلي HTML غير متوفر لهذا الدرس" color="text-slate-400" />;
  }

  return (
    <div className="w-full h-full min-h-[calc(100vh-140px)] flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl">
      {/* Control Bar */}
      <div className="h-10 bg-slate-900/90 border-b border-white/10 px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300">
        <div className="flex items-center gap-2">
          <Monitor size={16} className="text-cyan-400" />
          <span>{mode === 'view' ? 'العرض التفاعلي الشامل' : 'الكتاب التفاعلي HTML'}</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Zoom controls */}
          <div className="flex items-center gap-1 bg-slate-950 px-2 py-0.5 rounded-lg border border-white/10">
            <button onClick={() => setZoom(z => Math.max(75, z - 10))} className="hover:text-white px-1">-</button>
            <span className="font-mono text-[10px] px-1 text-cyan-300">{zoom}%</span>
            <button onClick={() => setZoom(z => Math.min(150, z + 10))} className="hover:text-white px-1">+</button>
          </div>

          {/* Refresh iframe button */}
          <button
            onClick={() => { setLoading(true); setIframeKey(k => k + 1); }}
            className="p-1 hover:bg-slate-800 rounded-md transition-colors text-slate-400 hover:text-white"
            title="إعادة تحميل المحتوى"
          >
            ↻
          </button>
        </div>
      </div>

      {/* Loader */}
      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm space-y-3">
          <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
          <p className="text-xs font-bold text-slate-400">جاري تحميل المحتوى التفاعلي...</p>
        </div>
      )}

      {/* HTML iframe content */}
      <div className="flex-1 w-full h-full relative overflow-hidden bg-white">
        <iframe
          key={iframeKey}
          src={targetUrl}
          onLoad={() => setLoading(false)}
          style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center', width: `${100 / (zoom / 100)}%`, height: `${100 / (zoom / 100)}%` }}
          className="w-full h-full border-0 transition-transform duration-200"
          title="Interactive HTML Content"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        />
      </div>
    </div>
  );
}

// ─── Content Reader ───────────────────────────────────────────────
export function ContentReader({ pages, data, customBuckets = {} }: { pages: any[]; data: any; customBuckets?: Record<string, string> }) {
  if (!pages || !pages.length) return <EmptyState icon={BookOpen} message="محتوى الدرس غير متوفر حالياً" color="text-slate-400" />;
  const url = `/api/content-html?subject=${encodeURIComponent(data.subject_code || '')}&unit=${encodeURIComponent(data.unit_code || '')}&lesson=${encodeURIComponent(data.lesson_code || '')}&bucket=${encodeURIComponent(customBuckets.images || '')}`;
  return (
    <div className="w-full h-full min-h-[calc(100vh-120px)] relative bg-slate-950 border-0 overflow-hidden">
      <iframe src={url} className="w-full h-full border-0" title="Content" />
    </div>
  );
}

// ─── Video Player ─────────────────────────────────────────────────
export function VideoPlayer({ videos }: { videos: any[] }) {
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  if (!videos || !videos.length) return <EmptyState icon={MonitorPlay} message="لا توجد فيديوهات مرتبطة بهذه الدورة" color="text-slate-400" />;

  return (
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {videos.map((v, i) => (
          <motion.div
            key={i}
            whileHover={{ scale: 1.02 }}
            onClick={() => setActiveVideo(v.video_id)}
            className="bg-slate-800/80 hover:bg-slate-800 p-4 rounded-3xl cursor-pointer border border-white/10 transition-all shadow-md flex gap-4 items-center"
          >
            <img src={v.thumbnail_url} alt={v.title} className="w-32 h-20 rounded-2xl object-cover shrink-0 border border-white/10" />
            <div className="flex-1">
              <h4 className="text-white font-bold text-sm line-clamp-2">{v.title}</h4>
              <p className="text-slate-400 text-xs mt-1">{v.channel_title}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {activeVideo && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4" onClick={() => setActiveVideo(null)}>
          <div className="w-full max-w-4xl aspect-video rounded-3xl overflow-hidden bg-black relative border border-white/20 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setActiveVideo(null)} className="absolute top-3 right-3 z-10 p-2 bg-black/70 text-white rounded-full hover:bg-black">
              <X size={20} />
            </button>
            <iframe src={`https://www.youtube.com/embed/${activeVideo}?autoplay=1`} className="w-full h-full border-0" allow="autoplay; encrypted-media" allowFullScreen />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Flashcard Deck ───────────────────────────────────────────────
export function FlashcardDeck({ flashcards }: { flashcards: any[] }) {
  const [idx, setIdx] = useState(0);
  const [flip, setFlip] = useState(false);

  if (!flashcards || !flashcards.length) return <EmptyState icon={Layers} message="لا توجد بطاقات تعليمية متاحة" color="text-slate-400" />;

  const card = flashcards[idx];

  return (
    <div className="p-4 sm:p-8 flex flex-col items-center justify-center min-h-[450px]" dir="rtl">
      <motion.div
        animate={{ rotateY: flip ? 180 : 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md aspect-[3/2] rounded-3xl bg-gradient-to-br from-slate-800/90 via-slate-800 to-slate-900 border border-emerald-500/30 p-8 flex items-center justify-center text-center cursor-pointer shadow-2xl relative overflow-hidden"
        onClick={() => setFlip(!flip)}
      >
        <p className={"text-white text-lg sm:text-xl font-bold leading-relaxed " + (flip ? "[transform:rotateY(180deg)] text-emerald-300" : "")}>
          {flip ? card.back : card.front}
        </p>
        <span className="absolute bottom-3 right-4 text-[10px] text-slate-500 font-bold">
          {flip ? 'الوجه الخلفي (الإجابة)' : 'انقر لقلب البطاقة ↺'}
        </span>
      </motion.div>

      <div className="flex items-center gap-4 mt-6">
        <button onClick={(e) => { e.stopPropagation(); setFlip(false); setIdx((idx - 1 + flashcards.length) % flashcards.length); }} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-2xl text-white text-xs font-bold border border-white/10 shadow-md">السابق</button>
        <span className="text-slate-400 text-xs font-bold px-3 py-1 bg-slate-900 rounded-xl border border-white/5">{idx + 1} / {flashcards.length}</span>
        <button onClick={(e) => { e.stopPropagation(); setFlip(false); setIdx((idx + 1) % flashcards.length); }} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-2xl text-white text-xs font-bold border border-white/10 shadow-md">التالي</button>
      </div>
    </div>
  );
}

// ─── Question Bank & Interactive Test Quiz ─────────────────────────
export function QuestionBank({ questions, userRole, isTest = false }: { questions: any[]; userRole: string; isTest?: boolean }) {
  const [openAnswers, setOpenAnswers] = useState<Record<number, boolean>>({});
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  if (!questions || !questions.length) {
    return <EmptyState icon={isTest ? ClipboardCheck : HelpCircle} message={isTest ? "لا يوجد اختبار تقييمي لـهذا الدرس حالياً" : "لا توجد أسئلة كتاب لهذا الدرس"} color={isTest ? "text-rose-400" : "text-slate-400"} />;
  }

  const toggleAnswer = (idx: number) => setOpenAnswers(prev => ({ ...prev, [idx]: !prev[idx] }));
  const showAll = () => { const all: Record<number, boolean> = {}; questions.forEach((_, i) => (all[i] = true)); setOpenAnswers(all); };
  const hideAll = () => setOpenAnswers({});
  const allOpen = questions.every((_, i) => openAnswers[i]);

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      if (userAnswers[idx] !== undefined && (q.options ? userAnswers[idx] === q.correct_option : true)) {
        score += 1;
      }
    });
    return Math.round((score / questions.length) * 100);
  };

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5" dir="rtl">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 glass-surface p-4 rounded-3xl shadow-lg border border-white/10">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-2xl flex items-center justify-center border ${isTest ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'}`}>
            {isTest ? <ClipboardCheck size={20} /> : <HelpCircle size={20} />}
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-white">{isTest ? 'الاختبار التقييمي للدرس' : 'أسئلة وتقويم الدرس'}</h3>
            <p className="text-[11px] text-slate-400">
              {isTest ? `قم بحل الأسئلة واختبار مدى استيعابك للمفاهيم (${questions.length} أسئلة)` : `انقر على السؤال لإظهار أو إخفاء الإجابة النموذجية (${questions.length} أسئلة)`}
            </p>
          </div>
        </div>

        {!isTest && (
          <button onClick={allOpen ? hideAll : showAll} className="px-4 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition-all flex items-center gap-2 shadow-md active:scale-95">
            {allOpen ? <EyeOff size={16} className="text-amber-400" /> : <Eye size={16} className="text-cyan-400" />}
            <span>{allOpen ? 'إخفاء كافة الإجابات' : 'عرض كافة الإجابات'}</span>
          </button>
        )}

        {isTest && submitted && (
          <div className="px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 text-emerald-300 font-black text-xs sm:text-sm flex items-center gap-2">
            <CheckCircle2 size={18} />
            <span>النتيجة: {calculateScore()}%</span>
          </div>
        )}
      </div>

      {/* Questions list */}
      <div className="space-y-4">
        {questions.map((q, i) => {
          const isOpen = !!openAnswers[i];
          const answerText = q.correct_answer || q.sample_answer || q.answer;
          const hasOptions = Array.isArray(q.options) && q.options.length > 0;

          return (
            <div key={i} className={`rounded-3xl border transition-all duration-300 overflow-hidden shadow-lg ${isOpen ? 'bg-slate-900/90 border-cyan-500/40 shadow-cyan-500/10' : 'bg-slate-900/60 border-white/10 hover:border-white/20'}`}>
              <div className="w-full p-5 text-right flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 flex-1">
                  <span className={`w-8 h-8 rounded-2xl flex items-center justify-center text-xs font-black shrink-0 border shadow-inner mt-0.5 ${isTest ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' : 'bg-gradient-to-br from-cyan-500/20 to-teal-500/10 text-cyan-400 border-cyan-500/30'}`}>
                    {i + 1}
                  </span>
                  <div className="space-y-3 w-full">
                    <h4 className="text-white font-bold text-sm sm:text-base leading-relaxed">{q.question_text || q.question}</h4>
                    {q.page_number && <span className="inline-block text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded-lg border border-white/5">صفحة الكتاب: {q.page_number}</span>}

                    {/* Options list for tests or multiple choice */}
                    {hasOptions && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                        {q.options.map((opt: string, optIdx: number) => {
                          const isSelected = userAnswers[i] === optIdx;
                          const isCorrect = submitted && optIdx === (q.correct_option ?? 0);
                          const isWrong = submitted && isSelected && optIdx !== (q.correct_option ?? 0);

                          return (
                            <button
                              key={optIdx}
                              onClick={() => setUserAnswers(prev => ({ ...prev, [i]: optIdx }))}
                              className={`p-3 rounded-2xl text-xs font-bold text-right border transition-all flex items-center gap-2.5 ${
                                isCorrect
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                  : isWrong
                                  ? 'bg-red-500/20 border-red-500/50 text-red-300'
                                  : isSelected
                                  ? 'bg-cyan-500/20 border-cyan-500/40 text-white'
                                  : 'bg-slate-800/80 border-white/5 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <span className="w-5 h-5 rounded-lg bg-black/30 flex items-center justify-center text-[10px] shrink-0 font-mono">
                                {String.fromCharCode(65 + optIdx)}
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {!isTest && (
                  <button onClick={() => toggleAnswer(i)} className="flex items-center gap-2 shrink-0 mt-1 focus:outline-none">
                    <span className={`px-3 py-1 rounded-xl text-[11px] font-bold border transition-colors flex items-center gap-1.5 ${isOpen ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' : 'bg-slate-800 text-slate-400 border-white/5'}`}>
                      {isOpen ? <EyeOff size={14} /> : <Eye size={14} />}
                      <span className="hidden sm:inline">{isOpen ? 'إخفاء الإجابة' : 'عرض الإجابة'}</span>
                    </span>
                  </button>
                )}
              </div>

              {/* Reveal answer block */}
              {(isOpen || (isTest && submitted)) && (
                <AnimatePresence>
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                    <div className="p-5 pt-0 border-t border-white/10">
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/25 space-y-2 mt-3 shadow-inner">
                        <div className="flex items-center justify-between">
                          <span className="text-emerald-400 text-xs font-black flex items-center gap-1.5"><CheckCircle2 size={16} /> الإجابة النموذجية الصحيحة:</span>
                          {userRole === 'teacher' && <span className="text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded-full font-bold">مرجع المعلم</span>}
                        </div>
                        <p className="text-slate-100 text-xs sm:text-sm leading-relaxed whitespace-pre-line font-medium pr-1">{answerText || 'الإجابة النموذجية متوفرة في دليل المعلم.'}</p>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}
            </div>
          );
        })}
      </div>

      {isTest && !submitted && (
        <div className="flex justify-center pt-4">
          <button
            onClick={() => { setSubmitted(true); showAll(); }}
            className="px-8 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-black text-sm shadow-xl active:scale-95 transition-all flex items-center gap-2"
          >
            <CheckCircle2 size={18} />
            <span>تسليم التقييم وحساب النتيجة</span>
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Classroom Viewer ─────────────────────────────────────────────
export function ClassroomViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const [mid, setMid] = useState<string | undefined>();
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);
  const [initialLoading, setInitialLoading] = useState(!(data.classrooms || data.classroomsid || []).length && !!data.lesson_name);
  const [classroomData, setClassroomData] = useState<ClassroomData | null>(null);
  const [zipLoading, setZipLoading] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  const prevDataRef = useRef<ClassroomData | null>(null);

  // Match classroom by lesson name if no explicit list
  useEffect(() => {
    if (!(data.classrooms || data.classroomsid || []).length && data.lesson_name) {
      fetch('/api/classrooms')
        .then(r => r.json())
        .then(l => {
          const m = l.find((c: any) => c.name && data.lesson_name && (c.name.includes(data.lesson_name!) || data.lesson_name!.includes(c.name)));
          if (m) setMid(m.id);
          setInitialLoading(false);
        })
        .catch(() => setInitialLoading(false));
    }
  }, [data.lesson_name]);

  const list = data.classrooms || data.classroomsid || [];
  const activeItem = list[selectedVersionIdx] || list[0];
  const id = activeItem ? (typeof activeItem === 'string' ? activeItem : activeItem?.classroom_id) : mid;
  const r2ClassroomBucket = (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_R2_CLASSROOM_BUCKET_URL : null) || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
  const baseUrl = customBuckets.classroom || r2ClassroomBucket;
  // Direct public CDN URL for Cloudflare R2 bucket (Zero serverless overhead)
  const url = generateClassroomUrl(activeItem || id, data, baseUrl) || (id ? `${baseUrl}/${id}/classroom.zip` : '');

  // Load classroom ZIP — supports both classroom.json and manifest.json formats
  useEffect(() => {
    if (!url) return;
    setZipLoading(true);
    setZipError(null);

    // Build fallback candidate URLs (e.g., u3l2.maic.zip -> u3l2.zip -> classroom.zip)
    const urlCandidates: string[] = [url];
    if (url.includes('.maic.zip')) {
      urlCandidates.push(url.replace('.maic.zip', '.zip'));
    }
    if (data?.subject_code && data?.unit_code && data?.lesson_code) {
      const cleanUnit = String(data.unit_code).split('_').pop() || data.unit_code;
      const cleanLesson = String(data.lesson_code).split('_').pop() || data.lesson_code;
      urlCandidates.push(`${baseUrl}/${data.subject_code}/${cleanUnit}/${cleanLesson}/classroom.zip`);
    }

    const tryFetchCandidates = async (): Promise<Blob> => {
      let lastErr: Error | null = null;
      for (const candidate of urlCandidates) {
        // 1. Direct CDN Fetch
        try {
          const res = await fetch(candidate, { method: 'GET' });
          if (res.ok) return await res.blob();
        } catch {
          // Silent catch for CORS / Network errors on direct CDN
        }

        // 2. Proxy Fallback (Serverless execution with safe JSON handling)
        if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
          try {
            const proxyUrl = `/api/proxy?url=${encodeURIComponent(candidate)}`;
            const proxyRes = await fetch(proxyUrl);
            if (proxyRes.ok) {
              const contentType = proxyRes.headers.get('content-type') || '';
              // Verify server didn't return an HTML error page
              if (!contentType.includes('text/html')) {
                return await proxyRes.blob();
              }
            }
          } catch (err: any) {
            lastErr = err;
          }
        }
      }
      throw lastErr || new Error('تعذر تحميل ملف الفصل التفاعلي من سيرفر CDN');
    };

    tryFetchCandidates()
      .then(blob => loadClassroomFromZip(blob, id))
      .then(d => {
        if (prevDataRef.current) revokeClassroomUrls(prevDataRef.current);
        prevDataRef.current = d;
        setClassroomData(d);
        setZipLoading(false);
      })
      .catch(err => { setZipError(err.message); setZipLoading(false); });
  }, [url, id]);

  // Cleanup blob URLs on unmount
  useEffect(() => {
    return () => {
      if (prevDataRef.current) revokeClassroomUrls(prevDataRef.current);
    };
  }, []);

  if (initialLoading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>;
  if (!url) return <EmptyState icon={Users} message="لا توجد أنشطة فصل تفاعلية لهذا الدرس" color="text-slate-400" />;

  return (
    <div className="w-full h-full min-h-[calc(100vh-120px)] relative bg-slate-950 border-0 overflow-hidden">
      <div className="absolute top-4 right-4 z-10 bg-slate-900/90 px-4 py-2 rounded-2xl text-slate-200 font-bold text-sm border border-white/10 flex items-center gap-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-emerald-400" />
          <span>غرفة صفية افتراضية</span>
        </div>
        {list.length > 1 && (
          <div className="flex items-center gap-1.5 border-r border-white/10 pr-3">
            <span className="text-xs text-slate-400 font-normal">الإصدار:</span>
            {list.map((_item: any, idx: number) => {
              const isSelected = selectedVersionIdx === idx;
              return (
                <button key={idx} onClick={() => setSelectedVersionIdx(idx)} className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border ${isSelected ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black' : 'bg-slate-800/80 border-white/5 text-slate-400 hover:text-white'}`}>
                  v{idx + 1}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {zipLoading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
          <p className="text-xs font-bold text-slate-400">جاري تحميل الفصل التفاعلي...</p>
        </div>
      )}

      {zipError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm space-y-3 p-8 text-center">
          <span className="text-3xl">⚠</span>
          <p className="text-sm font-bold text-red-400">فشل التحميل</p>
          <p className="text-xs text-slate-400">{zipError}</p>
        </div>
      )}

      {classroomData && (
        <OpenMAICViewer key={id || url} data={classroomData} darkMode embed />
      )}
    </div>
  );
}

// ─── Virtual Lab Viewer ──────────────────────────────────────────

/** Static simulator → lesson lookup from simulators.csv */
const SIMULATOR_MAP: Record<string, string> = {
  // Physics (الفيزياء)
  'الكميات القياسية والكميات المتجهة': 'جمع المتجهات',
  'المجال الكهربائي': 'قانون كولوم',
  'قاعدة أرشميدس وقانون الطفو': 'الطفو',
  'تركيب النواة': 'بناء النواة',
  'مركز ثقل جسم صلب': 'توازن القوى',
  'الحركة الاهتزازية': 'مختبر البندول',
  // General Science / Chemistry (العلوم / الكيمياء)
  'موازنة المعادلات الكيميائية': 'موازنة المعادلات الكيميائية',
  'تعريفات الحمض والقاعدة': 'محاليل الأحماض والقواعد',
  'للشحنات الكهربائية قوة مؤثرة': 'البالونات والكهرباء الساكنة',
  'القوة والطاقة': 'أشكال الطاقة وتغيراتها',
  'العدسات تغير مسار الأشعة الضوئية': 'البصريات الهندسية',
  'كيف ترى العين الأشياء ؟': 'الرؤية اللونية',
  'كيف تتعرف على المواد من حولك': 'حالات المادة',
  'الكواكب والتوابع تدور': 'الجاذبية والمدارات',
  'خطوات بناء البروتين': 'أساسيات التعبير الجيني',
  // Math (الرياضيات)
  'تمثيل الأعداد النسبية على خط الأعداد': 'بناء كسر',
  'المقدار الجبري': 'نموذج المساحة - مقدمة',
  'ضرب الحدود الجبرية': 'نموذج المساحة - الضرب',
  'المضلعات': 'بناء المساحات',
  'ضرب المقادير الجبرية': 'نموذج المساحة - الجبر',
  'جمع الأعداد الصحيحة': 'الحساب',
};

function findSimulator(lessonName: string): string | null {
  // Direct match
  if (SIMULATOR_MAP[lessonName]) return SIMULATOR_MAP[lessonName];
  // Substring match
  for (const [key, sim] of Object.entries(SIMULATOR_MAP)) {
    if (lessonName.includes(key) || key.includes(lessonName)) return sim;
  }
  return null;
}

export function VirtualLabViewer({ data }: { data: any }) {
  const simulator = findSimulator(data.lesson_name || '');
  const simulatorsUrl = (window as any).__R2_PUBLIC_URL__
    ? `${(window as any).__R2_PUBLIC_URL__}/simulators/index.html`
    : '/simulators/index.html';

  if (!simulator) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] text-slate-400 space-y-4">
        <Beaker size={52} className="text-slate-500" />
        <p className="text-lg font-bold">لا توجد محاكاة مرتبطة بهذا الدرس</p>
        <p className="text-xs text-slate-500">سيتم إضافة محاكيات تفاعلية قريباً</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-[calc(100vh-120px)] relative bg-slate-950 border-0 overflow-hidden">
      <iframe
        src={simulatorsUrl}
        className="w-full h-full border-0"
        title={`Virtual Lab: ${simulator}`}
        allowFullScreen
      />
    </div>
  );
}

// ─── Whiteboard Canvas ────────────────────────────────────────────
export function WhiteboardCanvas({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    c.width = window.innerWidth;
    c.height = window.innerHeight;
    ctx.lineCap = 'round';
    let drawing = false;

    const start = () => { drawing = true; ctx.beginPath(); };
    const draw = (e: MouseEvent) => {
      if (!drawing) return;
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.lineTo(e.clientX, e.clientY);
      ctx.stroke();
    };
    const stop = () => { drawing = false; };

    c.addEventListener('mousedown', start);
    c.addEventListener('mousemove', draw);
    c.addEventListener('mouseup', stop);

    return () => {
      c.removeEventListener('mousedown', start);
      c.removeEventListener('mousemove', draw);
      c.removeEventListener('mouseup', stop);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[150]">
      <canvas ref={ref} className="absolute inset-0 cursor-crosshair bg-black/50 backdrop-blur-sm" />
      <button onClick={onClose} className="absolute top-4 right-4 z-10 bg-red-500 hover:bg-red-600 text-white px-5 py-2.5 rounded-2xl text-xs font-bold shadow-xl border border-white/20">
        إغلاق السبورة
      </button>
    </div>
  );
}
