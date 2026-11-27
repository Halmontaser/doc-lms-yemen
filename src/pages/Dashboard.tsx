import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { 
  LayoutDashboard, 
  BookOpen, 
  Users, 
  Settings as SettingsIcon, 
  LogOut, 
  GraduationCap,
  ChevronRight,
  School,
  Menu,
  X,
  Building2,
  ChevronDown,
  Loader2,
  Trophy,
  Upload,
  CreditCard,
  CheckCircle,
  Share2,
  Shield,
  Zap,
  Layers,
  Info,
  Play,
  ClipboardCheck,
  Sparkles,
  Sun,
  Moon,
  User,
  Lock,
  Target,
  Bell,
  MessageSquare,
  Smartphone,
  Video,
  FileText,
  Library,
  Crown,
  UserPlus,
  Calendar,
  ShoppingBag,
  Timer,
  MessagesSquare,
  FileCheck2,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useLocation, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { GamificationWidget } from '../components/GamificationWidget';
import { GlobalLeaderboard } from '../components/GlobalLeaderboard';
import { GamificationOverlay } from '../components/GamificationOverlay';
import { PointsHeaderWidget } from '../components/Points/PointsHeaderWidget';
import { cn } from '../lib/utils';
import { NotificationSystem } from '../components/NotificationSystem';
import { PublicActivityFeed } from '../components/PublicActivityFeed';
import { resolveUrl } from '../lib/r2';
import { formatRelativeTime } from '../lib/utils';
import { FeatureGuard, useFeature } from '../features';
import { isMobileApp, notifyImmersiveMode } from '../lib/mobileBridge';
import { useAutoHideHeader } from '../hooks/useAutoHideHeader';

// Lazy loaded route modules for high performance & ultra-fast initial bundle
const CourseList = lazy(() => import('../components/CourseList').then(m => ({ default: m.CourseList })));
const CourseListV2 = lazy(() => import('./CourseListV2').then(m => ({ default: m.CourseListV2 })));
const ClassroomViewer = lazy(() => import('../components/ActivityRenderers').then(m => ({ default: m.ClassroomViewer })));
const SchoolManagement = lazy(() => import('../components/SchoolManagement').then(m => ({ default: m.SchoolManagement })));
const SchoolSettings = lazy(() => import('../components/SchoolSettings').then(m => ({ default: m.SchoolSettings })));
const DeepTutorPage = lazy(() => import('./DeepTutorPage').then(m => ({ default: m.DeepTutorPage })));
const SimulatorLab = lazy(() => import('../components/SimulatorLab').then(m => ({ default: m.SimulatorLab })));
const MemberList = lazy(() => import('../components/MemberList').then(m => ({ default: m.MemberList })));
const UserManagement = lazy(() => import('../components/UserManagement').then(m => ({ default: m.UserManagement })));
const ProgressTracker = lazy(() => import('../components/ProgressTracker').then(m => ({ default: m.ProgressTracker })));
const ParentDashboard = lazy(() => import('../components/ParentDashboard').then(m => ({ default: m.ParentDashboard })));
const ManagedUsers = lazy(() => import('../components/ManagedUsers').then(m => ({ default: m.ManagedUsers })));
const SubscriptionManagement = lazy(() => import('../components/SubscriptionManagement').then(m => ({ default: m.SubscriptionManagement })));
const IntegrationManager = lazy(() => import('../components/IntegrationManager').then(m => ({ default: m.IntegrationManager })));
const GDriveAssetSync = lazy(() => import('../components/GDriveAssetSync').then(m => ({ default: m.GDriveAssetSync })));
const GlobalUserManagement = lazy(() => import('../components/GlobalUserManagement').then(m => ({ default: m.GlobalUserManagement })));
const SocialHub = lazy(() => import('../components/SocialHub').then(m => ({ default: m.SocialHub })));
const StudyParty = lazy(() => import('../components/StudyParty').then(m => ({ default: m.StudyParty })));
const LearningContentDemo = lazy(() => import('../components/LearningContentDemo').then(m => ({ default: m.LearningContentDemo })));
const Settings = lazy(() => import('../components/Settings').then(m => ({ default: m.Settings })));
const TeacherDashboard = lazy(() => import('../components/TeacherDashboard').then(m => ({ default: m.TeacherDashboard })));
import { isMobileBuild, isMobileClientEdition, isExcludedAdminRoute, isExcludedMobileRoute, sanitizeRoleForEdition } from '../lib/appEdition';

// Conditionally exclude administrative and supervision dashboards from the mobile edition build
const SchoolAdminDashboard = isMobileBuild
  ? () => <Navigate to="/" replace />
  : lazy(() => import('../components/SchoolAdmin/SchoolAdminDashboard').then(m => ({ default: m.SchoolAdminDashboard })));
const SuperAdminDashboard = isMobileBuild
  ? () => <Navigate to="/" replace />
  : lazy(() => import('../components/SuperAdmin/SuperAdminDashboard').then(m => ({ default: m.SuperAdminDashboard })));
const MoeSupervisionDashboard = isMobileBuild
  ? () => <Navigate to="/" replace />
  : lazy(() => import('../components/MoeSupervision/MoeSupervisionDashboard').then(m => ({ default: m.MoeSupervisionDashboard })));
const TeachersList = lazy(() => import('../components/TeachersDirectory/TeachersList').then(m => ({ default: m.TeachersList })));
const MyBookingsView = lazy(() => import('../components/TeachersDirectory/MyBookingsView').then(m => ({ default: m.MyBookingsView })));
const ChatLayout = lazy(() => import('../features/chat').then(m => ({ default: m.ChatLayout })));
import { GuestLockModal } from '../components/Subscription/GuestLockModal';
import { GuestLockedFeatureTeaser } from '../components/Subscription/GuestLockedFeatureTeaser';

const ClassroomTest: React.FC = () => {
  const { id } = useParams();
  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full min-h-[calc(100vh-140px)]">
      <ClassroomViewer data={{ classroom_id: id }} />
    </div>
  );
};


const getGreetingFirstName = (name?: string | null): string => {
  if (!name) return 'المستخدم';
  const parts = name.trim().split(/\s+/);
  if (parts.length > 1 && ['أ.', 'د.', 'م.', 'أ/د', 'الاستاذ', 'الأستاذ', 'الدكتور', 'المهندس'].includes(parts[0])) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
};

