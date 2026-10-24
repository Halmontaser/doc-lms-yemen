import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import {
  LayoutDashboard,
  ShoppingBag,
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
  HelpCircle,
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
  TeacherBookingOrder,
  teacherService
} from '../services/teacherService';
import { loadCsvCache, getCsvCacheSync } from '../data/courses-cache';
import { CourseCard, CourseData } from './CourseCard';
import { isCourseInTerm } from '../pages/CourseListV2';
import { CurriculumCoursePicker } from './TeacherDashboard/CurriculumCoursePicker';
const PrintableQuizPaper = React.lazy(() => 
  import('./TeacherDashboard/PrintableQuizPaper').then(m => ({ default: m.PrintableQuizPaper }))
);
const PrintableLessonPlan = React.lazy(() => 
  import('./TeacherDashboard/PrintableLessonPlan').then(m => ({ default: m.PrintableLessonPlan }))
);
const QuizExamStudioTab = React.lazy(() => 
  import('./TeacherDashboard/QuizExamStudioTab').then(m => ({ default: m.QuizExamStudioTab }))
);
const LessonPlannerTab = React.lazy(() => 
  import('./TeacherDashboard/LessonPlannerTab').then(m => ({ default: m.LessonPlannerTab }))
);
const PublicTeacherProfile = React.lazy(() => 
  import('./TeacherDashboard/PublicTeacherProfile').then(m => ({ default: m.PublicTeacherProfile }))
);
const TeacherTutoringTab = React.lazy(() => 
  import('./TeacherDashboard/TeacherTutoringTab').then(m => ({ default: m.TeacherTutoringTab }))
);
import { cn } from '../lib/utils';
import { resolveUrl } from '../lib/r2';
import { Card, CardHeader, CardTitle, CardContent, Badge, Button, Input, WhatsAppIcon, Skeleton } from './ui';
import { filterCoursesByStageAndSpecialization, detectStageFromGrades, type StageTier, STAGE_TIERS } from '../utils/curriculumTaxonomy';

