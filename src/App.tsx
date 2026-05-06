import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { AcceptInvite } from './pages/AcceptInvite';
import { StudentOnboarding } from './components/StudentOnboarding';
import { GamificationOverlay } from './components/GamificationOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DemoQuiz } from './components/DemoQuiz';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { AnimatedLogo } from './components/AnimatedLogo';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900">
        <div className="w-64 h-64 mb-8">
          <AnimatedLogo />
        </div>
        <Loader2 className="w-8 h-8 text-sky-500 animate-spin absolute bottom-24" />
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

