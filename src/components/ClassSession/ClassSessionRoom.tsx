import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { WhatsAppIcon } from '../ui';
import { 
  Radio, 
  Mic, 
  MicOff, 
  Users, 
  Share2, 
  Check, 
  CheckCircle,
  Copy, 
  Sparkles, 
  Send, 
  Clock, 
  Wifi, 
  Zap, 
  Award, 
  Gamepad2, 
  ChevronLeft,
  X,
  FileText,
  Volume2,
  BookOpen,
  FlaskConical,
  GraduationCap,
  Layers,
  ChevronRight,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sliders,
  ExternalLink,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { ClassSession, teacherService } from '../../services/teacherService';
import { useAppNotifications } from '../../hooks';
import { NativeVoiceRoom } from '../../features/study-party/components/NativeVoiceRoom';
import { BattleQuizView } from '../../features/study-party/components/BattleQuizView';
import { Message, Peer, NetworkProfile, VideoProvider, SubjectType } from '../../features/study-party/types';
import { DEFAULT_PEERS, DEFAULT_MESSAGES } from '../../features/study-party/constants';
import { supabase } from '../../lib/supabase';
import { PrintedPagesViewer } from '../renderers/PrintedPagesViewer';
import { SimulationViewer } from '../renderers/SimulationViewer';

// ─── Supported Interactive Session Modes ──────────────────────────────
export type ClassSessionMode = 'voice_room' | 'materials' | 'simulation' | 'battle';

export interface ClassroomSim {
  id: string;
  sim_key: string;
  title: string;
  subject: string;
  grade_low: number;
  grade_high: number;
  url: string;
  description: string;
  category: 'physics' | 'chemistry' | 'biology' | 'math' | 'science';
}

export interface ActivityChangePayload {
  mode: ClassSessionMode;
  title: string;
  senderId: string;
  senderName: string;
  timestamp: number;
  metadata?: {
    course_slug?: string;
    unit_code?: string;
    lesson_code?: string;
    page?: number;
    sim_title?: string;
    sim_key?: string;
  };
}

// ─── Curated Yemeni Curriculum PhET & STEM Simulations ──────────────
const DEFAULT_CLASSROOM_SIMULATIONS: ClassroomSim[] = [
  // Physics
  {
    id: 'sim-forces-motion',
    sim_key: 'forces-and-motion-basics',
    title: 'قوانين نيوتن وحركة الأجسام (Forces & Motion)',
    subject: 'physics',
    grade_low: 7,
    grade_high: 12,
    url: 'https://phet.colorado.edu/sims/html/forces-and-motion-basics/latest/forces-and-motion-basics_all.html',
    description: 'تجربة محاكاة تأثير القوى المحصلة، الاحتكاك، والتسارع على حركة الأجسام في خط مستقيم.',
    category: 'physics'
  },
  {
    id: 'sim-ohms-law',
    sim_key: 'ohms-law',
    title: 'قانون أوم والدوائر الكهربائية (Ohm\'s Law)',
    subject: 'physics',
    grade_low: 9,
    grade_high: 12,
    url: 'https://phet.colorado.edu/sims/html/ohms-law/latest/ohms-law_all.html',
    description: 'استكشاف العلاقة التناسبية بين فرق الجهد، المقاومة، وشدة التيار الكهربائي.',
    category: 'physics'
  },
  {
    id: 'sim-wave-on-a-string',
    sim_key: 'wave-on-a-string',
    title: 'الموجات الميكانيكية على وتر (Wave on a String)',
    subject: 'physics',
    grade_low: 10,
    grade_high: 12,
    url: 'https://phet.colorado.edu/sims/html/wave-on-a-string/latest/wave-on-a-string_all.html',
    description: 'محاكاة توليد الموجات المستعرضة، التردد، سعة الموجة، والسرعة.',
    category: 'physics'
  },
  {
    id: 'sim-under-pressure',
    sim_key: 'under-pressure',
    title: 'ضغط الموائع وقاعدة باسكال (Under Pressure)',
    subject: 'physics',
    grade_low: 8,
    grade_high: 11,
    url: 'https://phet.colorado.edu/sims/html/under-pressure/latest/under-pressure_all.html',
    description: 'قياس ضغط الماء والهواء تحت أعماق مختلفة وتأثير الجاذبية والكثافة.',
    category: 'physics'
  },
  // Chemistry
  {
    id: 'sim-balancing-equations',
    sim_key: 'balancing-chemical-equations',
    title: 'وزن المعادلات الكيميائية (Balancing Equations)',
    subject: 'chemistry',
    grade_low: 8,
    grade_high: 12,
    url: 'https://phet.colorado.edu/sims/html/balancing-chemical-equations/latest/balancing-chemical-equations_all.html',
    description: 'تطبيق قانون حفظ الكتلة عبر موازنة معاملات المتفاعلات والنواتج.',
    category: 'chemistry'
  },
  {
    id: 'sim-build-an-atom',
    sim_key: 'build-an-atom',
    title: 'بناء الذرة والجدول الدوري (Build an Atom)',
    subject: 'chemistry',
    grade_low: 7,
    grade_high: 11,
    url: 'https://phet.colorado.edu/sims/html/build-an-atom/latest/build-an-atom_all.html',
    description: 'تركيب البروتونات والنيوترونات والإلكترونات لتحديد العدد الذري والكتلي والشحنة.',
    category: 'chemistry'
  },
  {
    id: 'sim-states-of-matter',
    sim_key: 'states-of-matter-basics',
    title: 'حالات المادة والتحولات الحرارية (States of Matter)',
    subject: 'chemistry',
    grade_low: 7,
    grade_high: 10,
    url: 'https://phet.colorado.edu/sims/html/states-of-matter-basics/latest/states-of-matter-basics_all.html',
    description: 'ملاحظة حركة الجسيمات في الحالة الصلبة والسائلة والغازية مع تغير درجات الحرارة.',
    category: 'chemistry'
  },
  {
    id: 'sim-ph-scale',
    sim_key: 'ph-scale-basics',
    title: 'الرقم الهيدروجيني والأحماض والقواعد (pH Scale)',
    subject: 'chemistry',
    grade_low: 9,
    grade_high: 12,
    url: 'https://phet.colorado.edu/sims/html/ph-scale-basics/latest/ph-scale-basics_all.html',
    description: 'اختبار حمضية وقاعدية المحاليل الشائعة وقياس تركيز أيونات الهيدرونيوم.',
    category: 'chemistry'
  },
  // Biology / Science
  {
    id: 'sim-diffusion',
    sim_key: 'diffusion',
    title: 'الانتشار والنفاذية الخلوية (Diffusion)',
    subject: 'biology',
    grade_low: 8,
    grade_high: 12,
    url: 'https://phet.colorado.edu/sims/html/diffusion/latest/diffusion_all.html',
    description: 'حركة الجسيمات عبر الغشاء المنفذ من التركيز الأعلى إلى التركيز الأقل.',
    category: 'biology'
  },
  {
    id: 'sim-gas-properties',
    sim_key: 'gas-properties',
    title: 'خصائص الغازات والتنفس (Gas Properties)',
    subject: 'science',
    grade_low: 8,
    grade_high: 12,
    url: 'https://phet.colorado.edu/sims/html/gas-properties/latest/gas-properties_all.html',
    description: 'تأثير الحجم والضغط ودرجة الحرارة على سلوك جزيئات الغاز والضغط الداخلي.',
    category: 'science'
  },
  // Math
  {
    id: 'sim-fraction-matcher',
    sim_key: 'fraction-matcher',
    title: 'مطابقة وتكافؤ الكسور (Fraction Matcher)',
    subject: 'math',
    grade_low: 5,
    grade_high: 9,
    url: 'https://phet.colorado.edu/sims/html/fraction-matcher/latest/fraction-matcher_all.html',
    description: 'مطابقة الأشكال والكسور المتكافئة والنسب المئوية بطريقة بصرية تفاعلية.',
    category: 'math'
  },
  {
    id: 'sim-function-builder',
    sim_key: 'function-builder-basics',
    title: 'بناء الدوال الرياضية (Function Builder)',
    subject: 'math',
    grade_low: 7,
    grade_high: 11,
    url: 'https://phet.colorado.edu/sims/html/function-builder-basics/latest/function-builder-basics_all.html',
    description: 'استكشاف آلة الدوال وقاعدة الاقتران والمخططات البيانية التفاعلية.',
    category: 'math'
  }
];

// Helper to derive course slug cleanly from session data
function deriveCourseSlug(session: ClassSession | null): string {
  if (session?.course_slug) return session.course_slug;
  if (session?.course_id && !session.course_id.includes('-')) return session.course_id;
  
  const subj = (session?.subject || '').toLowerCase();
  const gr = session?.grade || '10';
  
  if (subj.includes('فيزياء') || subj.includes('physics')) return `phy${gr}p1`;
  if (subj.includes('كيمياء') || subj.includes('chemistry')) return `chm${gr}p1`;
  if (subj.includes('أحياء') || subj.includes('biology')) return `bio${gr}p1`;
  if (subj.includes('رياضيات') || subj.includes('math')) return `mth${gr}p1`;
  if (subj.includes('قرآن') || subj.includes('quran')) return `qrn${gr}p1`;
  if (subj.includes('إسلامية') || subj.includes('islam')) return `isl${gr}p1`;
  if (subj.includes('عربي') || subj.includes('لغة عربية') || subj.includes('نحو')) return `nhw${gr}p1`;
  if (subj.includes('إنجليزي') || subj.includes('english')) return `eng${gr}p1`;
  if (subj.includes('علوم') || subj.includes('science')) return `sci${gr}p1`;
  
  return `phy10p1`;
}

export const ClassSessionRoom: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { notifySessionLive } = useAppNotifications();

  const [session, setSession] = useState<ClassSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFinishingSession, setIsFinishingSession] = useState(false);

  // Live Session Modes: 'voice_room' | 'materials' | 'simulation' | 'battle'
  const [sessionMode, setSessionMode] = useState<ClassSessionMode>('voice_room');
  const [networkProfile, setNetworkProfile] = useState<NetworkProfile>('3g_saver');
  const [copiedLink, setCopiedLink] = useState(false);

  // Guided Real-Time Activity Prompt (Received from Teacher)
  const [activityPrompt, setActivityPrompt] = useState<ActivityChangePayload | null>(null);
  const [autoFollowTeacher, setAutoFollowTeacher] = useState(true);

  // Textbook / Materials In-Canvas Viewer State
  const [materialsView, setMaterialsView] = useState<'pages' | 'overview'>('pages');
  const [currentUnit, setCurrentUnit] = useState<string>('u1');
  const [currentLesson, setCurrentLesson] = useState<string>('l1');
  const [currentStartPage, setCurrentStartPage] = useState<number>(1);
  const [currentEndPage, setCurrentEndPage] = useState<number>(10);
  const [currentTotalPages, setCurrentTotalPages] = useState<number>(10);

  // Virtual Science Lab & Simulation State
  const [simulations, setSimulations] = useState<ClassroomSim[]>(DEFAULT_CLASSROOM_SIMULATIONS);
  const [selectedSimCategory, setSelectedSimCategory] = useState<'all' | 'physics' | 'chemistry' | 'biology' | 'math' | 'science'>('all');
  const [activeSimIndex, setActiveSimIndex] = useState<number>(0);

  // Network stats simulation (Yemen bandwidth reality)
  const [sessionBytes, setSessionBytes] = useState(380000);
  const [sessionPingMs, setSessionPingMs] = useState(90);
  const [sessionSpeedKbps, setSessionSpeedKbps] = useState(2.1);

  // Interactive Live Chat & Peers
  const [peers, setPeers] = useState<Peer[]>(DEFAULT_PEERS);
  const [messages, setMessages] = useState<Message[]>(DEFAULT_MESSAGES);
  const [newMessageText, setNewMessageText] = useState('');

  // Audio / Mic controls
  const [isMuted, setIsMuted] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);

  // Host determination
  const isTeacherHost = user?.id === session?.teacher_id || profile?.role === 'teacher';

  useEffect(() => {
    async function loadSession() {
      if (!token) return;
      setLoading(true);
      const data = await teacherService.getSessionByShareToken(token);
      setSession(data);

      // Adapt simulation category to course subject
      if (data?.subject) {
        const s = data.subject.toLowerCase();
        if (s.includes('فيزياء') || s.includes('physics')) setSelectedSimCategory('physics');
        else if (s.includes('كيمياء') || s.includes('chemistry')) setSelectedSimCategory('chemistry');
        else if (s.includes('أحياء') || s.includes('biology')) setSelectedSimCategory('biology');
        else if (s.includes('رياضيات') || s.includes('math')) setSelectedSimCategory('math');
        else if (s.includes('علوم') || s.includes('science')) setSelectedSimCategory('science');
      }

      setLoading(false);
    }
    loadSession();
  }, [token]);

  // Optional: load dynamic simulations from Supabase if online
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('simulations')
          .select('*')
          .eq('is_published', true)
          .order('title');

        if (!error && data && data.length > 0 && mounted) {
          const mapped: ClassroomSim[] = data.map((d: any) => ({
            id: d.id,
            sim_key: d.sim_key || d.title,
            title: d.title,
            subject: d.subject || 'physics',
            grade_low: d.grade_low ?? 7,
            grade_high: d.grade_high ?? 12,
            url: d.url || (d.bucket_path ? `https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/${d.bucket_path}` : ''),
            description: d.description || '',
            category: (d.subject?.includes('chem') ? 'chemistry' : d.subject?.includes('bio') ? 'biology' : d.subject?.includes('math') ? 'math' : 'physics') as any
          }));

          setSimulations(prev => {
            const keys = new Set(prev.map(p => p.sim_key));
            const fresh = mapped.filter(m => !keys.has(m.sim_key));
            return [...fresh, ...prev];
          });
        }
      } catch (err) {
        // Fallback already pre-loaded
      }
    })();
    return () => { mounted = false; };
  }, []);

  // Filtered simulations for current view
  const filteredSimulations = useMemo(() => {
    if (selectedSimCategory === 'all') return simulations;
    return simulations.filter(s => s.category === selectedSimCategory);
  }, [simulations, selectedSimCategory]);

  const activeSimulation = filteredSimulations[activeSimIndex] || filteredSimulations[0] || simulations[0];

  const getModeTitle = (mode: ClassSessionMode): string => {
    switch (mode) {
      case 'voice_room':
        return 'الغرفة الصوتية والشرح المباشر 🎙️';
      case 'materials':
        return 'الكتاب المدرسي والمقرر المعتمد 📖';
      case 'simulation':
        return 'المعمل الافتراضي وتجارب المحاكاة 🧪';
      case 'battle':
        return 'تحدي أسئلة الأتمتة الوزارية 🏆';
      default:
        return 'نشاط تعليمي تفاعلي';
    }
  };

  // Broadcast activity change to all connected peers over Supabase Realtime
  const broadcastActivityChange = (newMode: ClassSessionMode, meta?: any) => {
    setSessionMode(newMode);
    if (!session?.id) return;

    const title = getModeTitle(newMode);
    const channelName = `class_session_${session.id}`;
    const channel = supabase.channel(channelName);
    
    channel.send({
      type: 'broadcast',
      event: 'session_activity_change',
      payload: {
        mode: newMode,
        title,
        senderId: user?.id || 'teacher',
        senderName: session.teacher_name || profile?.full_name || 'المعلم المعتمد',
        timestamp: Date.now(),
        metadata: meta
      }
    });
  };

  // Realtime Supabase Channel for live chat and activity synchronizations
  useEffect(() => {
    if (!session?.id) return;
    const channelName = `class_session_${session.id}`;
    const channel = supabase.channel(channelName);

    channel
      .on('broadcast', { event: 'chat_message' }, ({ payload }) => {
        if (payload && payload.id) {
          setMessages(prev => {
            if (prev.some(m => m.id === payload.id)) return prev;
            return [...prev, payload];
          });
        }
      })
      .on('broadcast', { event: 'session_activity_change' }, ({ payload }) => {
        if (payload && payload.mode) {
          // If broadcast is received from another peer (usually the teacher host)
          if (payload.senderId !== user?.id) {
            setActivityPrompt({
              mode: payload.mode,
              title: payload.title || getModeTitle(payload.mode),
              senderId: payload.senderId,
              senderName: payload.senderName || 'المعلم',
              timestamp: payload.timestamp || Date.now(),
              metadata: payload.metadata
            });

            // If student has auto-follow active, switch immediately
            if (autoFollowTeacher) {
              setSessionMode(payload.mode);
              if (payload.metadata?.unit_code) setCurrentUnit(payload.metadata.unit_code);
              if (payload.metadata?.lesson_code) setCurrentLesson(payload.metadata.lesson_code);
              if (payload.metadata?.page) setCurrentStartPage(payload.metadata.page);
            }
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.id, user?.id, autoFollowTeacher]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
  const sessionUrl = `${origin}/session/${token}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(sessionUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleFinishSession = async () => {
    if (!token) return;
    if (!window.confirm('هل أنت متأكد من إنهاء جلسة التدريس الخصوصي واعتمادها كمكتملة؟ سيتم إشعار الطالب وتحديث حالة الطلب فورياً.')) return;
    setIsFinishingSession(true);
    try {
      const orderId = token.startsWith('tutor-') ? token.replace('tutor-', '') : token;
      await teacherService.updateBookingOrderStatus(orderId, 'completed');
      navigate('/teacher-dashboard?tab=tutoring');
    } catch (e) {
      console.warn('Error finishing session:', e);
      navigate('/teacher-dashboard?tab=tutoring');
    } finally {
      setIsFinishingSession(false);
    }
  };

  const handleShareWhatsApp = () => {
    if (!session) return;
    const msg = `🎙️ انضم الآن للحصة التفاعلية المباشرة: "${session.title}" مع الأستاذ ${session.teacher_name || ''} عبر منصة مدرستي الذكية:\n${sessionUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim()) return;

    const newMsg: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      sender: user?.id || 'guest',
      senderName: profile?.full_name || (isTeacherHost ? (session?.teacher_name || 'المعلم') : 'طالب متميز'),
      text: newMessageText.trim(),
      time: new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, newMsg]);
    setNewMessageText('');

    if (session?.id) {
      const channelName = `class_session_${session.id}`;
      const channel = supabase.channel(channelName);
      channel.send({
        type: 'broadcast',
        event: 'chat_message',
        payload: newMsg
      });
    }
  };

  // Broadcast current textbook page to all students
  const handleBroadcastTextbookPage = () => {
    if (!isTeacherHost) return;
    broadcastActivityChange('materials', {
      unit_code: currentUnit,
      lesson_code: currentLesson,
      page: currentStartPage
    });
  };

  if (loading || !session) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3" dir="rtl">
        <div className="w-10 h-10 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-bold text-slate-400">جاري الاتصال بغرفة الحصة التفاعلية...</span>
      </div>
    );
  }

  const textbookCourseSlug = deriveCourseSlug(session);
  const battleSubject: SubjectType = session.subject?.includes('كيمياء') ? 'chemistry' : session.subject?.includes('رياضيات') ? 'math' : 'physics';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" dir="rtl">
      {/* Top Header */}
      <header className="bg-slate-900/90 backdrop-blur-xl border-b border-slate-800 p-3 md:p-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (isTeacherHost) {
                navigate('/teacher-dashboard?tab=classes');
              } else {
                navigate('/courses-v2');
              }
            }}
            className="p-2 min-h-[44px] min-w-[44px] hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer flex items-center justify-center"
            title="مغادرة الغرفة"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm md:text-base font-black text-white">{session.title}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>بث مباشر تفاعلي</span>
              </span>
              {session.subject && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {session.subject}
                </span>
              )}
              {session.grade && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  الصف {session.grade}
                </span>
              )}
              {isTeacherHost && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  المعلم المضيف 🎙️
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {session.class_title ? `${session.class_title} • ` : ''}
              مدرس المادة: {session.teacher_name || 'المعلم المعتمد'} • {peers.length + 1} متصلون الآن
            </p>
          </div>
        </div>

        {/* Action Controls & Activity Switchers */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Voice Room Trigger */}
          <button
            onClick={() => isTeacherHost ? broadcastActivityChange('voice_room') : setSessionMode('voice_room')}
            className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              sessionMode === 'voice_room'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 border border-emerald-500/30'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span className="hidden sm:inline">الغرفة الصوتية</span>
          </button>

          {/* Materials / Textbook Trigger */}
          <button
            onClick={() => isTeacherHost ? broadcastActivityChange('materials') : setSessionMode('materials')}
            className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              sessionMode === 'materials'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'bg-blue-500/10 text-blue-300 hover:bg-blue-500/20 border border-blue-500/30'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">الكتاب المعتمد</span>
          </button>

          {/* Simulation Lab Trigger */}
          <button
            onClick={() => isTeacherHost ? broadcastActivityChange('simulation') : setSessionMode('simulation')}
            className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              sessionMode === 'simulation'
                ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                : 'bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 border border-cyan-500/30'
            }`}
          >
            <FlaskConical className="w-4 h-4" />
            <span className="hidden sm:inline">معمل المحاكاة 🧪</span>
          </button>

          {/* Battle Trigger */}
          <button
            onClick={() => isTeacherHost ? broadcastActivityChange('battle') : setSessionMode('battle')}
            className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              sessionMode === 'battle'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 border border-purple-500/30'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span className="hidden sm:inline">تحدي الأتمتة</span>
          </button>

          {isTeacherHost && (token?.startsWith('tutor-') || session?.is_private_tutoring) && (
            <button
              onClick={handleFinishSession}
              disabled={isFinishingSession}
              className="px-3 py-2 min-h-[44px] bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/30 border border-emerald-400/30"
              title="إنهاء الجلسة وتعليمها كمكتملة في سجل الطلبات"
            >
              <CheckCircle className="w-4 h-4 text-white shrink-0" />
              <span>{isFinishingSession ? 'جارٍ الإنهاء...' : 'إنهاء واعتماد الجلسة'}</span>
            </button>
          )}

          <button
            onClick={handleShareWhatsApp}
            className="px-3 py-2 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm shadow-emerald-600/20"
          >
            <WhatsAppIcon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">واتساب</span>
          </button>

          <button
            onClick={handleCopyLink}
            className="p-2 min-h-[44px] min-w-[44px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer flex items-center justify-center"
            title="نسخ رابط الحصة"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Classroom Canvas */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-3 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Main Interactive Canvas */}
        <div className="lg:col-span-2 space-y-4 flex flex-col">
          
          {/* Guided Activity Change Notification Banner for Students */}
          <AnimatePresence>
            {activityPrompt && sessionMode !== activityPrompt.mode && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-gradient-to-r from-emerald-900/90 via-slate-900/90 to-indigo-900/90 border border-emerald-500/40 rounded-2xl p-3.5 flex items-center justify-between gap-3 flex-wrap shadow-xl backdrop-blur-md"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 animate-spin" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">توجيه الحصة المباشر:</span>
                      <span className="text-xs font-bold text-emerald-300">
                        {activityPrompt.senderName} انتقل إلى: {activityPrompt.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      انضم فوراً لمتابعة الشرح التفاعلي بالتوازي مع الأستاذ وبقية زملائك في الفصل.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setSessionMode(activityPrompt.mode);
                      if (activityPrompt.metadata?.unit_code) setCurrentUnit(activityPrompt.metadata.unit_code);
                      if (activityPrompt.metadata?.lesson_code) setCurrentLesson(activityPrompt.metadata.lesson_code);
                      if (activityPrompt.metadata?.page) setCurrentStartPage(activityPrompt.metadata.page);
                      setActivityPrompt(null);
                    }}
                    className="px-4 py-2 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>الانضمام للنشاط الآن</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setActivityPrompt(null)}
                    className="p-2 min-h-[44px] min-w-[44px] text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors flex items-center justify-center cursor-pointer"
                    title="تجاهل"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {/* ─── Mode 1: Voice Room Stage ─── */}
            {sessionMode === 'voice_room' ? (
              <motion.div
                key="voice"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4 flex-1 flex flex-col"
              >
                {/* Voice Room Component from StudyParty */}
                <NativeVoiceRoom
                  peers={peers}
                  sessionSpeedKbps={sessionSpeedKbps}
                  sessionPingMs={sessionPingMs}
                  sessionBytes={sessionBytes}
                />

                {/* Teacher / Host Live Presentation Control Bar */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsMuted(!isMuted)}
                      className={`px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                        isMuted 
                          ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20' 
                          : 'bg-slate-800 text-slate-200 hover:text-white'
                      }`}
                    >
                      {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-emerald-400" />}
                      <span>{isMuted ? 'الميكروفون مكتوم' : 'الميكروفون يعمل'}</span>
                    </button>

                    <button
                      onClick={() => setIsHandRaised(!isHandRaised)}
                      className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isHandRaised 
                          ? 'bg-amber-500 text-slate-950 font-black' 
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      <span>✋</span>
                      <span>{isHandRaised ? 'تم رفع اليد' : 'رفع اليد للاستفسار'}</span>
                    </button>

                    {/* Auto-follow toggle for students */}
                    {!isTeacherHost && (
                      <button
                        onClick={() => setAutoFollowTeacher(!autoFollowTeacher)}
                        className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          autoFollowTeacher
                            ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                        title="متابعة تلقائية لأنشطة المعلم"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>{autoFollowTeacher ? 'المتابعة التلقائية مفعلة' : 'المتابعة اليدوية'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 hidden sm:inline">نمط البث:</span>
                    <select
                      value={networkProfile}
                      onChange={(e) => setNetworkProfile(e.target.value as any)}
                      className="bg-slate-800 border border-slate-700 text-white text-xs font-bold px-3 py-2 min-h-[44px] rounded-xl outline-none"
                    >
                      <option value="2g_voice">2G صوت خفيف (1.2 KB/s)</option>
                      <option value="3g_saver">3G اقتصادي يمني (2.5 KB/s)</option>
                      <option value="wifi_standard">واي فاي عالي الجودة</option>
                    </select>
                  </div>
                </div>
              </motion.div>
            ) : sessionMode === 'materials' ? (
              /* ─── Mode 2: Embedded Textbook & Printed Pages Viewer (Zero Route Eviction!) ─── */
              <motion.div
                key="materials"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4 flex-1 flex flex-col"
              >
                {/* Textbook Control Header */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-black">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-sm">
                        الكتاب المدرسي المعتمد 📖 • {session.subject ? `مادة ${session.subject}` : 'المنهج اليمني'}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {session.subject ? `مادة ${session.subject}` : 'المقرر'} {session.grade ? `• الصف ${session.grade}` : ''} • المنهج اليمني المعتمد 🇾🇪
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Unit Selector */}
                    <select
                      value={currentUnit}
                      onChange={(e) => {
                        setCurrentUnit(e.target.value);
                        if (isTeacherHost) {
                          broadcastActivityChange('materials', { unit_code: e.target.value, lesson_code: currentLesson, page: currentStartPage });
                        }
                      }}
                      className="bg-slate-800 border border-slate-700 text-white text-xs font-bold px-3 py-2 min-h-[44px] rounded-xl outline-none"
                    >
                      <option value="u1">الوحدة الأولى</option>
                      <option value="u2">الوحدة الثانية</option>
                      <option value="u3">الوحدة الثالثة</option>
                      <option value="u4">الوحدة الرابعة</option>
                      <option value="u5">الوحدة الخامسة</option>
                      <option value="u6">الوحدة السادسة</option>
                    </select>

                    {/* Lesson Selector */}
                    <select
                      value={currentLesson}
                      onChange={(e) => {
                        setCurrentLesson(e.target.value);
                        if (isTeacherHost) {
                          broadcastActivityChange('materials', { unit_code: currentUnit, lesson_code: e.target.value, page: currentStartPage });
                        }
                      }}
                      className="bg-slate-800 border border-slate-700 text-white text-xs font-bold px-3 py-2 min-h-[44px] rounded-xl outline-none"
                    >
                      <option value="l1">الدرس الأول</option>
                      <option value="l2">الدرس الثاني</option>
                      <option value="l3">الدرس الثالث</option>
                      <option value="l4">الدرس الرابع</option>
                      <option value="l5">الدرس الخامس</option>
                    </select>

                    {/* Start Page */}
                    <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1 min-h-[44px]">
                      <span className="text-[11px] text-slate-400">ص:</span>
                      <input
                        type="number"
                        min={1}
                        max={300}
                        value={currentStartPage}
                        onChange={(e) => setCurrentStartPage(Number(e.target.value) || 1)}
                        className="w-12 bg-transparent text-white text-xs font-bold text-center outline-none"
                      />
                    </div>

                    {isTeacherHost && (
                      <button
                        onClick={handleBroadcastTextbookPage}
                        className="px-3 py-2 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/20"
                        title="بث الصفحة المحددة للطلاب"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>بث الصفحة للطلاب</span>
                      </button>
                    )}

                    <button
                      onClick={() => setMaterialsView(materialsView === 'pages' ? 'overview' : 'pages')}
                      className="px-3 py-2 min-h-[44px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      {materialsView === 'pages' ? 'نظرة عامة' : 'عرض الصفحات'}
                    </button>

                    <button
                      onClick={() => isTeacherHost ? broadcastActivityChange('voice_room') : setSessionMode('voice_room')}
                      className="px-3 py-2 min-h-[44px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      العودة للصوت 🎙️
                    </button>
                  </div>
                </div>

                {/* Embedded In-Canvas Viewer: Never tears down live session */}
                {materialsView === 'pages' ? (
                  <div className="h-[620px] rounded-2xl overflow-hidden border border-slate-800 shadow-xl bg-slate-950">
                    <PrintedPagesViewer
                      data={{
                        subject_code: textbookCourseSlug,
                        unit_code: currentUnit,
                        lesson_code: currentLesson,
                        start_page: currentStartPage,
                        end_page: currentEndPage,
                        total_pages: currentTotalPages
                      }}
                    />
                  </div>
                ) : (
                  <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-black text-base">
                        {session.subject?.charAt(0) || 'ك'}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">{session.title}</h4>
                        <p className="text-slate-400 mt-0.5">
                          {session.subject ? `مادة ${session.subject}` : 'المقرر المعتمد'}
                          {session.grade ? ` • الصف ${session.grade}` : ''}
                          {' • المنهج اليمني المعتمد 🇾🇪'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700/60 space-y-2">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-blue-400" />
                          الكتاب المعتمد والوحدات التفاعلية
                        </span>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          تصفح صفحات الكتاب الوزاري بدقة عالية مباشرة بالتوازي مع الشرح الصوتي للأستاذ دون مغادرة الحصة.
                        </p>
                        <button
                          onClick={() => setMaterialsView('pages')}
                          className="px-3 py-2 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <BookOpen className="w-4 h-4" />
                          <span>فتح صفحات الكتاب في الكانفاس</span>
                        </button>
                      </div>

                      <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700/60 space-y-2">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-purple-400" />
                          أسئلة الأتمتة الوزارية
                        </span>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          حل بنك أسئلة الوزارة ونماذج الأعوام السابقة الخاصة بهذه الحصة بصورة تفاعلية مع الطلاب.
                        </p>
                        <button
                          onClick={() => isTeacherHost ? broadcastActivityChange('battle') : setSessionMode('battle')}
                          className="px-3 py-2 min-h-[44px] bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Gamepad2 className="w-4 h-4" />
                          <span>بدء جولة الأسئلة</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : sessionMode === 'simulation' ? (
              /* ─── Mode 3: Integrated PhET & STEM Simulation Viewer ─── */
              <motion.div
                key="simulation"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4 flex-1 flex flex-col"
              >
                {/* Simulation Control Header */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-black">
                      <FlaskConical className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-sm">
                        المعمل الافتراضي وتجارب المحاكاة 🧪
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        تجارب فيزياء وكيمياء وأحياء ورياضيات تفاعلية (PhET / STEM) مباشرة داخل الحصة
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Category Filter */}
                    <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60">
                      {(['all', 'physics', 'chemistry', 'biology', 'math', 'science'] as const).map(cat => (
                        <button
                          key={cat}
                          onClick={() => {
                            setSelectedSimCategory(cat);
                            setActiveSimIndex(0);
                          }}
                          className={`px-2.5 py-1 min-h-[36px] rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            selectedSimCategory === cat
                              ? 'bg-cyan-600 text-white shadow-sm'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {cat === 'all' ? 'الكل' : cat === 'physics' ? 'فيزياء' : cat === 'chemistry' ? 'كيمياء' : cat === 'biology' ? 'أحياء' : cat === 'math' ? 'رياضيات' : 'علوم'}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() => isTeacherHost ? broadcastActivityChange('voice_room') : setSessionMode('voice_room')}
                      className="px-3 py-2 min-h-[44px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      العودة للصوت 🎙️
                    </button>
                  </div>
                </div>

                {/* Simulation Switcher Dropdown */}
                {filteredSimulations.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {filteredSimulations.map((sim, idx) => (
                      <button
                        key={sim.id}
                        onClick={() => {
                          setActiveSimIndex(idx);
                          if (isTeacherHost) {
                            broadcastActivityChange('simulation', { sim_title: sim.title, sim_key: sim.sim_key });
                          }
                        }}
                        className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                          activeSimIndex === idx
                            ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                            : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <FlaskConical className="w-3.5 h-3.5" />
                        <span>{sim.title.split('(')[0].trim()}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Embedded Simulation Viewer */}
                <div className="h-[620px] rounded-2xl overflow-hidden border border-slate-800 shadow-xl bg-slate-950">
                  <SimulationViewer
                    simulations={[activeSimulation]}
                  />
                </div>
              </motion.div>
            ) : (
              /* ─── Mode 4: Automated Exam Review & Battle Quiz ─── */
              <motion.div
                key="battle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4 flex-1 flex flex-col"
              >
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="w-5 h-5 text-purple-400" />
                    <h3 className="font-bold text-white text-sm">جولة التحدي وحل أسئلة الأتمتة الوزارية 🏆</h3>
                  </div>
                  <button
                    onClick={() => isTeacherHost ? broadcastActivityChange('voice_room') : setSessionMode('voice_room')}
                    className="px-3 py-2 min-h-[44px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    العودة لغرفة الصوت 🎙️
                  </button>
                </div>

                <BattleQuizView
                  selectedOpponent={peers[0]}
                  battleSubject={battleSubject}
                  onBackToLobby={() => isTeacherHost ? broadcastActivityChange('voice_room') : setSessionMode('voice_room')}
                  onRestartBattle={() => isTeacherHost ? broadcastActivityChange('battle') : setSessionMode('battle')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Col: Live Peer Chat & Interaction */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col h-[650px] shadow-sm overflow-hidden">
          {/* Chat Header */}
          <div className="p-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-bold text-white">الدردشة الصفية المباشرة</h3>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">LIVE CHAT</span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-3.5 overflow-y-auto space-y-3">
            {messages.map(msg => (
              <div key={msg.id} className="text-xs space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="font-bold text-slate-300">{msg.senderName}</span>
                  <span>{msg.time}</span>
                </div>
                <div className="p-2.5 bg-slate-800/80 rounded-xl text-slate-200 border border-slate-700/50 leading-relaxed">
                  {msg.text}
                </div>
              </div>
            ))}
          </div>

          {/* Chat Input */}
          <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-800 bg-slate-950/50 flex gap-2">
            <input
              type="text"
              value={newMessageText}
              onChange={(e) => setNewMessageText(e.target.value)}
              placeholder="اكتب سؤالك أو مشاركتك للأستاذ..."
              className="flex-1 px-3 py-2 min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl text-white text-xs outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-3 py-2 min-h-[44px] min-w-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors cursor-pointer flex items-center justify-center"
            >
              <Send className="w-4 h-4 rotate-180" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
