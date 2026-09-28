import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { AcceptInvite } from './pages/AcceptInvite';
import { StudentOnboarding } from './components/StudentOnboarding';
import { GamificationOverlay } from './components/GamificationOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DemoQuiz } from './components/DemoQuiz';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PublicSharedLesson } from './pages/PublicSharedLesson';
import { DownloadAppPage } from './pages/DownloadAppPage';
import { PublicTeacherProfile } from './components/TeacherDashboard/PublicTeacherProfile';
import { ClassSessionRoom } from './components/ClassSession/ClassSessionRoom';
import { JoinClassCoursePage } from './pages/JoinClassCoursePage';
import { PublicSchoolPage } from './pages/PublicSchoolPage';
import { useState, useEffect } from 'react';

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
  const { user, profile, memberships, activeTenant } = useAuth();
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  if (!user) {
    return <Navigate to="/auth" replace />;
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
    <Routes>
      <Route path="/demo" element={<DemoQuiz />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/download" element={<DownloadAppPage />} />
      <Route path="/app" element={<DownloadAppPage />} />
      <Route path="/lms-yemen" element={<DownloadAppPage />} />
      <Route path="/accept-invite" element={<AcceptInvite />} />
      <Route path="/share/:token" element={<PublicSharedLesson />} />
      <Route path="/teacher/:slug" element={<div className="min-h-screen bg-slate-950 p-4 md:p-8"><PublicTeacherProfile /></div>} />
      <Route path="/t/:slug" element={<div className="min-h-screen bg-slate-950 p-4 md:p-8"><PublicTeacherProfile /></div>} />
      <Route path="/session/:token" element={<ClassSessionRoom />} />
      <Route path="/join-class/:code" element={<JoinClassCoursePage />} />
      <Route path="/school/:slug" element={<PublicSchoolPage />} />
      <Route path="/s/:slug" element={<PublicSchoolPage />} />

      <Route 
        path="/*" 
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        } 
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppProvider>
            <AppContent />
            <GamificationOverlay />
            <OfflineIndicator />
          </AppProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
