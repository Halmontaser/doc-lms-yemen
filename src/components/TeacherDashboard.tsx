import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import {
  LayoutDashboard,
  BookOpen,
  FileCheck2,
  FileEdit,
  Sparkles,
  Video,
  Users,
  User,
  School,
  Loader2,
  AlertCircle,
  RefreshCw,
  Plus,
  PlusCircle,
  Radio,
  ShieldCheck,
  GraduationCap,
  Bell,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  LayoutGrid,
  Gem,
  Sun,
  Moon,
  Settings,
  LogOut,
  Sliders,
  Check,
  X,
  ClipboardCheck,
  Calendar,
  Clock,
  Download,
  Share2,
  CheckCircle2,
  Landmark,
  Eye,
  Search,
  Printer,
  Mic,
  FlaskConical,
  Award,
  Wifi,
  Menu,
  Smartphone
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  TeacherProfile,
  TeacherQuiz,
  TeacherSession,
  LessonPlan,
  teacherService
} from '../services/teacherService';
import { loadCsvCache, getCsvCacheSync } from '../data/courses-cache';
import { CourseData } from './CourseCard';
import { CurriculumCoursePicker } from './TeacherDashboard/CurriculumCoursePicker';
import { PrintableQuizPaper } from './TeacherDashboard/PrintableQuizPaper';
import { PrintableLessonPlan } from './TeacherDashboard/PrintableLessonPlan';
import { QuizExamStudioTab } from './TeacherDashboard/QuizExamStudioTab';
import { LessonPlannerTab } from './TeacherDashboard/LessonPlannerTab';
import { cn } from '../lib/utils';
import { resolveUrl } from '../lib/r2';
import { PointsHeaderWidget } from './Points/PointsHeaderWidget';
import { NotificationSystem } from './NotificationSystem';
import { filterCoursesByStageAndSpecialization, detectStageFromGrades } from '../utils/curriculumTaxonomy';

export type TeacherPortalView =
  | 'dashboard'
  | 'courses'
  | 'preparation'
  | 'exams'
  | 'classes'
  | 'students'
  | 'profile';

