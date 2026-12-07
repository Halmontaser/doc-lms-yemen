import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import {
  ChevronLeft, X, Sparkles, MessageCircle, HelpCircle,
  BookOpen, Send, CheckCircle, XCircle, Loader2,
  RotateCcw, Maximize2, Minimize2, List,
  ZoomIn, ZoomOut, RefreshCw, Play, FileText, ExternalLink, Video,
  Trophy, Award, CircleDot, Circle, Clock, Layers,
  ChevronRight, Home, Filter, Eye, Star, LayoutGrid
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { KID_COLORS, bounceSpring, staggerDelay, CELEBRATION_EMOJIS } from '../lib/kidTheme';
import { resolveUrl, getStaticBaseUrl } from '../lib/r2';
import { geminiService } from '../services/geminiService';
import { GamificationWidget } from './GamificationWidget';
import { FullscreenLessonDialog } from './FullscreenLessonDialog';
import { GifLoader } from './GifLoader';

// ─── Types ────────────────────────────────────────────────────────────────────
type Tab = 'content' | 'quiz' | 'media' | 'comments' | 'lessons';

interface Comment {
  id: string;
  author: string;
  initials: string;
  text: string;
  time: string;
}

interface QuizQuestion {
  id: string;
  text: string;
  type: 'mcq' | 'open';
  options: string[];
  correct: number | null;
  selected: number | null;
  revealed: boolean;
  openAnswer?: string;
}

interface ModuleViewerProps {
  lesson: any;
  module: any;
  subCourse: any;
  course: any;
  allLessons: { lesson: any; module: any; subCourse: any }[];
  onBack: () => void;
  onLessonSelect: (lesson: any, module: any, subCourse: any) => void;
  isCompleted?: boolean;
  onComplete?: (score?: number) => void;
  permissions?: any[];
  progress?: Record<string, boolean>;
}

// ─── AI Features Config ───────────────────────────────────────────────────────
// Each feature maps to a geminiService type + DB activity_type
const AI_FEATURES: {
  id: string; emoji: string; label: string; desc: string;
  color: string; iconColor: string;
  geminiType: 'quiz' | 'slides' | 'game' | 'infographic' | 'video' | 'podcast' | 'story';
  dbType: string; // maps to activity_types.name in DB
  prompt: string; // extra context sent to geminiService
}[] = [
  {
    id: 'quiz', emoji: '📝', label: 'اختبار ذكي', desc: 'أسئلة اختيار من متعدد',
    color: '#e0e7ff', iconColor: '#4f46e5',
    geminiType: 'quiz', dbType: 'quiz',
    prompt: 'أنشئ 5 أسئلة اختيار من متعدد (4 خيارات لكل سؤال) مع تحديد الإجابة الصحيحة. الأسئلة يجب أن تغطي المفاهيم الأساسية والتطبيقية.'
  },
  {
    id: 'slides', emoji: '📊', label: 'شرائح ملخص', desc: 'عرض تقديمي مرئي',
    color: '#e0f2fe', iconColor: '#0284c7',
    geminiType: 'slides', dbType: 'html',
    prompt: 'أنشئ عرض شرائح ملخص مرئي احترافي. استخدم عناوين واضحة، نقاط رئيسية، أيقونات، وألوان متناسقة. اجعله يصلح كمرجع سريع للمراجعة.'
  },
  {
    id: 'infographic', emoji: '🃏', label: 'انفوجرافيك', desc: 'بطاقات ورسوم بيانية',
    color: '#fef3c7', iconColor: '#d97706',
    geminiType: 'infographic', dbType: 'html',
    prompt: 'أنشئ انفوجرافيك تعليمي جذاب بصرياً مع رسوم ومخططات. استخدم Flexbox/Grid وألوان احترافية. يجب أن يلخص المعلومات بشكل مرئي.'
  },
  {
    id: 'story', emoji: '📖', label: 'قصة تعليمية', desc: 'تحويل الدرس لقصة',
    color: '#fce7f3', iconColor: '#db2777',
    geminiType: 'story', dbType: 'html',
    prompt: 'اكتب قصة سردية تعليمية مشوقة تدمج مفاهيم الدرس في حبكة درامية. اجعلها ممتعة وسهلة الفهم للطلاب.'
  },
  {
    id: 'game', emoji: '🎮', label: 'لعبة تفاعلية', desc: 'مراجعة تفاعلية',
    color: '#d1fae5', iconColor: '#059669',
    geminiType: 'game', dbType: 'internal_simulator',
    prompt: 'أنشئ لعبة تفاعلية تعليمية باستخدام HTML/CSS/JS. يمكن أن تكون مطابقة مفاهيم، أو ترتيب خطوات، أو اختبار سريع بمؤقت. يجب أن تعمل مباشرة في iframe.'
  },
  {
    id: 'podcast', emoji: '🎙️', label: 'بودكاست حواري', desc: 'حوار تعليمي',
    color: '#f3e8ff', iconColor: '#7c3aed',
    geminiType: 'podcast', dbType: 'html',
    prompt: 'اكتب نص حوار بودكاست تعليمي بين معلم وطالب. اجعله طبيعياً وتفاعلياً مع أسئلة ومناقشات حول مفاهيم الدرس.'
  },
];

// ─── Main Component ───────────────────────────────────────────────────────────
export const ModuleViewer: React.FC<ModuleViewerProps> = ({
  lesson, module, subCourse, course, allLessons,
  onBack, onLessonSelect, isCompleted, onComplete, permissions = [], progress = {}
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('content');
  const [aiOpen, setAiOpen] = useState(false);
  const [aiResult, setAiResult] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const [activityViewMode, setViewMode] = useState<'list' | 'grid'>('list');

  // AI Content Modal state
  const [selectedAiActivity, setSelectedAiActivity] = useState<any>(null);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  // Zoom state
  const [zoom, setZoom] = useState(1);
  const zoomIn = () => setZoom(z => Math.min(z + 0.15, 2.5));
  const zoomOut = () => setZoom(z => Math.max(z - 0.15, 0.5));
  const zoomReset = () => setZoom(1);

  // Activities from DB (videos, embeds, links, etc.)
  const [activities, setActivities] = useState<any[]>([]);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizLoading, setQuizLoading] = useState(false);

  // Comments state
  const [comments, setComments] = useState<Comment[]>([
    { id: '1', author: 'أحمد علي', initials: 'أح', text: 'الدرس رائع ومفيد جداً!', time: 'قبل ساعة' },
    { id: '2', author: 'مريم خالد', initials: 'مر', text: 'هل يمكن شرح النقطة الثانية أكثر؟', time: 'قبل 3 ساعات' },
  ]);
  const [commentInput, setCommentInput] = useState('');

  // Static content URL
  const [staticUrl, setStaticUrl] = useState<string | null>(null);
  const [contentLoading, setContentLoading] = useState(true);

  // Activity filter state
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [selectedActivityPreview, setSelectedActivityPreview] = useState<any>(null);
  const [isActivityPreviewOpen, setIsActivityPreviewOpen] = useState(false);

  // Progress celebration state
  const [showCelebration, setShowCelebration] = useState(false);
  const [animatedProgress, setAnimatedProgress] = useState(0);

  // Enhanced navigation state
  const [showJumpMenu, setShowJumpMenu] = useState(false);
  const jumpMenuRef = useRef<HTMLDivElement>(null);

  // ── Fullscreen embed dialog state ──
  const [fsDialogOpen, setFsDialogOpen] = useState(false);
  const [fsDialogUrl, setFsDialogUrl] = useState('');
  const [fsDialogTitle, setFsDialogTitle] = useState('');
  const [fsClassroomUrl, setFsClassroomUrl] = useState('');

  // Resolve static URL for lesson or module
  useEffect(() => {
    const resolve = async () => {
      setContentLoading(true);
      setStaticUrl(null);
      const baseUrl = getStaticBaseUrl();
      const isRemote = !!(baseUrl && (baseUrl.startsWith('http://') || baseUrl.startsWith('https://')));
      const subSlug = subCourse?.slug || subCourse?.id;
      const target = lesson || module;
      const targetSlug = target?.slug || target?.id;

      if (target?.metadata?.html_path) {
        const path = target.metadata.html_path.replace(/\\/g, '/');
        const url = resolveUrl(`/static-courses/${path}`);
        setStaticUrl(url);
        setContentLoading(false);
        return;
      }

      if (subSlug && targetSlug) {
        // Fallback for lessons or modules
        const url = resolveUrl(`/static-courses/${subSlug}/${targetSlug}.html`);
        try {
          const res = await fetch(url, { method: 'HEAD' });
          if (res.ok) { setStaticUrl(url); setContentLoading(false); return; }
        } catch {}
      }
      setContentLoading(false);
    };
    resolve();
  }, [lesson?.id, module?.id]);

  // Fetch ALL activities for this lesson or module (single query)
  const fetchActivities = useCallback(async () => {
    const target = lesson || module;
    const parentType = lesson ? 'lesson' : 'module';
    if (!target?.id) return;
    
    const { data } = await supabase
      .from('activities')
      .select('*, activity_types(name)')
      .eq('parent_type', parentType)
      .eq('parent_id', target.id)
      .order('order_index', { ascending: true });

    let items = (data || []).map((a: any) => ({
      ...a,
      activity_type: a.activity_types?.name,
      content: a.data,
    }));
    
    // Merge with localStorage fallback activities
    const localActs = JSON.parse(localStorage.getItem('fallback_ai_activities') || '[]');
    const lessonLocalActs = localActs
      .filter((a: any) => a.parent_id === target.id)
      .map((a: any) => ({
        ...a,
        activity_type: a.activity_types?.name || a.type_id,
        content: a.data,
      }));
    
    const allItems = [...items, ...lessonLocalActs];
    setActivities(allItems);

    // Extract quiz questions from regular quiz/book-quiz activities (exclude AI)
    const quizActivities = allItems.filter(
      (a: any) => !a.content?.variant?.startsWith('ai_') && (a.activity_type === 'quiz' || a.content?.variant === 'book quiz')
    );
    const allQs: QuizQuestion[] = [];
    quizActivities.forEach((act: any) => {
      const qs = act.content?.questions || act.data?.questions || [];
      qs.forEach((q: any, idx: number) => {
        const isOpen = q.type === 'open' || !q.options?.length;
        allQs.push({
          id: `${act.id}-q${idx}`,
          text: q.question || q.text || '',
          type: isOpen ? 'open' : 'mcq',
          options: q.options || [],
          correct: q.correctAnswer ?? null,
          selected: null,
          revealed: false,
          openAnswer: '',
        });
      });
    });
    setQuizQuestions(allQs);
  }, [lesson?.id]);

  useEffect(() => { fetchActivities(); }, [fetchActivities]);

  // Derived activity categories
  const aiActivities = useMemo(() =>
    activities.filter(a => a.content?.variant?.startsWith('ai_')),
    [activities]
  );
  
  const mediaActivities = useMemo(() =>
    activities.filter(a => !a.content?.variant?.startsWith('ai_') && ['video', 'embed', 'internal_simulator'].includes(a.activity_type)),
    [activities]
  );
  const htmlActivities = useMemo(() =>
    activities.filter(a => !a.content?.variant?.startsWith('ai_') && ['html', 'text'].includes(a.activity_type) && a.content?.variant !== 'book quiz'),
    [activities]
  );
  const linkActivities = useMemo(() =>
    activities.filter(a => !a.content?.variant?.startsWith('ai_') && a.activity_type === 'link'),
    [activities]
  );

  // Filter activities based on selected filter
  const filteredActivities = useMemo(() => {
    if (activityFilter === 'all') return activities;
    if (activityFilter === 'videos') return activities.filter(a => a.activity_type === 'video');
    if (activityFilter === 'quizzes') return activities.filter(a => a.activity_type === 'quiz');
    if (activityFilter === 'resources') return activities.filter(a => ['html', 'text', 'link'].includes(a.activity_type));
    if (activityFilter === 'ai') return activities.filter(a => a.content?.variant?.startsWith('ai_'));
    return activities;
  }, [activities, activityFilter]);

  // Calculate lesson progress
  const lessonProgress = useMemo(() => {
    if (!lesson || !allLessons.length) return 0;
    const currentIdx = allLessons.findIndex(({ lesson: l }) => l.id === lesson.id);
    return Math.round(((currentIdx + 1) / allLessons.length) * 100);
  }, [lesson?.id, allLessons]);

  // Animate progress bar
  useEffect(() => {
    let start = 0;
    const end = lessonProgress;
    const duration = 1000;
    const increment = end / (duration / 16);

    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setAnimatedProgress(end);
        clearInterval(timer);
      } else {
        setAnimatedProgress(start);
      }
    }, 16);

    return () => clearInterval(timer);
  }, [lessonProgress]);

  // Trigger celebration on completion
  useEffect(() => {
    if (isCompleted && !showCelebration) {
      setShowCelebration(true);
      showToast('🎉 أحسنت! لقد أكملت هذا الدرس');
      setTimeout(() => setShowCelebration(false), 3000);
    }
  }, [isCompleted]);

  // Keyboard shortcuts for navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        const idx = allLessons.findIndex(({ lesson: l }) => l.id === lesson?.id);
        if (idx < allLessons.length - 1) {
          const { lesson: nextLesson, module: nextModule, subCourse: nextSubCourse } = allLessons[idx + 1];
          onLessonSelect(nextLesson, nextModule, nextSubCourse);
          setActiveTab('content');
        }
      } else if (e.key === 'ArrowLeft') {
        const idx = allLessons.findIndex(({ lesson: l }) => l.id === lesson?.id);
        if (idx > 0) {
          const { lesson: prevLesson, module: prevModule, subCourse: prevSubCourse } = allLessons[idx - 1];
          onLessonSelect(prevLesson, prevModule, prevSubCourse);
          setActiveTab('content');
        }
      } else if (e.key === 'Escape') {
        setShowJumpMenu(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lesson?.id, allLessons, onLessonSelect]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const handleOptionSelect = (qId: string | number, optIdx: number) => {
    setQuizQuestions(prev => prev.map(q =>
      q.id === qId && !q.revealed
        ? { ...q, selected: optIdx, revealed: true }
        : q
    ));
  };

  const resetQuiz = () => {
    setQuizQuestions(prev => prev.map(q => ({ ...q, selected: null, revealed: false })));
  };

  const handleAddComment = () => {
    if (!commentInput.trim()) return;
    const newComment: Comment = {
      id: Date.now().toString(),
      author: user?.email?.split('@')[0] || 'أنت',
      initials: (user?.email?.[0] || 'أ').toUpperCase(),
      text: commentInput.trim(),
      time: 'الآن',
    };
    setComments(prev => [newComment, ...prev]);
    setCommentInput('');
    showToast('💬 تم إضافة التعليق');
  };

  const handleAiFeature = async (featureId: string) => {
    const feature = AI_FEATURES.find(f => f.id === featureId);
    if (!feature) return;
    setAiLoading(true);
    setAiResult('');
    try {
      // 1. Resolve DB activity type ID
      const { data: types } = await supabase.from('activity_types').select('*');
      const typeId = (types || []).find((t: any) => t.name === feature.dbType)?.id;
      if (!typeId) throw new Error('نوع النشاط غير موجود في قاعدة البيانات');

      // 2. Generate content via Gemini AI
      const topic = lesson?.title || module?.title || 'الدرس';
      const context = `${feature.prompt}\nالدرس: ${topic}\nالوحدة: ${module?.title || ''}\nالمادة: ${subCourse?.title || course?.title || ''}`;
      const generatedData = await geminiService.generateLessonContent(
        feature.geminiType, topic, context
      );

      // 3. Format data per DB schema
      let activityData: any = { variant: `ai_${featureId}` };
      if (feature.geminiType === 'quiz') {
        activityData.questions = generatedData.questions || [];
      } else if (feature.geminiType === 'game') {
        activityData.js_code = generatedData.js_code || '';
        activityData.html = generatedData.html || '';
      } else if (feature.geminiType === 'video') {
        activityData.video_url = generatedData.video_url || '';
        activityData.html = generatedData.html || '';
      } else {
        activityData.html = generatedData.html || '';
      }

      // 4. Save to activities table
      const { data: insertedData, error } = await supabase.from('activities').insert({
        parent_id: lesson?.id,
        parent_type: 'lesson',
        type_id: typeId,
        title: generatedData.title || `${feature.label} - ${topic}`,
        data: activityData,
        order_index: 999,
      }).select();
      
      if (error) {
        console.warn('DB Insert failed (RLS issue?). Falling back to local state.', error);
        // Fallback: inject manually and save to localStorage
        const newAct = {
          id: `local-${Date.now()}`,
          parent_id: lesson?.id,
          parent_type: 'lesson',
          type_id: typeId,
          activity_types: { name: feature.dbType },
          title: generatedData.title || `${feature.label} - ${topic}`,
          data: activityData,
          content: activityData,
          order_index: 999,
        };
        setActivities(prev => [...prev, newAct]);
        setSelectedAiActivity(newAct);
        setIsAiModalOpen(true);
        setAiOpen(false);
        
        // Save to localStorage
        const localActs = JSON.parse(localStorage.getItem('fallback_ai_activities') || '[]');
        localActs.push(newAct);
        localStorage.setItem('fallback_ai_activities', JSON.stringify(localActs));
      } else {
        await fetchActivities();
        const latest = activities.find(a => a.id === insertedData?.[0]?.id);
        if (latest) {
          setSelectedAiActivity(latest);
          setIsAiModalOpen(true);
          setAiOpen(false);
        }
      }

      setAiResult(`<strong>✅ تم الإنشاء</strong>`);
      showToast(`✨ تم إنشاء ${feature.label}`);
    } catch (err: any) {
      console.error('AI generation failed:', err);
      setAiResult(`<strong>❌ فشل الإنشاء</strong><br>${err.message}`);
    }
    setAiLoading(false);
  };

  const mcqQuestions = quizQuestions.filter(q => q.type === 'mcq');
  const quizScore = mcqQuestions.length > 0
    ? Math.round((mcqQuestions.filter(q => q.revealed && q.selected === q.correct).length / mcqQuestions.length) * 100)
    : 0;
  const quizDone = quizQuestions.length > 0 && quizQuestions.every(q => q.revealed || q.type === 'open');

  // Gamification widget toggle
  const [showGamification, setShowGamification] = useState(false);

  // ── Dynamic tabs: only show when content exists ──
  const tabs = useMemo(() => {
    const t: { id: string; emoji: string; label: string; count?: number }[] = [];
    const hasContent = !!staticUrl || htmlActivities.length > 0;

    // Lessons first if no content (only in unit context)
    if (!hasContent && !lesson && allLessons.length > 1) {
      t.push({ id: 'lessons', emoji: '📋', label: 'الدروس', count: allLessons.length });
    }

    if (hasContent || contentLoading) {
      t.push({ id: 'content', emoji: '📖', label: 'المحتوى' });
    }

    if (quizQuestions.length > 0)
      t.push({ id: 'quiz', emoji: '❓', label: 'الأسئلة', count: quizQuestions.length });

    if (mediaActivities.length > 0)
      t.push({ id: 'media', emoji: '🎬', label: 'الوسائط', count: mediaActivities.length });

    // Comments: removed from tabs as they are now at the bottom
    
    // Lessons: append at the end if content exists (only in unit context)
    if (hasContent && !lesson && allLessons.length > 1) {
      t.push({ id: 'lessons', emoji: '📋', label: 'الدروس', count: allLessons.length });
    }
    return t;
  }, [staticUrl, htmlActivities, quizQuestions, mediaActivities, comments, allLessons, contentLoading]);

  // Set default tab to the first available tab
  useEffect(() => {
    if (tabs.length > 0 && !tabs.find(t => t.id === activeTab)) {
      setActiveTab(tabs[0].id);
    }
  }, [tabs, activeTab]);

  // Activity type configuration for enhanced cards
  const activityTypeConfig: Record<string, { icon: string; label: string; color: string; bg: string }> = {
    video: { icon: '🎬', label: 'فيديو', color: '#ef4444', bg: '#fef2f2' },
    quiz: { icon: '❓', label: 'اختبار', color: '#6366f1', bg: '#eef2ff' },
    html: { icon: '📄', label: 'محتوى', color: '#0ea5e9', bg: '#f0f9ff' },
    text: { icon: '📄', label: 'نص', color: '#0ea5e9', bg: '#f0f9ff' },
    link: { icon: '🔗', label: 'رابط', color: '#22c55e', bg: '#f0fdf4' },
    embed: { icon: '🎮', label: 'محتوى مضمّن', color: '#f59e0b', bg: '#fffbeb' },
    internal_simulator: { icon: '🎮', label: 'لعبة', color: '#f59e0b', bg: '#fffbeb' },
  };

  // Enhanced Activity Card Component
  const ActivityCard = ({ activity, index }: { activity: any; index: number }) => {
    const config = activityTypeConfig[activity.activity_type] || activityTypeConfig.html;
    const isAI = activity.content?.variant?.startsWith('ai_');

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.08, duration: 0.3 }}
        className={cn(
          "mv-activity-card-enhanced group",
          isAI && "mv-activity-card--ai"
        )}
        style={{ borderColor: isAI ? 'transparent' : undefined }}
      >
        {/* Header with icon and info */}
        <div className="mv-activity-card-header">
          <div
            className="mv-activity-icon"
            style={{
              background: isAI
                ? 'linear-gradient(135deg, #6366f1, #38bdf8)'
                : config.bg,
              color: isAI ? '#fff' : config.color,
            }}
          >
            {isAI ? '✨' : config.icon}
          </div>
          <div className="mv-activity-info">
            <h3 className="mv-activity-title">{activity.title || config.label}</h3>
            {isAI && (
              <span className="mv-activity-badge-ai">محتوى ذكي</span>
            )}
          </div>
          <button
            className="mv-activity-preview-btn"
            onClick={() => {
              setSelectedActivityPreview(activity);
              setIsActivityPreviewOpen(true);
            }}
            aria-label="معاينة"
          >
            <Eye size={16} />
          </button>
        </div>

        {/* Preview thumbnail if available */}
        {activity.content?.thumbnail && (
          <div className="mv-activity-thumbnail">
            <img src={resolveUrl(activity.content.thumbnail)} alt={activity.title} />
          </div>
        )}

        {/* Activity content preview snippet */}
        {activity.content?.text && (
          <p className="mv-activity-snippet">
            {activity.content.text.substring(0, 100)}...
          </p>
        )}

        {/* Quick actions */}
        <div className="mv-activity-actions">
          <button className="mv-activity-action-btn mv-activity-action-btn--primary">
            <Play size={14} />
            <span>عرض</span>
          </button>
          {activity.content?.questions && (
            <button className="mv-activity-action-btn mv-activity-action-btn--secondary">
              <HelpCircle size={14} />
              <span>تدريب</span>
            </button>
          )}
        </div>
      </motion.div>
    );
  };

  // Activity Filter Bar Component
  const ActivityFilterBar = () => {
    const filters = [
      { id: 'all', label: 'الكل', icon: <Layers size={14} /> },
      { id: 'videos', label: 'الفيديوهات', icon: <Video size={14} /> },
      { id: 'quizzes', label: 'الاختبارات', icon: <HelpCircle size={14} /> },
      { id: 'resources', label: 'الموارد', icon: <FileText size={14} /> },
      { id: 'ai', label: 'محتوى ذكي', icon: <Sparkles size={14} /> },
    ];

    const counts = {
      all: activities.length,
      videos: activities.filter(a => a.activity_type === 'video').length,
      quizzes: activities.filter(a => a.activity_type === 'quiz').length,
      resources: activities.filter(a => ['html', 'text', 'link'].includes(a.activity_type)).length,
      ai: activities.filter(a => a.content?.variant?.startsWith('ai_')).length,
    };

    return (
      <div className="mv-activity-filter-bar">
        {filters.map(filter => {
          const isActive = activityFilter === filter.id;
          const count = counts[filter.id as keyof typeof counts] || 0;
          return (
            <button
              key={filter.id}
              onClick={() => setActivityFilter(filter.id)}
              className={cn(
                "mv-activity-filter-item",
                isActive && "mv-activity-filter-item--active",
                count === 0 && "mv-activity-filter-item--disabled"
              )}
              disabled={count === 0}
            >
              {filter.icon}
              <span>{filter.label}</span>
              {count > 0 && (
                <span className={cn(
                  "mv-activity-filter-count",
                  isActive && "mv-activity-filter-count--active"
                )}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  // Activity Preview Modal Component
  const ActivityPreviewModal = () => {
    if (!selectedActivityPreview || !isActivityPreviewOpen) return null;

    const config = activityTypeConfig[selectedActivityPreview.activity_type] || activityTypeConfig.html;
    const isAI = selectedActivityPreview.content?.variant?.startsWith('ai_');

    return (
      <div className="mv-activity-preview-overlay" onClick={() => setIsActivityPreviewOpen(false)}>
        <motion.div
          className="mv-activity-preview-modal"
          onClick={e => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        >
          <div className="mv-activity-preview-header">
            <div className="mv-activity-preview-icon" style={{ background: config.bg, color: config.color }}>
              {isAI ? '✨' : config.icon}
            </div>
            <div className="mv-activity-preview-info">
              <h3 className="mv-activity-preview-title">
                {selectedActivityPreview.title || config.label}
              </h3>
              {isAI && <span className="mv-activity-badge-ai">محتوى ذكي</span>}
            </div>
            <button
              className="mv-activity-preview-close"
              onClick={() => setIsActivityPreviewOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div className="mv-activity-preview-body">
            {/* Thumbnail */}
            {selectedActivityPreview.content?.thumbnail && (
              <div className="mv-activity-preview-thumbnail">
                <img src={resolveUrl(selectedActivityPreview.content.thumbnail)} alt={selectedActivityPreview.title} />
              </div>
            )}

            {/* Description/Text */}
            {selectedActivityPreview.content?.text && (
              <div className="mv-activity-preview-content">
                <p>{selectedActivityPreview.content.text}</p>
              </div>
            )}

            {/* Questions preview for quizzes */}
            {selectedActivityPreview.content?.questions && (
              <div className="mv-activity-preview-questions">
                <div className="mv-activity-preview-questions-header">
                  <HelpCircle size={16} />
                  <span>أسئلة ({selectedActivityPreview.content.questions.length})</span>
                </div>
                <div className="mv-activity-preview-questions-list">
                  {selectedActivityPreview.content.questions.slice(0, 3).map((q: any, idx: number) => (
                    <div key={idx} className="mv-activity-preview-question">
                      <span>{idx + 1}.</span>
                      <span>{q.question || q.text}</span>
                    </div>
                  ))}
                  {selectedActivityPreview.content.questions.length > 3 && (
                    <span className="mv-activity-preview-more">
                      +{selectedActivityPreview.content.questions.length - 3} أسئلة أخرى
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Duration/Time estimate */}
            {selectedActivityPreview.content?.duration && (
              <div className="mv-activity-preview-meta">
                <Clock size={14} />
                <span>المدة المتوقعة: {selectedActivityPreview.content.duration} دقيقة</span>
              </div>
            )}
          </div>

          <div className="mv-activity-preview-footer">
            <button className="mv-activity-preview-btn mv-activity-preview-btn--secondary" onClick={() => setIsActivityPreviewOpen(false)}>
              <X size={14} />
              <span>إغلاق</span>
            </button>
            <button className="mv-activity-preview-btn mv-activity-preview-btn--primary">
              <Play size={14} />
              <span>بدء الآن</span>
            </button>
          </div>
        </motion.div>
      </div>
    );
  };

  // Breadcrumb Navigation Component
  const Breadcrumb = () => {
    const items: { label: string; level: string; onClick?: () => void }[] = [];

    // Add course
    if (course?.title) {
      items.push({ label: course.title, level: 'course', onClick: onBack });
    }

    // Add subcourse if exists
    if (subCourse?.title) {
      items.push({ label: subCourse.title, level: 'subcourse' });
    }

    // Add module if exists
    if (module?.title) {
      items.push({ label: module.title, level: 'module' });
    }

    // Add lesson if exists
    if (lesson?.title) {
      items.push({ label: lesson.title, level: 'lesson' });
    }

    if (items.length === 0) return null;

    return (
      <nav className="mv-breadcrumb">
        <Home size={14} className="mv-breadcrumb-home" />
        {items.map((item, idx) => (
          <React.Fragment key={idx}>
            <button
              className={cn(
                "mv-breadcrumb-item",
                idx === items.length - 1 && "mv-breadcrumb-item--active"
              )}
              onClick={item.onClick}
              disabled={idx === items.length - 1}
            >
              {item.label}
            </button>
            {idx < items.length - 1 && <span className="mv-breadcrumb-separator">/</span>}
          </React.Fragment>
        ))}
      </nav>
    );
  };

  // Progress Ring Component
  const ProgressRing = ({ progress, size = 40, strokeWidth = 3 }: { progress: number; size?: number; strokeWidth?: number }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    return (
      <div className="mv-progress-ring" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          <circle
            className="mv-progress-ring-bg"
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
            fill="transparent"
            r={radius}
            cx={size / 2}
            cy={size / 2}
          />
          <circle
            className="mv-progress-ring-progress"
            stroke={isCompleted ? '#10b981' : '#6366f1'}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            style={{
              strokeDashoffset,
              transition: 'stroke-dashoffset 0.6s ease-out',
            }}
            strokeLinecap="round"
            fill="transparent"
            r={radius}
            cx={size / 2}
            cy={size / 2}
          />
        </svg>
        <div className="mv-progress-ring-text">
          <span className="mv-progress-ring-percentage">{Math.round(progress)}%</span>
        </div>
        {isCompleted && <CheckCircle size={size * 0.4} className="mv-progress-ring-check" />}
      </div>
    );
  };

  // Celebration Component
  const CelebrationOverlay = () => {
    if (!showCelebration) return null;

    return (
      <AnimatePresence>
        {showCelebration && (
          <motion.div
            className="mv-celebration-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="mv-celebration-content"
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 180 }}
              transition={{ type: 'spring', damping: 20, stiffness: 200 }}
            >
              <span className="mv-celebration-emoji">🎉</span>
              <div className="mv-celebration-text">
                <div className="mv-celebration-title">أحسنت!</div>
                <div className="mv-celebration-subtitle">أكملت هذا الدرس بنجاح</div>
              </div>
              <Trophy className="mv-celebration-trophy" size={48} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  // Jump to Lesson Menu Component
  const JumpMenu = () => {
    if (!showJumpMenu) return null;

    return (
      <AnimatePresence>
        {showJumpMenu && (
          <>
            <div
              className="mv-jump-menu-backdrop"
              onClick={() => setShowJumpMenu(false)}
            />
            <motion.div
              ref={jumpMenuRef}
              className="mv-jump-menu"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            >
              <div className="mv-jump-menu-header">
                <span className="mv-jump-menu-title">انتقل إلى درس</span>
                <button
                  className="mv-jump-menu-close"
                  onClick={() => setShowJumpMenu(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="mv-jump-menu-list">
                {allLessons.map(({ lesson: l, module: m, subCourse: sc }, idx) => {
                  const isCurrent = lesson?.id === l.id;
                  const isCompleted = progress[l.id];
                  return (
                    <motion.button
                      key={l.id}
                      initial={{ x: 40, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: idx * 0.03, duration: 0.25 }}
                      className={cn(
                        "mv-jump-menu-item",
                        isCurrent && "mv-jump-menu-item--current",
                        isCompleted && "mv-jump-menu-item--completed"
                      )}
                      onClick={() => {
                        onLessonSelect(l, m, sc);
                        setShowJumpMenu(false);
                        setActiveTab('content');
                      }}
                    >
                      <div className="mv-jump-item-num">
                        {isCompleted ? (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: "spring", stiffness: 300 }}
                          >
                            <CheckCircle size={14} className="mv-jump-item-check" />
                          </motion.div>
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </div>
                      <div className="mv-jump-item-info">
                        <span className="mv-jump-item-title">{l.title}</span>
                        <span className="mv-jump-item-module">{m?.title || ''}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isCurrent && (
                          <motion.div
                            layoutId="jump-current"
                            transition={{ type: "spring", stiffness: 300 }}
                          >
                            <CircleDot size={12} className="mv-jump-item-current" />
                          </motion.div>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
              <div className="mv-jump-menu-footer">
                <span className="mv-jump-menu-progress">
                  {Object.values(progress).filter(Boolean).length} / {allLessons.length} مكتمل
                </span>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    );
  };

  // View Mode Toggle Component
  const ViewModeToggle = () => (
    <div className="mv-view-toggle">
      <button
        className={cn(
          "mv-view-toggle-btn",
          activityViewMode === 'list' && "mv-view-toggle-btn--active"
        )}
        onClick={() => setViewMode('list')}
        title="عرض القائمة"
      >
        <List size={16} />
      </button>
      <button
        className={cn(
          "mv-view-toggle-btn",
          activityViewMode === 'grid' && "mv-view-toggle-btn--active"
        )}
        onClick={() => setViewMode('grid')}
        title="عرض الشبكة"
      >
        <LayoutGrid size={16} />
      </button>
    </div>
  );

  return (
    <div className="mv-root" dir="rtl">
      {/* ── Header ────────────────────────────────────────────── */}
      <header className="mv-header">
        <button className="mv-back-btn" onClick={onBack} aria-label="رجوع">
          <ChevronLeft size={20} />
        </button>
        <div className="mv-header-info">
          <div className="mv-header-title">{lesson?.title || module?.title || 'الدرس'}</div>
          <div className="mv-header-meta">{subCourse?.title || course?.title || ''}</div>
        </div>

        {/* Breadcrumb Navigation */}
        {allLessons.length > 1 && (
          <button
            className="mv-jump-btn"
            onClick={() => setShowJumpMenu(!showJumpMenu)}
            aria-label="الانتقال السريع"
            title="انتقال إلى درس"
          >
            <List size={18} />
            <ChevronLeft size={14} className="mv-jump-chevron" />
          </button>
        )}

        {/* ── AI Generated Content Icons (centered strip) ── */}
        {aiActivities.length > 0 && (
          <div className="mv-header-ai-strip">
            {aiActivities.map((act) => {
              const feature = AI_FEATURES.find(f => act.content?.variant === `ai_${f.id}`);
              return (
                <button
                  key={act.id}
                  className="mv-header-ai-icon"
                  onClick={() => { setSelectedAiActivity(act); setIsAiModalOpen(true); }}
                  title={act.title || feature?.label || 'نشاط ذكي'}
                  style={{ 
                    background: feature?.color || '#f8fafc', 
                    color: feature?.iconColor || '#64748b',
                    borderColor: feature?.iconColor ? `${feature.iconColor}44` : '#e2e8f0'
                  }}
                >
                  <span className="text-lg">{feature?.emoji || '✨'}</span>
                </button>
              );
            })}
          </div>
        )}

        {isCompleted && (
          <div className="mv-completed-badge">
            <CheckCircle size={14} />
            <span>مكتمل</span>
          </div>
        )}

        {/* Gamification toggle */}
        <button
          className={cn('mv-gamify-btn', showGamification && 'mv-gamify-btn--active')}
          onClick={() => setShowGamification(g => !g)}
          aria-label="الإنجازات"
          title="الإنجازات والنقاط"
        >
          <Trophy size={16} />
        </button>

        <button
          className="mv-ai-btn"
          onClick={() => setAiOpen(true)}
          aria-label="مساعد الذكاء الاصطناعي"
        >
          <Sparkles size={18} />
          <span className="mv-ai-pulse" />
        </button>
      </header>

      {/* ── Tab Bar ───────────────────────────────────────────── */}
      <nav className="mv-tabs" role="tablist">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={cn('mv-tab', activeTab === tab.id && 'mv-tab--active')}
            onClick={() => { setActiveTab(tab.id); mainRef.current?.scrollTo(0, 0); }}
            role="tab"
            aria-selected={activeTab === tab.id}
          >
            <span>{tab.emoji}</span>
            <span className="mv-tab-label">{tab.label}</span>
            {tab.count !== undefined && (
              <span className={cn('mv-tab-badge', activeTab === tab.id && 'mv-tab-badge--active')}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* ── Main Content ──────────────────────────────────────── */}
      <main className="mv-main" ref={mainRef}>
        
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="mv-tab-content-wrap"
            style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}
          >
            {/* CONTENT TAB */}
            {activeTab === 'content' && (
              <>
              <div className={cn('mv-frame-wrap', fullscreen && 'mv-frame-wrap--full')}>
                {/* Toolbar */}
                <div className="mv-frame-toolbar">
                  <span className="mv-frame-toolbar-title">📄 {lesson?.title || module?.title || 'محتوى الدرس'}</span>
                  <div className="mv-frame-tools">
                    {/* Zoom controls */}
                    <button className="mv-tool-btn" onClick={zoomIn} title="تكبير">
                      <ZoomIn size={14} />
                    </button>
                    <button className="mv-tool-btn" onClick={zoomOut} title="تصغير">
                      <ZoomOut size={14} />
                    </button>
                    {zoom !== 1 && (
                      <button className="mv-tool-btn mv-zoom-badge" onClick={zoomReset} title="إعادة الحجم">
                        <RefreshCw size={12} />
                        <span>{Math.round(zoom * 100)}%</span>
                      </button>
                    )}
                    {!isCompleted && onComplete && (
                      <button
                        className="mv-tool-btn mv-complete-btn"
                        onClick={() => { onComplete(); showToast('✅ تم تمييز الدرس كمكتمل!'); }}
                      >
                        <CheckCircle size={14} />
                        <span>تم القراءة</span>
                      </button>
                    )}
                    <button
                      className="mv-tool-btn"
                      onClick={() => setFullscreen(f => !f)}
                      title="ملء الشاشة"
                    >
                      {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                    </button>
                  </div>
                </div>
                {/* Main iframe content with zoom */}
                <div className="mv-frame-container" style={{ overflow: zoom !== 1 ? 'auto' : 'hidden' }}>
                  {contentLoading ? (
                    <div className="mv-frame-loading">
                      <GifLoader size="md" label="جاري تحميل الدرس..." />
                    </div>
                  ) : staticUrl ? (
                    <iframe
                      ref={iframeRef}
                      src={staticUrl}
                      className="mv-iframe"
                      title="محتوى الدرس"
                      allowFullScreen
                      style={{
                        transform: `scale(${zoom})`,
                        transformOrigin: 'top right',
                        width: `${100 / zoom}%`,
                        height: `${100 / zoom}%`,
                      }}
                    />
                  ) : htmlActivities.length > 0 ? (
                    <div className="mv-html-inline-wrap">
                      {htmlActivities.map((act: any, idx: number) => (
                        <div key={act.id} className="mv-html-block">
                          {htmlActivities.length > 1 && <h4 className="mv-html-block-title">{act.title}</h4>}
                          <div 
                            className="mv-html-inline" 
                            dangerouslySetInnerHTML={{ __html: act.content?.text || act.content?.html || '' }} 
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mv-no-content">
                      <BookOpen size={48} className="mv-no-content-icon" />
                      <p>لا يوجد محتوى لهذه الوحدة بعد.</p>
                      {allLessons.length > 0 && (
                        <button 
                          className="mv-switch-tab-btn"
                          onClick={() => setActiveTab('lessons')}
                        >
                          <List size={14} />
                          <span>عرض قائمة الدروس</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* ── Activities / Assets ───────────────────────── */}
              {activities.length > 0 && (
                <>
                {/* Activity Filter Bar */}
                <ActivityFilterBar />

                <div className={cn("mv-activities", activityViewMode === 'grid' && "mv-activities--grid")}>
                  {filteredActivities.map((act: any, idx: number) => (
                    <ActivityCard key={act.id} activity={act} index={idx} />
                  ))}
                </div>

                {/* Activity Preview Modal */}
                <ActivityPreviewModal />
                </>
              )}

              {/* Legacy activities fallback (if needed) */}
              {false && activities.length > 0 && (
                <div className="mv-activities">
                  {activities.map((act: any) => (
                    <div key={act.id} className="mv-activity-card">
                      {/* Video */}
                      {act.activity_type === 'video' && (
                        <div className="mv-activity-video">
                          <div className="mv-activity-header">
                            <Video size={16} />
                            <span>{act.title || 'فيديو تعليمي'}</span>
                          </div>
                          {act.content?.video_url ? (
                            <div className="mv-video-frame">
                              <iframe
                                src={resolveUrl(act.content.video_url).replace('watch?v=', 'embed/')}
                                className="mv-iframe"
                                allowFullScreen
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              />
                            </div>
                          ) : (
                            <div className="mv-no-content" style={{ minHeight: 120 }}>
                              <Play size={32} className="mv-no-content-icon" />
                              <p>لا يوجد رابط فيديو</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* HTML / Text content */}
                      {(act.activity_type === 'html' || act.activity_type === 'text') && (
                        <div className="mv-activity-html">
                          <div className="mv-activity-header">
                            <FileText size={16} />
                            <span>{act.title || 'محتوى إضافي'}</span>
                          </div>
                          {(act.content?.html?.includes('<html') || act.content?.html?.includes('<body') || act.content?.html?.includes('<style')) ? (
                            <div className="mv-html-frame">
                              <iframe
                                srcDoc={act.content.html}
                                className="mv-iframe"
                                title={act.title || 'HTML Content'}
                              />
                            </div>
                          ) : (
                            <div className="mv-html-inline" dangerouslySetInnerHTML={{ __html: act.content?.text || act.content?.html || '' }} />
                          )}
                        </div>
                      )}

                      {/* Embed / iframe → opens fullscreen dialog */}
                      {act.activity_type === 'embed' && act.content?.url && (
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          onClick={() => {
                            setFsDialogUrl(act.content.url);
                            setFsDialogTitle(act.title || lesson?.title || 'محتوى تعليمي');
                            setFsClassroomUrl(lesson?.metadata?.classroom_url || '');
                            setFsDialogOpen(true);
                          }}
                          className="w-full text-right p-5 rounded-2xl border-2 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 transition-all group"
                        >
                          <div className="flex items-center gap-4 flex-row-reverse">
                            <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-lg shadow-indigo-200">
                              <ExternalLink size={24} className="text-white" />
                            </div>
                            <div className="min-w-0 text-right">
                              <p className="font-black text-slate-800 text-base group-hover:text-indigo-700 transition-colors">
                                {act.title || 'محتوى مضمّن'}
                              </p>
                              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1 flex-row-reverse">
                                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                اضغط للعرض بملء الشاشة
                              </p>
                            </div>
                          </div>
                        </motion.button>
                      )}

                      {/* Link */}
                      {act.activity_type === 'link' && (
                        <a
                          href={resolveUrl(act.content?.url || '#')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mv-activity-link"
                        >
                          <ExternalLink size={16} />
                          <span>{act.title || act.content?.description || 'مورد خارجي'}</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
            )}

            {/* QUIZ TAB */}
            {activeTab === 'quiz' && (
              <div className="mv-quiz-wrap">
              {quizLoading ? (
                <div className="mv-loading-center">
                  <GifLoader size="md" label="جاري تحميل الأسئلة..." />
                </div>
              ) : quizQuestions.length === 0 ? (
                <div className="mv-empty-state">
                  <HelpCircle size={48} className="mv-empty-icon" />
                  <p>لا توجد أسئلة لهذا الدرس.</p>
                </div>
              ) : (
                <>
                  {quizDone && mcqQuestions.length > 0 && (
                    <div className={cn('mv-score-bar', quizScore >= 70 ? 'mv-score-bar--pass' : 'mv-score-bar--fail')}>
                      <span>{quizScore >= 70 ? '🎉' : '📚'} نتيجتك: {quizScore}%</span>
                      <button className="mv-reset-btn" onClick={resetQuiz}>
                        <RotateCcw size={14} /> إعادة
                      </button>
                    </div>
                  )}
                  {/* Questions */}
                  <div className="mv-questions-list">
                    {quizQuestions.map((q, idx) => (
                      <div key={q.id} className="mv-question-card">
                        <div className="mv-question-num">سؤال {idx + 1} من {quizQuestions.length}</div>
                        <div className="mv-question-text">{q.text}</div>

                        {/* MCQ options */}
                        {q.type === 'mcq' && q.options.length > 0 ? (
                          <div className="mv-options">
                            {q.options.map((opt, oIdx) => {
                              let cls = 'mv-option';
                              if (q.revealed && oIdx === q.correct) cls += ' mv-option--correct';
                              else if (q.revealed && oIdx === q.selected) cls += ' mv-option--wrong';
                              else if (!q.revealed && oIdx === q.selected) cls += ' mv-option--selected';
                              return (
                                <button
                                  key={oIdx}
                                  className={cls}
                                  disabled={q.revealed}
                                  onClick={() => handleOptionSelect(q.id, oIdx)}
                                >
                                  <span className="mv-option-letter">{String.fromCharCode(0x0623 + oIdx)}</span>
                                  <span>{opt}</span>
                                  {q.revealed && oIdx === q.correct && <CheckCircle size={16} />}
                                  {q.revealed && oIdx === q.selected && oIdx !== q.correct && <XCircle size={16} />}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          /* Open-ended question */
                          <div className="mv-open-answer">
                            <textarea
                              className="mv-open-textarea"
                              placeholder="اكتب إجابتك هنا..."
                              value={q.openAnswer || ''}
                              onChange={e => setQuizQuestions(prev =>
                                prev.map(qq => qq.id === q.id ? { ...qq, openAnswer: e.target.value } : qq)
                              )}
                              rows={3}
                              dir="rtl"
                            />
                          </div>
                        )}

                        {/* MCQ feedback */}
                        {q.type === 'mcq' && q.revealed && (
                          <div className={cn('mv-feedback', q.selected === q.correct ? 'mv-feedback--correct' : 'mv-feedback--wrong')}>
                            {q.selected === q.correct ? '✅ إجابة صحيحة!' : `❌ الإجابة الصحيحة: ${q.options[q.correct!]}`}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

            {/* MEDIA TAB */}
            {activeTab === 'media' && (
              <div className="mv-media-wrap">
              {mediaActivities.length === 0 ? (
                <div className="mv-empty-state">
                  <Play size={48} className="mv-empty-icon" />
                  <p>لا توجد وسائط لهذا الدرس.</p>
                </div>
              ) : (
                <div className="mv-activities" style={{ padding: 0 }}>
                  {mediaActivities.map((act: any) => (
                    <div key={act.id} className="mv-activity-card">
                      {act.activity_type === 'video' && (
                        <div className="mv-activity-video">
                          <div className="mv-activity-header">
                            <Video size={16} />
                            <span>{act.title || 'فيديو تعليمي'}</span>
                          </div>
                          {act.content?.video_url ? (
                            <div className="mv-video-frame">
                              <iframe
                                src={resolveUrl(act.content.video_url).replace('watch?v=', 'embed/')}
                                className="mv-iframe"
                                allowFullScreen
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              />
                            </div>
                          ) : (
                            <div className="mv-no-content" style={{ minHeight: 120 }}>
                              <Play size={32} className="mv-no-content-icon" />
                              <p>لا يوجد رابط فيديو</p>
                            </div>
                          )}
                        </div>
                      )}
                      {act.activity_type === 'embed' && act.content?.url && (
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          onClick={() => {
                            setFsDialogUrl(act.content.url);
                            setFsDialogTitle(act.title || lesson?.title || 'محتوى تعليمي');
                            setFsDialogOpen(true);
                          }}
                          className="w-full text-right p-5 rounded-2xl border-2 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 transition-all group"
                        >
                          <div className="flex items-center gap-4 flex-row-reverse">
                            <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-lg shadow-indigo-200">
                              <ExternalLink size={24} className="text-white" />
                            </div>
                            <div className="min-w-0 text-right">
                              <p className="font-black text-slate-800 text-base group-hover:text-indigo-700 transition-colors">
                                {act.title || 'محتوى مضمّن'}
                              </p>
                              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1 flex-row-reverse">
                                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                اضغط للعرض بملء الشاشة
                              </p>
                            </div>
                          </div>
                        </motion.button>
                      )}
                      {act.activity_type === 'internal_simulator' && (
                        <div className="mv-activity-html">
                          <div className="mv-activity-header">
                            <Play size={16} />
                            <span>{act.title || 'لعبة تفاعلية'}</span>
                          </div>
                          <div className="mv-html-frame">
                            <iframe
                              srcDoc={act.content?.html || act.content?.js_code || ''}
                              className="mv-iframe"
                              title={act.title || 'Game'}
                              sandbox="allow-scripts allow-same-origin"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* COMMENTS TAB */}

            {/* 🌈 Kid-Friendly Lessons Tab */}
            {activeTab === 'lessons' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mv-lessons-wrap" 
                style={{ padding: '16px 12px', overflowY: 'auto' }}
              >
                {/* Fun header with rainbow progress */}
                <motion.div 
                  initial={{ y: -20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={bounceSpring}
                  className="bg-indigo-50 rounded-[2rem] p-5 mb-5 border-2 border-indigo-100"
                >
                  <div className="flex items-center gap-3 mb-4 flex-row-reverse">
                    <motion.span 
                      animate={{ rotate: [0, 15, -15, 0] }}
                      transition={{ repeat: Infinity, duration: 3, repeatDelay: 2 }}
                      className="text-4xl"
                    >📋</motion.span>
                    <div className="text-right">
                      <h3 className="text-lg font-black text-indigo-900">قائمة الدروس</h3>
                      <p className="text-xs font-bold text-indigo-400">
                        {allLessons.filter(({ lesson: l }) => progress[l.id]).length} من {allLessons.length} مكتمل 🌟
                      </p>
                    </div>
                  </div>
                  {/* Rainbow progress bar */}
                  <div className="w-full h-4 bg-white/80 rounded-full overflow-hidden shadow-inner border border-indigo-100">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${allLessons.length > 0 ? Math.round((allLessons.filter(({ lesson: l }) => progress[l.id]).length / allLessons.length) * 100) : 0}%` }}
                      transition={{ duration: 1, ease: "easeOut" }}
                      className="h-full rounded-full bg-gradient-to-r from-rose-400 via-amber-400 via-lime-400 via-emerald-400 via-sky-400 via-indigo-400 to-purple-400"
                    />
                  </div>
                </motion.div>

                {/* Lesson cards with module grouping */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(() => {
                    let lastModuleId: string | null = null;
                    return allLessons.map(({ lesson: l, module: m, subCourse: sc }, idx) => {
                      const isActive = l.id === lesson?.id;
                      const isDone = progress[l.id];
                      const showModuleHeader = m?.id !== lastModuleId && m?.title;
                      lastModuleId = m?.id || null;
                      const color = KID_COLORS.rainbow[idx % KID_COLORS.rainbow.length];

                      return (
                        <React.Fragment key={l.id}>
                          {/* Module group header with emoji */}
                          {showModuleHeader && m?.title && (
                            <motion.div
                              initial={{ opacity: 0, y: -10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="flex items-center gap-3 px-2 py-2 mt-4 first:mt-0 flex-row-reverse"
                            >
                              <span className="text-lg">📦</span>
                              <span className="text-xs font-black text-indigo-400 uppercase tracking-widest truncate">
                                {m.title}
                              </span>
                              <div className="flex-1 h-0.5 rounded-full bg-gradient-to-r from-indigo-200 to-transparent" />
                            </motion.div>
                          )}

                          {/* Fun lesson card */}
                          <motion.button
                            initial={{ opacity: 0, x: -20, scale: 0.95 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            transition={{ delay: staggerDelay(idx, 0.05), ...bounceSpring }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.96 }}
                            className={cn(
                              "w-full p-4 flex items-center gap-4 text-right rounded-[1.5rem] border-2 transition-all duration-300 relative overflow-hidden",
                              isActive 
                                ? "bg-indigo-600 text-white border-indigo-400" 
                                : isDone 
                                  ? "bg-emerald-50 border-emerald-200 hover:border-emerald-300" 
                                  : `bg-white ${color.border} hover:shadow-lg hover:border-${color.border.split('-')[1]}-300`
                            )}
                            onClick={() => { onLessonSelect(l, m, sc); setActiveTab('content'); }}
                          >
                            {/* Status emoji badge */}
                            <div className={cn(
                              "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-xl transition-all duration-300 border-2",
                              isDone 
                                ? "bg-emerald-200 border-emerald-300" 
                                : isActive 
                                  ? "bg-white/20 border-white/30" 
                                  : `${color.light} ${color.border}`
                            )}>
                              {isDone ? (
                                <motion.span
                                  initial={{ scale: 0, rotate: -180 }}
                                  animate={{ scale: 1, rotate: 0 }}
                                  transition={{ type: "spring", stiffness: 150 }}
                                >⭐</motion.span>
                              ) : isActive ? (
                                <motion.span
                                  animate={{ scale: [1, 1.2, 1] }}
                                  transition={{ repeat: Infinity, duration: 1.5 }}
                                >📖</motion.span>
                              ) : (
                                <span className="text-sm font-black">{idx + 1}</span>
                              )}
                            </div>

                            {/* Lesson info */}
                            <div className="flex-1 min-w-0">
                              <div className={cn(
                                "font-black text-sm leading-snug",
                                isActive ? "text-white" : isDone ? "text-emerald-700" : "text-slate-800"
                              )}>{l.title}</div>
                              <div className="flex items-center gap-2 mt-1.5 flex-row-reverse flex-wrap">
                                {l.metadata?.duration && (
                                  <span className={cn(
                                    "text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1",
                                    isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                                  )}>
                                    ⏱️ {l.metadata.duration}د
                                  </span>
                                )}
                                {l.metadata?.has_video && (
                                  <span className={cn(
                                    "text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1",
                                    isActive ? "bg-white/20 text-white" : "bg-rose-100 text-rose-500"
                                  )}>
                                    🎬 فيديو
                                  </span>
                                )}
                                {l.metadata?.has_quiz && (
                                  <span className={cn(
                                    "text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1",
                                    isActive ? "bg-white/20 text-white" : "bg-amber-100 text-amber-600"
                                  )}>
                                    ✏️ تدريب
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Action indicator */}
                            <motion.div
                              animate={isActive ? { x: [0, -4, 0] } : {}}
                              transition={{ repeat: Infinity, duration: 1.5 }}
                              className={cn(
                                "text-lg shrink-0",
                                isActive ? "text-white" : "text-slate-300"
                              )}
                            >
                              {isDone ? '✅' : isActive ? '👈' : '▶️'}
                            </motion.div>
                          </motion.button>
                        </React.Fragment>
                      );
                    });
                  })()}
                </div>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* ── Gamification Widget (collapsible) ── */}
        <AnimatePresence>
          {showGamification && (
            <motion.div
              className="mv-gamification-section"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="mv-gamification-inner">
                <div className="mv-gamification-header">
                  <Trophy size={18} />
                  <span>إنجازاتي ونقاطي</span>
                </div>
                <GamificationWidget />
              </div>
            </motion.div>
          )}
        </AnimatePresence>


        {/* ── Comments Section (Persistent at bottom) ── */}
        <section className="mv-comments-persistent-section">
          <div className="mv-comments-persistent-header">
            <MessageCircle size={20} />
            <span className="mv-comments-persistent-title">مناقشة الدرس</span>
            <span className="mv-comments-count-tag">{comments.length} تعليقات</span>
          </div>

          <div className="mv-comments-wrap">
            {/* Input */}
            <div className="mv-comment-input-row">
              <div className="mv-comment-avatar mv-comment-avatar--me">
                {(user?.email?.[0] || 'أ').toUpperCase()}
              </div>
              <input
                className="mv-comment-input"
                placeholder="أضف تعليقاً أو اطرح سؤالاً..."
                value={commentInput}
                onChange={e => setCommentInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddComment()}
              />
              <button className="mv-comment-send" onClick={handleAddComment} aria-label="إرسال">
                <Send size={16} />
              </button>
            </div>

            {/* Comments list */}
            <div className="mv-comments-list">
              {comments.map(c => (
                <div key={c.id} className="mv-comment-card">
                  <div className="mv-comment-avatar">{c.initials}</div>
                  <div className="mv-comment-body">
                    <div className="mv-comment-header">
                      <span className="mv-comment-author">{c.author}</span>
                      <span className="mv-comment-time">{c.time}</span>
                    </div>
                    <p className="mv-comment-text">{c.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ── AI Overlay + Panel ────────────────────────────────── */}
      <AnimatePresence>
        {aiOpen && (
          <div className="mv-ai-modal-wrapper">
            <motion.div
              className="mv-ai-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAiOpen(false)}
            />
            <motion.aside
              className="mv-ai-panel"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            >
              <button className="mv-ai-close" onClick={() => setAiOpen(false)}>
                <X size={16} />
              </button>
              <div className="mv-ai-title">✨ استوديو الذكاء الاصطناعي</div>

              <div className="mv-ai-grid">
                {AI_FEATURES.map(f => (
                  <button
                    key={f.id}
                    className="mv-ai-feature"
                    onClick={() => handleAiFeature(f.id)}
                    disabled={aiLoading}
                  >
                    <div className="mv-ai-feature-icon" style={{ background: f.color, color: f.iconColor }}>
                      {f.emoji}
                    </div>
                    <div className="mv-ai-feature-label">{f.label}</div>
                    <div className="mv-ai-feature-desc">{f.desc}</div>
                  </button>
                ))}
              </div>

              {/* AI Result */}
              <AnimatePresence>
                {aiLoading && (
                  <motion.div className="mv-ai-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <Loader2 className="mv-spinner" size={24} />
                    <span>جاري التوليد...</span>
                  </motion.div>
                )}
                {aiResult && !aiLoading && (
                  <motion.div
                    className="mv-ai-result"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    dangerouslySetInnerHTML={{ __html: aiResult }}
                  />
                )}
              </AnimatePresence>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ── Toast ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="mv-toast"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
      {/* ── AI Content Modal (Sheet) ─────────────────────────── */}
      <AnimatePresence>
        {isAiModalOpen && selectedAiActivity && (
          <div className="mv-ai-modal-overlay" onClick={() => setIsAiModalOpen(false)}>
            <motion.div 
              className="mv-ai-modal-content" 
              onClick={e => e.stopPropagation()}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            >
              <div className="mv-ai-modal-header">
                <div className="mv-ai-modal-title-row">
                  <span className="mv-ai-modal-emoji">
                    {AI_FEATURES.find(f => selectedAiActivity.content?.variant === `ai_${f.id}`)?.emoji || '✨'}
                  </span>
                  <span className="mv-ai-modal-title">{selectedAiActivity.title}</span>
                </div>
                <button className="mv-ai-modal-close" onClick={() => setIsAiModalOpen(false)}>
                  <X size={18} />
                </button>
              </div>

              <div className="mv-ai-modal-body">
                {/* ── CONTENT RENDERING ── */}
                
                {/* 1. QUIZ */}
                {selectedAiActivity.content?.variant === 'ai_quiz' && (
                  <div className="mv-ai-quiz-view">
                    {(selectedAiActivity.content.questions || []).map((q: any, qIdx: number) => (
                      <div key={qIdx} className="mv-question-card" style={{ background: '#fff', borderLeft: '4px solid #6366f1' }}>
                        <div className="mv-question-num">سؤال {qIdx + 1}</div>
                        <div className="mv-question-text" style={{ fontSize: '1.1rem', marginBottom: '16px' }}>{q.question}</div>
                        <div className="mv-options">
                          {q.options?.map((opt: string, oIdx: number) => (
                            <button 
                              key={oIdx} 
                              className={cn("mv-option", oIdx === q.correctAnswer && "mv-option--correct")}
                              onClick={() => {
                                if (oIdx === q.correctAnswer) showToast('✅ إجابة صحيحة!');
                                else alert(`الإجابة الصحيحة هي: ${q.options[q.correctAnswer]}`);
                              }}
                            >
                              <span className="mv-option-letter">{String.fromCharCode(0x0623 + oIdx)}</span>
                              <span>{opt}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 2. STORY / PODCAST / SLIDES / INFOGRAPHIC (HTML Based) */}
                {['ai_story', 'ai_podcast', 'ai_slides', 'ai_infographic'].includes(selectedAiActivity.content?.variant) && (
                  <div className="mv-ai-html-content">
                    {selectedAiActivity.content.html ? (
                       <div className="mv-html-frame" style={{ minHeight: '500px', height: '100%', background: '#fff', borderRadius: '16px', overflow: 'hidden' }}>
                         <iframe 
                           srcDoc={`<div dir="rtl" style="font-family: sans-serif; padding: 20px;">${selectedAiActivity.content.html}</div>`} 
                           className="mv-iframe" 
                         />
                       </div>
                    ) : (
                      <div className="mv-ai-story-view">
                        {selectedAiActivity.content.text || 'لا يوجد نص متاح'}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. GAME / INTERACTIVE (JS Based) */}
                {selectedAiActivity.content?.variant === 'ai_game' && (
                  <div className="mv-html-frame" style={{ minHeight: '500px', height: '100%', background: '#fff', borderRadius: '16px', overflow: 'hidden' }}>
                    <iframe 
                      srcDoc={selectedAiActivity.content.html || selectedAiActivity.content.js_code} 
                      className="mv-iframe" 
                      sandbox="allow-scripts allow-same-origin"
                    />
                  </div>
                )}

                {/* 4. VIDEO */}
                {selectedAiActivity.content?.variant === 'ai_video' && (
                  <div className="mv-video-container">
                    {selectedAiActivity.content.video_url && (
                       <div className="mv-video-frame" style={{ marginBottom: '20px' }}>
                         <iframe src={selectedAiActivity.content.video_url.replace('watch?v=', 'embed/')} className="mv-iframe" allowFullScreen />
                       </div>
                    )}
                    <div className="mv-ai-story-view" style={{ fontSize: '0.95rem' }}>
                      <h3 style={{ marginBottom: '10px', color: '#1e293b' }}>🎬 سيناريو الفيديو المقترح</h3>
                      <div dangerouslySetInnerHTML={{ __html: selectedAiActivity.content.html }} />
                    </div>
                  </div>
                )}

                {/* 5. IMAGES (If variant supports it) */}
                {selectedAiActivity.content?.images && (
                  <div className="mv-ai-image-grid">
                    {selectedAiActivity.content.images.map((img: string, i: number) => (
                      <div key={i} className="mv-ai-image-card">
                        <img src={resolveUrl(img)} alt="AI generated" />
                      </div>
                    ))}
                  </div>
                )}

                {/* FALLBACK */}
                {!['ai_quiz', 'ai_story', 'ai_podcast', 'ai_slides', 'ai_infographic', 'ai_game', 'ai_video'].includes(selectedAiActivity.content?.variant) && (
                  <div className="mv-ai-result" style={{ background: '#fff', padding: '20px', borderRadius: '12px' }}>
                    <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.85rem' }}>{JSON.stringify(selectedAiActivity.content, null, 2)}</pre>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Fullscreen Embed Dialog ──────────────────────────────── */}
      <FullscreenLessonDialog
        open={fsDialogOpen}
        onClose={() => { setFsDialogOpen(false); setFsClassroomUrl(''); }}
        url={fsDialogUrl}
        title={fsDialogTitle}
        lessonTitle={lesson?.title || module?.title}
        isCompleted={isCompleted}
        onMarkComplete={onComplete ? async () => { await onComplete(); } : undefined}
        classroomUrl={fsClassroomUrl || undefined}
      />

      {/* ── Celebration Overlay ───────────────────────────────────── */}
      <CelebrationOverlay />
    </div>
  );
};
