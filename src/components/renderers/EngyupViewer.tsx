import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Dices,
  HelpCircle,
  Layers,
  PenTool,
  CheckCircle,
  LayoutList,
  BookOpen,
  Users,
  Image,
  Sparkles,
  MonitorPlay,
  Star,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { EmptyState } from './EmptyState';

export function EngyupLesson({
  lessonId,
  userId,
  displayName,
  unitCode,
  courseSlug,
  onComplete,
  onActivityComplete,
  onExit,
}: {
  lessonId: string;
  userId: string;
  displayName: string;
  unitCode?: string;
  courseSlug?: string;
  onComplete?: (lessonId: string) => void;
  onActivityComplete?: (activityId: string) => void;
  onExit?: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchEmbedToken() {
      try {
        setLoading(true);
        // Calls the backend which holds the API key securely and resolves the lesson mapping
        const res = await fetch('/api/engyup/embed-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lesson_id: lessonId,
            user_id: userId,
            display_name: displayName,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to fetch embed token');
        }

        const data = await res.json();
        setEmbedUrl(data.embed_url || data.embedUrl || null);
        setActivities(data.activities || []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    if (lessonId && userId) {
      fetchEmbedToken();
    }
  }, [lessonId, userId, displayName]);

  // Send the lesson activities + context into the Engyup iframe via postMessage.
  const sendInit = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage({
        type: 'ENGYUP_INIT',
        payload: {
          context: { lessonId, unitCode, courseSlug },
          data: { activities },
        },
      }, '*');
    }
  }, [activities, lessonId, unitCode, courseSlug]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { type, payload } = event.data || {};

      switch (type) {
        case 'ENGYUP_READY':
          sendInit();
          break;
        case 'ENGYUP_ACTIVITY_COMPLETE':
          onActivityComplete?.(payload?.activityId);
          break;
        case 'ENGYUP_COMPLETED':
          onComplete?.(payload?.lessonId);
          break;
        case 'ENGYUP_EXIT':
          onExit?.();
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [sendInit, onComplete, onActivityComplete, onExit]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[600px] bg-slate-900 rounded-xl border border-white/10">
        <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error || !embedUrl) {
    return (
      <div className="flex items-center justify-center h-[600px] bg-red-950/30 rounded-xl border border-red-500/20">
        <p className="text-red-400 font-semibold">{error || 'Something went wrong'}</p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl h-full min-h-full" dir="rtl">
      {/* Toolbar (matches classrooms/simulations style) */}
      <div className="h-12 bg-slate-900/95 border-b border-white/10 px-4 flex items-center justify-between shrink-0 text-xs font-bold text-slate-300 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <Dices size={16} className="text-cyan-400 shrink-0" />
          <span className="font-extrabold text-white truncate">الأنشطة اللغوية التفاعلية (Engyup)</span>
          {activities.length > 0 && (
            <span className="text-[11px] text-slate-400 font-normal bg-slate-800/80 border border-white/5 px-2 py-0.5 rounded-full shrink-0">{activities.length} نشاط</span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => { if (iframeRef.current) iframeRef.current.src = iframeRef.current.src; }}
            className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white border border-white/5"
            title="إعادة تشغيل"
          >
            <RefreshCw size={14} />
          </button>
          <a
            href={embedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white border border-white/5"
            title="فتح في نافذة مستقلة"
          >
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* Iframe Player */}
      <div className="flex-1 w-full h-full relative overflow-hidden bg-slate-950">
        <iframe
          ref={iframeRef}
          src={embedUrl}
          onLoad={sendInit}
          className="w-full h-full border-0 absolute top-0 left-0 block bg-slate-950"
          allow="autoplay; microphone; fullscreen; camera"
          title="Engyup Lesson Player"
        />
      </div>
    </div>
  );
}

// ─── Engyup activity cards (renders the engyup lesson's activities as tiles) ───

export const ENGYUP_ACTIVITY_META: Record<string, { label: string; icon: any; color: string }> = {
  mcq: { label: 'اختيار من متعدد', icon: HelpCircle, color: 'sky' },
  flashcard: { label: 'بطاقات تعليمية', icon: Layers, color: 'amber' },
  'gap-fill': { label: 'أكمل الفراغ', icon: PenTool, color: 'emerald' },
  gap_fill: { label: 'أكمل الفراغ', icon: PenTool, color: 'emerald' },
  'true-false': { label: 'صح أم خطأ', icon: CheckCircle, color: 'rose' },
  true_false: { label: 'صح أم خطأ', icon: CheckCircle, color: 'rose' },
  'match-pairs': { label: 'طابق الأزواج', icon: LayoutList, color: 'purple' },
  match_pairs: { label: 'طابق الأزواج', icon: LayoutList, color: 'purple' },
  'word-order': { label: 'ترتيب الكلمات', icon: LayoutList, color: 'indigo' },
  word_order: { label: 'ترتيب الكلمات', icon: LayoutList, color: 'indigo' },
  'reading-passage': { label: 'قراءة النص', icon: BookOpen, color: 'cyan' },
  reading_passage: { label: 'قراءة النص', icon: BookOpen, color: 'cyan' },
  'category-sort': { label: 'تصنيف الكلمات', icon: LayoutList, color: 'emerald' },
  category_sort: { label: 'تصنيف الكلمات', icon: LayoutList, color: 'emerald' },
  'dialogue-read': { label: 'قراءة الحوار', icon: Users, color: 'sky' },
  dialogue_read: { label: 'قراءة الحوار', icon: Users, color: 'sky' },
  'transform-sentence': { label: 'تحويل الجملة', icon: PenTool, color: 'purple' },
  transform_sentence: { label: 'تحويل الجملة', icon: PenTool, color: 'purple' },
  'image-label': { label: 'تسمية الصورة', icon: Image, color: 'rose' },
  image_label: { label: 'تسمية الصورة', icon: Image, color: 'rose' },
  'guessing-game': { label: 'لعبة التخمين', icon: Dices, color: 'amber' },
  guessing_game: { label: 'لعبة التخمين', icon: Dices, color: 'amber' },
  'reading-sequence': { label: 'تسلسل القراءة', icon: BookOpen, color: 'indigo' },
  reading_sequence: { label: 'تسلسل القراءة', icon: BookOpen, color: 'indigo' },
  'sentence-builder': { label: 'بناء الجمل', icon: PenTool, color: 'cyan' },
  sentence_builder: { label: 'بناء الجمل', icon: PenTool, color: 'cyan' },
  'word-association': { label: 'ترابط الكلمات', icon: Sparkles, color: 'purple' },
  word_association: { label: 'ترابط الكلمات', icon: Sparkles, color: 'purple' },
  'pronunciation-practice': { label: 'تدريب النطق', icon: MonitorPlay, color: 'emerald' },
  pronunciation_practice: { label: 'تدريب النطق', icon: MonitorPlay, color: 'emerald' },
  'listening-comprehension': { label: 'فهم الاستماع', icon: MonitorPlay, color: 'sky' },
  listening_comprehension: { label: 'فهم الاستماع', icon: MonitorPlay, color: 'sky' },
  'spelling-bee': { label: 'تحدي التهجئة', icon: Star, color: 'amber' },
  spelling_bee: { label: 'تحدي التهجئة', icon: Star, color: 'amber' },
  dictation: { label: 'الإملاء', icon: PenTool, color: 'rose' },
  'conversation-sim': { label: 'محادثة تفاعلية', icon: Users, color: 'cyan' },
  conversation_sim: { label: 'محادثة تفاعلية', icon: Users, color: 'cyan' },
  'picture-description': { label: 'وصف الصورة', icon: Image, color: 'indigo' },
  picture_description: { label: 'وصف الصورة', icon: Image, color: 'indigo' },
};

export const ENGYUP_COLORS: Record<string, { card: string; icon: string }> = {
  emerald: { card: 'from-emerald-500/20 to-emerald-600/5 border-emerald-400/30', icon: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' },
  sky: { card: 'from-sky-500/20 to-sky-600/5 border-sky-400/30', icon: 'bg-sky-500/20 text-sky-300 border-sky-400/30' },
  cyan: { card: 'from-cyan-500/20 to-cyan-600/5 border-cyan-400/30', icon: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30' },
  amber: { card: 'from-amber-500/20 to-amber-600/5 border-amber-400/30', icon: 'bg-amber-500/20 text-amber-300 border-amber-400/30' },
  rose: { card: 'from-rose-500/20 to-rose-600/5 border-rose-400/30', icon: 'bg-rose-500/20 text-rose-300 border-rose-400/30' },
  purple: { card: 'from-purple-500/20 to-purple-600/5 border-purple-400/30', icon: 'bg-purple-500/20 text-purple-300 border-purple-400/30' },
  indigo: { card: 'from-indigo-500/20 to-indigo-600/5 border-indigo-400/30', icon: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30' },
};

export function EngyupActivities({ activities }: { activities: any[] }) {
  if (!activities || !activities.length) {
    return <EmptyState icon={Dices} message="لا توجد أنشطة لغوية تفاعلية لهذا الدرس" color="text-slate-400" />;
  }

  return (
    <div className="p-4 sm:p-6" dir="rtl">
      <div className="flex items-center gap-2 mb-4">
        <Dices className="text-cyan-400 w-5 h-5" />
        <h3 className="text-white font-black text-sm sm:text-base">الأنشطة اللغوية التفاعلية (Engyup)</h3>
        <span className="text-slate-400 text-xs font-bold bg-slate-800/80 border border-white/10 px-2 py-0.5 rounded-full">{activities.length} نشاط</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {activities.map((act, i) => {
          const type = act.type || act.activity_type || 'other';
          const meta = ENGYUP_ACTIVITY_META[type] || { label: type || 'نشاط', icon: Dices, color: 'cyan' };
          const Icon = meta.icon;
          const col = ENGYUP_COLORS[meta.color] || ENGYUP_COLORS.cyan;
          const d = act.difficulty;
          const difficultyLabel = d === 'beginner' || d === 'easy' ? 'مبتدئ' : d === 'intermediate' || d === 'medium' ? 'متوسط' : d === 'advanced' || d === 'hard' ? 'متقدم' : '';

          return (
            <div
              key={act.id || i}
              className={`group relative rounded-2xl border bg-gradient-to-br ${col.card} p-4 flex flex-col gap-2 shadow-lg transition-all hover:-translate-y-1 hover:shadow-xl`}
            >
              <div className="flex items-center justify-between">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${col.icon}`}>
                  <Icon className="w-[18px] h-[18px]" strokeWidth={2.2} />
                </div>
                <span className="text-[10px] font-black text-white bg-black/30 px-2 py-0.5 rounded-full">{act.xp_reward ?? 10} XP</span>
              </div>

              <div className="flex-1">
                <p className="text-white text-xs sm:text-sm font-black leading-snug">{act.title || meta.label}</p>
                {act.instruction && <p className="text-slate-400 text-[10px] sm:text-xs mt-1 leading-relaxed line-clamp-2">{act.instruction}</p>}
              </div>

              {difficultyLabel && (
                <span className="text-[10px] font-bold text-white/70 bg-black/20 px-2 py-0.5 rounded-full w-fit">{difficultyLabel}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
