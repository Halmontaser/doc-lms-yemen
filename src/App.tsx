import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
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
    setTimeout(() => el.remove(), 500);
  }
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  // Dismiss the HTML preloader
  useEffect(() => { dismissHtmlSplash(); }, []);

  // Show simple loading while auth resolves
  if (loading) {
    return (
      <div className="fixed inset-0 z-[99999] flex items-center justify-center" style={{ background: 'linear-gradient(145deg, #0a1628, #0c2340)' }}>
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-emerald-300 text-sm font-bold">جاري التحميل...</p>
        </div>
      </div>
    );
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