export const TeacherDashboard: React.FC = () => {
  const { user, profile: authProfile, activeTenant, memberships, setActiveTenant, signOut } = useAuth();
  const { themeMode, toggleTheme } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Active view mapping
  const rawTab = searchParams.get('tab') || 'dashboard';
  const activeView: TeacherPortalView = useMemo(() => {
    if (rawTab === 'overview' || rawTab === 'dashboard') return 'dashboard';
    if (rawTab === 'courses' || rawTab === 'curriculum') return 'courses';
    if (rawTab === 'lesson-planner' || rawTab === 'preparation') return 'preparation';
    if (rawTab === 'quiz-studio' || rawTab === 'exams') return 'exams';
    if (rawTab === 'classes' || rawTab === 'sessions') return 'classes';
    if (rawTab === 'students') return 'students';
    if (rawTab === 'public-profile' || rawTab === 'profile' || rawTab === 'resources') return 'profile';
    return 'dashboard';
  }, [rawTab]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);
  const [courses, setCourses] = useState<CourseData[]>(() => getCsvCacheSync());

  // Core entities
  const [quizzes, setQuizzes] = useState<TeacherQuiz[]>([]);
  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [plans, setPlans] = useState<LessonPlan[]>([]);

  // Navigation toggles
  const [isGeneralMenuOpen, setIsGeneralMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isCommunitySubMenuOpen, setIsCommunitySubMenuOpen] = useState(false);
  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isTenantMenuOpen, setIsTenantMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Interactive Action Modals
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [isAddCourseModalOpen, setIsAddCourseModalOpen] = useState(false);
  const [openCreateQuiz, setOpenCreateQuiz] = useState(false);
  const [openCreatePlan, setOpenCreatePlan] = useState(false);

  // Modal form states
  const [newPlanCourse, setNewPlanCourse] = useState('');
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [newPlanUnit, setNewPlanUnit] = useState('');

  const [newQuizCourse, setNewQuizCourse] = useState('');
  const [newQuizTitle, setNewQuizTitle] = useState('');
  const [newQuizQuestionsCount, setNewQuizQuestionsCount] = useState(15);
  const [newQuizDuration, setNewQuizDuration] = useState(30);

  const [newCourseSlug, setNewCourseSlug] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');

  // Smart Session Launcher states
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionCourseSlug, setNewSessionCourseSlug] = useState('');
  const [newSessionType, setNewSessionType] = useState<'study_party' | 'openmaic_interactive' | 'voice_room' | 'exam_review'>('study_party');
  const [newSessionNetwork, setNewSessionNetwork] = useState<'3g_saver' | '2g_voice' | 'wifi_standard'>('3g_saver');
  const [isLaunchingSession, setIsLaunchingSession] = useState(false);

  // Print Preview Modals
  const [selectedPrintQuiz, setSelectedPrintQuiz] = useState<TeacherQuiz | null>(null);
  const [selectedPrintPlan, setSelectedPrintPlan] = useState<LessonPlan | null>(null);

  // Floating Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Dynamic friendly greeting based on local time
  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'صباح الخير ☀️';
    if (hour >= 12 && hour < 17) return 'طاب يومك 🌤️';
    return 'مساء الخير 🌙';
  }, []);

  // Dynamic localized Arabic date for Yemen
  const todayFormattedArabic = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-YE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      }).format(new Date());
    } catch {
      return 'اليوم';
    }
  }, []);

  // Filter courses matching the teacher's specialization
  const teacherAssignedCourses = useMemo(() => {
    if (!courses || courses.length === 0) return [];
    if (!teacherProfile?.specialization) return courses.slice(0, 6);
    const stage = teacherProfile.stage_tier || (teacherProfile.grades_taught?.length ? detectStageFromGrades(teacherProfile.grades_taught) : 'secondary');
    const matched = filterCoursesByStageAndSpecialization(
      courses,
      teacherProfile.specialization,
      stage
    );
    return matched.length > 0 ? matched : courses.slice(0, 6);
  }, [courses, teacherProfile]);

  // Student roster data
  const mockStudents = [
    { id: '1', name: 'أحمد محمد اليماني', class: 'الصف الحادي عشر - الشعبة (أ)', attendance: '98%', gradeLabel: 'ممتاز (A+)', avatar: 'أح', color: 'from-cyan-500 to-blue-500' },
    { id: '2', name: 'سلمان يحيى الأهدل', class: 'الصف الثاني عشر (علمي)', attendance: '95%', gradeLabel: 'جيد جداً (A)', avatar: 'سل', color: 'from-purple-500 to-pink-500' },
    { id: '3', name: 'خالد عمر باوزير', class: 'الصف الحادي عشر - الشعبة (أ)', attendance: '92%', gradeLabel: 'جيد جداً (A)', avatar: 'خل', color: 'from-teal-500 to-emerald-500' }
  ];

  const filteredStudents = useMemo(() => {
    if (!studentSearchQuery.trim()) return mockStudents;
    const q = studentSearchQuery.trim().toLowerCase();
    return mockStudents.filter(s => s.name.toLowerCase().includes(q) || s.class.toLowerCase().includes(q));
  }, [studentSearchQuery]);

  const showToast = (message: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(message);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  };

  const loadAllTeacherData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const teacherId = user?.id || 'demo-teacher';
      const [profileData, loadedCourses] = await Promise.all([
        teacherService.getTeacherProfile(teacherId),
        loadCsvCache()
      ]);

      if (authProfile?.full_name) profileData.full_name = authProfile.full_name;
      if (user?.user_metadata?.specialization && !profileData.specialization) {
        profileData.specialization = user.user_metadata.specialization;
      }
      setTeacherProfile(profileData);
      setCourses(loadedCourses || getCsvCacheSync());

      const [qData, sData, pData] = await Promise.all([
        teacherService.getQuizzes(teacherId),
        teacherService.getSessions(teacherId),
        teacherService.getLessonPlans(teacherId)
      ]);

      setQuizzes(qData || []);
      setSessions(sData || []);
      setPlans(pData || []);
    } catch (err) {
      console.error('Teacher dashboard load error:', err);
      setLoadError('تعذّر تحميل بيانات المعلم. تحقق من اتصال الإنترنت.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllTeacherData();
  }, [user]);

  const handleSwitchView = (view: TeacherPortalView) => {
    setIsCommunitySubMenuOpen(false);
    setIsGeneralMenuOpen(false);
    setIsProfileMenuOpen(false);
    setSearchParams({ tab: view });
  };

  useEffect(() => {
    const handleClickOutside = () => {
      setIsGeneralMenuOpen(false);
      setIsProfileMenuOpen(false);
      setIsCommunitySubMenuOpen(false);
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // Creation Handlers
  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanTitle.trim()) {
      showToast('يرجى إدخال عنوان الدرس');
      return;
    }
    const newPlan: LessonPlan = {
      id: `plan-${Date.now()}`,
      teacher_id: teacherProfile?.id || user?.id || 'demo',
      course_id: newPlanCourse || 'phys11',
      course_slug: newPlanCourse || 'phys11',
      title: newPlanTitle.trim(),
      grade: teacherProfile?.grades_taught?.[0] || '11',
      subject: teacherProfile?.specialization || 'الفيزياء',
      term: '1',
      duration_minutes: 45,
      learning_objectives: ['فهم المفاهيم الأساسية للدرس', 'تطبيق القوانين الرياضية'],
      teaching_strategies: ['التعلم النشط والاستقصاء'],
      teaching_aids: ['الكتاب المدرسي', 'المحاكاة الرقمية'],
      lesson_flow: {
        intro: 'تهيئة ومراجعة المفاهيم السابقة',
        activities: 'العمل الجماعي وحل التمارين',
        summary: 'غلق الدرس وتقويم ختامي'
      },
      evaluation: 'تقويم تكويني واختبار قصير',
      homework: 'حل أنشطة وتمارين الكتاب المقررة',
      is_public: true,
      created_at: new Date().toISOString()
    };
    setPlans([newPlan, ...plans]);
    setIsPlanModalOpen(false);
    setNewPlanTitle('');
    setNewPlanUnit('');
    showToast('تم حفظ واعتماد خطة الدرس بنجاح ✨');
  };

  const handleCreateQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuizTitle.trim()) {
      showToast('يرجى إدخال عنوان الاختبار');
      return;
    }
    const newQuiz: TeacherQuiz = {
      id: `quiz-${Date.now()}`,
      teacher_id: teacherProfile?.id || user?.id || 'demo',
      course_slug: newQuizCourse || 'phys11',
      title: newQuizTitle.trim(),
      description: `${newQuizQuestionsCount} سؤال موضوعي مع التصحيح الفوري`,
      time_limit_minutes: newQuizDuration,
      target_type: 'course',
      passing_score: 60,
      difficulty: 'medium',
      is_public: true,
      questions: [],
      created_at: new Date().toISOString()
    };
    setQuizzes([newQuiz, ...quizzes]);
    setIsQuizModalOpen(false);
    setNewQuizTitle('');
    showToast('تم إنشاء الاختبار ونشره للطلاب بنجاح 🚀');
  };

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseSlug) {
      showToast('يرجى اختيار مقرر دراسي');
      return;
    }
    setIsAddCourseModalOpen(false);
    showToast('تمت إضافة المقرر إلى قائمتك المسندة بنجاح ✅');
  };

  const handleLaunchSession = async (mode: 'live' | 'schedule') => {
    if (!teacherProfile) return;
    setIsLaunchingSession(true);
    try {
      const activeCoursesList = teacherAssignedCourses.length > 0 ? teacherAssignedCourses : courses;
      const getCourseKey = (c: CourseData) => c.id || c.subject_code || c.filename || '';
      const selectedCourse = activeCoursesList.find(c => getCourseKey(c) === newSessionCourseSlug) || activeCoursesList[0];
      const courseSlug = selectedCourse ? getCourseKey(selectedCourse) : 'phy10p1';
      const token = `live-${Date.now().toString(36)}`;
      const title = newSessionTitle.trim() || `حصة تفاعلية: ${selectedCourse?.title || 'المنهاج اليمني'}`;

      const newSess = await teacherService.createClassSession({
        teacher_id: teacherProfile.id,
        teacher_name: teacherProfile.full_name,
        title,
        subject: selectedCourse?.subject || teacherProfile.specialization || 'المنهاج العام',
        grade: String(selectedCourse?.grade || '10'),
        course_id: courseSlug,
        course_slug: courseSlug,
        session_type: newSessionType,
        network_profile: newSessionNetwork,
        share_token: token,
        scheduled_at: new Date().toISOString(),
        duration_minutes: 60,
        status: mode === 'live' ? 'live' : 'scheduled'
      });

      const teacherSessionItem: TeacherSession = {
        id: newSess.id,
        teacher_id: newSess.teacher_id,
        teacher_name: newSess.teacher_name,
        title: newSess.title,
        description: newSess.description || '',
        subject: newSess.subject || '',
        grade: String(newSess.grade || '10'),
        session_type: (newSess.session_type === 'openmaic_interactive' ? 'openmaic' : newSess.session_type === 'voice_room' ? 'live_voice' : newSess.session_type) as any,
        is_private: newSess.is_private,
        share_token: newSess.share_token,
        scheduled_at: newSess.scheduled_at,
        duration_minutes: newSess.duration_minutes,
        status: newSess.status,
        participant_count: newSess.active_peers_count || 0
      };

      setSessions(prev => [teacherSessionItem, ...prev.filter(s => s.id !== teacherSessionItem.id)]);
      setIsSessionModalOpen(false);
      setNewSessionTitle('');

      if (mode === 'live') {
        showToast('تم إطلاق الحصة بنجاح 🎥');
        navigate(`/session/${token}`);
      } else {
        showToast('تمت جدولة الحصة بنجاح وإضافتها للجدول اليومي 📅');
      }
    } catch (err) {
      console.error('Error launching session:', err);
      showToast('تعذر حفظ بيانات الحصة. جاري الدخول للغرفة...');
      navigate(`/session/live-${Date.now().toString(36)}`);
    } finally {
      setIsLaunchingSession(false);
    }
  };

  const handleSignOutUser = async () => {
    try {
      await signOut();
    } catch (_err) {
      console.warn('Sign out error:', _err);
    } finally {
      navigate('/auth');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-3" dir="rtl">
        <Loader2 className="w-8 h-8 text-cyan-500 animate-spin" />
        <span className="text-xs font-bold">جاري تحميل بيئة عمل المعلم الذكية...</span>
      </div>
    );
  }

  if (loadError || !teacherProfile) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-3 px-6 text-center" dir="rtl">
        <span className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-500 dark:text-rose-300">
          <AlertCircle className="w-7 h-7" />
        </span>
        <p className="text-sm font-black text-slate-900 dark:text-white">تعذّر تحميل لوحة المعلم</p>
        <p className="text-xs font-bold max-w-md leading-relaxed">
          {loadError || 'لم يتم العثور على ملف المعلم. حاول مرة أخرى أو تواصل مع إدارة المدرسة.'}
        </p>
        <button
          onClick={loadAllTeacherData}
          className="mt-1 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black transition-all flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>إعادة المحاولة</span>
        </button>
      </div>
    );
  }

  const stageLabel =
    teacherProfile.stage_tier === 'middle'
      ? 'المرحلة الإعدادية (7 - 9)'
      : teacherProfile.stage_tier === 'primary'
        ? 'المرحلة الابتدائية (1 - 6)'
        : 'المرحلة الثانوية (10 - 12)';


  // View navigation metadata
  const navItems = [
    { id: 'dashboard' as const, label: 'لوحة المعلم', icon: LayoutDashboard, badge: null as number | null },
    { id: 'courses' as const, label: 'المقررات والمناهج', icon: BookOpen, badge: null as number | null },
    { id: 'preparation' as const, label: 'دفتر التحضير', icon: FileCheck2, badge: plans.length || null },
    { id: 'exams' as const, label: 'استوديو الاختبارات', icon: Sparkles, badge: quizzes.length || null },
    { id: 'classes' as const, label: 'فصولي الدراسية', icon: School, badge: sessions.length || null },
    { id: 'students' as const, label: 'طلابي والمتابعون', icon: Users, badge: teacherProfile.followers_count || 38 },
    { id: 'profile' as const, label: 'الملف والموارد', icon: User, badge: null as number | null }
  ];

  const currentMeta = navItems.find(i => i.id === activeView) || navItems[0];
  const SubHeaderIcon = currentMeta.icon;

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-screen selection:bg-emerald-500/30 selection:text-emerald-200 transition-colors duration-300 antialiased" dir="rtl">
      {/* Outer Responsive Wrapper: Wide Flex on Desktop (md+), Column on Mobile */}
      <div className="w-full max-w-7xl mx-auto min-h-screen flex flex-col md:flex-row relative">

        {/* ========================================================================= */}
        {/* 1. القائمة الجانبية التنفيذية للشاشات الكبيرة (Desktop Executive Sidebar) */}
        {/* مخفية تماماً على الهواتف وتظهر حصراً في العرض المكتبي (hidden md:flex)     */}
        {/* ========================================================================= */}
        <aside className="hidden md:flex flex-col w-64 shrink-0 bg-white dark:bg-[#0c1222] border-l border-slate-200 dark:border-slate-800/80 sticky top-0 h-screen overflow-y-auto p-4 justify-between z-30 shadow-xl transition-colors">
          <div className="space-y-5">
            {/* الترويسة والجهة المعتمدة */}
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
              <img src="/logo.svg" alt="Logo" className="w-9 h-9 object-contain filter drop-shadow-[0_0_12px_rgba(14,165,233,0.35)]" />
              <div className="min-w-0">
                <h3 className="text-xs font-black text-slate-900 dark:text-white truncate">المدرسة الرقمية الذكية</h3>
                <p className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold truncate">
                  بوابة المعلم المعتمد 🇾🇪
                </p>
              </div>
            </div>

            {/* قائمة روابط التنقل الجانبية الكاملة */}
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSwitchView(item.id)}
                    className={cn(
                      "flex items-center justify-between w-full p-3 rounded-xl font-bold transition-all duration-200 relative overflow-hidden cursor-pointer",
                      isActive
                        ? "bg-gradient-to-r from-sky-500/15 to-indigo-500/15 text-sky-600 dark:text-sky-400 border-r-4 border-sky-500 shadow-md shadow-sky-500/5"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className={cn("w-5 h-5 shrink-0 transition-transform duration-200", isActive ? "scale-110 text-sky-600 dark:text-sky-400" : "text-slate-400")} />
                      <span className="text-sm truncate">{item.label}</span>
                    </div>
                    {item.badge !== null && item.badge > 0 && (
                      <span className={cn(
                        "text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0",
                        isActive
                          ? "bg-sky-500/20 text-sky-600 dark:text-sky-400 border border-sky-500/30"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700"
                      )}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* أدوات الشريط الجانبي السفلية */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="flex items-center gap-3 w-full p-3 rounded-xl font-bold text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-all duration-200 cursor-pointer"
            >
              <Settings className="w-5 h-5 shrink-0 text-slate-400" />
              <span className="truncate">الإعدادات العامة</span>
            </button>

            <button
              type="button"
              onClick={handleSignOutUser}
              className="flex items-center gap-3 w-full p-3 rounded-xl font-bold text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all duration-200 cursor-pointer"
            >
              <LogOut className="w-5 h-5 shrink-0 text-rose-500 dark:text-rose-400" />
              <span className="truncate">تسجيل الخروج</span>
            </button>
          </div>
        </aside>

        {/* ========================================================================= */}
        {/* 2. مساحة العمل ومحتوى الصفحة الرئيسي (Main Workspace Canvas)               */}
        {/* ========================================================================= */}
        <div className="flex-1 flex flex-col min-w-0 bg-slate-50 dark:bg-slate-950 border-x border-slate-200 dark:border-slate-800/60 pb-24 md:pb-8">

          {/* ============ ترويسة الهاتف المحمول (Mobile Top Bar - md:hidden) ============ */}
          <header className="md:hidden sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200 dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between transition-colors min-h-[60px] shadow-sm dark:shadow-xl">
            {/* الجهة اليمنى: زر القائمة + الشعار والمنصة التعليمية */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-label="القائمة الجانبية"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white truncate">بوابة المعلم 🎓</span>
                <span className="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 truncate max-w-[90px] sm:max-w-none">
                  {currentMeta.label}
                </span>
              </div>

              {/* قوائم إضافية تظهر على أجهزة التابلت وتُخفى على الهواتف الضيقة لمنع الازدحام */}
              <div className="hidden sm:flex items-center gap-1.5">
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setIsGeneralMenuOpen(!isGeneralMenuOpen)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700/60 transition-all active:scale-95 cursor-pointer"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-cyan-500" />
                    <span>المنصة التعليمية</span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {isGeneralMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl py-2 z-50 text-xs space-y-1">
                      <button
                        onClick={() => navigate('/courses-v2')}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-cyan-50 dark:hover:bg-cyan-500/10 text-right cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 text-cyan-500" />
                        <span>المنصة الرئيسية للطلاب</span>
                      </button>
                      <button
                        onClick={() => navigate('/simulators')}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-right cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-emerald-500" />
                        <span>مختبر المحاكاة (PhET)</span>
                      </button>
                      <button
                        onClick={() => navigate('/settings')}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-right cursor-pointer"
                      >
                        <Sliders className="w-4 h-4 text-amber-500" />
                        <span>الإعدادات العامة</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsPremiumModalOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[11px] font-bold hover:shadow-sm cursor-pointer"
                >
                  <Gem className="w-3.5 h-3.5 text-amber-500" />
                  <span>معلم معتمد 🇾🇪</span>
                </button>
              </div>
            </div>

            {/* الجهة اليسرى: الإشعارات + صورة الملف الشخصي المنسدلة */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="p-0.5 text-slate-600 dark:text-slate-300">
                <NotificationSystem />
              </div>

              {/* صورة المعلم وقائمة الحساب */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 cursor-pointer"
                  title="خيارات الحساب والملف الشخصي"
                  aria-label="قائمة المستخدم"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/20 overflow-hidden border-2 border-[#000080]/30 shadow-md shrink-0">
                    {teacherProfile.avatar_url || authProfile?.avatar_url ? (
                      <img
                        src={resolveUrl(teacherProfile.avatar_url || authProfile?.avatar_url || '')}
                        alt="Avatar"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-cyan-600 to-blue-600 text-white font-black text-xs">
                        {teacherProfile.full_name?.[0] || 'T'}
                      </div>
                    )}
                  </div>
                </button>

                <AnimatePresence>
                  {isUserMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 mt-2.5 w-64 bg-white dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden text-right"
                      >
                        <div className="p-3.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40">
                          <p className="font-black text-xs text-slate-900 dark:text-white truncate">{teacherProfile.full_name}</p>
                          <p className="text-[10px] text-slate-500 truncate">{authProfile?.username ? `@${authProfile.username}` : user?.email || ''}</p>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-black bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                            معلم معتمد 🇾🇪
                          </span>
                        </div>
                        <div className="p-2 space-y-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              handleSwitchView('profile');
                            }}
                            className="w-full p-2 rounded-xl flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <User className="w-4 h-4 text-cyan-500" />
                            <span>الملف التعريفي العام</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              navigate('/settings');
                            }}
                            className="w-full p-2 rounded-xl flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Settings className="w-4 h-4 text-slate-400" />
                            <span>الإعدادات العامة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              toggleTheme();
                              showToast(themeMode === 'dark' ? 'تم التبديل إلى الوضع النهاري ☀️' : 'تم التبديل إلى الوضع الليلي الفاخر 🌙');
                            }}
                            className="w-full p-2 rounded-xl flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {themeMode === 'dark' ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-cyan-500" />}
                            <span>{themeMode === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSignOutUser}
                            className="w-full p-2 rounded-xl flex items-center gap-2.5 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 cursor-pointer"
                          >
                            <LogOut className="w-4 h-4" />
                            <span>تسجيل الخروج</span>
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </header>

          {/* ============ ترويسة الحاسوب المكتبية (Desktop Top Bar - hidden md:flex) ============ */}
          <header className="hidden md:flex items-center justify-between px-6 py-3.5 border-b border-slate-200 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl sticky top-0 z-30 min-h-[64px] shadow-sm dark:shadow-2xl transition-all duration-300">
            {/* الجهة اليمنى: العنوان والوسم الذكي والقسم الحالي */}
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span>بوابة المعلم الذكية 🎓</span>
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-mono">
                  SMART LMS
                </span>
              </h2>

              <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-bold text-xs bg-cyan-500/10 px-2.5 py-1 rounded-xl border border-cyan-500/20">
                <SubHeaderIcon className="w-3.5 h-3.5" />
                <span>{currentMeta.label}</span>
                <span className="text-slate-300 dark:text-slate-700 mx-0.5">•</span>
                <span className="text-slate-500 dark:text-slate-400 font-medium text-[11px]">2026 / 2027</span>
              </div>
            </div>

            {/* الجهة اليسرى: شارة المدرسة + النقاط + تحميل التطبيق + الثيم + الإشعارات + حساب المعلم */}
            <div className="flex items-center gap-2.5">
              {/* شارة المدرسة وقائمة تبديل المدارس */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setIsTenantMenuOpen(!isTenantMenuOpen)}
                  className="flex items-center gap-1.5 text-right cursor-pointer group"
                  title="المدرسة الحالية وتبديل المدرسة"
                  aria-label="قائمة المدارس"
                >
                  <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm text-slate-800 dark:text-white text-xs font-bold transition-all">
                    <School className="w-3.5 h-3.5 text-cyan-500" />
                    <span className="truncate max-w-[120px]">{activeTenant?.name || teacherProfile.school_name || 'ثانوية المتفوقين'}</span>
                    <ChevronDown className={cn("w-3 h-3 text-slate-400 transition-transform duration-200", isTenantMenuOpen && "rotate-180")} />
                  </div>
                  <span className="inline-flex items-center justify-center px-2.5 py-1.5 bg-[#000080] text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-md shadow-[#000080]/20 border border-[#000080]/50">
                    معلم معتمد 🇾🇪
                  </span>
                </button>

                <AnimatePresence>
                  {isTenantMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setIsTenantMenuOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 mt-2.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden text-right"
                      >
                        <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40">
                          <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">تبديل المدرسة / المؤسسة</span>
                        </div>
                        <div className="p-2 space-y-1">
                          {memberships && memberships.length > 0 ? (
                            memberships.map((membership) => (
                              <button
                                key={membership.tenant_id}
                                type="button"
                                onClick={() => {
                                  setActiveTenant(membership.tenants);
                                  setIsTenantMenuOpen(false);
                                  showToast(`تم التبديل إلى: ${membership.tenants.name}`);
                                }}
                                className={cn(
                                  "w-full text-right p-2.5 rounded-xl transition-all flex items-center justify-between group cursor-pointer text-xs",
                                  activeTenant?.id === membership.tenant_id
                                    ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-bold"
                                    : "hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300"
                                )}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="font-bold truncate flex items-center gap-1.5">
                                    <School className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-500 shrink-0" />
                                    <span className="truncate">{membership.tenants.name}</span>
                                    {membership.tenants.status === 'pending' && (
                                      <span className="w-1.5 h-1.5 bg-amber-500 rounded-full shrink-0" title="قيد المراجعة" />
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-400 uppercase mt-0.5">
                                    {membership.role === 'teacher' ? 'كادر تدريسي معتمد' : membership.role}
                                  </div>
                                </div>
                                {activeTenant?.id === membership.tenant_id && (
                                  <div className="w-2 h-2 bg-cyan-500 rounded-full shrink-0 mr-2" />
                                )}
                              </button>
                            ))
                          ) : (
                            <div className="p-3 text-center text-xs text-slate-400 font-bold">
                              {activeTenant?.name || teacherProfile.school_name || 'ثانوية المتفوقين'}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* نقاط واشتراكات المعلم */}
              <PointsHeaderWidget />

              {/* زر تحميل التطبيق */}
              <button
                type="button"
                onClick={() => navigate('/download')}
                className="hidden lg:flex px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-500/10 to-indigo-500/10 hover:from-sky-500/20 hover:to-indigo-500/20 dark:from-sky-500/20 dark:to-indigo-500/20 border border-sky-400/30 text-sky-600 dark:text-sky-300 hover:text-sky-700 dark:hover:text-white items-center gap-1.5 transition-all shadow-sm text-xs font-bold cursor-pointer"
                title="تحميل تطبيق الهاتف (iOS & Android)"
              >
                <Smartphone className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                <span>تحميل التطبيق</span>
              </button>

              {/* زر تبديل الثيم النهاري / الليلي */}
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  showToast(themeMode === 'dark' ? 'تم التبديل إلى الوضع النهاري ☀️' : 'تم التبديل إلى الوضع الليلي الفاخر 🌙');
                }}
                className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 border border-slate-200 dark:border-white/10 text-amber-500 dark:text-amber-300 hover:text-amber-600 dark:hover:text-white flex items-center justify-center transition-all duration-300 shadow-sm cursor-pointer"
                title={themeMode === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي الفاخر'}
              >
                {themeMode === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-400" />}
              </button>

              {/* نظام الإشعارات */}
              <div className="p-0.5 text-slate-600 dark:text-slate-300">
                <NotificationSystem />
              </div>

              {/* قائمة حساب المعلم المنسدلة (مطابقة تماماً لمنصة الطلاب) */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 cursor-pointer"
                  title="خيارات الحساب والملف الشخصي"
                  aria-label="قائمة المستخدم"
                >
                  <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-white/20 overflow-hidden border-2 border-[#000080]/30 shadow-md shrink-0">
                    {teacherProfile.avatar_url || authProfile?.avatar_url ? (
                      <img
                        src={resolveUrl(teacherProfile.avatar_url || authProfile?.avatar_url || '')}
                        alt="Avatar"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-cyan-600 to-blue-600 text-white font-black text-sm">
                        {teacherProfile.full_name?.[0] || 'T'}
                      </div>
                    )}
                  </div>
                </button>

                <AnimatePresence>
                  {isUserMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 mt-2.5 w-72 bg-white dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden text-right"
                      >
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-full overflow-hidden border border-slate-200 dark:border-white/20 shrink-0 bg-cyan-600/20">
                              {teacherProfile.avatar_url || authProfile?.avatar_url ? (
                                <img
                                  src={resolveUrl(teacherProfile.avatar_url || authProfile?.avatar_url || '')}
                                  alt="Avatar"
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-cyan-600 text-white font-bold text-base">
                                  {teacherProfile.full_name?.[0] || 'T'}
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-black text-sm text-slate-900 dark:text-white truncate">
                                {teacherProfile.full_name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate dir-ltr text-right">
                                {authProfile?.username ? `@${authProfile.username}` : user?.email || ''}
                              </div>
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                                معلم معتمد 🇾🇪
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="p-2 space-y-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              handleSwitchView('profile');
                            }}
                            className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 group cursor-pointer"
                          >
                            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-500 dark:text-cyan-400 flex items-center justify-center group-hover:bg-cyan-500/20 transition-colors shrink-0">
                              <User className="w-4 h-4" />
                            </div>
                            <div className="flex-1 text-right">
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-cyan-600 dark:group-hover:text-white">الملف التعريفي العام</div>
                              <div className="text-[10px] text-slate-400">معاينة صفحتك ومواردك المتاحة للطلاب</div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              navigate('/settings');
                            }}
                            className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 group cursor-pointer"
                          >
                            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center group-hover:bg-indigo-500/20 transition-colors shrink-0">
                              <Settings className="w-4 h-4" />
                            </div>
                            <div className="flex-1 text-right">
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-white">الإعدادات والحساب</div>
                              <div className="text-[10px] text-slate-400">تعديل بيانات الحساب والارتباط بالمدرسة</div>
                            </div>
                          </button>

                          <div className="my-1 border-t border-slate-100 dark:border-slate-800/80" />

                          <button
                            type="button"
                            onClick={handleSignOutUser}
                            className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 group cursor-pointer"
                          >
                            <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center group-hover:bg-rose-500/20 transition-colors shrink-0">
                              <LogOut className="w-4 h-4" />
                            </div>
                            <div className="flex-1 text-right">
                              <div className="text-xs font-bold">تسجيل الخروج</div>
                              <div className="text-[10px] text-rose-400/80">إنهاء الجلسة والعودة لصفحة الدخول</div>
                            </div>
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </header>

          {/* شريط الأقسام السريعة للهاتف المحمول (md:hidden) */}
          <div className="md:hidden px-4 py-2 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-slate-800/50 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-bold">
              <SubHeaderIcon className="w-3.5 h-3.5" />
              <span>{currentMeta.label}</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              2026 / 2027
            </div>
          </div>

          {/* مساحة المحتوى القابل للتمرير */}
          <main className="flex-1 p-4 md:p-6 overflow-y-auto space-y-6">

            {/* ================= 1. قسم: لوحة المعلم ================= */}
            {activeView === 'dashboard' && (
              <section className="space-y-6">
                {/* كرت المعلم الرئيسي العريض */}
                <div className="relative overflow-hidden rounded-3xl p-5 md:p-7 bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-950 text-white shadow-xl shadow-blue-900/30 border border-blue-400/20">
                  <div className="absolute -top-12 -left-12 w-48 h-48 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />

                  <div className="relative z-10">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-cyan-200 text-xs font-semibold">
                          <span>{greetingText}</span>
                          <span>•</span>
                          <span>مرحباً بعودتك إلى فصولك الرقمية</span>
                        </div>

                        <h2 className="text-xl md:text-3xl font-black tracking-wide text-white">
                          {teacherProfile.full_name || 'Hossam hammed'}
                        </h2>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 backdrop-blur-md border border-white/20 text-cyan-200">
                            <span>🇾🇪</span>
                            <span>معلم معتمد</span>
                            <Sparkles className="w-3 h-3 text-cyan-300" />
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/30 backdrop-blur-md border border-indigo-400/30 text-indigo-100">
                            <GraduationCap className="w-3.5 h-3.5 text-indigo-300" />
                            <span>{stageLabel}</span>
                          </span>
                        </div>

                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-500/20 border border-teal-300/30 text-teal-200 text-xs font-medium">
                          <Landmark className="w-4 h-4 text-teal-300" />
                          <span>كادر تدريس معتمد لدى: {teacherProfile.school_name || 'مدارس الرواد النموذجية'}</span>
                        </div>

                        <p className="text-xs text-blue-100/90 leading-relaxed pt-1">
                          تخصص: <span className="font-bold text-white">{teacherProfile.specialization || 'الفيزياء والرياضيات'}</span> • {teacherProfile.school_name || 'مدارس الرواد النموذجية'} • {teacherProfile.governorate ? `محافظة ${teacherProfile.governorate}` : 'محافظة صنعاء'}
                        </p>
                      </div>

                      {/* صورة الحرف مع شارة التوثيق */}
                      <div className="relative shrink-0 self-start">
                        <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-tr from-cyan-400 to-blue-500 p-0.5 shadow-lg shadow-cyan-500/30">
                          <div className="w-full h-full bg-[#1e2e60] rounded-[14px] flex items-center justify-center font-black text-2xl md:text-3xl text-white">
                            {teacherProfile.full_name?.charAt(0) || 'H'}
                          </div>
                        </div>
                        <span className="absolute -bottom-1 -left-1 bg-emerald-500 text-white rounded-full p-1 border-2 border-blue-900 shadow">
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>

                    {/* أزرار الإجراءات السريعة الأربعة مع نصوص إرشادية ودودة */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setIsSessionModalOpen(true)}
                        className="flex flex-col items-center justify-center p-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/30 transition-all active:scale-95 cursor-pointer text-center group"
                      >
                        <div className="flex items-center gap-1.5">
                          <Video className="w-4 h-4" />
                          <span>حصة تفاعلية</span>
                        </div>
                        <span className="text-[10px] text-slate-900/80 font-medium mt-0.5">بث فوري مع الطلاب</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setNewPlanCourse('');
                          setOpenCreatePlan(true);
                          handleSwitchView('preparation');
                        }}
                        className="flex flex-col items-center justify-center p-3 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 text-white font-bold text-xs shadow-lg shadow-violet-600/30 transition-all active:scale-95 cursor-pointer text-center group"
                      >
                        <div className="flex items-center gap-1.5">
                          <FileEdit className="w-4 h-4" />
                          <span>تحضير درس</span>
                        </div>
                        <span className="text-[10px] text-violet-200 font-medium mt-0.5">خطة مطابقة للمنهج</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setNewQuizCourse('');
                          setOpenCreateQuiz(true);
                          handleSwitchView('exams');
                        }}
                        className="flex flex-col items-center justify-center p-3 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-600/30 transition-all active:scale-95 cursor-pointer text-center group"
                      >
                        <div className="flex items-center gap-1.5">
                          <PlusCircle className="w-4 h-4" />
                          <span>إنشاء اختبار</span>
                        </div>
                        <span className="text-[10px] text-cyan-200 font-medium mt-0.5">بنك الأسئلة الوزاري</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSwitchView('profile')}
                        className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-medium text-xs backdrop-blur-sm transition-all active:scale-95 cursor-pointer text-center group"
                      >
                        <div className="flex items-center gap-1.5">
                          <ExternalLink className="w-4 h-4" />
                          <span>الملف العام</span>
                        </div>
                        <span className="text-[10px] text-blue-100/80 font-normal mt-0.5">صفحتك أمام الطلاب</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* كروت الإحصائيات (صف من 4 كروت على الحاسوب / كرتين على الهاتف) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div
                    onClick={() => handleSwitchView('students')}
                    className="cursor-pointer rounded-2xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between hover:border-cyan-500/40 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-cyan-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Users className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">الطلاب المتابعون</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <h3 className="text-xl font-black text-slate-900 dark:text-white">{teacherProfile.followers_count || 38}</h3>
                          <span className="text-[10px] text-emerald-500 font-bold">طالب</span>
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-cyan-500 transition-colors" />
                  </div>

                  <div
                    onClick={() => handleSwitchView('exams')}
                    className="cursor-pointer rounded-2xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between hover:border-purple-500/40 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-purple-500/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                        <FileCheck2 className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">الاختبارات الجاهزة</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <h3 className="text-xl font-black text-slate-900 dark:text-white">{quizzes.length || 14}</h3>
                          <span className="text-[10px] text-purple-500 font-bold">نموذج</span>
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-purple-500 transition-colors" />
                  </div>

                  <div
                    onClick={() => handleSwitchView('preparation')}
                    className="cursor-pointer rounded-2xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between hover:border-violet-500/40 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-violet-500/10 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                        <FileEdit className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">خطط الدروس</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <h3 className="text-xl font-black text-slate-900 dark:text-white">{plans.length || 8}</h3>
                          <span className="text-[10px] text-violet-500 font-bold">خطة</span>
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-violet-500 transition-colors" />
                  </div>

                  <div
                    onClick={() => handleSwitchView('classes')}
                    className="cursor-pointer rounded-2xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between hover:border-emerald-500/40 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                        <School className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">الشعب والفصول</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <h3 className="text-xl font-black text-slate-900 dark:text-white">3</h3>
                          <span className="text-[10px] text-emerald-500 font-bold">شعب معتمدة</span>
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 transition-colors" />
                  </div>
                </div>

                {/* تقسيم ثنائي على الحاسوب (2-Column Split Panel on Desktop) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* العمود الأيمن: جدول الحصص اليومية المباشرة */}
                  <div className="rounded-2xl p-4 md:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-emerald-500" />
                          <span>جدول الحصص التفاعلية المباشرة</span>
                        </h3>
                        <span className="text-[11px] text-slate-400 font-medium">{todayFormattedArabic}</span>
                      </div>

                      {sessions.length === 0 ? (
                        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 text-center space-y-2.5">
                          <div className="w-10 h-10 mx-auto rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                            <Video className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">لا توجد حصص تفاعلية مجدولة اليوم</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              يمكنك بدء حصة تفاعلية مباشرة مع طلابك لمشاركة شاشة العرض والمحاكاة الآن.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsSessionModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all cursor-pointer shadow-sm shadow-emerald-500/20"
                          >
                            <Radio className="w-3.5 h-3.5" />
                            <span>بدء حصة تفاعلية الآن</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {sessions.slice(0, 3).map((s, idx) => (
                            <div key={s.id || idx} className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
                              <div className="flex items-center gap-3">
                                <div className={cn("w-2 h-10 rounded-full", idx % 2 === 0 ? "bg-cyan-500" : "bg-violet-500")} />
                                <div>
                                  <p className="text-xs font-bold text-slate-900 dark:text-white">{s.title}</p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {s.subject} {s.grade ? `• الصف ${s.grade}` : ''}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  navigate(`/session/${s.share_token || s.id}`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500 hover:text-white font-bold text-[11px] transition-colors cursor-pointer"
                              >
                                {s.status === 'live' ? 'دخول البث 🔴' : 'بدء الحصة'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSwitchView('classes')}
                      className="mt-4 text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center justify-end gap-1 cursor-pointer"
                    >
                      <span>عرض كامل جدول الفصول</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>

                  {/* العمود الأيسر: الاختبارات النشطة والمسودات الجاهزة */}
                  <div className="rounded-2xl p-4 md:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-cyan-500" />
                          <span>الاختبارات الجاهزة والمسودات</span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => setIsQuizModalOpen(true)}
                          className="text-[11px] text-cyan-500 font-bold hover:underline cursor-pointer"
                        >
                          + اختبار جديد
                        </button>
                      </div>

                      {quizzes.length === 0 ? (
                        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 text-center space-y-2.5">
                          <div className="w-10 h-10 mx-auto rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center">
                            <Sparkles className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">لا توجد اختبارات منشأة بعد</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              أنشئ أول نموذج امتحاني مؤتمت ومتوافق مع المعايير الوزارية والطباعة A4.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsQuizModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all cursor-pointer shadow-sm shadow-cyan-600/20"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>إنشاء اختبار الآن</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {quizzes.slice(0, 3).map((q) => (
                            <div key={q.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                              <div>
                                <span className={cn(
                                  "text-[10px] font-bold px-2 py-0.5 rounded-md",
                                  q.is_public ? "bg-emerald-500/15 text-emerald-500" : "bg-amber-500/15 text-amber-500"
                                )}>
                                  {q.is_public ? 'منشور للطلاب' : 'مسودة'}
                                </span>
                                <h4 className="font-bold text-xs text-slate-900 dark:text-white mt-1">{q.title}</h4>
                                <p className="text-[10px] text-slate-500">{q.questions?.length || 15} سؤالاً • {q.time_limit_minutes || 30} دقيقة</p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(`${window.location.origin}/quiz/${q.id}`);
                                    showToast('تم نسخ رابط الاختبار للطلاب 📋');
                                  }}
                                  className="px-2.5 py-1 text-xs bg-cyan-600 text-white font-bold rounded-lg hover:bg-cyan-500 cursor-pointer"
                                >
                                  مشاركة
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedPrintQuiz(q)}
                                  className="px-2.5 py-1 text-xs bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 flex items-center gap-1 cursor-pointer"
                                  title="معاينة وطباعة A4"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>طباعة</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSwitchView('exams')}
                      className="mt-4 text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center justify-end gap-1 cursor-pointer"
                    >
                      <span>الانتقال لبنك الأسئلة الكامل</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* ================= 2. قسم: المقررات ================= */}
            {activeView === 'courses' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">المقررات والمناهج المسندة</h3>
                    <p className="text-xs text-slate-500">مقررات المنهج اليمني المعتمدة وفق تخصصك</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddCourseModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>مقرر جديد</span>
                  </button>
                </div>

                {/* شبكة المقررات (2-3 أعمدة على الحاسوب / عمود على الهاتف) */}
                {teacherAssignedCourses.length === 0 ? (
                  <div className="p-8 md:p-12 rounded-3xl bg-slate-50 dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shadow-inner">
                      <BookOpen className="w-8 h-8" />
                    </div>
                    <div className="space-y-1.5 max-w-md mx-auto">
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">أهلاً بك يا أستاذ! لم تقم بإسناد مقررات بعد</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        اختر مقرراتك التعليمية المعتمدة وفق تخصصك التدريسي في المنهج اليمني للبدء بتحضير الدروس، وتوليد الاختبارات، وبث الحصص التفاعلية بضغطة زر.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAddCourseModalOpen(true)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-lg shadow-cyan-600/25 transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>اختيار وإسناد مقرر دراسي الآن</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {teacherAssignedCourses.map((c) => (
                      <div
                        key={c.subject_code}
                        className="p-4 md:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm hover:border-cyan-500/40 hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[11px] font-bold">
                              المنهج اليمني المعتمد
                            </span>
                            <span className="text-xs text-slate-400 font-bold">
                              {c.grade ? `الصف ${c.grade}` : 'عام'}
                            </span>
                          </div>
                          <h4 className="font-bold text-slate-900 dark:text-white text-sm line-clamp-1">{c.title}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            مادة {c.subject || 'المنهج'} • وحدات ودروس تفاعلية مكتملة
                          </p>
                          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-gradient-to-r from-cyan-500 to-blue-500 h-1.5 rounded-full w-2/3" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs font-bold">
                          <button
                            type="button"
                            onClick={() => {
                              setNewPlanCourse(c.subject_code);
                              setOpenCreatePlan(true);
                              handleSwitchView('preparation');
                            }}
                            className="text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                          >
                            تحضير درس
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNewQuizCourse(c.subject_code);
                              setOpenCreateQuiz(true);
                              handleSwitchView('exams');
                            }}
                            className="text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                          >
                            إنشاء اختبار
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNewSessionCourseSlug(c.subject_code);
                              setIsSessionModalOpen(true);
                            }}
                            className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            بدء حصة
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ================= 3. قسم: التحضير ================= */}
            {activeView === 'preparation' && (
              <section className="space-y-4">
                <LessonPlannerTab
                  teacherId={teacherProfile.id}
                  plans={plans}
                  onRefresh={loadAllTeacherData}
                  isCreateOpenInitial={openCreatePlan}
                  teacherProfile={teacherProfile}
                  initialCourseSlug={newPlanCourse}
                  onCloseCreate={() => setOpenCreatePlan(false)}
                />
              </section>
            )}

            {/* ================= 4. قسم: الاختبارات ================= */}
            {activeView === 'exams' && (
              <section className="space-y-4">
                <QuizExamStudioTab
                  teacherId={teacherProfile.id}
                  quizzes={quizzes}
                  onRefresh={loadAllTeacherData}
                  isCreateOpenInitial={openCreateQuiz}
                  profile={teacherProfile}
                  initialCourseSlug={newQuizCourse}
                  onCloseCreate={() => setOpenCreateQuiz(false)}
                />
              </section>
            )}

            {/* ================= 5. قسم: فصولي ================= */}
            {activeView === 'classes' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">فصولي والشعب الدراسية</h3>
                  <span className="text-xs text-cyan-600 dark:text-cyan-400 font-bold">3 فصول نشطة</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 md:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-cyan-500/15 text-cyan-500 flex items-center justify-center font-bold text-sm">11-أ</div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">الصف الحادي عشر - الشعبة (أ)</h4>
                        <p className="text-xs text-slate-500">22 طالباً مسجلاً • مادة الفيزياء</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => showToast('تم نسخ رابط دعوة الفصل بنجاح 📋')}
                        className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 rounded-lg text-cyan-500 font-bold hover:bg-cyan-500 hover:text-white transition-all cursor-pointer"
                      >
                        دعوة
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSessionModalOpen(true)}
                        className="px-3 py-1.5 text-xs bg-emerald-500 text-white rounded-lg font-bold hover:bg-emerald-400 transition-all cursor-pointer"
                      >
                        بدء حصة
                      </button>
                    </div>
                  </div>

                  <div className="p-4 md:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-violet-500/15 text-violet-500 flex items-center justify-center font-bold text-sm">12-ع</div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">الصف الثاني عشر - علمي</h4>
                        <p className="text-xs text-slate-500">16 طالباً مسجلاً • مادة الرياضيات</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => showToast('تم نسخ رابط دعوة الفصل بنجاح 📋')}
                        className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 rounded-lg text-violet-500 font-bold hover:bg-violet-500 hover:text-white transition-all cursor-pointer"
                      >
                        دعوة
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSessionModalOpen(true)}
                        className="px-3 py-1.5 text-xs bg-emerald-500 text-white rounded-lg font-bold hover:bg-emerald-400 transition-all cursor-pointer"
                      >
                        بدء حصة
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* ================= 6. قسم: طلابي (جدول تفصيلي على الحاسوب / بطاقات على الهاتف) ================= */}
            {activeView === 'students' && (
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">قائمة الطلاب المتابعين (38 طالب)</h3>
                    <p className="text-xs text-slate-500">سجل الحضور وإتقان الدرجات والتقييمات</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 sm:w-60">
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={studentSearchQuery}
                        onChange={(e) => setStudentSearchQuery(e.target.value)}
                        placeholder="بحث باسم الطالب أو الشعبة..."
                        className="w-full pr-9 pl-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium outline-none focus:ring-2 focus:ring-cyan-500 text-slate-900 dark:text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => showToast('تم تصدير كشف الدرجات بنجاح 📄')}
                      className="px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md shadow-cyan-600/20 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تصدير الكشف</span>
                    </button>
                  </div>
                </div>

                {/* كروت الهاتف (md:hidden) */}
                <div className="md:hidden space-y-2">
                  {filteredStudents.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">لا توجد نتائج مطابقة لبحثك</div>
                  ) : (
                    filteredStudents.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={cn("w-9 h-9 rounded-full bg-gradient-to-tr text-white font-bold text-xs flex items-center justify-center", s.color)}>{s.avatar}</div>
                          <div>
                            <p className="text-xs font-bold text-slate-900 dark:text-white">{s.name}</p>
                            <p className="text-[11px] text-slate-500">{s.class} • نسبة الحضور {s.attendance}</p>
                          </div>
                        </div>
                        <span className="text-xs text-emerald-500 font-bold">{s.gradeLabel}</span>
                      </div>
                    ))
                  )}
                </div>

                {/* جدول الحاسوب الكامل (hidden md:block) */}
                <div className="hidden md:block rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold">
                      <tr>
                        <th className="p-3.5">اسم الطالب</th>
                        <th className="p-3.5">الشعبة والصف</th>
                        <th className="p-3.5">نسبة الحضور</th>
                        <th className="p-3.5">التقدير العام</th>
                        <th className="p-3.5 text-center">الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-slate-400">لا توجد نتائج مطابقة للبحث</td>
                        </tr>
                      ) : (
                        filteredStudents.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="p-3.5 flex items-center gap-2.5">
                              <div className={cn("w-8 h-8 rounded-full bg-gradient-to-tr text-white font-bold text-xs flex items-center justify-center", s.color)}>{s.avatar}</div>
                              <span className="font-bold text-slate-900 dark:text-white">{s.name}</span>
                            </td>
                            <td className="p-3.5 text-slate-600 dark:text-slate-300">{s.class}</td>
                            <td className="p-3.5 text-emerald-500 font-bold">{s.attendance} (منتظم)</td>
                            <td className="p-3.5"><span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 font-bold">{s.gradeLabel}</span></td>
                            <td className="p-3.5 text-center">
                              <button onClick={() => showToast(`عرض ملف الطالب ${s.name}`)} className="text-cyan-500 hover:underline font-bold cursor-pointer">الملف</button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ================= 7. قسم: الملف التعريفي ================= */}
            {activeView === 'profile' && (
              <section className="space-y-4">
                <div className="p-5 md:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white font-black text-2xl flex items-center justify-center">
                      {teacherProfile.full_name?.charAt(0) || 'H'}
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-slate-900 dark:text-white">{teacherProfile.full_name}</h3>
                      <p className="text-xs text-slate-500">تخصص: {teacherProfile.specialization || 'الفيزياء والرياضيات'}</p>
                      <p className="text-xs text-teal-600 dark:text-teal-400 font-bold mt-0.5">{teacherProfile.school_name || 'مدارس الرواد النموذجية'}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {teacherProfile.bio || 'معلم معتمد في تدريس مناهج الفيزياء والرياضيات للمرحلة الثانوية بالجمهورية اليمنية، مهتم بالتعليم التفاعلي والمحاكاة الرقمية.'}
                  </div>

                  <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="text-slate-400">رابط الملف العام المعتمد:</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(window.location.origin + `/teacher/${teacherProfile.slug || 'hossam'}`);
                        showToast('تم نسخ رابط ملفك العام بنجاح 📋');
                      }}
                      className="font-bold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>نسخ الرابط التعريفي</span>
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </section>
            )}

          </main>
        </div>

        {/* ========================================================================= */}
        {/* 3. شريط التنقل السفلي للهواتف المحمولة فقط (Strictly Mobile - md:hidden)     */}
        {/* مخفي تماماً على أجهزة الحاسوب المكتبية لمنع التكرار البصري                    */}
        {/* ========================================================================= */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex justify-center bg-white/95 dark:bg-[#0a0f1d]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800/90 shadow-2xl py-2 px-2">
          <div className="w-full max-w-md flex items-center justify-around">

            {/* 1. المقررات (اليمين) */}
            <button
              type="button"
              onClick={() => handleSwitchView('courses')}
              className={cn(
                "group flex flex-col items-center justify-center relative w-16 py-1 transition-colors cursor-pointer",
                activeView === 'courses' ? "text-cyan-600 dark:text-cyan-400 font-bold" : "text-slate-500 dark:text-slate-400 hover:text-cyan-500"
              )}
            >
              <div className={cn(
                "relative flex items-center justify-center p-1.5 rounded-xl transition-all",
                activeView === 'courses' ? "bg-cyan-500/10 dark:bg-cyan-500/20 border border-cyan-500/30" : ""
              )}>
                {activeView === 'courses' && (
                  <span className="neon-pill absolute -top-1 w-6 h-1 bg-cyan-400 rounded-full shadow-[0_0_8px_#38bdf8]" />
                )}
                <BookOpen className="w-5 h-5" />
              </div>
              <span className="text-[10px] mt-1 font-medium">المقررات</span>
            </button>

            {/* 2. مجتمعي (يفتح خياري فصولي وطلابي) */}
            <div className="relative flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setIsCommunitySubMenuOpen(!isCommunitySubMenuOpen)}
                className={cn(
                  "group flex flex-col items-center justify-center relative w-16 py-1 transition-colors cursor-pointer",
                  activeView === 'classes' || activeView === 'students'
                    ? "text-cyan-600 dark:text-cyan-400 font-bold"
                    : "text-slate-500 dark:text-slate-400 hover:text-cyan-500"
                )}
              >
                <div className={cn(
                  "relative flex items-center justify-center p-1.5 rounded-xl transition-all",
                  activeView === 'classes' || activeView === 'students'
                    ? "bg-cyan-500/10 dark:bg-cyan-500/20 border border-cyan-500/30"
                    : ""
                )}>
                  {(activeView === 'classes' || activeView === 'students') && (
                    <span className="neon-pill absolute -top-1 w-6 h-1 bg-cyan-400 rounded-full shadow-[0_0_8px_#38bdf8]" />
                  )}
                  <Users className="w-5 h-5" />
                </div>
                <span className="text-[10px] mt-1 font-medium flex items-center gap-0.5">
                  <span>مجتمعي</span>
                  <ChevronUp className="w-2.5 h-2.5" />
                </span>
              </button>
            </div>

            {/* 3. الاختبارات (الوسط) */}
            <button
              type="button"
              onClick={() => handleSwitchView('exams')}
              className={cn(
                "group flex flex-col items-center justify-center relative w-16 py-1 transition-colors cursor-pointer",
                activeView === 'exams' ? "text-cyan-600 dark:text-cyan-400 font-bold" : "text-slate-500 dark:text-slate-400 hover:text-cyan-500"
              )}
            >
              <div className={cn(
                "relative flex items-center justify-center p-1.5 rounded-xl transition-all",
                activeView === 'exams' ? "bg-cyan-500/10 dark:bg-cyan-500/20 border border-cyan-500/30" : ""
              )}>
                {activeView === 'exams' && (
                  <span className="neon-pill absolute -top-1 w-6 h-1 bg-cyan-400 rounded-full shadow-[0_0_8px_#38bdf8]" />
                )}
                <Sparkles className="w-5 h-5" />
              </div>
              <span className="text-[10px] mt-1 font-medium">الاختبارات</span>
            </button>

            {/* 4. التحضير */}
            <button
              type="button"
              onClick={() => handleSwitchView('preparation')}
              className={cn(
                "group flex flex-col items-center justify-center relative w-16 py-1 transition-colors cursor-pointer",
                activeView === 'preparation' ? "text-cyan-600 dark:text-cyan-400 font-bold" : "text-slate-500 dark:text-slate-400 hover:text-cyan-500"
              )}
            >
              <div className={cn(
                "relative flex items-center justify-center p-1.5 rounded-xl transition-all",
                activeView === 'preparation' ? "bg-cyan-500/10 dark:bg-cyan-500/20 border border-cyan-500/30" : ""
              )}>
                {activeView === 'preparation' && (
                  <span className="neon-pill absolute -top-1 w-6 h-1 bg-cyan-400 rounded-full shadow-[0_0_8px_#38bdf8]" />
                )}
                <FileCheck2 className="w-5 h-5" />
              </div>
              <span className="text-[10px] mt-1 font-medium">التحضير</span>
            </button>

            {/* 5. لوحة المعلم (أقصى اليسار) */}
            <button
              type="button"
              onClick={() => handleSwitchView('dashboard')}
              className={cn(
                "group flex flex-col items-center justify-center relative w-16 py-1 transition-colors cursor-pointer",
                activeView === 'dashboard' ? "text-cyan-600 dark:text-cyan-400 font-bold" : "text-slate-500 dark:text-slate-400 hover:text-cyan-500"
              )}
            >
              <div className={cn(
                "relative flex items-center justify-center p-1.5 rounded-xl transition-all",
                activeView === 'dashboard' ? "bg-cyan-500/10 dark:bg-cyan-500/20 border border-cyan-500/30" : ""
              )}>
                {activeView === 'dashboard' && (
                  <span className="neon-pill absolute -top-1 w-6 h-1 bg-cyan-400 rounded-full shadow-[0_0_8px_#38bdf8]" />
                )}
                <ClipboardCheck className="w-5 h-5 text-cyan-500" />
              </div>
              <span className="text-[10px] mt-1 font-bold">لوحة المعلم</span>
            </button>

          </div>
        </nav>

        {/* ==================== القائمة الجانبية المنسدلة للهواتف المحمولة ==================== */}
        <AnimatePresence>
          {isMobileSidebarOpen && (
            <div className="fixed inset-0 z-50 md:hidden" onClick={() => setIsMobileSidebarOpen(false)}>
              <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" />
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                onClick={(e) => e.stopPropagation()}
                className="fixed top-0 bottom-0 right-0 w-72 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-5 z-50 flex flex-col justify-between shadow-2xl"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <img src="/logo.svg" alt="Logo" className="w-8 h-8 object-contain" />
                      <div>
                        <h3 className="text-xs font-black text-slate-900 dark:text-white">المدرسة الرقمية الذكية</h3>
                        <p className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold">بوابة المعلم المعتمد 🇾🇪</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsMobileSidebarOpen(false)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* شارة المدرسة وتبديل المدرسة في القائمة الجانبية للهاتف */}
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <School className="w-4 h-4 text-cyan-500 shrink-0" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                          {activeTenant?.name || teacherProfile.school_name || 'ثانوية المتفوقين'}
                        </span>
                      </div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-[#000080] text-white shrink-0">
                        معلم معتمد
                      </span>
                    </div>

                    {memberships && memberships.length > 1 && (
                      <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-400">التبديل إلى مدرسة أخرى:</span>
                        {memberships.filter(m => m.tenant_id !== activeTenant?.id).map(m => (
                          <button
                            key={m.tenant_id}
                            type="button"
                            onClick={() => {
                              setActiveTenant(m.tenants);
                              showToast(`تم التبديل إلى: ${m.tenants.name}`);
                            }}
                            className="text-right text-[11px] font-bold text-cyan-600 dark:text-cyan-400 hover:underline py-1 flex items-center justify-between cursor-pointer"
                          >
                            <span className="truncate">{m.tenants.name}</span>
                            <span className="text-[9px] text-slate-400">تبديل ←</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <nav className="space-y-1">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            handleSwitchView(item.id);
                            setIsMobileSidebarOpen(false);
                          }}
                          className={cn(
                            "flex items-center justify-between w-full p-3 rounded-xl font-bold transition-all duration-200 relative overflow-hidden cursor-pointer",
                            isActive
                              ? "bg-gradient-to-r from-sky-500/15 to-indigo-500/15 text-sky-600 dark:text-sky-400 border-r-4 border-sky-500 shadow-md shadow-sky-500/5"
                              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon className={cn("w-5 h-5 shrink-0 transition-transform duration-200", isActive ? "scale-110 text-sky-600 dark:text-sky-400" : "text-slate-400")} />
                            <span className="text-sm truncate">{item.label}</span>
                          </div>
                          {item.badge !== null && item.badge > 0 && (
                            <span className={cn(
                              "text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0",
                              isActive
                                ? "bg-sky-500/20 text-sky-600 dark:text-sky-400 border border-sky-500/30"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700"
                            )}>
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileSidebarOpen(false);
                      navigate('/settings');
                    }}
                    className="flex items-center gap-3 w-full p-3 rounded-xl font-bold text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-all duration-200 cursor-pointer"
                  >
                    <Settings className="w-5 h-5 shrink-0 text-slate-400" />
                    <span className="truncate">الإعدادات العامة</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSignOutUser}
                    className="flex items-center gap-3 w-full p-3 rounded-xl font-bold text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all duration-200 cursor-pointer"
                  >
                    <LogOut className="w-5 h-5 shrink-0 text-rose-500 dark:text-rose-400" />
                    <span className="truncate">تسجيل الخروج</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ==================== 4. نافذة مجتمعي المنبثقة للهواتف ==================== */}
        <AnimatePresence>
          {isCommunitySubMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="md:hidden fixed bottom-20 z-50 transition-all duration-200"
              style={{ right: 'max(1rem, calc((100vw - 448px)/2 + 4rem))' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-2 shadow-2xl border border-slate-200 dark:border-slate-800 w-44 space-y-1">
                <button
                  type="button"
                  onClick={() => handleSwitchView('classes')}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-right font-medium text-xs transition-all cursor-pointer",
                    activeView === 'classes'
                      ? "bg-cyan-50 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 font-bold"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                >
                  <School className="w-4 h-4 text-cyan-500" />
                  <span>فصولي الدراسية</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchView('students')}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-right font-medium text-xs transition-all cursor-pointer",
                    activeView === 'students'
                      ? "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                >
                  <Users className="w-4 h-4 text-emerald-500" />
                  <span>طلابي والمتابعون</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ==================== 5. صندوق الإشعارات المنبثقة Toast ==================== */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.95 }}
              className="fixed top-5 left-1/2 -translate-x-1/2 bg-slate-900/95 text-white dark:bg-white dark:text-slate-900 px-4 py-2.5 rounded-2xl shadow-2xl text-xs font-bold backdrop-blur-md z-50 border border-cyan-500/30 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ==================== 6. النوافذ التفاعلية (Modals) ==================== */}
        {/* نافذة تحضير درس جديد */}
        <AnimatePresence>
          {isPlanModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsPlanModalOpen(false)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-right space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileEdit className="w-5 h-5 text-violet-500" />
                    <span>تحضير درس جديد</span>
                  </h3>
                  <button onClick={() => setIsPlanModalOpen(false)} className="p-1 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleCreatePlan} className="space-y-3.5 text-xs">
                  <CurriculumCoursePicker
                    courses={courses}
                    selectedCourseSlug={newPlanCourse}
                    onSelectCourse={(slug) => setNewPlanCourse(slug)}
                    teacherProfile={teacherProfile}
                    label="المقرر الدراسي المنهاجي:"
                    required
                  />

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">عنوان الدرس *</label>
                    <input
                      type="text"
                      value={newPlanTitle}
                      onChange={(e) => setNewPlanTitle(e.target.value)}
                      placeholder="مثال: قوانين الحركة والجاذبية العامة"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-violet-500"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">الوحدة الدراسية</label>
                    <input
                      type="text"
                      value={newPlanUnit}
                      onChange={(e) => setNewPlanUnit(e.target.value)}
                      placeholder="مثال: الوحدة الثانية - الميكانيكا الكلاسيكية"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs transition-all cursor-pointer shadow-lg shadow-violet-600/30"
                    >
                      حفظ واعتماد الخطة
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPlanModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* نافذة توليد اختبار ذكي */}
        <AnimatePresence>
          {isQuizModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsQuizModalOpen(false)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-right space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-cyan-500" />
                    <span>توليد اختبار ذكي</span>
                  </h3>
                  <button onClick={() => setIsQuizModalOpen(false)} className="p-1 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleCreateQuiz} className="space-y-3.5 text-xs">
                  <CurriculumCoursePicker
                    courses={courses}
                    selectedCourseSlug={newQuizCourse}
                    onSelectCourse={(slug) => setNewQuizCourse(slug)}
                    teacherProfile={teacherProfile}
                    label="المقرر الدراسي المنهاجي:"
                    required
                  />

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">عنوان الاختبار *</label>
                    <input
                      type="text"
                      value={newQuizTitle}
                      onChange={(e) => setNewQuizTitle(e.target.value)}
                      placeholder="مثال: الاختبار النصفي لمادة الفيزياء"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-cyan-500"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700 dark:text-slate-300">عدد الأسئلة</label>
                      <select
                        value={newQuizQuestionsCount}
                        onChange={(e) => setNewQuizQuestionsCount(Number(e.target.value))}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-bold cursor-pointer"
                      >
                        <option value={10}>10 أسئلة موضوعية</option>
                        <option value={15}>15 سؤالاً موضوعياً</option>
                        <option value={20}>20 سؤالاً (شامل)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700 dark:text-slate-300">مدة الاختبار</label>
                      <select
                        value={newQuizDuration}
                        onChange={(e) => setNewQuizDuration(Number(e.target.value))}
                        className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-bold cursor-pointer"
                      >
                        <option value={20}>20 دقيقة</option>
                        <option value={30}>30 دقيقة</option>
                        <option value={45}>45 دقيقة</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all cursor-pointer shadow-lg shadow-cyan-600/30"
                    >
                      إنشاء ونشر الاختبار
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsQuizModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* نافذة بدء حصة تفاعلية مباشرة */}
        <AnimatePresence>
          {isSessionModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsSessionModalOpen(false)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-right space-y-4 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Video className="w-5 h-5 text-emerald-500" />
                    <span>إعداد وبدء حصة تفاعلية مباشرة</span>
                  </h3>
                  <button onClick={() => setIsSessionModalOpen(false)} className="p-1 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  {/* عنوان الحصة */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      عنوان الحصة (اختياري)
                    </label>
                    <input
                      type="text"
                      value={newSessionTitle}
                      onChange={(e) => setNewSessionTitle(e.target.value)}
                      placeholder="مثال: مراجعة قوانين نيوتن والجاذبية الأرضية"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {/* اختيار المقرر الدراسي */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      المقرر والصف الدراسي 🇾🇪
                    </label>
                    <select
                      value={newSessionCourseSlug || (teacherAssignedCourses[0] ? (teacherAssignedCourses[0].id || teacherAssignedCourses[0].subject_code || teacherAssignedCourses[0].filename) : '')}
                      onChange={(e) => setNewSessionCourseSlug(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      {(teacherAssignedCourses.length > 0 ? teacherAssignedCourses : courses).map((c, i) => {
                        const key = c.id || c.subject_code || c.filename || `course-${i}`;
                        return (
                          <option key={key} value={key}>
                            {c.title} {c.grade ? `(الصف ${c.grade})` : ''} - {c.subject || 'المنهج اليمني'}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* نوع النشاط التفاعلي */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      نمط الحصة والأنشطة المرافقة
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'study_party', label: 'حفلة مذاكرة وبث', desc: 'مشاركة الشاشة والأنشطة المتزامنة', icon: Sparkles, color: 'text-cyan-500' },
                        { id: 'openmaic_interactive', label: 'مختبر محاكاة PhET', desc: 'تجارب تفاعلية في العلوم والرياضيات', icon: FlaskConical, color: 'text-emerald-500' },
                        { id: 'voice_room', label: 'غرفة صوتية خفيفة', desc: 'نقاشات صوتية موفرة للبيانات', icon: Mic, color: 'text-amber-500' },
                        { id: 'exam_review', label: 'مراجعة وتحدي وزاري', desc: 'حل أسئلة مؤتمتة وتنافس حي', icon: Award, color: 'text-purple-500' }
                      ].map((type) => {
                        const Icon = type.icon;
                        const isSelected = newSessionType === type.id;
                        return (
                          <button
                            key={type.id}
                            type="button"
                            onClick={() => setNewSessionType(type.id as any)}
                            className={cn(
                              "p-2.5 rounded-xl border text-right transition-all flex flex-col justify-between cursor-pointer",
                              isSelected
                                ? "bg-emerald-500/10 border-emerald-500/60 dark:bg-emerald-950/30"
                                : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/60 hover:border-slate-300 dark:hover:border-slate-600"
                            )}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-bold text-[11px] text-slate-900 dark:text-white">{type.label}</span>
                              <Icon className={cn("w-4 h-4", type.color)} />
                            </div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">{type.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* تحسين استهلاك الإنترنت (اليمن) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">تحسين جودة الاتصال واستهلاك البيانات</span>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">مخصص لشبكات اليمن 🇾🇪</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewSessionNetwork('3g_saver')}
                        className={cn(
                          "p-2 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2",
                          newSessionNetwork === '3g_saver'
                            ? "bg-emerald-500/10 border-emerald-500/60 text-emerald-600 dark:text-emerald-400 font-bold"
                            : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-400"
                        )}
                      >
                        <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-[11px]">توفير فائق (3G/2G)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewSessionNetwork('wifi_standard')}
                        className={cn(
                          "p-2 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2",
                          newSessionNetwork === 'wifi_standard'
                            ? "bg-cyan-500/10 border-cyan-500/60 text-cyan-600 dark:text-cyan-400 font-bold"
                            : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-400"
                        )}
                      >
                        <Wifi className="w-3.5 h-3.5 text-cyan-500" />
                        <span className="text-[11px]">وضع قياسي (Wi-Fi)</span>
                      </button>
                    </div>
                  </div>

                  {/* أزرار الإطلاق والجدولة */}
                  <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
                    <button
                      type="button"
                      disabled={isLaunchingSession}
                      onClick={() => handleLaunchSession('live')}
                      className="w-full sm:flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/30 transition-all disabled:opacity-50"
                    >
                      {isLaunchingSession ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>جاري تهيئة الغرفة...</span>
                        </>
                      ) : (
                        <>
                          <Radio className="w-4 h-4 animate-pulse" />
                          <span>إطلاق ودخول الغرفة الآن 🚀</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isLaunchingSession}
                      onClick={() => handleLaunchSession('schedule')}
                      className="w-full sm:w-auto px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors"
                    >
                      جدولة في الجدول اليومي 📅
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* نافذة إضافة مقرر جديد */}
        <AnimatePresence>
          {isAddCourseModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsAddCourseModalOpen(false)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-right space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-cyan-500" />
                    <span>إضافة مقرر إلى مقرراتي المسندة</span>
                  </h3>
                  <button onClick={() => setIsAddCourseModalOpen(false)} className="p-1 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleAddCourse} className="space-y-3.5 text-xs">
                  <CurriculumCoursePicker
                    courses={courses}
                    selectedCourseSlug={newCourseSlug}
                    onSelectCourse={(slug) => setNewCourseSlug(slug)}
                    teacherProfile={teacherProfile}
                    label="المقرر الدراسي المنهاجي:"
                    required
                  />

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all cursor-pointer shadow-lg shadow-cyan-600/30"
                    >
                      تأكيد الإسناد
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddCourseModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* نافذة تفاصيل بريميوم */}
        <AnimatePresence>
          {isPremiumModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsPremiumModalOpen(false)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-right space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
                    <Gem className="w-5 h-5" />
                  </div>
                  <button onClick={() => setIsPremiumModalOpen(false)} className="p-1 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">عضوية المعلم المعتمد الممتازة 🇾🇪</h3>
                  <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">باقة بريميوم نشطة للموسم الدراسي 2026 / 2027</p>
                </div>

                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>وصول غير محدود لبنك الأسئلة والاختبارات الوزارية الرسمية</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>توليد وتصدير خطط الدروس اليومية والأسبوعية بالذكاء الاصطناعي</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>استضافة حصص تفاعلية مباشرة مع محاكاة PhET</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPremiumModalOpen(false)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs transition-all cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  حسناً، متابعة العمل
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* نافذة معاينة وطباعة ورقة الاختبار الرسمي A4 */}
        <AnimatePresence>
          {selectedPrintQuiz && (
            <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setSelectedPrintQuiz(null)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-right space-y-4 max-h-[90vh] flex flex-col"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-500">
                      <Printer className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">معاينة ورقة الاختبار الرسمي A4 🇾🇪</h3>
                      <p className="text-xs text-slate-500">متوافقة مع معايير الأتمتة الوزارية لوزارة التربية والتعليم</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedPrintQuiz(null)} className="p-1 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200">
                  <div className="border border-slate-300 dark:border-slate-700 p-4 rounded-xl bg-white dark:bg-[#0c1222] space-y-3">
                    <div className="text-center border-b border-slate-200 dark:border-slate-700 pb-2">
                      <p className="text-[11px] font-bold text-slate-500">الجمهورية اليمنية - وزارة التربية والتعليم</p>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white mt-0.5">{selectedPrintQuiz.title}</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        المادة: {selectedPrintQuiz.subject || 'المنهاج الوزاري'} • الصف: {selectedPrintQuiz.grade || 'الثانوي'} • الزمن: {selectedPrintQuiz.time_limit_minutes || 30} دقيقة
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="font-bold text-slate-700 dark:text-slate-300">الأسئلة والبنود الامتحانية ({selectedPrintQuiz.questions?.length || 0} سؤال):</p>
                      {(!selectedPrintQuiz.questions || selectedPrintQuiz.questions.length === 0) ? (
                        <p className="text-slate-400 text-center py-4">سيتم سحب الأسئلة تلقائياً وتنسيقها على ورقة A4 الرسمية متضمنة جدول التوقيعات والدرجات.</p>
                      ) : (
                        <div className="space-y-2">
                          {selectedPrintQuiz.questions.slice(0, 5).map((q, qIdx) => (
                            <div key={qIdx} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                              <p className="font-bold">({qIdx + 1}) {q.question_text}</p>
                              <div className="grid grid-cols-2 gap-1.5 mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                                {q.options?.map((opt, oIdx) => (
                                  <span key={oIdx}>• {opt}</span>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      window.print();
                    }}
                    className="flex-1 py-3 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-600/30 transition-all"
                  >
                    <Printer className="w-4 h-4" />
                    <span>بدء طباعة ورقة A4 الآن</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPrintQuiz(null)}
                    className="px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
        <PrintableQuizPaper quiz={selectedPrintQuiz} />

        {/* نافذة معاينة وطباعة خطة الدرس الرسمية A4 */}
        <AnimatePresence>
          {selectedPrintPlan && (
            <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setSelectedPrintPlan(null)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-right space-y-4 max-h-[90vh] flex flex-col"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-500">
                      <Printer className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">معاينة دفتر التحضير اليومي النموذجي A4 🇾🇪</h3>
                      <p className="text-xs text-slate-500">معايير التوجيه التربوي والتقويم المعتمدة بوزارة التربية والتعليم</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedPrintPlan(null)} className="p-1 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200">
                  <div className="border border-slate-300 dark:border-slate-700 p-4 rounded-xl bg-white dark:bg-[#0c1222] space-y-3">
                    <div className="text-center border-b border-slate-200 dark:border-slate-700 pb-2">
                      <p className="text-[11px] font-bold text-slate-500">وزارة التربية والتعليم - التوجيه التربوي العام</p>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white mt-0.5">{selectedPrintPlan.title}</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        المادة: {selectedPrintPlan.subject} • الصف: {selectedPrintPlan.grade} • الزمن: {selectedPrintPlan.duration_minutes || 45} دقيقة
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <span className="font-bold text-violet-600 dark:text-violet-400">الأهداف السلوكية والتعليمية:</span>
                        <ul className="list-disc list-inside mt-1 text-[11px] space-y-0.5">
                          {(selectedPrintPlan.learning_objectives || ['أن يستوعب الطالب المفاهيم الأساسية للدرس', 'أن يطبق الطالب الاستنتاجات العلمية']).map((obj, oIdx) => (
                            <li key={oIdx}>{obj}</li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">استراتيجيات التدريس والوسائل:</span>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          {selectedPrintPlan.teaching_strategies?.join('، ') || 'الحوار والمناقشة، التعلم التعاوني، المحاكاة الرقمية'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      window.print();
                    }}
                    className="flex-1 py-3 rounded-2xl bg-violet-600 hover:bg-violet-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-violet-600/30 transition-all"
                  >
                    <Printer className="w-4 h-4" />
                    <span>بدء طباعة الخطة (A4) الآن</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPrintPlan(null)}
                    className="px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
        <PrintableLessonPlan plan={selectedPrintPlan} />

      </div>
    </div>
  );
};