export const Dashboard: React.FC = () => {
  const { user, profile, activeTenant, memberships, setActiveTenant, signOut, isGuest, exitGuestMode } = useAuth();
  const { themeMode, toggleTheme } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [guestLockModal, setGuestLockModal] = useState<{ isOpen: boolean; title?: string; description?: string } | null>(null);

  const isMobile = isMobileClientEdition();

  const rawSuperAdmin = (
    profile?.role === 'super_admin' ||
    memberships.some(m => m.role === 'super_admin') || 
    (user?.user_metadata?.role as string | undefined) === 'super_admin'
  );

  const isSuperAdmin = !isMobile && rawSuperAdmin;

  const rawSupervisor = !isSuperAdmin && (
    profile?.role === 'supervisor' ||
    (user?.user_metadata?.role as string | undefined) === 'supervisor' ||
    (!!user?.email && user.email.startsWith('sup_') && user.email.endsWith('@moe.lms-yemen.com')) ||
    memberships.some(m => m.role === 'supervisor')
  );

  const isSupervisor = !isMobile && rawSupervisor;

  const isParent = !isSuperAdmin && !isSupervisor && (
    profile?.role === 'parent' || 
    (user?.user_metadata?.role as string | undefined) === 'parent' || 
    memberships.some(m => m.role === 'parent')
  );

  let activeRole: string = isSuperAdmin
    ? 'super_admin'
    : isSupervisor
      ? 'supervisor'
      : isParent
        ? 'parent'
        : (memberships.find(m => m.tenant_id === activeTenant?.id)?.role 
           || profile?.role 
           || (user?.user_metadata?.role as any) 
           || 'student');

  if (isMobile) {
    activeRole = sanitizeRoleForEdition(activeRole, Boolean(profile?.role === 'teacher' || (profile as any)?.is_teacher || (user?.user_metadata as any)?.is_teacher));
  }

  const isParentOrAdmin = activeRole === 'parent' || (!isMobile && (isSuperAdmin || activeRole === 'school_admin' || isSupervisor));

  // Ensure user with school_admin, parent or teacher role is automatically redirected
  useEffect(() => {
    if (isMobile && isExcludedAdminRoute(location.pathname)) {
      navigate(activeRole === 'teacher' ? '/teacher-dashboard' : activeRole === 'parent' ? '/dashboard' : '/courses-v2', { replace: true });
      return;
    }

    if (isMobile && isExcludedMobileRoute(location.pathname)) {
      navigate('/courses-v2', { replace: true });
      return;
    }

    if (!isMobile && isSuperAdmin) {
      const isExplicitBrowse = location.search.includes('browse=true') || location.pathname.split('/').filter(Boolean).length > 1;
      if ((location.pathname === '/' || location.pathname === '/admin') && !isExplicitBrowse) {
        navigate('/super-admin', { replace: true });
        return;
      }
    } else if (!isMobile && isSupervisor) {
      const isExplicitBrowse = location.search.includes('browse=true') || location.pathname.split('/').filter(Boolean).length > 1;
      if ((location.pathname === '/' || location.pathname === '/dashboard') && !isExplicitBrowse) {
        navigate('/moe-inspection', { replace: true });
        return;
      }
    } else if (!isMobile && activeRole === 'school_admin') {
      const isExplicitBrowse = location.search.includes('browse=true') || location.pathname.split('/').filter(Boolean).length > 1;
      if ((location.pathname === '/' || location.pathname === '/courses-v2' || location.pathname === '/courses-v2/' || location.pathname === '/dashboard') && !isExplicitBrowse) {
        navigate('/school-admin', { replace: true });
      }
    } else if (activeRole === 'parent') {
      const isExplicitBrowse = location.search.includes('browse=true') || location.pathname.split('/').filter(Boolean).length > 1;
      if ((location.pathname === '/' || location.pathname === '/courses-v2' || location.pathname === '/courses-v2/') && !isExplicitBrowse) {
        navigate('/dashboard', { replace: true });
      }
    } else if (activeRole === 'teacher') {
      const isExplicitBrowse = location.search.includes('browse=true') || location.pathname.split('/').filter(Boolean).length > 1;
      if ((location.pathname === '/' || location.pathname === '/dashboard' || location.pathname === '/courses-v2' || location.pathname === '/courses-v2/') && !isExplicitBrowse) {
        navigate('/teacher-dashboard', { replace: true });
      } else if (
        location.pathname.startsWith('/deeptutor') ||
        (location.pathname.startsWith('/study-party') && !location.search.includes('room=')) ||
        location.pathname.startsWith('/members') ||
        location.pathname.startsWith('/user-management')
      ) {
        navigate('/teacher-dashboard', { replace: true });
      }
    }
  }, [activeRole, isSuperAdmin, isSupervisor, isMobile, location.pathname, location.search, navigate]);

  // Determine active tab from URL (for school_admin default is school-admin, supervisor default is moe-inspection, teacher default is teacher-dashboard, parent/admin default is dashboard, student default is courses-v2)
  const getActiveTab = (): string => {
    const path = location.pathname;
    if (isMobile && isExcludedAdminRoute(path)) {
      return activeRole === 'teacher' ? 'teacher-dashboard' : activeRole === 'parent' ? 'dashboard' : 'courses-v2';
    }
    if (!isMobile && (path.startsWith('/super-admin') || path.startsWith('/admin'))) return 'super-admin';
    if (!isMobile && (path.startsWith('/moe-inspection') || path.startsWith('/supervision'))) return 'moe-inspection';
    if (!isMobile && path.startsWith('/school-admin')) return 'school-admin';
    if (path === '/') return isSuperAdmin ? 'super-admin' : isSupervisor ? 'moe-inspection' : activeRole === 'school_admin' ? 'school-admin' : activeRole === 'teacher' ? 'teacher-dashboard' : isParentOrAdmin ? 'dashboard' : 'courses-v2';
    if (path.startsWith('/courses-v2')) return 'courses-v2';
    if (path.startsWith('/dashboard')) return activeRole === 'teacher' ? 'teacher-dashboard' : isSupervisor ? 'moe-inspection' : 'dashboard';
    if (path.startsWith('/deeptutor')) return 'deeptutor';
    if (path.startsWith('/courses')) return 'courses';
    if (path.startsWith('/my-courses')) return 'my-courses';
    if (path.startsWith('/members')) return 'members';
    if (path.startsWith('/progress')) return 'progress';
    if (path.startsWith('/children')) return 'children';
    if (!isMobile && path.startsWith('/schools')) return 'schools';
    if (!isMobile && path.startsWith('/school-settings')) return 'school-settings';
    if (path.startsWith('/settings')) return 'settings';
    if (path.startsWith('/leaderboard')) return 'leaderboard';
    if (path.startsWith('/user-management')) return 'user-management';
    if (path.startsWith('/bulk-import')) return 'bulk-import';
    if (path.startsWith('/subscriptions')) return 'subscriptions';
    if (path.startsWith('/integrations')) return 'integrations';
    if (path.startsWith('/asset-sync')) return 'asset-sync';
    if (!isMobile && path.startsWith('/system-users')) return 'system-users';
    if (path.startsWith('/social')) return 'social';
    if (path.startsWith('/study-party')) return 'study-party';
    if (path.startsWith('/demo')) return 'demo';
    if (path.startsWith('/simulators')) return 'simulators';
    if (path.startsWith('/teacher-dashboard')) return 'teacher-dashboard';
    if (path.startsWith('/teachers')) return 'teachers';
    if (path.startsWith('/my-bookings')) return 'my-bookings';
    if (path.startsWith('/parent-bookings') || path.startsWith('/bookings')) return 'bookings';
    return isSuperAdmin ? 'super-admin' : isSupervisor ? 'moe-inspection' : activeRole === 'school_admin' ? 'school-admin' : activeRole === 'teacher' ? 'teacher-dashboard' : isParentOrAdmin ? 'dashboard' : 'courses-v2';
  };

  const activeTab = getActiveTab();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isTenantMenuOpen, setIsTenantMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // Feature Flags
  const { isEnabled: isStudyPartyEnabled } = useFeature('study-party');
  const { isEnabled: isSocialHubEnabled } = useFeature('social-hub');
  const { isEnabled: isChatEnabled } = useFeature('chat');

  // Immersive mode for courses (when course viewer is active), deeptutor, quiz studio, lesson plans, or exam mode
  const pathParts = location.pathname.split('/').filter(Boolean);
  const isLearningMode = ((activeTab === 'courses' || activeTab === 'my-courses' || activeTab === 'courses-v2') && pathParts.length > 1) || activeTab === 'deeptutor';
  const isStudioOrExamMode =
    location.search.includes('tab=quiz-studio') ||
    location.search.includes('tab=lesson-plans') ||
    location.search.includes('tab=preparation') ||
    location.search.includes('tab=exams') ||
    location.pathname.includes('/exam') ||
    location.pathname.includes('/quiz');
  const isInsideNativeApp = isMobileApp();
  const shouldHideBottomNav = isLearningMode || isStudioOrExamMode || isInsideNativeApp;
  const { isHeaderVisible, handleScroll: handleDashboardScroll, resetHeader: resetDashboardHeader } = useAutoHideHeader(
    isInsideNativeApp && !isLearningMode,
    true
  );

  // Synchronize immersive mode with native Expo shell
  useEffect(() => {
    const isImmersive = isLearningMode || isStudioOrExamMode;
    notifyImmersiveMode(isImmersive);
    resetDashboardHeader();
  }, [isLearningMode, isStudioOrExamMode, location.pathname, resetDashboardHeader]);

  const [dashboardStats, setDashboardStats] = useState({ courses: 0, members: 0, progress: 0, enrolledCourses: 0, completedLessons: 0 });
  const [recentCourses, setRecentCourses] = useState<any[]>([]);
  const [recentNews, setRecentNews] = useState<any[]>([]);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  const handleSignOut = async () => {
    try {
      setIsUserMenuOpen(false);
      await signOut();
    } catch (_err) {
      console.warn("Sign out encountered an error:", _err);
    } finally {
      navigate('/auth', { replace: true });
    }
  };

  useEffect(() => {
    async function loadDashboardData() {
      if (!activeTenant) return;
      setIsLoadingStats(true);

      try {
        // Fetch courses count
        const { count: coursesCount } = await supabase
          .from('courses')
          .select('*', { count: 'exact', head: true })
          .eq('tenant_id', activeTenant.id)
          .neq('status', 'inactive');

        // Fetch members count
        const { count: membersCount } = await supabase
          .from('memberships')
          .select('*', { count: 'exact', head: true })
          .eq('tenant_id', activeTenant.id);

        // Fetch user progress for average
        let userProgress = 0;
        let enrolledCoursesCount = 0;
        let completedLessonsCount = 0;

        if (profile?.id) {
          const { data: userEnrollments } = await supabase
            .from('enrollments')
            .select('course_id')
            .eq('user_id', profile.id)
            .eq('tenant_id', activeTenant.id);
          
          if (userEnrollments && userEnrollments.length > 0) {
            enrolledCoursesCount = userEnrollments.length;
            const courseIds = userEnrollments.map(e => e.course_id);
            const { data: lessons } = await supabase
              .from('lessons')
              .select('id, modules!inner(course_id)')
              .in('modules.course_id', courseIds);
            
            const lessonIds = lessons?.map(l => l.id) || [];
            if (lessonIds.length > 0) {
              const { count: completedCount } = await supabase
                .from('user_progress')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', profile.id)
                .eq('status', 'completed')
                .in('lesson_id', lessonIds);
              
              completedLessonsCount = completedCount || 0;
              userProgress = Math.round((completedLessonsCount / lessonIds.length) * 100);
            }
          }
        }

        // Fetch recent courses
        const { data: recent } = await supabase
          .from('courses')
          .select('*')
          .eq('tenant_id', activeTenant.id)
          .order('created_at', { ascending: false })
          .limit(3);

        // Fetch recent news
        const { data: news } = await supabase
          .from('posts')
          .select('*')
          .eq('tenant_id', activeTenant.id)
          .eq('type', 'news')
          .order('created_at', { ascending: false })
          .limit(2);

        setDashboardStats({
          courses: coursesCount || 0,
          members: membersCount || 0,
          progress: userProgress,
          enrolledCourses: enrolledCoursesCount,
          completedLessons: completedLessonsCount
        });
        setRecentCourses(recent || []);
        setRecentNews(news || []);
      } catch (error) {
        console.error("Error loading dashboard data:", error);
      } finally {
        setIsLoadingStats(false);
      }
    }

    if (activeTab === 'dashboard') {
      loadDashboardData();
    }
  }, [activeTenant, activeTab, profile]);

  const handleTabChange = (tab: string) => {
    navigate(`/${tab}`);
    setIsMobileMenuOpen(false);
  };

  const stats = activeRole === 'student' ? [
    { label: 'مواد مسجلة', value: dashboardStats.enrolledCourses.toString(), icon: BookOpen, color: 'bg-blue-500' },
    { label: 'دروس مكتملة', value: dashboardStats.completedLessons.toString(), icon: CheckCircle, color: 'bg-sky-500' },
    { label: 'متوسط التقدم', value: `${dashboardStats.progress}%`, icon: GraduationCap, color: 'bg-emerald-500' },
  ] : [
    { label: 'مواد نشطة', value: dashboardStats.courses.toString(), icon: BookOpen, color: 'bg-blue-500' },
    { label: 'إجمالي الأعضاء', value: dashboardStats.members.toString(), icon: Users, color: 'bg-sky-500' },
    { label: 'متوسط التقدم', value: `${dashboardStats.progress}%`, icon: GraduationCap, color: 'bg-emerald-500' },
  ];

  if (!user) {
    return null;
  }

  return (
    <div className={cn(
      "bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex selection:bg-emerald-500/30 selection:text-emerald-800 dark:selection:text-emerald-200 transition-colors duration-200",
      isInsideNativeApp && !isLearningMode ? "h-[100dvh] overflow-hidden" : "min-h-screen"
    )} dir="rtl">
      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      {!isLearningMode && (
        <aside className={cn(
          "fixed inset-y-0 right-0 z-50 w-64 bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-900 flex flex-col transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0 shadow-sm md:shadow-none",
          isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
        )}>
        <div className="p-6 border-b border-slate-100 dark:border-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="Logo" className="w-9 h-9 object-contain filter drop-shadow-[0_0_12px_rgba(14,165,233,0.35)]" />
            <span className="font-black text-[13px] text-slate-900 dark:text-white leading-tight">المدرسة الرقمية الذكية</span>
          </div>
          <button 
            className="md:hidden text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white p-2 rounded-lg transition-colors cursor-pointer"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {activeRole === 'school_admin' ? (
            <>
              <SidebarItem 
                icon={School} 
                label="لوحة إدارة المدرسة" 
                active={activeTab === 'school-admin' && (!location.search || location.search.includes('tab=overview'))} 
                onClick={() => {
                  navigate('/school-admin');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={Users} 
                label="المعلمون والتكليفات" 
                active={activeTab === 'school-admin' && location.search.includes('tab=teachers')} 
                onClick={() => {
                  navigate('/school-admin?tab=teachers');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={GraduationCap} 
                label="شؤون الطلاب وقبولهم" 
                active={activeTab === 'school-admin' && location.search.includes('tab=students')} 
                onClick={() => {
                  navigate('/school-admin?tab=students');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={BookOpen} 
                label="تسجيل المواد والصفوف" 
                active={activeTab === 'school-admin' && location.search.includes('tab=enrollments')} 
                onClick={() => {
                  navigate('/school-admin?tab=enrollments');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={Smartphone} 
                label="أولياء الأمور (بالهاتف)" 
                active={activeTab === 'school-admin' && location.search.includes('tab=parents')} 
                onClick={() => {
                  navigate('/school-admin?tab=parents');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={MessageSquare} 
                label="طلبات التسجيل والاستفسارات" 
                active={activeTab === 'school-admin' && location.search.includes('tab=inquiries')} 
                onClick={() => {
                  navigate('/school-admin?tab=inquiries');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={FileText} 
                label="مركز الطباعة والبطاقات" 
                active={activeTab === 'school-admin' && location.search.includes('tab=print')} 
                onClick={() => {
                  navigate('/school-admin?tab=print');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={SettingsIcon} 
                label="هوية المدرسة وإعداداتها" 
                active={activeTab === 'school-admin' && location.search.includes('tab=settings')} 
                onClick={() => {
                  navigate('/school-admin?tab=settings');
                  setIsMobileMenuOpen(false);
                }}
              />
            </>
          ) : activeRole === 'parent' ? (
            <>
              <SidebarItem 
                icon={LayoutDashboard} 
                label="لوحة متابعة الأبناء" 
                active={activeTab === 'dashboard'} 
                onClick={() => handleTabChange('dashboard')}
              />
              <SidebarItem 
                icon={Target} 
                label="تقدم الأبناء" 
                active={activeTab === 'progress'} 
                onClick={() => navigate('/settings?tab=progress')}
              />
              <SidebarItem 
                icon={MessagesSquare} 
                label="الملاحظات والمحادثات" 
                active={activeTab === 'chat' || activeTab === 'communication'} 
                onClick={() => handleTabChange('chat')}
              />
              <SidebarItem 
                icon={Calendar} 
                label="مواعيد وحجوزات الأبناء" 
                active={activeTab === 'bookings'} 
                onClick={() => handleTabChange('bookings')}
              />
              <SidebarItem 
                icon={Layers} 
                label="الاشتراكات والمدفوعات" 
                active={activeTab === 'subscriptions'} 
                onClick={() => navigate('/settings?tab=subscriptions')}
              />
            </>
          ) : activeRole === 'student' ? (
            <>
              <SidebarItem 
                icon={LayoutDashboard} 
                label="لوحة التحكم (المناهج)" 
                active={activeTab === 'courses-v2'} 
                onClick={() => handleTabChange('courses-v2')}
              />
              <SidebarItem 
                icon={Zap} 
                label="المعلم الذكي DeepTutor" 
                active={activeTab === 'deeptutor'} 
                lockBadge={isGuest ? '🔒' : undefined}
                onClick={() => {
                  if (isGuest) {
                    setGuestLockModal({
                      isOpen: true,
                      title: 'المعلم الذكي DeepTutor متاح للطلاب المسجلين',
                      description: 'معلمك الخصوصي بالذكاء الاصطناعي متاح على مدار 24 ساعة للإجابة عن أسئلتك وحل المسائل خطوة بخطوة. أنشئ حسابك المجاني في ثوانٍ لتفعيله!'
                    });
                    return;
                  }
                  handleTabChange('deeptutor');
                }}
              />
              <SidebarItem 
                icon={Trophy} 
                label="تقدمي الدراسي" 
                active={activeTab === 'progress'} 
                lockBadge={isGuest ? '🔒' : undefined}
                onClick={() => {
                  if (isGuest) {
                    setGuestLockModal({
                      isOpen: true,
                      title: 'سجل التقدم الدراسي متاح للطلاب المسجلين',
                      description: 'سجّل حسابك المجاني في ثوانٍ لحفظ نسب إتقان كل درس، كسب نقاط وجواهر التفوق، وإصدار شهادات الإنجاز.'
                    });
                    return;
                  }
                  handleTabChange('progress');
                }}
              />
              <SidebarItem 
                icon={GraduationCap} 
                label="دليل المعلمين" 
                active={activeTab === 'teachers'} 
                onClick={() => handleTabChange('teachers')} 
              />
              <SidebarItem 
                icon={Calendar} 
                label="حجوزاتي ومواعيدي" 
                active={activeTab === 'my-bookings'} 
                lockBadge={isGuest ? '🔒' : undefined}
                onClick={() => {
                  if (isGuest) {
                    setGuestLockModal({
                      isOpen: true,
                      title: 'مواعيد الحصص الخصوصية متاحة للطلاب المسجلين',
                      description: 'سجّل حسابك المجاني في ثوانٍ لحجز ومتابعة مواعيد جلسات الاستذكار الفردية والجماعية مع نخبة المعلمين.'
                    });
                    return;
                  }
                  handleTabChange('my-bookings');
                }}
              />
              {isStudyPartyEnabled && (
                <SidebarItem 
                  icon={Users} 
                  label="غرف المذاكرة والتركيز" 
                  active={activeTab === 'study-party'} 
                  badgeText={isGuest ? 'مشاهدة 👁️' : undefined}
                  onClick={() => handleTabChange('study-party')}
                />
              )}
              {isSocialHubEnabled && (
                <SidebarItem 
                  icon={MessageSquare} 
                  label="ملتقى الطلاب" 
                  active={activeTab === 'social'} 
                  badgeText={isGuest ? 'مشاهدة 👁️' : undefined}
                  onClick={() => handleTabChange('social')}
                />
              )}
              {isChatEnabled && (
                <SidebarItem 
                  icon={MessagesSquare} 
                  label="المحادثات والتواصل" 
                  active={activeTab === 'chat'} 
                  lockBadge={isGuest ? '🔒' : undefined}
                  onClick={() => {
                    if (isGuest) {
                      setGuestLockModal({
                        isOpen: true,
                        title: 'المحادثات والتواصل متاح للطلاب المسجلين',
                        description: 'سجل حسابك المجاني للتواصل المباشر مع المعلمين المعتمدين وزملائك في الشعبة الدراسية.'
                      });
                      return;
                    }
                    handleTabChange('chat');
                  }}
                />
              )}
              <SidebarItem 
                icon={CreditCard} 
                label="الاشتراك" 
                active={activeTab === 'subscriptions'} 
                lockBadge={isGuest ? '🔒' : undefined}
                onClick={() => {
                  if (isGuest) {
                    setGuestLockModal({
                      isOpen: true,
                      title: 'خطط الاشتراكات متاحة للطلاب المسجلين',
                      description: 'سجّل حسابك المجاني واستمتع بفترة إطلاق ترويجية مجانية بالكامل لكافة المناهج الدراسية.'
                    });
                    return;
                  }
                  handleTabChange('subscriptions');
                }}
              />
            </>
          ) : activeRole === 'teacher' ? (
            <>
              <SidebarItem 
                icon={ClipboardCheck} 
                label="لوحة المعلم" 
                active={activeTab === 'teacher-dashboard' && (!location.search || location.search.includes('tab=overview') || location.search.includes('tab=dashboard'))} 
                onClick={() => {
                  navigate('/teacher-dashboard?tab=overview');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={BookOpen} 
                label="المقررات والمناهج" 
                active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=courses') || location.search.includes('tab=curriculum'))} 
                onClick={() => {
                  navigate('/teacher-dashboard?tab=courses');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={School} 
                label="الفصول والطلاب" 
                active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=classes') || location.search.includes('tab=sessions') || location.search.includes('tab=students'))} 
                onClick={() => {
                  navigate('/teacher-dashboard?tab=classes');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={ShoppingBag} 
                label="التدريس الخصوصي والحجوزات" 
                active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=tutoring') || location.search.includes('tab=bookings') || location.search.includes('tab=store'))} 
                onClick={() => {
                  navigate('/teacher-dashboard?tab=tutoring');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={Sparkles} 
                label="استوديو الاختبارات" 
                active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=quiz-studio') || location.search.includes('tab=exams'))} 
                onClick={() => {
                  navigate('/teacher-dashboard?tab=quiz-studio');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={FileText} 
                label="دفتر التحضير" 
                active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=lesson-planner') || location.search.includes('tab=preparation'))} 
                onClick={() => {
                  navigate('/teacher-dashboard?tab=lesson-planner');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={User} 
                label="ملفي التعريفي والموارد" 
                active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=public-profile') || location.search.includes('tab=profile') || location.search.includes('tab=resources'))} 
                onClick={() => {
                  navigate('/teacher-dashboard?tab=public-profile');
                  setIsMobileMenuOpen(false);
                }}
              />
              {isChatEnabled && (
                <SidebarItem 
                  icon={MessagesSquare} 
                  label="الرسائل والمحادثات" 
                  active={activeTab === 'chat'} 
                  onClick={() => handleTabChange('chat')}
                />
              )}
            </>
          ) : activeRole === 'supervisor' ? (
            <>
              <SidebarItem 
                icon={ShieldCheck} 
                label="لوحة التوجيه الوزاري 🇾🇪" 
                active={activeTab === 'moe-inspection' && (!location.search || location.search.includes('tab=overview'))} 
                onClick={() => {
                  navigate('/moe-inspection');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={BookOpen} 
                label="مستكشف وتدقيق المناهج" 
                active={activeTab === 'moe-inspection' && (location.search.includes('tab=explorer') || location.search.includes('tab=curriculum'))} 
                onClick={() => {
                  navigate('/moe-inspection?tab=explorer');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={FileText} 
                label="سجل طلبات التعديل" 
                active={activeTab === 'moe-inspection' && location.search.includes('tab=amendments')} 
                onClick={() => {
                  navigate('/moe-inspection?tab=amendments');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={Sparkles} 
                label="استوديو الموارد الإثرائية" 
                active={activeTab === 'moe-inspection' && location.search.includes('tab=resources')} 
                onClick={() => {
                  navigate('/moe-inspection?tab=resources');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={Users} 
                label="اعتماد المعلمين الميدانيين" 
                active={activeTab === 'moe-inspection' && location.search.includes('tab=teachers')} 
                onClick={() => {
                  navigate('/moe-inspection?tab=teachers');
                  setIsMobileMenuOpen(false);
                }}
              />
              <SidebarItem 
                icon={Building2} 
                label="اعتماد المدارس الأهلية والحكومية" 
                active={activeTab === 'moe-inspection' && location.search.includes('tab=schools')} 
                onClick={() => {
                  navigate('/moe-inspection?tab=schools');
                  setIsMobileMenuOpen(false);
                }}
              />
            </>
          ) : (
            <>
              <SidebarItem 
                icon={LayoutDashboard} 
                label="لوحة الإحصائيات" 
                active={activeTab === 'dashboard'} 
                onClick={() => handleTabChange('dashboard')}
              />
              <SidebarItem 
                icon={Sparkles} 
                label="المناهج الدراسية V2" 
                active={activeTab === 'courses-v2'} 
                onClick={() => handleTabChange('courses-v2')}
              />
              <SidebarItem 
                icon={GraduationCap} 
                label="دليل المعلمين" 
                active={activeTab === 'teachers'} 
                onClick={() => handleTabChange('teachers')}
              />
              <SidebarItem 
                icon={Zap} 
                label="المعلم الذكي DeepTutor" 
                active={activeTab === 'deeptutor'} 
                onClick={() => handleTabChange('deeptutor')}
              />
              {isStudyPartyEnabled && (
                <SidebarItem 
                  icon={Users} 
                  label="غرف المذاكرة والتركيز" 
                  active={activeTab === 'study-party'} 
                  onClick={() => handleTabChange('study-party')}
                />
              )}
              {isSocialHubEnabled && (
                <SidebarItem 
                  icon={MessageSquare} 
                  label="ملتقى الطلاب" 
                  active={activeTab === 'social'} 
                  onClick={() => handleTabChange('social')}
                />
              )}
              {isChatEnabled && (
                <SidebarItem 
                  icon={MessagesSquare} 
                  label="المحادثات والتواصل" 
                  active={activeTab === 'chat'} 
                  onClick={() => handleTabChange('chat')}
                />
              )}
              {isSuperAdmin && (
                <SidebarItem 
                  icon={Crown} 
                  label="👑 لوحة القيادة الوطنية" 
                  active={activeTab === 'super-admin'} 
                  onClick={() => handleTabChange('super-admin')}
                />
              )}
              {(activeRole === 'super_admin' || activeRole === 'school_admin') && (
                <SidebarItem 
                  icon={Building2} 
                  label="المدارس" 
                  active={activeTab === 'schools'} 
                  onClick={() => handleTabChange('schools')}
                />
              )}
              {isSuperAdmin && (
                <SidebarItem 
                  icon={ClipboardCheck} 
                  label="لوحة المعلم" 
                  active={activeTab === 'teacher-dashboard'} 
                  onClick={() => handleTabChange('teacher-dashboard')}
                />
              )}
              {(activeRole === 'super_admin' || activeRole === 'school_admin') && (
                <>
                  <SidebarItem 
                    icon={Users} 
                    label="الأعضاء" 
                    active={activeTab === 'members'} 
                    onClick={() => handleTabChange('members')}
                  />
                  <SidebarItem 
                    icon={Users} 
                    label="إدارة المستخدمين" 
                    active={activeTab === 'user-management'} 
                    onClick={() => handleTabChange('user-management')}
                  />
                  {activeRole === 'super_admin' && (
                    <SidebarItem 
                      icon={CreditCard} 
                      label="خطط الاشتراكات والنقاط" 
                      active={activeTab === 'subscriptions'} 
                      onClick={() => handleTabChange('subscriptions')}
                    />
                  )}
                </>
              )}
            </>
          )}
          <SidebarItem 
            icon={SettingsIcon} 
            label="الإعدادات" 
            active={activeTab === 'settings'} 
            lockBadge={isGuest ? '🔒' : undefined}
            onClick={() => {
              if (isGuest) {
                setGuestLockModal({
                  isOpen: true,
                  title: 'إعدادات الحساب متاحة للطلاب المسجلين',
                  description: 'سجّل حسابك المجاني لتخصيص بياناتك، ربط مدرستك، وتحديد خيارات التعلم المفضلة.'
                });
                return;
              }
              handleTabChange('settings');
            }}
          />
        </nav>

        {/* Guest Registration Promo Card in Sidebar */}
        {isGuest && (
          <div className="p-3.5 m-3 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl space-y-2.5 text-right">
            <div className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
              <span>ارتقِ بتجربتك التعليمية 🚀</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              أنشئ حسابك المجاني في ثوانٍ لفتح جميع وحدات المنهج، تفعيل المعلم الذكي DeepTutor، والتفاعل الكامل!
            </p>
            <button
              onClick={() => {
                const currentPath = window.location.pathname + window.location.search;
                navigate(`/auth?mode=signup&redirect=${encodeURIComponent(currentPath)}`);
              }}
              className="w-full py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>إنشاء حساب مجاني</span>
            </button>
          </div>
        )}

        <div className="p-4 border-t border-slate-100 dark:border-slate-900">
          <button 
            onClick={handleSignOut}
            className="flex items-center gap-3 w-full p-3 text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-all duration-200 font-bold cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            <span>{isGuest ? 'الخروج من وضع الزائر' : 'تسجيل الخروج'}</span>
          </button>
        </div>
      </aside>
    )}

      {/* Main Content */}
      <main
        onScroll={isInsideNativeApp && !isLearningMode ? handleDashboardScroll : undefined}
        className={cn("w-full flex-1", isLearningMode ? "h-screen overflow-hidden p-0 m-0" : "overflow-y-auto")}
      >
        {!isLearningMode && (
          <header
            className={cn(
              "bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/10 flex items-center justify-between sticky top-0 z-30 shadow-xs dark:shadow-2xl transition-transform duration-200",
              isInsideNativeApp ? "px-3 py-2" : "p-4 md:p-5",
              isInsideNativeApp && !isHeaderVisible && "-translate-y-full pointer-events-none"
            )}
          >
          <div className="flex items-center gap-3">
            <button 
              className="md:hidden p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>
            {/* Title — right side */}
            <h2 className="text-base sm:text-lg md:text-2xl font-black text-slate-900 dark:text-white truncate max-w-[220px] sm:max-w-xs md:max-w-none tracking-tight flex items-center gap-2">
              {activeTab === 'super-admin' ? 'مركز القيادة والتحكم الوطني' :
               activeTab === 'school-admin' ? 'لوحة إدارة المدرسة المتكاملة' :
               activeTab === 'dashboard' ? `مرحباً بك، ${getGreetingFirstName(profile?.full_name)}!` : 
               activeTab === 'courses-v2' ? 'المدرسة الرقمية الذكية' :
               activeTab === 'courses' ? 'المناهج الدراسية' :
               activeTab === 'deeptutor' ? 'المعلم الذكي AI' :
               activeTab === 'members' ? 'أعضاء المدرسة' :
               activeTab === 'progress' ? 'التقدم الدراسي' :
               activeTab === 'study-party' ? 'غرف المذاكرة والتركيز' :
               activeTab === 'social' ? 'ملتقى الطلاب' :
               activeTab === 'teacher-dashboard' ? 'بوابة المعلم الذكية' :
               activeTab === 'teachers' ? 'دليل المعلمين المتميزين 🇾🇪' :
               activeTab === 'schools' ? 'إدارة المدارس' : 'لوحة التحكم'}
              <span className="hidden sm:inline-block text-[9px] font-black px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-mono">
                SMART LMS
              </span>
            </h2>
          </div>

          {/* Left side: School + Role · Notification · Avatar */}
          <div className="flex items-center gap-2 md:gap-3">
            {/* School + Role tenant switcher */}
            <div className="relative hidden md:block">
              <button 
                onClick={() => setIsTenantMenuOpen(!isTenantMenuOpen)}
                className="flex items-center gap-2 text-right group cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-white/15 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/20 shadow-xs text-slate-800 dark:text-slate-200 text-xs md:text-sm font-bold">
                    <School className="w-3.5 h-3.5 md:w-4 md:h-4 text-sky-600 dark:text-sky-400" />
                    <span className="truncate max-w-[80px] sm:max-w-[120px]">{activeTenant?.name || 'لم يتم اختيار مدرسة'}</span>
                  </div>
                  <span className="hidden sm:inline-flex items-center justify-center px-2.5 py-1.5 bg-sky-600 dark:bg-[#000080] text-white rounded-xl text-[10px] md:text-xs font-black uppercase tracking-wider shadow-sm border border-sky-500/50 dark:border-[#000080]/50">
                    {activeRole === 'super_admin' ? 'مدير عام' : activeRole === 'supervisor' ? 'موجه وزارة 🇾🇪' : activeRole === 'school_admin' ? 'مدير مدرسة' : activeRole === 'teacher' ? 'معلم' : activeRole === 'student' ? 'طالب' : activeRole === 'parent' ? 'ولي أمر' : 'زائر'}
                  </span>
                  <ChevronDown className={cn("w-3.5 h-3.5 md:w-4 md:h-4 text-slate-600 dark:text-slate-300 transition-transform", isTenantMenuOpen && "rotate-180")} />
                </div>
              </button>

              <AnimatePresence>
                {isTenantMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsTenantMenuOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 overflow-hidden"
                    >
                      <div className="p-3 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest px-3">تبديل المدرسة</span>
                      </div>
                      <div className="p-2 space-y-1">
                        {memberships.map((membership) => (
                          <button
                            key={membership.tenant_id}
                            onClick={() => {
                              setActiveTenant(membership.tenants);
                              setIsTenantMenuOpen(false);
                            }}
                            className={cn(
                              "w-full text-left p-3 rounded-xl transition-all flex items-center justify-between group cursor-pointer",
                              activeTenant?.id === membership.tenant_id ? "bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 font-bold" : "hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200"
                            )}
                          >
                            <div>
                              <div className="font-bold text-sm flex items-center gap-2">
                                {membership.tenants.name}
                                {membership.tenants.status === 'pending' && (
                                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                                )}
                              </div>
                              <div className="text-[10px] uppercase font-bold opacity-60">{membership.role}</div>
                            </div>
                            {activeTenant?.id === membership.tenant_id && (
                              <div className="w-2 h-2 bg-sky-600 rounded-full" />
                            )}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Points & Subscription Floating Pill */}
            <div className="hidden sm:block">
              <PointsHeaderWidget />
            </div>

            {/* App Download Page Link */}
            {!isInsideNativeApp && (
              <button
                onClick={() => navigate('/download')}
                className="hidden sm:flex px-2.5 sm:px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-gradient-to-r dark:from-sky-500/20 dark:to-indigo-500/20 hover:bg-sky-100 dark:hover:from-sky-500/30 dark:hover:to-indigo-500/30 border border-sky-200 dark:border-sky-400/30 text-sky-700 dark:text-sky-300 hover:text-sky-900 dark:hover:text-white items-center gap-1.5 transition-all duration-300 shadow-xs text-xs font-bold cursor-pointer"
                title="تحميل تطبيق الهاتف (iOS & Android)"
              >
                <Smartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>تحميل التطبيق</span>
              </button>
            )}

            {/* Theme Mode Toggle Button (Dark / Normal) */}
            <button
              onClick={toggleTheme}
              className="hidden sm:flex w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-amber-300 hover:text-slate-900 dark:hover:text-white items-center justify-center transition-all duration-300 shadow-xs cursor-pointer"
              title={themeMode === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي الفاخر'}
            >
              {themeMode === 'dark' ? <Sun className="w-4 h-4 text-amber-500 dark:text-amber-400" /> : <Moon className="w-4 h-4 text-sky-600 dark:text-cyan-400" />}
            </button>

            {/* Notification */}
            <div className="p-0.5 sm:p-1 text-slate-300">
              <NotificationSystem />
            </div>

            {/* User Avatar Menu Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                title="خيارات الحساب والملف الشخصي"
                aria-label="قائمة المستخدم"
              >
                <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-white/20 overflow-hidden border-2 border-[#000080]/30 shadow-md shrink-0">
                  {profile?.avatar_url ? (
                    <img src={resolveUrl(profile.avatar_url)} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-sky-600 text-white font-black text-sm md:text-base">
                      {profile?.full_name?.[0] || 'U'}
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
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-0 mt-2.5 w-72 bg-slate-900/95 backdrop-blur-2xl border border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden text-right"
                    >
                      {/* User Info Header */}
                      <div className="p-4 border-b border-slate-800/80 bg-slate-800/40">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-full overflow-hidden border border-white/20 shrink-0 bg-sky-600/20">
                            {profile?.avatar_url ? (
                              <img src={resolveUrl(profile.avatar_url)} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-sky-600 text-white font-bold text-base">
                                {profile?.full_name?.[0] || 'U'}
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-black text-sm text-white truncate">
                              {profile?.full_name || 'مستخدم المنصة'}
                            </div>
                            <div className="text-xs text-slate-400 truncate dir-ltr text-right">
                              {profile?.username ? `@${profile.username}` : user?.email || ''}
                            </div>
                            <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-sky-500/15 text-sky-400 border border-sky-500/20">
                              {activeRole === 'super_admin' ? 'مدير عام' : activeRole === 'supervisor' ? 'موجه وزارة 🇾🇪' : activeRole === 'school_admin' ? 'مدير مدرسة' : activeRole === 'teacher' ? 'معلم' : activeRole === 'student' ? 'طالب' : activeRole === 'parent' ? 'ولي أمر' : 'مستخدم'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Menu Items */}
                      <div className="p-2 space-y-1">
                        <button
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            navigate('/settings?tab=profile');
                          }}
                          className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center group-hover:bg-sky-500/20 transition-colors shrink-0">
                            <User className="w-4 h-4" />
                          </div>
                          <div className="flex-1">
                            <div className="text-xs font-bold text-slate-200 group-hover:text-white">الملف الشخصي</div>
                            <div className="text-[10px] text-slate-400">تعديل بيانات الحساب والاسم</div>
                          </div>
                        </button>

                        {activeRole !== 'teacher' && (
                          <button
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              navigate('/settings?tab=academic');
                            }}
                            className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                          >
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors shrink-0">
                              <GraduationCap className="w-4 h-4" />
                            </div>
                            <div className="flex-1">
                              <div className="text-xs font-bold text-slate-200 group-hover:text-white">البيانات الأكاديمية والتصنيف</div>
                              <div className="text-[10px] text-slate-400">تخصيص الصف، المواد، والمدرسة</div>
                            </div>
                          </button>
                        )}

                        {activeRole !== 'teacher' && (
                          <button
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              navigate('/settings?tab=learning');
                            }}
                            className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                          >
                            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center group-hover:bg-amber-500/20 transition-colors shrink-0">
                              <Zap className="w-4 h-4" />
                            </div>
                            <div className="flex-1">
                              <div className="text-xs font-bold text-slate-200 group-hover:text-white">التعلم التكيفي الذكي</div>
                              <div className="text-[10px] text-slate-400">أسلوب ومستوى صعوبة المحتوى</div>
                            </div>
                          </button>
                        )}

                        {activeRole === 'teacher' && (
                          <div className="md:hidden space-y-1">
                            <button
                              onClick={() => {
                                setIsUserMenuOpen(false);
                                navigate('/teacher-dashboard?tab=lesson-planner');
                              }}
                              className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                            >
                              <div className="w-8 h-8 rounded-lg bg-violet-500/10 text-violet-400 flex items-center justify-center group-hover:bg-violet-500/20 transition-colors shrink-0">
                                <FileText className="w-4 h-4" />
                              </div>
                              <div className="flex-1">
                                <div className="text-xs font-bold text-slate-200 group-hover:text-white">دفتر التحضير</div>
                                <div className="text-[10px] text-slate-400">خطط الدروس والطباعة</div>
                              </div>
                            </button>

                            <button
                              onClick={() => {
                                setIsUserMenuOpen(false);
                                navigate('/teacher-dashboard?tab=public-profile');
                              }}
                              className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                            >
                              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors shrink-0">
                                <User className="w-4 h-4" />
                              </div>
                              <div className="flex-1">
                                <div className="text-xs font-bold text-slate-200 group-hover:text-white">ملفي التعريفي والموارد</div>
                                <div className="text-[10px] text-slate-400">الصفحة الترويجية أمام الطلاب</div>
                              </div>
                            </button>

                            {isChatEnabled && (
                              <button
                                onClick={() => {
                                  setIsUserMenuOpen(false);
                                  handleTabChange('chat');
                                }}
                                className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                              >
                                <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center group-hover:bg-cyan-500/20 transition-colors shrink-0">
                                  <MessagesSquare className="w-4 h-4" />
                                </div>
                                <div className="flex-1">
                                  <div className="text-xs font-bold text-slate-200 group-hover:text-white">الرسائل والمحادثات</div>
                                  <div className="text-[10px] text-slate-400">التواصل المباشر مع الطلاب</div>
                                </div>
                              </button>
                            )}
                          </div>
                        )}

                        <button
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            navigate('/settings?tab=security');
                          }}
                          className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center group-hover:bg-purple-500/20 transition-colors shrink-0">
                            <Lock className="w-4 h-4" />
                          </div>
                          <div className="flex-1">
                            <div className="text-xs font-bold text-slate-200 group-hover:text-white">الأمان وكلمة المرور</div>
                            <div className="text-[10px] text-slate-400">تغيير كلمة المرور والحماية</div>
                          </div>
                        </button>

                        <button
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            navigate(activeRole === 'super_admin' ? '/subscriptions?tab=admin' : '/subscriptions');
                          }}
                          className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors shrink-0">
                            <CreditCard className="w-4 h-4" />
                          </div>
                          <div className="flex-1">
                            <div className="text-xs font-bold text-slate-200 group-hover:text-white">
                              {activeRole === 'super_admin' ? 'إدارة الاشتراكات والنقاط' : 'الاشتراكات ورصيد النقاط'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {activeRole === 'super_admin' ? 'تهيئة الخطط وسياسات النقاط' : 'باقات الاشتراك وتفعيل القسائم'}
                            </div>
                          </div>
                        </button>

                        {(isSupervisor || isSuperAdmin) && (
                          <button
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              navigate('/moe-inspection');
                            }}
                            className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-emerald-500/10 text-emerald-300 hover:text-emerald-200 group"
                          >
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500/30 transition-colors shrink-0">
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div className="flex-1">
                              <div className="text-xs font-bold text-emerald-300 group-hover:text-emerald-200">بوابة التوجيه والرقابة الوزارية 🇾🇪</div>
                              <div className="text-[10px] text-slate-400">لوحة الموجهين وتدقيق المناهج</div>
                            </div>
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            navigate('/download');
                          }}
                          className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center group-hover:bg-sky-500/20 transition-colors shrink-0">
                            <Smartphone className="w-4 h-4" />
                          </div>
                          <div className="flex-1">
                            <div className="text-xs font-bold text-slate-200 group-hover:text-white">تطبيق الهواتف الذكية</div>
                            <div className="text-[10px] text-slate-400">تنزيل تطبيق iOS & Android</div>
                          </div>
                        </button>

                        {/* Theme Mode Toggle inside User Dropdown */}
                        <button
                          onClick={() => {
                            toggleTheme();
                          }}
                          className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 hover:bg-white/5 text-slate-200 hover:text-white group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center group-hover:bg-amber-500/20 transition-colors shrink-0">
                            {themeMode === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-400" />}
                          </div>
                          <div className="flex-1">
                            <div className="text-xs font-bold text-slate-200 group-hover:text-white">
                              {themeMode === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {themeMode === 'dark' ? 'التبديل إلى المظهر الفاتح' : 'التبديل إلى المظهر الداكن'}
                            </div>
                          </div>
                        </button>
                      </div>

                      {/* Sign Out Action */}
                      <div className="p-2 border-t border-slate-800/80 bg-rose-500/5">
                        <button
                          onClick={handleSignOut}
                          className="w-full p-2.5 rounded-xl transition-all flex items-center gap-3 text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 group font-bold"
                        >
                          <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center group-hover:bg-rose-500/20 transition-colors shrink-0">
                            <LogOut className="w-4 h-4" />
                          </div>
                          <div className="text-xs">تسجيل الخروج</div>
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>
      )}

      <div className={cn(
          isLearningMode ? "w-full h-full p-0 m-0" : cn("max-w-7xl mx-auto relative p-3 sm:p-4 md:p-8 space-y-4 md:space-y-8", isInsideNativeApp ? "pb-8" : "pb-28")
        )}>
          {activeTenant?.status === 'pending' && (
            <div className="absolute inset-x-4 md:inset-x-8 top-4 md:top-8 bottom-0 bg-slate-50/80 backdrop-blur-[2px] z-[5] rounded-3xl flex items-center justify-center p-6 text-center">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-md bg-white p-8 rounded-3xl shadow-2xl border border-amber-100"
              >
                <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-500 mx-auto mb-6">
                  <Shield className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-3">التفعيل مطلوب</h3>
                <p className="text-slate-500 font-medium mb-6">
                  هذه المدرسة حالياً في حالة "مسودة". {isSuperAdmin ? 'يرجى مشاركة رابط الدعوة مع مدير المدرسة لتفعيل هذا الفرع.' : 'يجب على مدير المدرسة قبول الدعوة قبل أن يصبح المحتوى متاحاً.'}
                </p>
                {isSuperAdmin && (
                  <button 
                    onClick={() => handleTabChange('schools')}
                    className="px-6 py-3 bg-sky-600 text-white rounded-xl font-bold hover:bg-sky-700 transition-all shadow-lg shadow-sky-100"
                  >
                    عرض رابط الدعوة
                  </button>
                )}
              </motion.div>
            </div>
          )}

          <Suspense fallback={
            <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center space-y-4" dir="rtl">
              <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 animate-pulse">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">جاري تحميل المحتوى...</p>
                <p className="text-xs text-slate-400">تقنية التوفير الفائق لبيانات الإنترنت</p>
              </div>
            </div>
          }>
            <Routes>
              <Route path="/" element={<Navigate to={activeRole === 'school_admin' ? "/school-admin" : isParentOrAdmin ? "/dashboard" : "/courses-v2"} replace />} />
              <Route path="/dashboard" element={
                activeRole === 'parent' ? <ParentDashboard /> : (
                  activeRole === 'student' ? <Navigate to="/courses-v2" replace /> : (
                    <>
                    {activeRole === 'student' && (
                      <section className="bg-blue-900 rounded-[2rem] p-6 md:p-8 text-white relative overflow-hidden shadow-2xl mt-4 md:mt-0">
                        <div className="absolute left-0 top-0 w-64 h-64 bg-sky-500/20 rounded-full -translate-y-1/2 -translate-x-1/2 blur-3xl" />
                        <div className="absolute right-0 bottom-0 w-64 h-64 bg-cyan-500/20 rounded-full translate-y-1/2 translate-x-1/2 blur-3xl" />
                        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 pb-2 text-right">
                          <div className="space-y-3">
                            <h3 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight">تابع التعلم</h3>
                            <p className="text-sky-100 max-w-md text-xs sm:text-sm md:text-base leading-relaxed">استكمل من حيث توقفت وحقق أهدافك التعليمية اليومية لتتصدر لوحة المتصدرين!</p>
                          </div>
                          {recentCourses.length > 0 ? (
                            <button 
                              onClick={() => navigate(`/courses/${recentCourses[0].slug || recentCourses[0].id}`)}
                              className="bg-sky-500 text-white w-full md:w-auto px-8 py-4 rounded-2xl font-black hover:bg-sky-400 transition-all shadow-xl shadow-sky-500/20 flex items-center justify-center gap-3 text-lg"
                            >
                              <Play className="w-6 h-6 fill-current" />
                              استئناف: {recentCourses[0].title}
                            </button>
                          ) : (
                            <button 
                              onClick={() => handleTabChange('courses')}
                              className="bg-white text-sky-600 px-8 py-4 rounded-2xl font-bold hover:bg-slate-50 transition-all shadow-xl shadow-sky-900/20"
                            >
                              تصفح المواد الدراسية
                            </button>
                          )}
                        </div>
                      </section>
                    )}
                    {activeRole === 'student' && <GamificationWidget />}
                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {stats.map((stat, i) => (
                        <motion.div
                          key={stat.label}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.1 }}
                          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
                        >
                          <div className="flex items-center justify-between mb-4">
                            <div className={stat.color + " p-3 rounded-xl text-white shadow-lg shadow-blue-100"}>
                              <stat.icon className="w-6 h-6" />
                            </div>
                          </div>
                          <div className="text-3xl font-bold text-slate-900">{stat.value}</div>
                          <div className="text-slate-500 font-medium">{stat.label}</div>
                        </motion.div>
                      ))}
                    </div>

                    {/* Recent Activity */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                      <div className={activeRole === 'student' ? "lg:col-span-2 space-y-8" : "lg:col-span-3 space-y-8"}>

                        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                          <div className="p-6 border-b border-slate-200 flex items-center justify-between flex-row-reverse">
                            <h3 className="font-bold text-slate-900">آخر الأخبار والإعلانات</h3>
                            <button onClick={() => handleTabChange('social')} className="text-sky-600 text-sm font-semibold hover:underline">عرض الكل</button>
                          </div>
                          <div className="p-6 space-y-4">
                            {recentNews.length > 0 ? recentNews.map((item) => (
                              <div 
                                key={item.id} 
                                onClick={() => handleTabChange('social')}
                                className="p-4 bg-sky-50/50 rounded-xl border border-sky-100/50 cursor-pointer hover:bg-sky-50 hover:border-sky-300 transition-all group"
                              >
                                <h4 className="font-bold text-sky-900 flex items-center justify-between flex-row-reverse">
                                  إعلان هـام
                                  <ChevronRight className="w-4 h-4 text-sky-300 group-hover:text-sky-600 transition-colors rotate-180" />
                                </h4>
                                <p className="text-sm text-sky-700 mt-1 whitespace-pre-wrap line-clamp-2 text-right">
                                  {item.content}
                                </p>
                                <span className="text-[10px] font-bold text-sky-400 uppercase mt-2 block text-right">
                                  {formatRelativeTime(item.created_at)}
                                </span>
                              </div>
                            )) : (
                              <div className="text-center py-4 text-slate-400 text-sm italic">
                                لا توجد إعلانات حديثة.
                              </div>
                            )}
                          </div>
                        </section>
                      </div>

                      {activeRole === 'student' && (
                        <div className="lg:col-span-1 space-y-8">
                          <PublicActivityFeed />
                        </div>
                      )}
                    </div>
                  </>
                ))
              } />

              <Route path="/school-admin/*" element={isMobile ? <Navigate to="/" replace /> : <SchoolAdminDashboard />} />
              <Route path="/schools" element={isMobile ? <Navigate to="/" replace /> : <SchoolManagement />} />
              <Route path="/school-settings" element={isMobile ? <Navigate to="/" replace /> : <SchoolSettings />} />
              <Route path="/courses/*" element={isMobile ? <Navigate to="/courses-v2" replace /> : <CourseList />} />
              <Route path="/courses-v2/*" element={<CourseListV2 />} />
              <Route path="/teachers" element={<TeachersList />} />
              <Route path="/my-bookings" element={isGuest ? <GuestLockedFeatureTeaser feature="bookings" /> : <MyBookingsView />} />
              <Route path="/parent-bookings" element={<MyBookingsView isParentView={true} />} />
              <Route path="/bookings" element={<MyBookingsView isParentView={activeRole === 'parent'} />} />
              <Route path="/deeptutor/*" element={isGuest ? <GuestLockedFeatureTeaser feature="deeptutor" /> : <DeepTutorPage />} />
              <Route path="/my-courses/*" element={isMobile ? <Navigate to="/courses-v2?enrolled=true" replace /> : <CourseList onlyEnrolled />} />
              <Route path="/simulators" element={<SimulatorLab />} />
              <Route path="/members" element={<MemberList />} />
              <Route path="/user-management" element={<UserManagement />} />
              <Route path="/progress" element={isGuest ? <GuestLockedFeatureTeaser feature="progress" /> : <ProgressTracker />} />
              <Route path="/children" element={<ManagedUsers />} />
              <Route path="/subscriptions" element={isGuest ? <GuestLockedFeatureTeaser feature="subscriptions" /> : <SubscriptionManagement />} />
              <Route path="/integrations" element={<IntegrationManager />} />
              <Route path="/asset-sync" element={<GDriveAssetSync />} />
              <Route path="/system-users" element={<GlobalUserManagement />} />
              <Route path="/social" element={<FeatureGuard feature="social-hub"><SocialHub /></FeatureGuard>} />
              <Route path="/study-party" element={<FeatureGuard feature="study-party"><StudyParty /></FeatureGuard>} />
              <Route path="/chat/*" element={<FeatureGuard feature="chat">{isGuest ? <GuestLockedFeatureTeaser feature="chat" /> : <ChatLayout />}</FeatureGuard>} />
              <Route path="/messages/*" element={<Navigate to="/chat" replace />} />
              <Route path="/contacts/*" element={<Navigate to="/chat?tab=contacts" replace />} />
              <Route path="/demo" element={<LearningContentDemo />} />
              <Route path="/settings" element={isGuest ? <GuestLockedFeatureTeaser feature="settings" /> : <Settings />} />
              <Route path="/teacher-dashboard/*" element={<TeacherDashboard />} />
              <Route path="/super-admin/*" element={isMobile ? <Navigate to="/" replace /> : <SuperAdminDashboard />} />
              <Route path="/moe-inspection/*" element={isMobile ? <Navigate to="/" replace /> : <MoeSupervisionDashboard />} />
              <Route path="/supervision" element={<Navigate to={isMobile ? "/" : "/moe-inspection"} replace />} />
              <Route path="/admin" element={<Navigate to={isMobile ? "/" : "/super-admin"} replace />} />
              <Route path="/classroom/:id" element={<ClassroomTest />} />
            </Routes>
          </Suspense>
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      {!shouldHideBottomNav && (
        <div className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-950/95 backdrop-blur-lg border-t border-slate-200/90 dark:border-slate-800 pb-safe z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.08)] dark:shadow-[0_-10px_40px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-around px-1.5 py-1.5">
            {activeRole === 'school_admin' ? (
              <>
                <BottomNavItem 
                  icon={School} 
                  label="المدرسة" 
                  active={activeTab === 'school-admin' && (!location.search || location.search.includes('tab=overview'))} 
                  onClick={() => navigate('/school-admin')}
                />
                <BottomNavItem 
                  icon={GraduationCap} 
                  label="الطلاب" 
                  active={activeTab === 'school-admin' && location.search.includes('tab=students')} 
                  onClick={() => navigate('/school-admin?tab=students')}
                />
                <BottomNavItem 
                  icon={Users} 
                  label="المعلمون" 
                  active={activeTab === 'school-admin' && location.search.includes('tab=teachers')} 
                  onClick={() => navigate('/school-admin?tab=teachers')}
                />
                <BottomNavItem 
                  icon={FileText} 
                  label="الطباعة" 
                  active={activeTab === 'school-admin' && location.search.includes('tab=print')} 
                  onClick={() => navigate('/school-admin?tab=print')}
                />
                <BottomNavItem 
                  icon={SettingsIcon} 
                  label="الإعدادات" 
                  active={activeTab === 'school-admin' && location.search.includes('tab=settings')} 
                  onClick={() => navigate('/school-admin?tab=settings')}
                />
              </>
            ) : activeRole === 'teacher' ? (
              <>
                <BottomNavItem 
                  icon={ClipboardCheck} 
                  label="الرئيسية" 
                  active={activeTab === 'teacher-dashboard' && (!location.search || location.search.includes('tab=overview') || location.search.includes('tab=dashboard'))} 
                  onClick={() => navigate('/teacher-dashboard?tab=overview')}
                />
                <BottomNavItem 
                  icon={BookOpen} 
                  label="المقررات" 
                  active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=courses') || location.search.includes('tab=curriculum'))} 
                  onClick={() => navigate('/teacher-dashboard?tab=courses')}
                />
                <BottomNavItem 
                  icon={School} 
                  label="الفصول" 
                  active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=classes') || location.search.includes('tab=students') || location.search.includes('tab=batches'))} 
                  onClick={() => navigate('/teacher-dashboard?tab=classes')}
                />
                <BottomNavItem 
                  icon={FileCheck2} 
                  label="الاختبارات" 
                  active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=quiz-studio') || location.search.includes('tab=exams'))} 
                  onClick={() => navigate('/teacher-dashboard?tab=quiz-studio')}
                />
                <BottomNavItem 
                  icon={Calendar} 
                  label="الحجوزات" 
                  active={activeTab === 'teacher-dashboard' && (location.search.includes('tab=tutoring') || location.search.includes('tab=bookings') || location.search.includes('tab=store'))} 
                  onClick={() => navigate('/teacher-dashboard?tab=tutoring')}
                />
              </>
            ) : activeRole === 'parent' ? (
              <>
                <BottomNavItem 
                  icon={LayoutDashboard} 
                  label="لوحة الأبناء" 
                  active={activeTab === 'dashboard'} 
                  onClick={() => handleTabChange('dashboard')}
                />
                <BottomNavItem 
                  icon={Sparkles} 
                  label="المناهج" 
                  active={activeTab === 'courses-v2'} 
                  onClick={() => handleTabChange('courses-v2')}
                />
                {isStudyPartyEnabled ? (
                  <BottomNavItem 
                    icon={Users} 
                    label="جلسة المذاكرة" 
                    active={activeTab === 'study-party'} 
                    onClick={() => handleTabChange('study-party')}
                  />
                ) : (
                  <BottomNavItem 
                    icon={Target} 
                    label="التقدم" 
                    active={activeTab === 'progress'} 
                    onClick={() => navigate('/settings?tab=progress')}
                  />
                )}
                <BottomNavItem 
                  icon={SettingsIcon} 
                  label="الإعدادات" 
                  active={activeTab === 'settings'} 
                  onClick={() => handleTabChange('settings')}
                />
              </>
            ) : activeRole === 'student' ? (
              <>
                <BottomNavItem 
                  icon={LayoutDashboard} 
                  label="لوحة التحكم" 
                  active={activeTab === 'courses-v2'} 
                  onClick={() => handleTabChange('courses-v2')}
                />
                <BottomNavItem 
                  icon={Zap} 
                  label="المعلم الذكي" 
                  active={activeTab === 'deeptutor'} 
                  onClick={() => {
                    if (isGuest) {
                      setGuestLockModal({
                        isOpen: true,
                        title: 'المعلم الذكي DeepTutor متاح للطلاب المسجلين',
                        description: 'معلمك الخصوصي بالذكاء الاصطناعي متاح على مدار 24 ساعة للإجابة عن أسئلتك وحل المسائل خطوة بخطوة. أنشئ حسابك المجاني في ثوانٍ لتفعيله!'
                      });
                      return;
                    }
                    handleTabChange('deeptutor');
                  }}
                />
                <BottomNavItem 
                  icon={Sparkles} 
                  label="المناهج" 
                  active={activeTab === 'courses-v2'} 
                  onClick={() => handleTabChange('courses-v2')}
                />
                <BottomNavItem 
                  icon={Trophy} 
                  label="تقدمي" 
                  active={activeTab === 'progress'} 
                  onClick={() => {
                    if (isGuest) {
                      setGuestLockModal({
                        isOpen: true,
                        title: 'سجل التقدم الدراسي متاح للطلاب المسجلين',
                        description: 'سجّل حسابك المجاني في ثوانٍ لحفظ نسب إتقان كل درس، كسب نقاط وجواهر التفوق، وإصدار شهادات الإنجاز.'
                      });
                      return;
                    }
                    handleTabChange('progress');
                  }}
                />
                <BottomNavItem 
                  icon={SettingsIcon} 
                  label="الإعدادات" 
                  active={activeTab === 'settings'} 
                  onClick={() => handleTabChange('settings')}
                />
              </>
            ) : activeRole === 'supervisor' ? (
              <>
                <BottomNavItem 
                  icon={ShieldCheck} 
                  label="الرقابة الوزارية" 
                  active={activeTab === 'moe-inspection' && (!location.search || location.search.includes('tab=overview'))} 
                  onClick={() => navigate('/moe-inspection')}
                />
                <BottomNavItem 
                  icon={BookOpen} 
                  label="مستكشف المناهج" 
                  active={activeTab === 'moe-inspection' && (location.search.includes('tab=explorer') || location.search.includes('tab=curriculum'))} 
                  onClick={() => navigate('/moe-inspection?tab=explorer')}
                />
                <BottomNavItem 
                  icon={FileText} 
                  label="طلبات التعديل" 
                  active={activeTab === 'moe-inspection' && location.search.includes('tab=amendments')} 
                  onClick={() => navigate('/moe-inspection?tab=amendments')}
                />
                <BottomNavItem 
                  icon={SettingsIcon} 
                  label="الإعدادات" 
                  active={activeTab === 'settings'} 
                  onClick={() => handleTabChange('settings')}
                />
              </>
            ) : (
              <>
                <BottomNavItem 
                  icon={LayoutDashboard} 
                  label="الإحصائيات" 
                  active={activeTab === 'dashboard'} 
                  onClick={() => handleTabChange('dashboard')}
                />
                <BottomNavItem 
                  icon={Sparkles} 
                  label="المناهج" 
                  active={activeTab === 'courses-v2'} 
                  onClick={() => handleTabChange('courses-v2')}
                />
                <BottomNavItem 
                  icon={SettingsIcon} 
                  label="الإعدادات" 
                  active={activeTab === 'settings'} 
                  onClick={() => handleTabChange('settings')}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Guest Lock Modal */}
      {guestLockModal && (
        <GuestLockModal
          isOpen={guestLockModal.isOpen}
          onClose={() => setGuestLockModal(null)}
          title={guestLockModal.title}
          description={guestLockModal.description}
        />
      )}
    </div>
  );
};

const BottomNavItem = ({ 
  icon: Icon, 
  label, 
  active = false, 
  badge,
  onClick 
}: { 
  icon: any, 
  label: string, 
  active?: boolean, 
  badge?: number | string,
  onClick?: () => void 
}) => (
  <button 
    onClick={onClick}
    type="button"
    className={cn(
      "flex flex-col items-center justify-center flex-1 py-1.5 gap-0.5 rounded-2xl transition-all relative min-h-[50px] select-none cursor-pointer",
      active ? "text-blue-600 dark:text-sky-400" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
    )}
  >
    {active && (
      <motion.div 
        layoutId="activeBottomTab"
        className="absolute top-0 inset-x-4 h-1 bg-blue-600 dark:bg-sky-400 rounded-b-full shadow-sm shadow-blue-500/40" 
      />
    )}
    <div className={cn(
      "p-1.5 rounded-xl transition-all duration-200 relative",
      active ? "bg-blue-500/15 dark:bg-sky-500/15 text-blue-600 dark:text-sky-400 scale-105" : "bg-transparent"
    )}>
      <Icon className="w-5 h-5 shrink-0" />
      {badge !== undefined && (
        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center leading-none shadow-sm">
          {badge}
        </span>
      )}
    </div>
    <span className={cn(
      "text-[11px] font-bold tracking-tight transition-all truncate max-w-[68px]",
      active ? "opacity-100 font-black text-blue-600 dark:text-sky-400" : "opacity-80 text-slate-600 dark:text-slate-400"
    )}>{label}</span>
  </button>
);

const SidebarItem = ({ 
  icon: Icon, 
  label, 
  active = false, 
  lockBadge,
  badgeText,
  onClick 
}: { 
  icon: any, 
  label: string, 
  active?: boolean, 
  lockBadge?: string,
  badgeText?: string,
  onClick?: () => void 
}) => (
  <button 
    onClick={onClick}
    className={cn(
      "flex items-center justify-between w-full p-3 rounded-xl font-bold transition-all duration-200 relative overflow-hidden cursor-pointer",
      active 
        ? "bg-sky-50 dark:bg-gradient-to-r dark:from-sky-500/15 dark:to-indigo-500/15 text-sky-700 dark:text-sky-400 border-r-4 border-sky-600 dark:border-sky-500 shadow-xs dark:shadow-md dark:shadow-sky-500/5 font-black" 
        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
    )}
  >
    <div className="flex items-center gap-3 min-w-0">
      <Icon className={cn("w-5 h-5 shrink-0 transition-transform duration-200", active ? "scale-110 text-sky-600 dark:text-sky-400" : "text-slate-500 dark:text-slate-400")} />
      <span className="text-sm truncate">{label}</span>
    </div>
    {lockBadge && (
      <span className="text-[10px] text-amber-400 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 font-bold shrink-0">
        {lockBadge}
      </span>
    )}
    {badgeText && (
      <span className="text-[10px] text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 font-bold shrink-0">
        {badgeText}
      </span>
    )}
  </button>
);
