import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { AcceptInvite } from './pages/AcceptInvite';
import { StudentOnboarding } from './components/StudentOnboarding';
import { GamificationOverlay } from './components/GamificationOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DemoQuiz } from './components/DemoQuiz';
import { SplashScreen } from './components/SplashScreen';
import { useState, useEffect, useCallback } from 'react';

/** Remove the inline HTML splash preloader once React has taken over */
function dismissHtmlSplash() {
  const el = document.getElementById('splash-preloader');
  if (el) {
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 500);
  }
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  const handleSplashFinished = useCallback(() => {
    setSplashDone(true);
  }, []);

  // Dismiss the HTML preloader as soon as we show the React splash
  useEffect(() => {
    dismissHtmlSplash();
  }, []);

  // Show the React-powered splash while auth is loading
  if (loading || !splashDone) {
    return <SplashScreen isLoading={loading} onFinished={handleSplashFinished} />;
  }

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
  // Dismiss HTML splash for non-protected routes too
  useEffect(() => {
    dismissHtmlSplash();
  }, []);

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
          <AppContent />
          <GamificationOverlay />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