export type TeacherPortalView =
  | 'dashboard'
  | 'courses'
  | 'preparation'
  | 'exams'
  | 'classes'
  | 'students'
  | 'tutoring'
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
    if (rawTab === 'tutoring' || rawTab === 'bookings' || rawTab === 'store') return 'tutoring';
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
  const [pendingOrders, setPendingOrders] = useState<TeacherBookingOrder[]>([]);
  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null);

  // Modal states
  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState(false);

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

  // Profile Sub-View (Showcase vs My Account Settings)
  const [profileSubView, setProfileSubView] = useState<'promotion' | 'account'>('promotion');
  const [accountFullName, setAccountFullName] = useState('');
  const [accountPhone, setAccountPhone] = useState('');
  const [accountGovernorate, setAccountGovernorate] = useState('صنعاء');
  const [accountSchoolName, setAccountSchoolName] = useState('');
  const [accountSpecialization, setAccountSpecialization] = useState('');
  const [accountStageTier, setAccountStageTier] = useState<StageTier>('secondary');
  const [isSavingAccount, setIsSavingAccount] = useState(false);

  // Floating Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Dynamic friendly greeting based on local time
  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'صباح الخير أستاذنا ☀️';
    if (hour >= 12 && hour < 17) return 'طاب يومك أستاذنا 🌤️';
    return 'مساء الخير أستاذنا 🌙';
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

  // Interactive filtering for Teacher Courses tab (similar to CourseListV2)
  const [coursesSearch, setCoursesSearch] = useState('');
  const [coursesTermFilter, setCoursesTermFilter] = useState<'all' | '1' | '2'>('all');

  const filteredTeacherCourses = useMemo(() => {
    let list = teacherAssignedCourses;
    if (coursesTermFilter !== 'all') {
      list = list.filter(c => isCourseInTerm(c, coursesTermFilter));
    }
    if (coursesSearch.trim()) {
      const q = coursesSearch.trim().toLowerCase();
      list = list.filter(c =>
        (c.title || '').toLowerCase().includes(q) ||
        (c.subject || '').toLowerCase().includes(q) ||
        (c.subject_code || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [teacherAssignedCourses, coursesTermFilter, coursesSearch]);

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
      if (profileData) {
        setAccountFullName(profileData.full_name || authProfile?.full_name || '');
        setAccountPhone(profileData.whatsapp_number || authProfile?.whatsapp || authProfile?.phone || '');
        setAccountGovernorate(profileData.governorate || authProfile?.city || 'صنعاء');
        setAccountSchoolName(profileData.school_name || authProfile?.school_name || '');
        setAccountSpecialization(profileData.specialization || '');
        setAccountStageTier(profileData.stage_tier || 'secondary');
      }
      setTeacherProfile(profileData);
      setCourses(loadedCourses || getCsvCacheSync());

      const targetTeacherId = profileData.id || teacherId;
      const [qData, sData, pData, bookingOrders] = await Promise.all([
        teacherService.getQuizzes(teacherId),
        teacherService.getSessions(teacherId),
        teacherService.getLessonPlans(teacherId),
        teacherService.getTeacherBookingOrders(targetTeacherId, { status: 'pending' })
      ]);

      setQuizzes(qData || []);
      setSessions(sData || []);
      setPlans(pData || []);
      setPendingOrders(bookingOrders || []);
    } catch (err) {
      console.error('Teacher dashboard load error:', err);
      setLoadError('تعذّر تحميل بيانات المعلم. تحقق من اتصال الإنترنت.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllTeacherData();

    const currentTeacherId = teacherProfile?.id || user?.id || 'demo-teacher';
    const unsubscribe = teacherService.subscribeToBookingOrders({
      teacherId: currentTeacherId,
      onOrderCreated: (newOrder) => {
        setPendingOrders(prev => {
          const exists = prev.some(o => o.id === newOrder.id || o.order_code === newOrder.order_code);
          if (exists) return prev;
          return [newOrder, ...prev];
        });
        showToast(`⚡ طلب حجز جديد من الطالب ${newOrder.student_name}! (${newOrder.offering_title})`);
        try {
          const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbqWE1Jkhwn9r/xWY8L0N+pd///7aEX2F8');
          audio.volume = 0.35;
          audio.play().catch(() => {});
        } catch {}
      },
      onOrderUpdated: (updatedOrder) => {
        setPendingOrders(prev => {
          if (updatedOrder.status !== 'pending') {
            return prev.filter(o => o.id !== updatedOrder.id && o.order_code !== updatedOrder.order_code);
          }
          return prev.map(o => (o.id === updatedOrder.id || o.order_code === updatedOrder.order_code) ? updatedOrder : o);
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, [user, teacherProfile?.id]);

  const handleQuickConfirmBooking = async (order: TeacherBookingOrder) => {
    setConfirmingOrderId(order.id);
    try {
      const defaultMeetingLink = order.meeting_link || `/session/tutor-${order.id}`;
      const updated = await teacherService.updateBookingOrderStatus(order.id, 'confirmed', {
        meetingLink: defaultMeetingLink
      });
      setPendingOrders(prev => prev.filter(o => o.id !== order.id && o.order_code !== order.order_code));
      showToast(`تم تأكيد موعد الطالب ${order.student_name} بنجاح! تم إنشاء قاعة البث المباشر (${updated.order_code}) 🎉`);
    } catch (e) {
      console.warn('Quick confirm error:', e);
      showToast('تعذر تأكيد الحجز. يرجى المحاولة ثانية.');
    } finally {
      setConfirmingOrderId(null);
    }
  };

  const handleSaveAccountProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherProfile) return;
    setIsSavingAccount(true);
    try {
      const updated = await teacherService.updateTeacherProfile(teacherProfile.id, {
        full_name: accountFullName.trim(),
        whatsapp_number: accountPhone.trim(),
        governorate: accountGovernorate.trim(),
        school_name: accountSchoolName.trim(),
        specialization: accountSpecialization.trim(),
        stage_tier: accountStageTier
      });
      setTeacherProfile(updated);
      showToast('تم حفظ وتحديث بيانات الحساب والملف الشخصي بنجاح! 💾');
    } catch (err) {
      console.warn('Update account profile error:', err);
      showToast('حدث خطأ أثناء حفظ بيانات الحساب.');
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleQuickDeclineBooking = async (order: TeacherBookingOrder) => {
    setConfirmingOrderId(order.id);
    try {
      await teacherService.updateBookingOrderStatus(order.id, 'declined', {
        teacherNotes: 'نعتذر عن عدم إمكانية تلبية هذا الموعد لانشغال الجدول. يرجى اختيار موعد بديل.'
      });
      setPendingOrders(prev => prev.filter(o => o.id !== order.id && o.order_code !== order.order_code));
      showToast(`تم تسجيل الاعتذار عن طلب الحجز ${order.order_code}.`);
    } catch (e) {
      console.warn('Quick decline error:', e);
      showToast('تعذر تسجيل الاعتذار.');
    } finally {
      setConfirmingOrderId(null);
    }
  };

  const handleSwitchView = (view: TeacherPortalView) => {
    const tabParamMap: Record<TeacherPortalView, string> = {
      dashboard: 'overview',
      courses: 'courses',
      preparation: 'lesson-planner',
      exams: 'quiz-studio',
      classes: 'classes',
      students: 'students',
      tutoring: 'tutoring',
      profile: 'public-profile'
    };
    setSearchParams({ tab: tabParamMap[view] || view });
  };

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
      <div className="space-y-6 w-full" dir="rtl" aria-busy="true">
        {/* Hero skeleton mirrors the real dashboard header */}
        <div className="rounded-3xl bg-slate-900 p-5 md:p-7 space-y-4">
          <Skeleton variant="title" className="bg-white/10 w-1/3" />
          <Skeleton variant="text" className="bg-white/10 w-1/2" />
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 rounded-xl bg-white/10" />
            ))}
          </div>
        </div>
        {/* Stat cards skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <span className="sr-only">جاري تحميل بيئة عمل المعلم الذكية...</span>
      </div>
    );
  }

  if (loadError || !teacherProfile) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center text-slate-700 dark:text-slate-300 gap-3 px-6 text-center" dir="rtl">
        <span className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-500 dark:text-rose-300">
          <AlertCircle className="w-7 h-7" />
        </span>
        <p className="text-sm font-black text-slate-900 dark:text-white">تعذّر تحميل لوحة المعلم</p>
        <p className="text-xs font-bold text-slate-600 dark:text-slate-300 max-w-md leading-relaxed">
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


  return (
    <div className="space-y-6 w-full text-right font-sans" dir="rtl">
      {/* Main View Canvas (Tabs controlled exclusively by the sidebar) */}
      <div className="space-y-6">

            {/* ================= 1. قسم: لوحة المعلم ================= */}
            {activeView === 'dashboard' && (
              <section className="space-y-6">
                {/* كرت المعلم الرئيسي العريض */}
                <div className="relative overflow-hidden rounded-3xl p-5 md:p-7 bg-blue-900 text-white border border-blue-400/20">
                  <div className="absolute -top-12 -left-12 w-48 h-48 bg-cyan-400/20 rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />

                  <div className="relative z-10">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-cyan-200 text-xs font-semibold">
                          <span>{greetingText}</span>
                        </div>

                        <h2 className="text-xl md:text-3xl font-black tracking-wide text-white">
                          {teacherProfile.full_name || 'Hossam hammed'}
                        </h2>

                        <p className="text-xs text-cyan-100/80 font-medium">
                          مساعدك الرقمي الموثوق لتدريس المنهج اليمني
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/30 backdrop-blur-md border border-indigo-400/30 text-indigo-100">
                            <GraduationCap className="w-3.5 h-3.5 text-indigo-300" />
                            <span>{stageLabel}</span>
                          </span>
                        </div>

                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-500/20 border border-teal-300/30 text-teal-200 text-xs font-medium">
                          <Landmark className="w-4 h-4 text-teal-300" />
                          <span>{teacherProfile.school_name || 'مدارس الرواد النموذجية'}</span>
                        </div>

                        <p className="text-xs text-blue-100/90 leading-relaxed pt-1">
                          <span className="font-bold text-white">{teacherProfile.specialization || 'الفيزياء والرياضيات'}</span> • {teacherProfile.governorate || 'صنعاء'}
                        </p>
                      </div>

                      {/* صورة الحرف مع شارة التوثيق */}
                      <div className="relative shrink-0 self-start">
                        <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-blue-500 p-0.5">
                          <div className="w-full h-full bg-[#1e2e60] rounded-[14px] flex items-center justify-center font-black text-2xl md:text-3xl text-white">
                            {teacherProfile.full_name?.charAt(0) || 'H'}
                          </div>
                        </div>
                        <span className="absolute -bottom-1 -left-1 bg-emerald-500 text-white rounded-full p-1 border-2 border-blue-900 shadow">
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>

                    {/* أزرار الإجراءات السريعة — أيقونات فقط على الهاتف (مع تلميح) ونص كامل على الحاسوب */}
                    <div className="grid grid-cols-5 gap-2 pt-3 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setIsSessionModalOpen(true)}
                        title="حصة تفاعلية — بث فوري مع الطلاب"
                        aria-label="حصة تفاعلية"
                        className="flex flex-col items-center justify-center p-2.5 min-h-[52px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/30 transition-all active:scale-95 cursor-pointer text-center"
                      >
                        <div className="flex items-center gap-1.5">
                          <Video className="w-5 h-5 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">حصة تفاعلية</span>
                        </div>
                        <span className="hidden sm:block text-[10px] text-slate-950/90 font-bold mt-0.5">بث فوري مع الطلاب</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setNewPlanCourse('');
                          setOpenCreatePlan(true);
                          handleSwitchView('preparation');
                        }}
                        title="تحضير درس — خطة مطابقة للمنهج"
                        aria-label="تحضير درس"
                        className="flex flex-col items-center justify-center p-2.5 min-h-[52px] rounded-2xl bg-violet-600 hover:bg-violet-500 text-white font-black text-xs transition-all active:scale-95 cursor-pointer text-center"
                      >
                        <div className="flex items-center gap-1.5">
                          <FileEdit className="w-5 h-5 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">تحضير درس</span>
                        </div>
                        <span className="hidden sm:block text-[10px] text-violet-100 font-bold mt-0.5">خطة مطابقة للمنهج</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setNewQuizCourse('');
                          setOpenCreateQuiz(true);
                          handleSwitchView('exams');
                        }}
                        title="إنشاء اختبار — بنك الأسئلة الوزاري"
                        aria-label="إنشاء اختبار"
                        className="flex flex-col items-center justify-center p-2.5 min-h-[52px] rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs transition-all active:scale-95 cursor-pointer text-center"
                      >
                        <div className="flex items-center gap-1.5">
                          <PlusCircle className="w-5 h-5 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">إنشاء اختبار</span>
                        </div>
                        <span className="hidden sm:block text-[10px] text-sky-100 font-bold mt-0.5">بنك الأسئلة الوزاري</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSwitchView('tutoring')}
                        title="التدريس الخصوصي — الحجوزات والمتجر"
                        aria-label="التدريس الخصوصي"
                        className="relative flex flex-col items-center justify-center p-2.5 min-h-[52px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all active:scale-95 cursor-pointer text-center"
                      >
                        {pendingOrders.length > 0 && (
                          <span className="absolute -top-2 -left-2 bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-lg border-2 border-white animate-pulse">
                            {pendingOrders.length}
                          </span>
                        )}
                        <div className="flex items-center gap-1.5">
                          <ShoppingBag className="w-5 h-5 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">التدريس الخصوصي</span>
                        </div>
                        <span className="hidden sm:block text-[10px] text-slate-950/90 font-bold mt-0.5">الحجوزات والمتجر</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSwitchView('profile')}
                        title="الملف العام — صفحتك أمام الطلاب"
                        aria-label="الملف العام"
                        className="flex flex-col items-center justify-center p-2.5 min-h-[52px] rounded-2xl bg-white/20 hover:bg-white/30 border border-white/30 text-white font-black text-xs backdrop-blur-md transition-all active:scale-95 cursor-pointer text-center"
                      >
                        <div className="flex items-center gap-1.5">
                          <ExternalLink className="w-5 h-5 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">الملف العام</span>
                        </div>
                        <span className="hidden sm:block text-[10px] text-blue-50 font-bold mt-0.5">صفحتك أمام الطلاب</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* كروت الإحصائيات (مخفية على الهاتف — تُعرض على الحاسوب فقط) */}
                <div className="hidden lg:grid grid-cols-4 gap-3.5">
                  <Card
                    variant="interactive"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSwitchView('students')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSwitchView('students');
                      }
                    }}
                    className="p-4 flex items-center justify-between min-h-[76px] border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/90 group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0 border border-sky-500/20">
                        <Users className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 font-bold">الطلاب المتابعون</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <h3 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white">{teacherProfile.followers_count || 38}</h3>
                          <Badge variant="emerald" size="sm">طالب</Badge>
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-sky-500 transition-colors" />
                  </Card>

                  <Card
                    variant="interactive"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSwitchView('exams')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSwitchView('exams');
                      }
                    }}
                    className="p-4 flex items-center justify-between min-h-[76px] border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/90 group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0 border border-purple-500/20">
                        <FileCheck2 className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 font-bold">الاختبارات الجاهزة</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <h3 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white">{quizzes.length || 14}</h3>
                          <Badge variant="purple" size="sm">نموذج</Badge>
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-purple-500 transition-colors" />
                  </Card>

                  <Card
                    variant="interactive"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSwitchView('preparation')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSwitchView('preparation');
                      }
                    }}
                    className="p-4 flex items-center justify-between min-h-[76px] border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/90 group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0 border border-indigo-500/20">
                        <FileEdit className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 font-bold">خطط الدروس</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <h3 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white">{plans.length || 8}</h3>
                          <Badge variant="ocean" size="sm">خطة</Badge>
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-indigo-500 transition-colors" />
                  </Card>

                  <Card
                    variant="interactive"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSwitchView('classes')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSwitchView('classes');
                      }
                    }}
                    className="p-4 flex items-center justify-between min-h-[76px] border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/90 group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0 border border-emerald-500/20">
                        <School className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 font-bold">الشعب والفصول</p>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <h3 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white">3</h3>
                          <Badge variant="emerald" size="sm">شعب معتمدة</Badge>
                        </div>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-emerald-500 transition-colors" />
                  </Card>
                </div>

                {/* صندوق طلبات الحجز المعلقة اللحظي - Incoming Orders Inbox */}
                {pendingOrders.length > 0 && (
                  <div className="hidden lg:block p-4 md:p-5 rounded-3xl bg-amber-500/10 border-2 border-amber-500/30 dark:border-amber-500/20 space-y-3">
                    <div className="flex items-center justify-between pb-3 border-b border-amber-500/20">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black animate-bounce shadow-md shadow-amber-500/30">
                          <ShoppingBag className="w-4 h-4" />
                        </span>
                        <div>
                          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                            <span>صندوق طلبات الحجز المعلقة</span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px]">
                              {pendingOrders.length} طلب جديد
                            </span>
                          </h3>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            طلبات مواعيد دراسية مباشرة بانتظار موافقتك وتأكيد حجزها
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSwitchView('tutoring')}
                        className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>إدارة جميع الحجوزات</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {pendingOrders.map((order) => {
                        const rawPhone = (order.student_phone || '').replace(/[^\d]/g, '');
                        const waPhone = rawPhone.startsWith('967') ? rawPhone : `967${rawPhone.replace(/^0+/, '')}`;
                        return (
                          <div
                            key={order.id}
                            className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3 text-right"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                                    {order.student_name?.charAt(0) || 'ط'}
                                  </div>
                                  <div className="min-w-0">
                                    <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">
                                      {order.student_name}
                                    </h4>
                                    <p className="text-[10px] text-slate-500 font-mono" dir="ltr">
                                      {order.student_phone}
                                    </p>
                                  </div>
                                </div>
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                  {order.pricing_type === 'points' ? `${order.amount_points || 0} 💎 نقطة` : `${(order.amount_yer ?? 0).toLocaleString('ar-YE')} ر.ي`}
                                </span>
                              </div>

                              <p className="text-xs font-bold text-blue-600 dark:text-cyan-400">
                                {order.offering_title} • {order.subject} (الصف {order.grade || '12'})
                              </p>

                              <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                                  <span>{order.booking_date}</span>
                                </span>
                                <span className="flex items-center gap-1" dir="ltr">
                                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                                  <span>{order.booking_time} ({order.duration_minutes}د)</span>
                                </span>
                              </div>

                              {order.topic_description && (
                                <p className="text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-2 rounded-xl">
                                  <strong className="text-slate-800 dark:text-slate-200">الهدف: </strong>
                                  {order.topic_description}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                              <a
                                href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`السلام عليكم ${order.student_name}، بخصوص طلب حجز الجلسة (${order.offering_title}) عبر LMS Yemen...`)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 transition-all"
                              >
                                <WhatsAppIcon className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span>واتساب</span>
                              </a>

                              <div className="flex items-center gap-1.5">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  isLoading={confirmingOrderId === order.id}
                                  onClick={() => handleQuickConfirmBooking(order)}
                                  className="text-[11px] font-black h-8 px-3"
                                >
                                  <Check className="w-3 h-3 ml-1" />
                                  <span>تأكيد الموعد ✓</span>
                                </Button>

                                <Button
                                  variant="danger"
                                  size="sm"
                                  isLoading={confirmingOrderId === order.id}
                                  onClick={() => handleQuickDeclineBooking(order)}
                                  className="text-[11px] font-bold h-8 px-2.5"
                                >
                                  <X className="w-3 h-3 ml-1" />
                                  <span>اعتذار</span>
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* تقسيم ثنائي على الحاسوب (2-Column Split Panel on Desktop) — مخفي على الهاتف */}
                <div className="hidden lg:grid grid-cols-2 gap-5">
                  {/* العمود الأيمن: جدول الحصص اليومية المباشرة */}
                  <Card variant="default" className="p-4 md:p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-emerald-500" />
                          <span>جدول الحصص التفاعلية المباشرة</span>
                        </h3>
                        <span className="text-xs text-slate-600 dark:text-slate-300 font-bold">{todayFormattedArabic}</span>
                      </div>

                      {sessions.length === 0 ? (
                        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 text-center space-y-3">
                          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                            <Video className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="text-xs font-black text-slate-900 dark:text-white">لا توجد حصص تفاعلية مجدولة اليوم</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                              يمكنك بدء حصة تفاعلية مباشرة مع طلابك لمشاركة شاشة العرض والمحاكاة الآن.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsSessionModalOpen(true)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-all cursor-pointer shadow-md shadow-emerald-500/20 active:scale-95"
                          >
                            <Radio className="w-4 h-4" />
                            <span>بدء حصة تفاعلية الآن</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {sessions.slice(0, 3).map((s, idx) => (
                            <div key={s.id || idx} className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
                              <div className="flex items-center gap-3">
                                <div className={cn("w-2 h-10 rounded-full", idx % 2 === 0 ? "bg-sky-500" : "bg-violet-500")} />
                                <div>
                                  <p className="text-xs font-black text-slate-900 dark:text-white">{s.title}</p>
                                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                                    {s.subject} {s.grade ? `• الصف ${s.grade}` : ''}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  navigate(`/session/${s.share_token || s.id}`);
                                }}
                                className="px-3.5 py-2 min-h-[38px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-colors cursor-pointer shadow-sm"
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
                      className="mt-4 min-h-[40px] text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center justify-end gap-1 cursor-pointer"
                    >
                      <span>عرض كامل جدول الفصول</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </Card>

                  {/* العمود الأيسر: الاختبارات النشطة والمسودات الجاهزة */}
                  <Card variant="default" className="p-4 md:p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-sky-500" />
                          <span>الاختبارات الجاهزة والمسودات</span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => setIsQuizModalOpen(true)}
                          className="px-3 py-1.5 min-h-[38px] rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-xs font-bold transition-all cursor-pointer"
                        >
                          + اختبار جديد
                        </button>
                      </div>

                      {quizzes.length === 0 ? (
                        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 text-center space-y-3">
                          <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center border border-sky-500/20">
                            <Sparkles className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="text-xs font-black text-slate-900 dark:text-white">لا توجد اختبارات منشأة بعد</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                              أنشئ أول نموذج امتحاني مؤتمت ومتوافق مع المعايير الوزارية والطباعة A4.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsQuizModalOpen(true)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs transition-all cursor-pointer shadow-md shadow-sky-600/20 active:scale-95"
                          >
                            <Plus className="w-4 h-4" />
                            <span>إنشاء اختبار الآن</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {quizzes.slice(0, 3).map((q) => (
                            <div key={q.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                              <div>
                                <Badge variant={q.is_public ? "emerald" : "gold"} size="sm">
                                  {q.is_public ? 'منشور للطلاب' : 'مسودة'}
                                </Badge>
                                <h4 className="font-black text-xs text-slate-900 dark:text-white mt-1.5">{q.title}</h4>
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">{q.questions?.length || 15} سؤالاً • {q.time_limit_minutes || 30} دقيقة</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(`${window.location.origin}/quiz/${q.id}`);
                                    showToast('تم نسخ رابط الاختبار للطلاب 📋');
                                  }}
                                  className="px-3 py-1.5 min-h-[38px] text-xs bg-sky-600 hover:bg-sky-500 text-white font-black rounded-xl cursor-pointer shadow-sm transition-colors"
                                >
                                  مشاركة
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedPrintQuiz(q)}
                                  className="px-3 py-1.5 min-h-[38px] text-xs bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
                                  title="معاينة وطباعة A4"
                                >
                                  <Printer className="w-3.5 h-3.5" />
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
                      className="mt-4 min-h-[40px] text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center justify-end gap-1 cursor-pointer"
                    >
                      <span>الانتقال لبنك الأسئلة الكامل</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </Card>
                </div>
              </section>
            )}

            {/* ================= 2. قسم: المقررات ================= */}
            {activeView === 'courses' && (
              <section className="space-y-4">
                {/* Header & New Course Action (مخفي على الهاتف — المقررات ظاهرة مباشرة) */}
                <div className="hidden sm:flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                      <span>المقررات والمناهج الدراسية المسندة</span>
                      <span
                        className="inline-flex items-center justify-center cursor-help text-slate-400 dark:text-slate-500 hover:text-sky-500 dark:hover:text-sky-400"
                        title={`مقررات المنهج اليمني المعتمدة وفق تخصصك (${teacherProfile?.specialization || 'التدريس العام'}) • تصفح المحتوى، وحضّر الدروس، وأعد الاختبارات الوزارية`}
                        aria-label="مساعدة: مقررات المنهج اليمني المعتمدة وفق تخصصك"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </span>
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddCourseModalOpen(true)}
                    className="px-4 py-2.5 min-h-[44px] rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إسناد مقرر جديد</span>
                  </button>
                </div>

                {/* Mobile add-course button (desktop header hidden on phones) */}
                <button
                  type="button"
                  onClick={() => setIsAddCourseModalOpen(true)}
                  className="sm:hidden w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-sky-600/20 transition-all active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>إسناد مقرر جديد</span>
                </button>

                {/* Filter and Search Bar (مخفي على الهاتف — المقررات ظاهرة مباشرة) */}
                <div className="hidden sm:flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs">
                  {/* Search Input */}
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={coursesSearch}
                      onChange={(e) => setCoursesSearch(e.target.value)}
                      placeholder="ابحث باسم المقرر، المادة، أو الرمز..."
                      className="w-full pr-9 pl-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs font-medium outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all min-h-[38px]"
                    />
                    {coursesSearch && (
                      <button
                        type="button"
                        onClick={() => setCoursesSearch('')}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                        title="مسح البحث"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Term Toggles (matching CourseListV2) */}
                  <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 border border-slate-200 dark:border-slate-700/80">
                    <button
                      type="button"
                      onClick={() => setCoursesTermFilter('all')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        coursesTermFilter === 'all'
                          ? 'bg-sky-600 text-white shadow-xs font-black'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      الكل ({teacherAssignedCourses.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoursesTermFilter('1')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        coursesTermFilter === '1'
                          ? 'bg-emerald-600 text-white shadow-xs font-black'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      الفصل الأول 🟢
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoursesTermFilter('2')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        coursesTermFilter === '2'
                          ? 'bg-amber-600 text-white shadow-xs font-black'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      الفصل الثاني 🟡
                    </button>
                  </div>
                </div>

                {/* Courses Grid using CourseCard with slight amendment for teachers */}
                {filteredTeacherCourses.length === 0 ? (
                  <div className="p-8 md:p-12 rounded-3xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-4 shadow-sm">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-sky-500/10 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center shadow-inner border border-sky-500/20">
                      <BookOpen className="w-8 h-8" />
                    </div>
                    <div className="space-y-1.5 max-w-md mx-auto">
                      <h4 className="text-base font-black text-slate-900 dark:text-white">
                        {teacherAssignedCourses.length === 0 ? 'أهلاً بك يا أستاذ! لم تقم بإسناد مقررات بعد' : 'لا توجد مقررات تطابق خيارات التصفية أو البحث'}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                        {teacherAssignedCourses.length === 0 
                          ? 'اختر مقرراتك التعليمية المعتمدة وفق تخصصك التدريسي في المنهج اليمني للبدء بتحضير الدروس، وتوليد الاختبارات، وبث الحصص التفاعلية بضغطة زر.'
                          : 'جرب تغيير مصطلح البحث أو اختيار "الكل" لعرض جميع مقرراتك المسندة.'}
                      </p>
                    </div>
                    {teacherAssignedCourses.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => setIsAddCourseModalOpen(true)}
                        className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs shadow-lg shadow-sky-600/25 transition-all cursor-pointer active:scale-95"
                      >
                        <Plus className="w-4 h-4" />
                        <span>اختيار وإسناد مقرر دراسي الآن</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setCoursesSearch(''); setCoursesTermFilter('all'); }}
                        className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
                      >
                        <span>إعادة ضبط التصفية</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-5">
                    {filteredTeacherCourses.map((c) => (
                      <CourseCard
                        key={c.subject_code || c.id || c.filename}
                        course={c}
                        userRole="teacher"
                        onSelect={() => navigate(`/courses-v2/${c.subject_code || c.filename}`)}
                        teacherActions={{
                          onPlan: (course) => {
                            setNewPlanCourse(course.subject_code || course.filename);
                            setOpenCreatePlan(true);
                            handleSwitchView('preparation');
                          },
                          onQuiz: (course) => {
                            setNewQuizCourse(course.subject_code || course.filename);
                            setOpenCreateQuiz(true);
                            handleSwitchView('exams');
                          },
                          onSession: (course) => {
                            setNewSessionCourseSlug(course.subject_code || course.filename);
                            setIsSessionModalOpen(true);
                          }
                        }}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ================= 3. قسم: التحضير ================= */}
            {activeView === 'preparation' && (
              <section className="space-y-4">
                <React.Suspense fallback={
                  <div className="flex flex-col items-center justify-center p-12 text-slate-400">
                    <Loader2 className="w-8 h-8 text-sky-500 animate-spin mb-2" />
                    <p className="text-xs font-bold">جاري تحميل دفتر التحضير الإلكتروني...</p>
                  </div>
                }>
                  <LessonPlannerTab
                    teacherId={teacherProfile.id}
                    plans={plans}
                    onRefresh={loadAllTeacherData}
                    isCreateOpenInitial={openCreatePlan}
                    teacherProfile={teacherProfile}
                    initialCourseSlug={newPlanCourse}
                    onCloseCreate={() => setOpenCreatePlan(false)}
                  />
                </React.Suspense>
              </section>
            )}

            {/* ================= 4. قسم: الاختبارات ================= */}
            {activeView === 'exams' && (
              <section className="space-y-4">
                <React.Suspense fallback={
                  <div className="flex flex-col items-center justify-center p-12 text-slate-400">
                    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mb-2" />
                    <p className="text-xs font-bold">جاري تحميل استوديو بنك الأسئلة والاختبارات...</p>
                  </div>
                }>
                  <QuizExamStudioTab
                    teacherId={teacherProfile.id}
                    quizzes={quizzes}
                    onRefresh={loadAllTeacherData}
                    isCreateOpenInitial={openCreateQuiz}
                    profile={teacherProfile}
                    initialCourseSlug={newQuizCourse}
                    onCloseCreate={() => setOpenCreateQuiz(false)}
                  />
                </React.Suspense>
              </section>
            )}

            {/* ================= 5. قسم: فصولي ================= */}
            {activeView === 'classes' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-slate-900 dark:text-white">فصولي والشعب الدراسية</h3>
                  <Badge variant="ocean" size="md">3 فصول نشطة</Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card variant="default" className="p-4 md:p-5 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-300 flex items-center justify-center font-black text-sm border border-sky-500/30 shrink-0">
                        11-أ
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-900 dark:text-white">الصف الحادي عشر - الشعبة (أ)</h4>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => showToast('تم نسخ رابط دعوة الفصل بنجاح 📋')}
                        className="px-3.5 py-2 min-h-[40px] text-xs bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-slate-800 dark:text-slate-200 font-bold border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
                      >
                        دعوة
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSessionModalOpen(true)}
                        className="px-3.5 py-2 min-h-[40px] text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-black transition-all cursor-pointer shadow-md shadow-emerald-500/20 active:scale-95"
                      >
                        بدء حصة
                      </button>
                    </div>
                  </Card>

                  <Card variant="default" className="p-4 md:p-5 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-violet-500/15 text-violet-700 dark:text-violet-300 flex items-center justify-center font-black text-sm border border-violet-500/30 shrink-0">
                        12-ع
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-900 dark:text-white">الصف الثاني عشر - علمي</h4>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => showToast('تم نسخ رابط دعوة الفصل بنجاح 📋')}
                        className="px-3.5 py-2 min-h-[40px] text-xs bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-slate-800 dark:text-slate-200 font-bold border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
                      >
                        دعوة
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSessionModalOpen(true)}
                        className="px-3.5 py-2 min-h-[40px] text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-black transition-all cursor-pointer shadow-md shadow-emerald-500/20 active:scale-95"
                      >
                        بدء حصة
                      </button>
                    </div>
                  </Card>
                </div>
              </section>
            )}

            {/* ================= 6. قسم: طلابي (جدول تفصيلي على الحاسوب / بطاقات على الهاتف) ================= */}
            {activeView === 'students' && (
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span>قائمة الطلاب المتابعين (38 طالب)</span>
                      <span
                        className="inline-flex items-center justify-center cursor-help text-slate-400 dark:text-slate-500 hover:text-sky-500 dark:hover:text-sky-400"
                        title="سجل الحضور وإتقان الدرجات والتقييمات"
                        aria-label="مساعدة: سجل الحضور وإتقان الدرجات والتقييمات"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </span>
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 sm:w-64">
                      <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={studentSearchQuery}
                        onChange={(e) => setStudentSearchQuery(e.target.value)}
                        placeholder="بحث باسم الطالب أو الشعبة..."
                        className="w-full min-h-[44px] pr-10 pl-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => showToast('تم تصدير كشف الدرجات بنجاح 📄')}
                      className="px-4 py-2 min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md shadow-sky-600/20 shrink-0 transition-all active:scale-95"
                    >
                      <Download className="w-4 h-4" />
                      <span>تصدير الكشف</span>
                    </button>
                  </div>
                </div>

                {/* كروت الهاتف (md:hidden) */}
                <div className="md:hidden space-y-2.5">
                  {filteredStudents.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-700 dark:text-slate-300 font-bold">لا توجد نتائج مطابقة لبحثك</div>
                  ) : (
                    filteredStudents.map((s) => (
                      <Card key={s.id} variant="default" className="p-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={cn("w-10 h-10 rounded-full bg-gradient-to-tr text-white font-black text-xs flex items-center justify-center shadow-sm", s.color)}>{s.avatar}</div>
                          <div>
                            <p className="text-xs font-black text-slate-900 dark:text-white">{s.name}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">{s.class} • نسبة الحضور {s.attendance}</p>
                          </div>
                        </div>
                        <Badge variant="emerald" size="sm">{s.gradeLabel}</Badge>
                      </Card>
                    ))
                  )}
                </div>

                {/* جدول الحاسوب الكامل (hidden md:block) */}
                <div className="hidden md:block rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-black">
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
                          <td colSpan={5} className="p-6 text-center text-slate-700 dark:text-slate-300 font-bold">لا توجد نتائج مطابقة للبحث</td>
                        </tr>
                      ) : (
                        filteredStudents.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="p-3.5 flex items-center gap-2.5">
                              <div className={cn("w-8 h-8 rounded-full bg-gradient-to-tr text-white font-black text-xs flex items-center justify-center shadow-sm", s.color)}>{s.avatar}</div>
                              <span className="font-black text-slate-900 dark:text-white">{s.name}</span>
                            </td>
                            <td className="p-3.5 text-slate-700 dark:text-slate-300 font-bold">{s.class}</td>
                            <td className="p-3.5 text-emerald-700 dark:text-emerald-400 font-black">{s.attendance} (منتظم)</td>
                            <td className="p-3.5">
                              <Badge variant="emerald" size="sm">{s.gradeLabel}</Badge>
                            </td>
                            <td className="p-3.5 text-center">
                              <button
                                onClick={() => showToast(`عرض ملف الطالب ${s.name}`)}
                                className="px-3 py-1.5 min-h-[36px] rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 font-bold text-xs border border-sky-500/20 transition-colors cursor-pointer"
                              >
                                الملف
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ================= 7. قسم: الملف التعريفي والملف الشخصي (ترويجي وخاص) ================= */}
            {activeView === 'profile' && (
              <section className="space-y-4">
                {/* Profile Sub-navigation Tabs */}
                <div className="flex items-center justify-between gap-3 flex-wrap p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProfileSubView('promotion')}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                        profileSubView === 'promotion'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>الملف الترويجي للطلاب (المظهر العام) 🌟</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setProfileSubView('account')}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                        profileSubView === 'account'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-cyan-300" />
                      <span>إعدادات الحساب والبيانات الشخصية (الملف الخاص)</span>
                    </button>
                  </div>

                  {profileSubView === 'promotion' && (
                    <a
                      href={`/t/${teacherProfile.slug || teacherProfile.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 border border-sky-300/40 hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors flex items-center gap-1.5"
                    >
                      <span>زيارة الرابط المباشر للملف</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {profileSubView === 'promotion' ? (
                  <React.Suspense fallback={
                    <div className="flex flex-col items-center justify-center p-12 text-slate-400">
                      <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-2" />
                      <p className="text-xs font-bold">جاري تحميل الملف التعريفي والترويجي...</p>
                    </div>
                  }>
                    <PublicTeacherProfile
                      initialProfile={teacherProfile}
                      initialQuizzes={quizzes}
                      initialSessions={sessions}
                      isPreviewMode={true}
                      onProfileUpdate={(updated) => {
                        setTeacherProfile(updated);
                        showToast('تم تحديث الملف التعريفي والمقررات المسندة بنجاح! ✨');
                      }}
                    />
                  </React.Suspense>
                ) : (
                  /* ================= إعدادات الحساب والبيانات الشخصية (My Profile) ================= */
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <User className="w-5 h-5 text-blue-500" />
                          <span>إعدادات الحساب والبيانات الشخصية المعتمدة (My Profile)</span>
                          <span
                            className="inline-flex items-center justify-center cursor-help text-slate-400 dark:text-slate-500 hover:text-blue-500 dark:hover:text-blue-400"
                            title="هذه البيانات خاصة بحساب المعلم المعتمد لدى وزارة التربية والتعليم وإدارة المدرسة، وتحدد هويتك الرسمية."
                            aria-label="مساعدة: بيانات حساب المعلم المعتمد"
                          >
                            <HelpCircle className="w-4 h-4" />
                          </span>
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-black flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-500" />
                          <span>معلم معتمد رسمياً 🇾🇪</span>
                        </span>
                        {teacherProfile.accreditation_number && (
                          <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-xs font-bold border border-slate-200 dark:border-slate-700">
                            {teacherProfile.accreditation_number}
                          </span>
                        )}
                      </div>
                    </div>

                    <form onSubmit={handleSaveAccountProfile} className="space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                            الاسم الرباعي الكامل (كما في الهوية الوطنية / المؤهل) *
                          </label>
                          <input
                            type="text"
                            required
                            value={accountFullName}
                            onChange={(e) => setAccountFullName(e.target.value)}
                            placeholder="مثال: حسام حميد أحمد..."
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                            رقم الهاتف / الواتساب الرسمي المعتمد *
                          </label>
                          <input
                            type="text"
                            required
                            value={accountPhone}
                            onChange={(e) => setAccountPhone(e.target.value)}
                            placeholder="مثال: +967771234567"
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-blue-500 font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                            مادة التخصص الأساسية *
                          </label>
                          <input
                            type="text"
                            required
                            value={accountSpecialization}
                            onChange={(e) => setAccountSpecialization(e.target.value)}
                            placeholder="مثال: الفيزياء والرياضيات"
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                            المرحلة التعليمية المعتمدة
                          </label>
                          <select
                            value={accountStageTier}
                            onChange={(e) => setAccountStageTier(e.target.value as StageTier)}
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-blue-500"
                          >
                            <option value="secondary">المرحلة الثانوية (10 - 12)</option>
                            <option value="middle">المرحلة الأساسية الإعدادية (7 - 9)</option>
                            <option value="primary">المرحلة الأساسية الابتدائية (1 - 6)</option>
                            <option value="all">كافة المراحل التعليمية</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                            المدرسة / المجمع التربوي
                          </label>
                          <input
                            type="text"
                            value={accountSchoolName}
                            onChange={(e) => setAccountSchoolName(e.target.value)}
                            placeholder="مثال: ثانوية جمال عبد الناصر للمتفوقين"
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                            المحافظة
                          </label>
                          <input
                            type="text"
                            value={accountGovernorate}
                            onChange={(e) => setAccountGovernorate(e.target.value)}
                            placeholder="صنعاء، عدن، تعز، إب، حضرموت..."
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/50 dark:border-blue-800/40 flex items-start gap-3">
                        <ShieldCheck className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                        <div className="text-xs space-y-1">
                          <p className="font-bold text-slate-900 dark:text-white">المزامنة الفورية مع قاعدة البيانات والملف العام:</p>
                          <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
                            حفظ البيانات في هذه الصفحة يحدث جدول الملفات العامة (profiles) والملف المهني (teacher_profiles) في Supabase فوراً، وتنعكس التغييرات مباشرة على بطاقتك في دليل المعلمين الوطني.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="submit"
                          disabled={isSavingAccount}
                          className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all cursor-pointer disabled:opacity-50 active:scale-95 flex items-center gap-2 min-h-[44px]"
                        >
                          <Check className="w-4 h-4 text-cyan-200" />
                          <span>{isSavingAccount ? 'جاري الحفظ والمزامنة...' : 'حفظ تعديلات الحساب الشخصي 💾'}</span>
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </section>
            )}

            {/* ================= 8. قسم: التدريس الخصوصي والحجوزات والمدفوعات ================= */}
            {activeView === 'tutoring' && (
              <section className="space-y-4">
                <React.Suspense fallback={
                  <div className="flex flex-col items-center justify-center p-12 text-slate-400">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-2" />
                    <p className="text-xs font-bold">جاري تحميل متجر التدريس والحجوزات...</p>
                  </div>
                }>
                  <TeacherTutoringTab teacherProfile={teacherProfile} />
                </React.Suspense>
              </section>
            )}
          </div>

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
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <FileEdit className="w-5 h-5 text-violet-500" />
                    <span>تحضير درس جديد</span>
                  </h3>
                  <button onClick={() => setIsPlanModalOpen(false)} className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center">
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
                    <label className="font-bold text-slate-800 dark:text-slate-200">عنوان الدرس *</label>
                    <input
                      type="text"
                      value={newPlanTitle}
                      onChange={(e) => setNewPlanTitle(e.target.value)}
                      placeholder="مثال: قوانين الحركة والجاذبية العامة"
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold outline-none focus:ring-2 focus:ring-violet-500 placeholder:text-slate-500 dark:placeholder:text-slate-400"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-800 dark:text-slate-200">الوحدة الدراسية</label>
                    <input
                      type="text"
                      value={newPlanUnit}
                      onChange={(e) => setNewPlanUnit(e.target.value)}
                      placeholder="مثال: الوحدة الثانية - الميكانيكا الكلاسيكية"
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold outline-none focus:ring-2 focus:ring-violet-500 placeholder:text-slate-500 dark:placeholder:text-slate-400"
                    />
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-black text-xs transition-all cursor-pointer shadow-lg shadow-violet-600/30 active:scale-95"
                    >
                      حفظ واعتماد الخطة
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPlanModalOpen(false)}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors"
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
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-sky-500" />
                    <span>توليد اختبار ذكي</span>
                  </h3>
                  <button onClick={() => setIsQuizModalOpen(false)} className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center">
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
                    <label className="font-bold text-slate-800 dark:text-slate-200">عنوان الاختبار *</label>
                    <input
                      type="text"
                      value={newQuizTitle}
                      onChange={(e) => setNewQuizTitle(e.target.value)}
                      placeholder="مثال: الاختبار النصفي لمادة الفيزياء"
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold outline-none focus:ring-2 focus:ring-sky-500 placeholder:text-slate-500 dark:placeholder:text-slate-400"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-800 dark:text-slate-200">عدد الأسئلة</label>
                      <select
                        value={newQuizQuestionsCount}
                        onChange={(e) => setNewQuizQuestionsCount(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold cursor-pointer"
                      >
                        <option value={10}>10 أسئلة موضوعية</option>
                        <option value={15}>15 سؤالاً موضوعياً</option>
                        <option value={20}>20 سؤالاً (شامل)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-800 dark:text-slate-200">مدة الاختبار</label>
                      <select
                        value={newQuizDuration}
                        onChange={(e) => setNewQuizDuration(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold cursor-pointer"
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
                      className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs transition-all cursor-pointer shadow-lg shadow-sky-600/30 active:scale-95"
                    >
                      إنشاء ونشر الاختبار
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsQuizModalOpen(false)}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors"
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
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Video className="w-5 h-5 text-emerald-500" />
                    <span>إعداد وبدء حصة تفاعلية مباشرة</span>
                  </h3>
                  <button onClick={() => setIsSessionModalOpen(false)} className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  {/* عنوان الحصة */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      عنوان الحصة (اختياري)
                    </label>
                    <input
                      type="text"
                      value={newSessionTitle}
                      onChange={(e) => setNewSessionTitle(e.target.value)}
                      placeholder="مثال: مراجعة قوانين نيوتن والجاذبية الأرضية"
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold placeholder:text-slate-500 dark:placeholder:text-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {/* اختيار المقرر الدراسي */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      المقرر والصف الدراسي 🇾🇪
                    </label>
                    <select
                      value={newSessionCourseSlug || (teacherAssignedCourses[0] ? (teacherAssignedCourses[0].id || teacherAssignedCourses[0].subject_code || teacherAssignedCourses[0].filename) : '')}
                      onChange={(e) => setNewSessionCourseSlug(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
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
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      نمط الحصة والأنشطة المرافقة
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { id: 'study_party', label: 'حفلة مذاكرة وبث', desc: 'مشاركة الشاشة والأنشطة المتزامنة', icon: Sparkles, color: 'text-sky-500' },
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
                              "p-3 rounded-xl border text-right transition-all flex flex-col justify-between cursor-pointer min-h-[56px]",
                              isSelected
                                ? "bg-emerald-500/15 border-emerald-500/80 dark:bg-emerald-950/40 ring-1 ring-emerald-500/30"
                                : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600"
                            )}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-black text-xs text-slate-900 dark:text-white">{type.label}</span>
                              <Icon className={cn("w-4 h-4", type.color)} />
                            </div>
                            <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-tight">{type.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* تحسين استهلاك الإنترنت (اليمن) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">تحسين جودة الاتصال واستهلاك البيانات</span>
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-black">مخصص لشبكات اليمن 🇾🇪</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewSessionNetwork('3g_saver')}
                        className={cn(
                          "p-2.5 min-h-[44px] rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2",
                          newSessionNetwork === '3g_saver'
                            ? "bg-emerald-500/15 border-emerald-500/70 text-emerald-800 dark:text-emerald-300 font-black"
                            : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 font-bold"
                        )}
                      >
                        <Wifi className="w-4 h-4 text-emerald-500" />
                        <span className="text-xs">توفير فائق (3G/2G)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewSessionNetwork('wifi_standard')}
                        className={cn(
                          "p-2.5 min-h-[44px] rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2",
                          newSessionNetwork === 'wifi_standard'
                            ? "bg-sky-500/15 border-sky-500/70 text-sky-800 dark:text-sky-300 font-black"
                            : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 font-bold"
                        )}
                      >
                        <Wifi className="w-4 h-4 text-sky-500" />
                        <span className="text-xs">وضع قياسي (Wi-Fi)</span>
                      </button>
                    </div>
                  </div>

                  {/* أزرار الإطلاق والجدولة */}
                  <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isLaunchingSession}
                      onClick={() => handleLaunchSession('live')}
                      className="w-full sm:flex-1 py-3 min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/30 transition-all active:scale-95 disabled:opacity-50"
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
                      className="w-full sm:w-auto px-5 py-3 min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors"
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
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-sky-500" />
                    <span>إضافة مقرر إلى مقرراتي المسندة</span>
                  </h3>
                  <button onClick={() => setIsAddCourseModalOpen(false)} className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center">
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
                      className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs transition-all cursor-pointer shadow-lg shadow-sky-600/30 active:scale-95"
                    >
                      تأكيد الإسناد
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddCourseModalOpen(false)}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors"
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
                  <button onClick={() => setIsPremiumModalOpen(false)} className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center">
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
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs transition-all cursor-pointer"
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
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">متوافقة مع معايير الأتمتة الوزارية لوزارة التربية والتعليم</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedPrintQuiz(null)} className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200">
                  <div className="border border-slate-300 dark:border-slate-700 p-4 rounded-xl bg-white dark:bg-[#0c1222] space-y-3">
                    <div className="text-center border-b border-slate-200 dark:border-slate-700 pb-2">
                      <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">الجمهورية اليمنية - وزارة التربية والتعليم</p>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white mt-0.5">{selectedPrintQuiz.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-medium">
                        المادة: {selectedPrintQuiz.subject || 'المنهاج الوزاري'} • الصف: {selectedPrintQuiz.grade || 'الثانوي'} • الزمن: {selectedPrintQuiz.time_limit_minutes || 30} دقيقة
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="font-bold text-slate-700 dark:text-slate-300">الأسئلة والبنود الامتحانية ({selectedPrintQuiz.questions?.length || 0} سؤال):</p>
                      {(!selectedPrintQuiz.questions || selectedPrintQuiz.questions.length === 0) ? (
                        <p className="text-slate-600 dark:text-slate-300 font-medium text-center py-4">سيتم سحب الأسئلة تلقائياً وتنسيقها على ورقة A4 الرسمية متضمنة جدول التوقيعات والدرجات.</p>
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
        <React.Suspense fallback={null}>
          <PrintableQuizPaper quiz={selectedPrintQuiz} />
        </React.Suspense>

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
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">معايير التوجيه التربوي والتقويم المعتمدة بوزارة التربية والتعليم</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedPrintPlan(null)} className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200">
                  <div className="border border-slate-300 dark:border-slate-700 p-4 rounded-xl bg-white dark:bg-[#0c1222] space-y-3">
                    <div className="text-center border-b border-slate-200 dark:border-slate-700 pb-2">
                      <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">وزارة التربية والتعليم - التوجيه التربوي العام</p>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white mt-0.5">{selectedPrintPlan.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-medium">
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
        <React.Suspense fallback={null}>
          <PrintableLessonPlan plan={selectedPrintPlan} />
        </React.Suspense>

    </div>
  );
};
