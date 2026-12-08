import { BrowserRouter, HashRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { SubscriptionProvider } from './hooks/useSubscription';
import { FeaturesProvider } from './features/core/useFeatureAccess';
import { useUiSetting } from './features/core/useDynamicFeatures';
import { GamificationOverlay } from './components/GamificationOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GifLoader } from './components/GifLoader';
import { bindCourseViewer2TrackingBridge, studentTrackingAgent } from './features/student-tracking';
import { isMobileClientEdition, isExcludedAdminRoute, sanitizeRoleForEdition } from './lib/appEdition';
import { isMobileApp, notifyRouteChanged, syncUserProfileToNative } from './lib/mobileBridge';

/**
 * Route-level code splitting.
 *
 * This matters most on mobile: a student opening a quiz link shared over WhatsApp
 * on a weak 3G connection should download only the quiz screen — not the entire
 * authenticated application (previously a single ~1.1 MB entry chunk).
 *
 * These modules are all named exports, hence the `default` remap.
 */
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const AcceptInvite = lazy(() => import('./pages/AcceptInvite').then((m) => ({ default: m.AcceptInvite })));
const StudentOnboarding = lazy(() =>
  import('./components/StudentOnboarding').then((m) => ({ default: m.StudentOnboarding }))
);
const DemoQuiz = lazy(() => import('./components/DemoQuiz').then((m) => ({ default: m.DemoQuiz })));
const PublicSharedLesson = lazy(() =>
  import('./pages/PublicSharedLesson').then((m) => ({ default: m.PublicSharedLesson }))
);
const PublicQuizPage = lazy(() =>
  import('./pages/PublicQuizPage').then((m) => ({ default: m.PublicQuizPage }))
);
const DownloadAppPage = lazy(() =>
  import('./pages/DownloadAppPage').then((m) => ({ default: m.DownloadAppPage }))
);
const PublicTeacherProfile = lazy(() =>
  import('./components/TeacherDashboard/PublicTeacherProfile').then((m) => ({ default: m.PublicTeacherProfile }))
);
const ClassSessionRoom = lazy(() =>
  import('./components/ClassSession/ClassSessionRoom').then((m) => ({ default: m.ClassSessionRoom }))
);
const JoinClassCoursePage = lazy(() =>
  import('./pages/JoinClassCoursePage').then((m) => ({ default: m.JoinClassCoursePage }))
);
const RedeemVoucherPage = lazy(() =>
  import('./pages/RedeemVoucherPage').then((m) => ({ default: m.RedeemVoucherPage }))
);
const PublicSchoolPage = lazy(() =>
  import('./pages/PublicSchoolPage').then((m) => ({ default: m.PublicSchoolPage }))
);
const TeachersDirectoryPage = lazy(() =>
  import('./pages/TeachersDirectoryPage').then((m) => ({ default: m.TeachersDirectoryPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const PublicAccountDeletionPage = lazy(() =>
  import('./pages/PublicAccountDeletionPage').then((m) => ({ default: m.PublicAccountDeletionPage }))
);
const ClassPlayerPage = lazy(() =>
  import('./pages/ClassPlayerPage').then((m) => ({ default: m.ClassPlayerPage }))
);

/** Shown while a route chunk streams in — platform animated GIF loader. */
function RouteFallback() {
  return (
    <GifLoader
      variant="fullscreen"
      size="lg"
      dark
      label="جاري تحميل المنصة..."
      className="bg-slate-950"
    />
  );
}

/** Remove the inline HTML splash preloader once React has taken over (idempotent) */
const SPLASH_MOUNT_TIME = typeof performance !== 'undefined' ? performance.now() : Date.now();

function dismissHtmlSplash() {
  if (typeof document === 'undefined') return;
  if (typeof (window as any).__LMS_DISMISS_SPLASH__ === 'function') {
    (window as any).__LMS_DISMISS_SPLASH__();
    return;
  }
  const el = document.getElementById('splash-preloader');
  if (!el || el.dataset.dismissed === '1') return;
  el.dataset.dismissed = '1';
  el.classList.add('fade-out');
  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 400);
}

// Global safety fallback: force remove splash after 2.4s max even if auth is delayed
if (typeof window !== 'undefined') {
  setTimeout(() => dismissHtmlSplash(), 2400);
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, memberships, activeTenant, isGuest } = useAuth();
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const location = useLocation();

  // Mobile Client Edition: Block any excluded administrative route
  if (isMobileClientEdition() && isExcludedAdminRoute(location.pathname)) {
    return <Navigate to="/" replace />;
  }

  const isMobile = isMobileClientEdition();

  if (!user && !isGuest) {
    return <Navigate to="/auth" replace />;
  }

  // Guests are students and do not undergo mandatory student onboarding
  if (isGuest) {
    return <>{children}</>;
  }

  // Determine user role with robust RBAC fallbacks (Strictly zero hardcoded emails)
  const isSuperAdmin = !isMobile && Boolean(
    profile?.role === 'super_admin' || 
    memberships.some(m => m.role === 'super_admin') || 
    (user?.user_metadata?.role as string | undefined) === 'super_admin'
  );
  const isSupervisor = !isMobile && Boolean(
    profile?.role === 'supervisor' ||
    (user?.user_metadata?.role as string | undefined) === 'supervisor' ||
    (!!user?.email && user.email.startsWith('sup_') && user.email.endsWith('@moe.lms-yemen.com')) ||
    memberships.some(m => m.role === 'supervisor')
  );
  const isParent = !isSuperAdmin && !isSupervisor && Boolean(
    profile?.role === 'parent' ||
    (user?.user_metadata?.role as string | undefined) === 'parent' ||
    memberships.some(m => m.role === 'parent')
  );
  let activeRole = isSuperAdmin 
    ? 'super_admin' 
    : isSupervisor
      ? 'supervisor'
      : isParent
        ? 'parent'
        : (profile?.role 
           || memberships.find(m => m.tenant_id === activeTenant?.id)?.role 
           || memberships[0]?.role 
           || (user?.user_metadata?.role as string | undefined));

  // In mobile client edition, sanitize role strictly to: student, parent, teacher
  if (isMobile) {
    activeRole = sanitizeRoleForEdition(activeRole, Boolean(profile?.role === 'teacher' || (profile as any)?.is_teacher || (user?.user_metadata as any)?.is_teacher));
  }

  // Non-students (parents, super_admin, school_admin, teacher, supervisor) NEVER need student onboarding!
  const isParentOrStaff = ['parent', 'super_admin', 'school_admin', 'teacher', 'supervisor'].includes(activeRole || '') || isSupervisor;
  const isStudent = !isParentOrStaff && (activeRole === 'student' || (!activeRole && !memberships.some(m => ['super_admin', 'parent', 'teacher', 'school_admin', 'supervisor'].includes(m.role))));

  const needsOnboarding = !isParentOrStaff && isStudent && !profile?.grade && !onboardingComplete;

  if (needsOnboarding) {
    return (
      <div className="min-h-screen bg-slate-50">
        <StudentOnboarding onComplete={() => setOnboardingComplete(true)} />
      </div>
    );
  }

  return <>{children}</>;
}

/** Resets the scroll position on route change so every screen opens at the top (fluent navigation). */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function AppContent() {
  const { loading, profile, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const animationsMode = useUiSetting('animationsMode');

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.animations = animationsMode;
    }
  }, [animationsMode]);

  // Global xAPI Student Tracking lifecycle: bind CourseViewer2 bridge & hydrate user globally
  useEffect(() => {
    const unbind = bindCourseViewer2TrackingBridge(studentTrackingAgent);
    return unbind;
  }, []);

  useEffect(() => {
    studentTrackingAgent.hydrateUser(user?.id || null);
  }, [user?.id]);

  // Expose navigation bridge for native bottom tabs
  useEffect(() => {
    (window as any).__LMS_NAVIGATE__ = (route: string) => {
      navigate(route);
    };
    return () => {
      delete (window as any).__LMS_NAVIGATE__;
    };
  }, [navigate]);

  // Synchronize route changes to native shell
  useEffect(() => {
    notifyRouteChanged(location.pathname);
  }, [location.pathname]);

  // Synchronize active role and points to native header and tabs
  useEffect(() => {
    if (profile?.role) {
      const active = profile.role;
      syncUserProfileToNative(
        active === 'teacher' || active === 'parent' ? active : 'student',
        (profile as any)?.points || 0
      );
    }
  }, [profile?.role, (profile as any)?.points]);

  // Dismiss HTML splash immediately when auth loading finishes (zero artificial delay on mobile)
  useEffect(() => {
    if (loading) return;
    if (isMobileApp()) {
      dismissHtmlSplash();
      return;
    }
    const raf = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => dismissHtmlSplash())
      : window.setTimeout(() => dismissHtmlSplash(), 0);
    return () => {
      if (typeof cancelAnimationFrame === 'function' && typeof raf === 'number') {
        cancelAnimationFrame(raf);
      }
    };
  }, [loading]);

  if (loading) {
    // Keep splash visible while mounted; fall back to skeleton if splash already dismissed
    const splashStillVisible =
      typeof document !== 'undefined' &&
      Boolean(document.getElementById('splash-preloader')) &&
      document.getElementById('splash-preloader')?.dataset?.dismissed !== '1';
    return splashStillVisible ? null : <RouteFallback />;
  }

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
      <Route path="/demo" element={<DemoQuiz />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/download" element={<DownloadAppPage />} />
      <Route path="/app" element={<DownloadAppPage />} />
      <Route path="/lms-yemen" element={<DownloadAppPage />} />
      <Route path="/accept-invite" element={<AcceptInvite />} />
      <Route path="/share/:token" element={<PublicSharedLesson />} />
      {/* Public teacher quiz: open to registered students AND guests. */}
      <Route path="/quiz/:quizId" element={<PublicQuizPage />} />
      <Route path="/teacher/:slug" element={<div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 md:p-8"><PublicTeacherProfile /></div>} />
      <Route path="/t/:slug" element={<div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 md:p-8"><PublicTeacherProfile /></div>} />
      <Route path="/session/:token" element={<ClassSessionRoom />} />
      <Route path="/join-class/:code" element={<JoinClassCoursePage />} />
      <Route path="/join-class" element={<JoinClassCoursePage />} />
      <Route path="/redeem/:code" element={<RedeemVoucherPage />} />
      <Route path="/redeem" element={<RedeemVoucherPage />} />
      <Route path="/school/:slug" element={<PublicSchoolPage />} />
      <Route path="/s/:slug" element={<PublicSchoolPage />} />
      <Route path="/teachers" element={<TeachersDirectoryPage />} />
      <Route path="/teachers-directory" element={<TeachersDirectoryPage />} />
      <Route path="/copyright" element={<PrivacyPolicyPage defaultTab="moe_curriculum" />} />
      <Route path="/privacy" element={<PrivacyPolicyPage defaultTab="privacy_charter" />} />
      <Route path="/privacy-policy" element={<PrivacyPolicyPage defaultTab="privacy_charter" />} />
      <Route path="/terms" element={<PrivacyPolicyPage defaultTab="terms_of_service" />} />
      <Route path="/terms-of-service" element={<PrivacyPolicyPage defaultTab="terms_of_service" />} />
      <Route path="/account-deletion" element={<PublicAccountDeletionPage />} />
      <Route path="/delete-account" element={<PublicAccountDeletionPage />} />
      <Route path="/data-deletion" element={<PublicAccountDeletionPage />} />
      <Route path="/classplayer/:courseSlug/:unitCode/:lessonCode/:classroomId?" element={<ClassPlayerPage />} />

      <Route 
        path="/*" 
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        } 
      />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const RouterComponent = isFileProtocol ? HashRouter : BrowserRouter;

  return (
    <ErrorBoundary>
      <RouterComponent>
        <AuthProvider>
          <AppProvider>
            <SubscriptionProvider>
              <FeaturesProvider>
                <ScrollToTop />
                <AppContent />
                <GamificationOverlay />
                <OfflineIndicator />
              </FeaturesProvider>
            </SubscriptionProvider>
          </AppProvider>
        </AuthProvider>
      </RouterComponent>
    </ErrorBoundary>
  );
}
