import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { GamificationOverlay } from './components/GamificationOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';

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
const PublicSchoolPage = lazy(() =>
  import('./pages/PublicSchoolPage').then((m) => ({ default: m.PublicSchoolPage }))
);
const TeachersDirectoryPage = lazy(() =>
  import('./pages/TeachersDirectoryPage').then((m) => ({ default: m.TeachersDirectoryPage }))
);

/** Shown only while a route chunk streams in — matches the app's dark shell. */
function RouteFallback() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center" dir="rtl">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-[11px] font-bold text-slate-400">جاري التحميل...</span>
      </div>
    </div>
  );
}

/** Remove the inline HTML splash preloader once React has taken over */
function dismissHtmlSplash() {
  const el = document.getElementById('splash-preloader');
  if (el) {
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 400);
  }
}

// Global safety fallback: force remove splash after 1.5s max even if auth is delayed
if (typeof window !== 'undefined') {
  setTimeout(() => dismissHtmlSplash(), 1200);
  window.addEventListener('load', () => setTimeout(dismissHtmlSplash, 500));
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, memberships, activeTenant, isGuest } = useAuth();
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  if (!user && !isGuest) {
    return <Navigate to="/auth" replace />;
  }

  // Guests are students and do not undergo mandatory student onboarding
  if (isGuest) {
    return <>{children}</>;
  }

  // Determine user role with robust fallbacks
  const admins = ['lms_yemen@outlook.com', 'halmontaser1@gmail.com'];
  const isDefaultAdmin = admins.includes(user?.email || '');
  const isParent = !isDefaultAdmin && (
    profile?.role === 'parent' ||
    (user?.user_metadata?.role as string | undefined) === 'parent' ||
    memberships.some(m => m.role === 'parent')
  );
  const isSuperAdmin = isDefaultAdmin || profile?.role === 'super_admin' || memberships.some(m => m.role === 'super_admin');
  const activeRole = isSuperAdmin 
    ? 'super_admin' 
    : isParent
      ? 'parent'
      : (profile?.role 
         || memberships.find(m => m.tenant_id === activeTenant?.id)?.role 
         || memberships[0]?.role 
         || (user?.user_metadata?.role as string | undefined));

  // Non-students (parents, super_admin, school_admin, teacher) NEVER need student onboarding!
  const isParentOrStaff = ['parent', 'super_admin', 'school_admin', 'teacher'].includes(activeRole || '');
  const isStudent = activeRole === 'student' || (!activeRole && !memberships.some(m => ['super_admin', 'parent', 'teacher', 'school_admin'].includes(m.role)));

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
  const { loading } = useAuth();

  // Dismiss HTML splash only when auth loading is finished
  useEffect(() => {
    if (!loading) {
      dismissHtmlSplash();
    }
  }, [loading]);

  if (loading) {
    // Return null to allow the HTML splash to remain visible without rendering a double-spinner
    return null;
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
      <Route path="/school/:slug" element={<PublicSchoolPage />} />
      <Route path="/s/:slug" element={<PublicSchoolPage />} />
      <Route path="/teachers" element={<TeachersDirectoryPage />} />
      <Route path="/teachers-directory" element={<TeachersDirectoryPage />} />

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
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppProvider>
            <ScrollToTop />
            <AppContent />
            <GamificationOverlay />
            <OfflineIndicator />
          </AppProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
