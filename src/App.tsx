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
  const { user, profile } = useAuth();
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Check if student needs onboarding
  const isStudentOrNew = !profile?.role || profile?.role === 'student';
  const needsOnboarding = isStudentOrNew && !profile?.grade && !onboardingComplete;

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
      <Route path="/accept-invite" element={<AcceptInvite />} />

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
          </AppProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
