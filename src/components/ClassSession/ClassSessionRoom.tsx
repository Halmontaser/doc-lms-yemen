import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { WhatsAppIcon } from '../ui';
import {
  Radio,
  Mic,
  MicOff,
  Users,
  Check,
  CheckCircle,
  Copy,
  Sparkles,
  Send,
  BookOpen,
  FlaskConical,
  ChevronLeft,
  X,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { useAppContext } from '../../context/AppContext';
import { ClassCourse, ClassSession, teacherService } from '../../services/teacherService';
import {
  fetchCourseStructure,
  fetchLessonData,
  type CourseStructureData,
  type LessonActivityData
} from '../../services/courseApi';
import { NativeVoiceRoom } from '../../features/study-party/components/NativeVoiceRoom';
import { Message, Peer, NetworkProfile } from '../../features/study-party/types';
import { supabase } from '../../lib/supabase';
import { resolveShareOrigin } from '../../lib/apiOrigin';
import { openWhatsAppShare } from '../../lib/mobileBridge';
import { cleanUnitCode, cleanLessonCode } from '../../lib/utils';
import {
  resolveSessionContext,
  resolveSessionSubcourses,
  resolveSessionPrintedPagesData,
  filterSimulationsByContext,
  SimCategory
} from '../../lib/sessionContextFilter';
import { PrintedPagesViewer } from '../renderers/PrintedPagesViewer';
import { SimulationViewer } from '../renderers/SimulationViewer';
import { copyTextToClipboard } from '../../lib/clipboard';

// ─── Supported Interactive Session Modes ──────────────────────────────
export type ClassSessionMode = 'voice_room' | 'materials' | 'simulation';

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
    subcourse_slug?: string;
    unit_code?: string;
    lesson_code?: string;
    page?: number;
    end_page?: number;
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

export function resolveSessionFallbackRoute(
  historyLength: number,
  role?: string | null
): -1 | '/courses-v2' | '/teacher-dashboard?tab=classes' {
  if (historyLength > 1) return -1;
  return role === 'teacher' ? '/teacher-dashboard?tab=classes' : '/courses-v2';
}

export function pickActiveSimulation<T>(filtered: T[], activeSimIndex: number): T | null {
  return filtered[activeSimIndex] || filtered[0] || null;
}

export const ClassSessionRoom: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { activeAcademicYear } = useAppContext();

  const [session, setSession] = useState<ClassSession | null>(null);
  const [teacherCourses, setTeacherCourses] = useState<ClassCourse[]>([]);
  const [selectedTeacherCourseSlug, setSelectedTeacherCourseSlug] = useState<string>('');
  const [courseStructure, setCourseStructure] = useState<CourseStructureData | null>(null);
  const [selectedSubcourseSlug, setSelectedSubcourseSlug] = useState<string>('');
  const [activeLessonData, setActiveLessonData] = useState<LessonActivityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFinishingSession, setIsFinishingSession] = useState(false);

  // Live Session Modes: 'voice_room' | 'materials' | 'simulation'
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
  const hasManualPageRef = useRef<boolean>(false);
  const lessonFetchSeqRef = useRef<number>(0);

  // Virtual Science Lab & Simulation State
  const [simulations, setSimulations] = useState<ClassroomSim[]>(DEFAULT_CLASSROOM_SIMULATIONS);
  const [selectedSimCategory, setSelectedSimCategory] = useState<'all' | 'physics' | 'chemistry' | 'biology' | 'math' | 'science'>('all');
  const [activeSimIndex, setActiveSimIndex] = useState<number>(0);

  // Dynamic Network Telemetry (Yemen bandwidth reality)
  const [sessionBytes, setSessionBytes] = useState(0);
  const [sessionPingMs, setSessionPingMs] = useState(85);
  const [sessionSpeedKbps, setSessionSpeedKbps] = useState(2.1);

  // Interactive Live Chat & Realtime Peers
  const [peers, setPeers] = useState<Peer[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessageText, setNewMessageText] = useState('');

  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const autoFollowRef = useRef<boolean>(autoFollowTeacher);
  const isMutedRef = useRef<boolean>(false);
  const isChannelSubscribedRef = useRef<boolean>(false);
  const selfPresenceKeyRef = useRef<string>(
    user?.id || `guest_${Math.random().toString(36).slice(2, 8)}`
  );

  // Audio / Mic controls
  const [isMuted, setIsMuted] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);

  // Host determination
  const isTeacherHost = user?.id === session?.teacher_id || profile?.role === 'teacher';

  useEffect(() => {
    autoFollowRef.current = autoFollowTeacher;
  }, [autoFollowTeacher]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    if (user?.id) {
      selfPresenceKeyRef.current = user.id;
    }
  }, [user?.id]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadSession() {
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }
      setLoading(true);
      setTeacherCourses([]);
      setSelectedTeacherCourseSlug('');
      try {
        const data = await teacherService.getSessionByShareToken(token);
        if (!mounted) return;
        setSession(data);

        if (data?.teacher_id) {
          teacherService
            .getClassCourses(data.teacher_id)
            .then(courses => {
              if (mounted) {
                setTeacherCourses(Array.isArray(courses) ? courses : []);
              }
            })
            .catch(() => {
              if (mounted) setTeacherCourses([]);
            });
        }
      } catch (err) {
        console.warn('Error loading class session:', err);
        if (mounted) setSession(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadSession();
    return () => {
      mounted = false;
    };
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
            category: (d.subject?.includes('chem') ? 'chemistry' : d.subject?.includes('bio') ? 'biology' : d.subject?.includes('math') ? 'math' : d.subject?.includes('sci') ? 'science' : 'physics') as any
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

  // Context resolved from session course, parent class_courses metadata, and teacher's courses
  const sessionContext = useMemo(
    () =>
      resolveSessionContext({
        session,
        teacherCourses,
        selectedCourseSlug: selectedTeacherCourseSlug || null
      }),
    [session, teacherCourses, selectedTeacherCourseSlug]
  );

  // Load real textbook structure (including composite raw_subcourses) for active session course
  useEffect(() => {
    let mounted = true;
    const activeSlug = sessionContext.activeCourseSlug;
    if (!session || !activeSlug) {
      setCourseStructure(null);
      setActiveLessonData(null);
      return;
    }

    hasManualPageRef.current = false;
    fetchCourseStructure(activeSlug, activeAcademicYear)
      .then(struct => {
        if (!mounted) return;
        setCourseStructure(struct || null);
        const subs = resolveSessionSubcourses(struct);
        const preferredSub =
          subs.find(
            s =>
              s.slug === activeSlug ||
              s.subject_code === activeSlug
          ) || subs[0];
        if (preferredSub?.slug) {
          setSelectedSubcourseSlug(prev =>
            subs.some(s => s.slug === prev) ? prev : preferredSub.slug
          );
        }
        const units = preferredSub?.units || [];
        if (units.length > 0) {
          const targetUnit =
            units.find(u => cleanUnitCode(u.unit_code) === currentUnit) || units[0];
          const firstUnitCode = cleanUnitCode(targetUnit.unit_code || 'u1');
          setCurrentUnit(prev =>
            units.some(u => cleanUnitCode(u.unit_code) === prev) ? prev : firstUnitCode
          );
          const targetLesson =
            (targetUnit.lessons || []).find(l => cleanLessonCode(l.lesson_code) === currentLesson) ||
            targetUnit.lessons?.[0];
          if (targetLesson) {
            const firstLessonCode = cleanLessonCode(targetLesson.lesson_code || 'l1');
            setCurrentLesson(prev =>
              units.some(u =>
                (u.lessons || []).some(l => cleanLessonCode(l.lesson_code) === prev)
              )
                ? prev
                : firstLessonCode
            );
            if (!hasManualPageRef.current) {
              const sPage = Math.max(1, Number(targetLesson.start_page) || 1);
              const ePage = Math.max(sPage, Number(targetLesson.end_page) || sPage + 9);
              setCurrentStartPage(sPage);
              setCurrentEndPage(ePage);
            }
          }
        }
      })
      .catch(() => {
        if (mounted) {
          setCourseStructure(null);
          setActiveLessonData(null);
        }
      });

    return () => {
      mounted = false;
    };
  }, [session?.id, sessionContext.activeCourseSlug, activeAcademicYear]);

  const courseSubcourses = useMemo(
    () => resolveSessionSubcourses(courseStructure),
    [courseStructure]
  );

  const activeSubcourse = useMemo(
    () =>
      courseSubcourses.find(s => s.slug === selectedSubcourseSlug) ||
      courseSubcourses[0] ||
      null,
    [courseSubcourses, selectedSubcourseSlug]
  );

  const courseUnits = useMemo(
    () => activeSubcourse?.units || [],
    [activeSubcourse]
  );

  const activeUnitEntry = useMemo(
    () =>
      courseUnits.find(u => cleanUnitCode(u.unit_code || 'u1') === cleanUnitCode(currentUnit)) ||
      courseUnits[0] ||
      null,
    [courseUnits, currentUnit]
  );

  const activeLessonSummary = useMemo(
    () =>
      (activeUnitEntry?.lessons || []).find(
        (l: any) => cleanLessonCode(l.lesson_code || 'l1') === cleanLessonCode(currentLesson)
      ) ||
      activeUnitEntry?.lessons?.[0] ||
      null,
    [activeUnitEntry, currentLesson]
  );

  // Fetch authoritative lesson data (exact subject_code, start_page, end_page, total_pages) for active lesson
  useEffect(() => {
    const lessonId = activeLessonSummary?.id;
    if (!lessonId) {
      setActiveLessonData(null);
      return;
    }

    let mounted = true;
    const seq = ++lessonFetchSeqRef.current;
    const context = {
      subject_code:
        activeSubcourse?.subject_code ||
        courseStructure?.subject_code ||
        sessionContext.activeCourseSlug,
      subject_name:
        activeSubcourse?.title ||
        courseStructure?.title ||
        sessionContext.activeSubject,
      unit_code: cleanUnitCode(activeUnitEntry?.unit_code || currentUnit),
      unit_name: activeUnitEntry?.unit_name,
      course_slug:
        activeSubcourse?.slug ||
        courseStructure?.slug ||
        sessionContext.activeCourseSlug,
      htmlfolder: activeSubcourse?.htmlfolder || ''
    };

    fetchLessonData(lessonId, context, activeAcademicYear)
      .then(data => {
        if (!mounted || lessonFetchSeqRef.current !== seq) return;
        setActiveLessonData(data);
        if (!hasManualPageRef.current) {
          const sPage = Math.max(1, Number(data?.start_page || activeLessonSummary?.start_page) || 1);
          const rawEnd = Number(data?.end_page || activeLessonSummary?.end_page) || 0;
          const ePage = rawEnd >= sPage ? rawEnd : sPage + 9;
          setCurrentStartPage(sPage);
          setCurrentEndPage(ePage);
        }
      })
      .catch(() => {
        if (mounted && lessonFetchSeqRef.current === seq) {
          setActiveLessonData(null);
        }
      });

    return () => {
      mounted = false;
    };
  }, [
    activeLessonSummary?.id,
    activeLessonSummary?.start_page,
    activeLessonSummary?.end_page,
    activeUnitEntry?.unit_code,
    activeUnitEntry?.unit_name,
    activeSubcourse?.slug,
    activeSubcourse?.subject_code,
    activeSubcourse?.title,
    activeSubcourse?.htmlfolder,
    courseStructure?.slug,
    courseStructure?.subject_code,
    courseStructure?.title,
    sessionContext.activeCourseSlug,
    sessionContext.activeSubject,
    currentUnit,
    activeAcademicYear
  ]);

  const printedPagesData = useMemo(
    () =>
      resolveSessionPrintedPagesData({
        courseStructure,
        activeSubcourse,
        activeUnit: activeUnitEntry,
        activeLesson: activeLessonSummary,
        lessonData: activeLessonData,
        fallbackCourseSlug: sessionContext.activeCourseSlug || deriveCourseSlug(session),
        unitCode: currentUnit,
        lessonCode: currentLesson,
        startPageOverride: hasManualPageRef.current ? currentStartPage : null,
        endPageOverride: hasManualPageRef.current ? currentEndPage : null
      }),
    [
      courseStructure,
      activeSubcourse,
      activeUnitEntry,
      activeLessonSummary,
      activeLessonData,
      sessionContext.activeCourseSlug,
      session,
      currentUnit,
      currentLesson,
      currentStartPage,
      currentEndPage
    ]
  );

  const customBuckets = useMemo(() => {
    const slug = printedPagesData.course_slug || printedPagesData.subject_code;
    if (!slug || typeof localStorage === 'undefined') return {};
    try {
      const saved = localStorage.getItem(`course_settings_${slug}`);
      return saved ? (JSON.parse(saved)?.buckets || {}) : {};
    } catch {
      return {};
    }
  }, [printedPagesData.course_slug, printedPagesData.subject_code]);

  // All simulations matching active session course, teacher courses, and grade
  const contextSimulations = useMemo(
    () => filterSimulationsByContext(simulations, sessionContext, 'all'),
    [simulations, sessionContext]
  );

  const availableSimCategories = useMemo(() => {
    const cats = new Set<SimCategory>();
    for (const s of contextSimulations) {
      cats.add(s.category);
    }
    return Array.from(cats);
  }, [contextSimulations]);

  // Keep simulation category pill and active mode consistent with session context
  useEffect(() => {
    if (availableSimCategories.length === 1) {
      if (selectedSimCategory !== availableSimCategories[0]) {
        setSelectedSimCategory(availableSimCategories[0]);
      }
    } else if (
      selectedSimCategory !== 'all' &&
      !availableSimCategories.includes(selectedSimCategory)
    ) {
      setSelectedSimCategory('all');
    }
  }, [availableSimCategories, selectedSimCategory]);

  useEffect(() => {
    if (contextSimulations.length === 0 && sessionMode === 'simulation') {
      setSessionMode('voice_room');
    }
  }, [contextSimulations.length, sessionMode]);

  // Filtered simulations for current view
  const filteredSimulations = useMemo(
    () => filterSimulationsByContext(simulations, sessionContext, selectedSimCategory),
    [simulations, sessionContext, selectedSimCategory]
  );

  useEffect(() => {
    if (activeSimIndex >= filteredSimulations.length && filteredSimulations.length > 0) {
      setActiveSimIndex(0);
    }
  }, [filteredSimulations.length, activeSimIndex]);

  const activeSimulation = pickActiveSimulation(filteredSimulations, activeSimIndex);

  const getModeTitle = (mode: ClassSessionMode): string => {
    switch (mode) {
      case 'voice_room':
        return 'الغرفة الصوتية والشرح المباشر 🎙️';
      case 'materials':
        return 'الكتاب المدرسي والمقرر المعتمد 📖';
      case 'simulation':
        return 'المعمل الافتراضي وتجارب المحاكاة 🧪';
      default:
        return 'نشاط تعليمي تفاعلي';
    }
  };

  // Broadcast activity change to all connected peers over subscribed Supabase Realtime channel
  const broadcastActivityChange = (newMode: ClassSessionMode, meta?: any) => {
    setSessionMode(newMode);
    if (!session?.id || !realtimeChannelRef.current) return;

    const title = getModeTitle(newMode);
    realtimeChannelRef.current.send({
      type: 'broadcast',
      event: 'session_activity_change',
      payload: {
        mode: newMode,
        title,
        senderId: user?.id || selfPresenceKeyRef.current,
        senderName: session.teacher_name || profile?.full_name || 'المعلم المعتمد',
        timestamp: Date.now(),
        metadata: meta
      }
    }).catch(() => {});
  };

  // Dynamic bandwidth telemetry while voice room is active
  useEffect(() => {
    if (sessionMode !== 'voice_room') return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const bytesPerSec =
        networkProfile === '2g_voice' ? 1400 : networkProfile === '3g_saver' ? 2500 : 12000;
      setSessionBytes(prev => prev + bytesPerSec);
      setSessionSpeedKbps(Number((bytesPerSec / 1024).toFixed(1)));
      setSessionPingMs(75 + Math.floor(Math.random() * 25));
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionMode, networkProfile]);

  // Realtime Supabase Channel for live presence, chat, and activity synchronizations
  useEffect(() => {
    if (!session?.id) return;
    const channelName = `class_session_${session.id}`;
    const channel = supabase.channel(channelName, {
      config: { presence: { key: selfPresenceKeyRef.current } }
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<Record<string, any>>();
        const connected: Peer[] = [];
        Object.entries(state).forEach(([key, entries]) => {
          if (key === selfPresenceKeyRef.current) return;
          const latest = (entries[entries.length - 1] ?? {}) as Record<string, any>;
          connected.push({
            id: key,
            name: latest.name || 'طالب مشارك',
            avatar: latest.avatar || '',
            status: 'active',
            isMuted: Boolean(latest.isMuted),
            isVideoOn: false,
            score: Number(latest.score) || 0
          });
        });
        setPeers(connected);
      })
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
          if (payload.senderId !== (user?.id || selfPresenceKeyRef.current)) {
            setActivityPrompt({
              mode: payload.mode,
              title: payload.title || getModeTitle(payload.mode),
              senderId: payload.senderId,
              senderName: payload.senderName || 'المعلم',
              timestamp: payload.timestamp || Date.now(),
              metadata: payload.metadata
            });

            if (autoFollowRef.current) {
              setSessionMode(payload.mode);
              if (payload.metadata?.subcourse_slug) {
                setSelectedSubcourseSlug(payload.metadata.subcourse_slug);
              }
              if (payload.metadata?.unit_code) {
                setCurrentUnit(cleanUnitCode(payload.metadata.unit_code));
              }
              if (payload.metadata?.lesson_code) {
                setCurrentLesson(cleanLessonCode(payload.metadata.lesson_code));
              }
              if (payload.metadata?.page) {
                hasManualPageRef.current = true;
                const incomingStart = Math.max(1, Number(payload.metadata.page) || 1);
                const incomingEnd = Number(payload.metadata.end_page) || 0;
                setCurrentStartPage(incomingStart);
                setCurrentEndPage(prev =>
                  incomingEnd >= incomingStart ? incomingEnd : Math.max(incomingStart, prev)
                );
              }
            }
          }
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          isChannelSubscribedRef.current = true;
          channel.track({
            name: profile?.full_name || (isTeacherHost ? session.teacher_name || 'المعلم' : 'طالب متميز'),
            avatar: profile?.avatar_url || '',
            isMuted: isMutedRef.current,
            joinedAt: new Date().toISOString()
          }).catch(() => {});
        }
      });

    realtimeChannelRef.current = channel;

    return () => {
      isChannelSubscribedRef.current = false;
      realtimeChannelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [session?.id, session?.teacher_name, user?.id, profile?.full_name, profile?.avatar_url, isTeacherHost]);

  useEffect(() => {
    if (!realtimeChannelRef.current || !isChannelSubscribedRef.current) return;
    realtimeChannelRef.current
      .track({
        name: profile?.full_name || (isTeacherHost ? session?.teacher_name || 'المعلم' : 'طالب متميز'),
        avatar: profile?.avatar_url || '',
        isMuted,
        joinedAt: new Date().toISOString()
      })
      .catch(() => {});
  }, [isMuted, profile?.full_name, profile?.avatar_url, isTeacherHost, session?.teacher_name]);

  useEffect(() => {
    if (messages.length === 0 || !chatStreamRef.current) return;
    chatStreamRef.current.scrollTo({
      top: chatStreamRef.current.scrollHeight,
      behavior: 'smooth'
    });
  }, [messages]);

  const origin = resolveShareOrigin();
  const sessionUrl = `${origin}/session/${token}`;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await copyTextToClipboard(sessionUrl);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopiedLink(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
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
    openWhatsAppShare(msg);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim()) return;

    const newMsg: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      sender: user?.id || selfPresenceKeyRef.current,
      senderName: profile?.full_name || (isTeacherHost ? (session?.teacher_name || 'المعلم') : 'طالب متميز'),
      text: newMessageText.trim(),
      time: new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, newMsg]);
    setNewMessageText('');

    if (realtimeChannelRef.current) {
      realtimeChannelRef.current.send({
        type: 'broadcast',
        event: 'chat_message',
        payload: newMsg
      }).catch(() => {});
    }
  };

  // Broadcast current textbook page to all students
  const handleBroadcastTextbookPage = () => {
    if (!isTeacherHost) return;
    broadcastActivityChange('materials', {
      course_slug: printedPagesData.course_slug,
      subcourse_slug: activeSubcourse?.slug,
      unit_code: printedPagesData.unit_code,
      lesson_code: printedPagesData.lesson_code,
      page: printedPagesData.start_page,
      end_page: printedPagesData.end_page
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3" dir="rtl">
        <div className="w-10 h-10 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-bold text-slate-400">جاري الاتصال بغرفة الحصة التفاعلية...</span>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-4 p-6 text-center" dir="rtl">
        <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
          <X className="w-7 h-7 text-rose-400" />
        </div>
        <div className="space-y-1 max-w-sm">
          <h2 className="text-base font-black text-white">تعذر العثور على غرفة الحصة</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            قد يكون رابط الحصة منتهي الصلاحية أو غير صحيح، أو تعذر الاتصال بالخادم حالياً.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const historyLen = typeof window !== 'undefined' ? window.history.length : 0;
            const target = resolveSessionFallbackRoute(historyLen, profile?.role);
            if (target === -1) navigate(-1);
            else navigate(target);
          }}
          className="px-4 py-2.5 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
        >
          العودة للخلف
        </button>
      </div>
    );
  }

  const textbookCourseSlug = printedPagesData.course_slug || sessionContext.activeCourseSlug || deriveCourseSlug(session);
  const displaySubject = activeSubcourse?.title || sessionContext.activeSubject || session.subject || '';
  const displayGrade = sessionContext.activeGrade || session.grade || '';

  const SIM_CATEGORY_LABELS: Record<SimCategory, string> = {
    physics: 'الفيزياء',
    chemistry: 'الكيمياء',
    biology: 'الأحياء',
    math: 'الرياضيات',
    science: 'العلوم'
  };

  const fallbackUnits = [
    { code: 'u1', label: 'الوحدة الأولى' },
    { code: 'u2', label: 'الوحدة الثانية' },
    { code: 'u3', label: 'الوحدة الثالثة' },
    { code: 'u4', label: 'الوحدة الرابعة' },
    { code: 'u5', label: 'الوحدة الخامسة' },
    { code: 'u6', label: 'الوحدة السادسة' }
  ];

  const unitOptions = courseUnits.length > 0
    ? courseUnits.map((u: any) => ({
        code: cleanUnitCode(u.unit_code || 'u1'),
        label: u.unit_name || cleanUnitCode(u.unit_code || 'u1'),
        lessons: u.lessons || []
      }))
    : fallbackUnits.map(u => ({ ...u, lessons: [] as any[] }));

  const matchedUnitForOptions = unitOptions.find(u => u.code === cleanUnitCode(currentUnit)) || unitOptions[0];
  const lessonOptions = matchedUnitForOptions && matchedUnitForOptions.lessons.length > 0
    ? matchedUnitForOptions.lessons.map((l: any) => ({
        code: cleanLessonCode(l.lesson_code || 'l1'),
        label: l.lesson_name || cleanLessonCode(l.lesson_code || 'l1'),
        start_page: l.start_page,
        end_page: l.end_page
      }))
    : [
        { code: 'l1', label: 'الدرس الأول', start_page: undefined, end_page: undefined },
        { code: 'l2', label: 'الدرس الثاني', start_page: undefined, end_page: undefined },
        { code: 'l3', label: 'الدرس الثالث', start_page: undefined, end_page: undefined },
        { code: 'l4', label: 'الدرس الرابع', start_page: undefined, end_page: undefined },
        { code: 'l5', label: 'الدرس الخامس', start_page: undefined, end_page: undefined }
      ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" dir="rtl">
      {/* Top Header */}
      <header className="bg-slate-900/90 backdrop-blur-xl border-b border-slate-800 p-3 md:p-4 flex items-center justify-between sticky top-0 z-40 gap-2 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            type="button"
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
            type="button"
            onClick={() => isTeacherHost ? broadcastActivityChange('voice_room') : setSessionMode('voice_room')}
            className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              sessionMode === 'voice_room'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 border border-emerald-500/30'
            }`}
          >
            <Radio className="w-4 h-4 shrink-0" />
            <span>الغرفة الصوتية</span>
          </button>

          {/* Materials / Textbook Trigger */}
          <button
            type="button"
            onClick={() => isTeacherHost ? broadcastActivityChange('materials') : setSessionMode('materials')}
            className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              sessionMode === 'materials'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'bg-blue-500/10 text-blue-300 hover:bg-blue-500/20 border border-blue-500/30'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">الكتاب</span>
            <span className="hidden sm:inline">الكتاب المعتمد</span>
          </button>

          {/* Simulation Lab Trigger (only when relevant simulations exist for course/grade) */}
          {contextSimulations.length > 0 && (
            <button
              type="button"
              onClick={() => isTeacherHost ? broadcastActivityChange('simulation') : setSessionMode('simulation')}
              className={`px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                sessionMode === 'simulation'
                  ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                  : 'bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 border border-cyan-500/30'
              }`}
            >
              <FlaskConical className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">المحاكاة</span>
              <span className="hidden sm:inline">معمل المحاكاة 🧪</span>
            </button>
          )}

          {isTeacherHost && (token?.startsWith('tutor-') || session?.is_private_tutoring) && (
            <button
              type="button"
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
            type="button"
            onClick={handleShareWhatsApp}
            className="px-3 py-2 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm shadow-emerald-600/20 shrink-0"
          >
            <WhatsAppIcon className="w-4 h-4 shrink-0" />
            <span>واتساب</span>
          </button>

          <button
            type="button"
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
                    type="button"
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
                    type="button"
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
                      type="button"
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
                      type="button"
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
                        type="button"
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
                        الكتاب المدرسي المعتمد 📖 • {displaySubject ? `مادة ${displaySubject}` : 'المنهج اليمني'}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {displaySubject ? `مادة ${displaySubject}` : 'المقرر'} {displayGrade ? `• الصف ${displayGrade}` : ''} • المنهج اليمني المعتمد 🇾🇪
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Teacher's Registered Course Selector (shown only when teacher hosts multiple courses) */}
                    {sessionContext.teacherCourseOptions.length > 1 && (
                      <select
                        value={sessionContext.activeCourseSlug}
                        onChange={(e) => {
                          hasManualPageRef.current = false;
                          setSelectedTeacherCourseSlug(e.target.value);
                          setSelectedSubcourseSlug('');
                          setActiveSimIndex(0);
                        }}
                        aria-label="مقررات المعلم"
                        className="bg-slate-800 border border-slate-700 text-white text-xs font-bold px-3 py-2 min-h-[44px] rounded-xl outline-none max-w-[180px]"
                      >
                        {sessionContext.teacherCourseOptions.map(opt => (
                          <option key={opt.course_slug} value={opt.course_slug}>
                            {opt.title}{opt.grade ? ` (ص ${opt.grade})` : ''}
                          </option>
                        ))}
                      </select>
                    )}

                    {/* Subcourse Branch Selector (shown when a parent course contains multiple books/branches) */}
                    {courseSubcourses.length > 1 && (
                      <select
                        value={activeSubcourse?.slug || ''}
                        onChange={(e) => {
                          const nextSlug = e.target.value;
                          const matchedSub = courseSubcourses.find(s => s.slug === nextSlug);
                          const firstU = matchedSub?.units?.[0];
                          const firstL = firstU?.lessons?.[0];
                          const nextU = firstU ? cleanUnitCode(firstU.unit_code || 'u1') : 'u1';
                          const nextL = firstL ? cleanLessonCode(firstL.lesson_code || 'l1') : 'l1';
                          const nextStart = Math.max(1, Number(firstL?.start_page) || 1);
                          const nextEnd = Math.max(nextStart, Number(firstL?.end_page) || nextStart + 9);

                          hasManualPageRef.current = false;
                          setSelectedSubcourseSlug(nextSlug);
                          setCurrentUnit(nextU);
                          setCurrentLesson(nextL);
                          setCurrentStartPage(nextStart);
                          setCurrentEndPage(nextEnd);
                          if (isTeacherHost) {
                            broadcastActivityChange('materials', {
                              subcourse_slug: nextSlug,
                              unit_code: nextU,
                              lesson_code: nextL,
                              page: nextStart,
                              end_page: nextEnd
                            });
                          }
                        }}
                        aria-label="أقسام المقرر"
                        className="bg-slate-800 border border-slate-700 text-white text-xs font-bold px-3 py-2 min-h-[44px] rounded-xl outline-none max-w-[180px]"
                      >
                        {courseSubcourses.map(sc => (
                          <option key={sc.slug} value={sc.slug}>{sc.title || sc.slug}</option>
                        ))}
                      </select>
                    )}

                    {/* Unit Selector */}
                    <select
                      value={cleanUnitCode(currentUnit)}
                      onChange={(e) => {
                        const nextUnitCode = cleanUnitCode(e.target.value);
                        const matchedU = unitOptions.find(u => u.code === nextUnitCode);
                        const firstL = matchedU?.lessons?.[0];
                        const nextLessonCode = firstL ? cleanLessonCode(firstL.lesson_code || 'l1') : 'l1';
                        const nextStart = Math.max(1, Number(firstL?.start_page) || 1);
                        const nextEnd = Math.max(nextStart, Number(firstL?.end_page) || nextStart + 9);
                        hasManualPageRef.current = false;
                        setCurrentUnit(nextUnitCode);
                        setCurrentLesson(nextLessonCode);
                        setCurrentStartPage(nextStart);
                        setCurrentEndPage(nextEnd);
                        if (isTeacherHost) {
                          broadcastActivityChange('materials', {
                            subcourse_slug: activeSubcourse?.slug,
                            unit_code: nextUnitCode,
                            lesson_code: nextLessonCode,
                            page: nextStart,
                            end_page: nextEnd
                          });
                        }
                      }}
                      className="bg-slate-800 border border-slate-700 text-white text-xs font-bold px-3 py-2 min-h-[44px] rounded-xl outline-none max-w-[200px]"
                    >
                      {unitOptions.map(u => (
                        <option key={u.code} value={u.code}>{u.label}</option>
                      ))}
                    </select>

                    {/* Lesson Selector */}
                    <select
                      value={cleanLessonCode(currentLesson)}
                      onChange={(e) => {
                        const nextLessonCode = cleanLessonCode(e.target.value);
                        const matchedL = lessonOptions.find(l => l.code === nextLessonCode);
                        const nextStart = Math.max(1, Number(matchedL?.start_page) || 1);
                        const nextEnd = Math.max(nextStart, Number(matchedL?.end_page) || nextStart + 9);
                        hasManualPageRef.current = false;
                        setCurrentLesson(nextLessonCode);
                        setCurrentStartPage(nextStart);
                        setCurrentEndPage(nextEnd);
                        if (isTeacherHost) {
                          broadcastActivityChange('materials', {
                            subcourse_slug: activeSubcourse?.slug,
                            unit_code: cleanUnitCode(currentUnit),
                            lesson_code: nextLessonCode,
                            page: nextStart,
                            end_page: nextEnd
                          });
                        }
                      }}
                      className="bg-slate-800 border border-slate-700 text-white text-xs font-bold px-3 py-2 min-h-[44px] rounded-xl outline-none max-w-[220px]"
                    >
                      {lessonOptions.map(l => (
                        <option key={l.code} value={l.code}>{l.label}</option>
                      ))}
                    </select>

                    {/* Start Page */}
                    <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1 min-h-[44px]">
                      <span className="text-[11px] text-slate-400">ص:</span>
                      <input
                        type="number"
                        min={1}
                        max={400}
                        value={currentStartPage}
                        onChange={(e) => {
                          const nextStart = Math.max(1, Math.trunc(Number(e.target.value) || 1));
                          const prevSpan = Math.max(1, printedPagesData.end_page - printedPagesData.start_page + 1);
                          const nextEnd = Math.max(nextStart, nextStart + prevSpan - 1);
                          hasManualPageRef.current = true;
                          setCurrentStartPage(nextStart);
                          setCurrentEndPage(nextEnd);
                        }}
                        className="w-12 bg-transparent text-white text-xs font-bold text-center outline-none"
                      />
                    </div>

                    {isTeacherHost && (
                      <button
                        type="button"
                        onClick={handleBroadcastTextbookPage}
                        className="px-3 py-2 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/20"
                        title="بث الصفحة المحددة للطلاب"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>بث الصفحة للطلاب</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setMaterialsView(materialsView === 'pages' ? 'overview' : 'pages')}
                      className="px-3 py-2 min-h-[44px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      {materialsView === 'pages' ? 'نظرة عامة' : 'عرض الصفحات'}
                    </button>

                    <button
                      type="button"
                      onClick={() => isTeacherHost ? broadcastActivityChange('voice_room') : setSessionMode('voice_room')}
                      className="px-3 py-2 min-h-[44px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      العودة للصوت 🎙️
                    </button>
                  </div>
                </div>

                {/* Embedded In-Canvas Viewer: Never tears down live session */}
                {materialsView === 'pages' ? (
                  <div className="h-[65vh] min-h-[460px] sm:h-[620px] rounded-2xl overflow-hidden border border-slate-800 shadow-xl bg-slate-950">
                    <PrintedPagesViewer
                      data={printedPagesData}
                      customBuckets={customBuckets}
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

                    <div className={`grid grid-cols-1 ${contextSimulations.length > 0 ? 'sm:grid-cols-2' : ''} gap-3 pt-2`}>
                      <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700/60 space-y-2">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-blue-400" />
                          الكتاب المعتمد والوحدات التفاعلية
                        </span>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          تصفح صفحات الكتاب الوزاري بدقة عالية مباشرة بالتوازي مع الشرح الصوتي للأستاذ دون مغادرة الحصة.
                        </p>
                        <button
                          type="button"
                          onClick={() => setMaterialsView('pages')}
                          className="px-3 py-2 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <BookOpen className="w-4 h-4" />
                          <span>فتح صفحات الكتاب في الكانفاس</span>
                        </button>
                      </div>

                      {contextSimulations.length > 0 && (
                        <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700/60 space-y-2">
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <FlaskConical className="w-4 h-4 text-cyan-400" />
                            المعمل الافتراضي وتجارب المحاكاة
                          </span>
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            {availableSimCategories.length === 1
                              ? `استكشف تجارب ${SIM_CATEGORY_LABELS[availableSimCategories[0]]}${displayGrade ? ` للصف ${displayGrade}` : ''} التفاعلية بالتوازي مع الشرح الصوتي.`
                              : 'استكشف تجارب المحاكاة التفاعلية المخصصة لمقررات هذه الحصة بالتوازي مع الشرح الصوتي.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => isTeacherHost ? broadcastActivityChange('simulation') : setSessionMode('simulation')}
                            className="px-3 py-2 min-h-[44px] bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1.5"
                          >
                            <FlaskConical className="w-4 h-4" />
                            <span>فتح معمل المحاكاة</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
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
                        {displaySubject
                          ? `تجارب ${displaySubject}${displayGrade ? ` • الصف ${displayGrade}` : ''} التفاعلية مباشرة داخل الحصة`
                          : 'تجارب علمية تفاعلية متوافقة مع الحصة'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Category Filter: only shown when multiple allowed categories apply */}
                    {availableSimCategories.length > 1 ? (
                      <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60">
                        {(['all', ...availableSimCategories] as const).map(cat => (
                          <button
                            key={cat}
                            type="button"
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
                            {cat === 'all' ? 'الكل' : SIM_CATEGORY_LABELS[cat]}
                          </button>
                        ))}
                      </div>
                    ) : availableSimCategories.length === 1 ? (
                      <span className="px-3 py-1.5 bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 rounded-xl text-xs font-bold">
                        {SIM_CATEGORY_LABELS[availableSimCategories[0]]}{displayGrade ? ` • الصف ${displayGrade}` : ''}
                      </span>
                    ) : null}

                    <button
                      type="button"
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
                        type="button"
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
                  {activeSimulation ? (
                    <SimulationViewer simulations={[activeSimulation]} />
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 gap-2">
                      <FlaskConical className="w-8 h-8 text-cyan-400/70" />
                      <p className="text-sm font-bold text-slate-300">لا توجد تجارب محاكاة متاحة لهذا القسم حالياً</p>
                      <p className="text-xs text-slate-500">اختر تصنيفاً آخر أو انتقل إلى الكتاب المعتمد.</p>
                    </div>
                  )}
                </div>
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
          <div ref={chatStreamRef} className="flex-1 p-3.5 overflow-y-auto space-y-3">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 text-xs px-4 space-y-1">
                <p className="font-bold text-slate-400">مرحباً بكم في الحصة التفاعلية</p>
                <p className="text-[11px]">اكتب سؤالك أو مشاركتك هنا ليظهر للجميع فوراً.</p>
              </div>
            ) : (
              messages.map(msg => (
                <div key={msg.id} className="text-xs space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-bold text-slate-300">{msg.senderName}</span>
                    <span>{msg.time}</span>
                  </div>
                  <div className="p-2.5 bg-slate-800/80 rounded-xl text-slate-200 border border-slate-700/50 leading-relaxed">
                    {msg.text}
                  </div>
                </div>
              ))
            )}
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
