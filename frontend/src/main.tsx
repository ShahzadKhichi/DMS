import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { AdminPage } from './pages/AdminPage';
import { DashboardPage } from './pages/DashboardPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { CreditsPage } from './pages/CreditsPage';
import { LandingPage } from './pages/LandingPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { GuestRoute, ProtectedRoute } from './components/ProtectedRoute';
import './styles/index.css';

function App() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-[#f7f8fa]"><div className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-[#638542]" /></div>;
  }
  return (
    <Routes>
      <Route path="/credits" element={<CreditsPage />} />
      <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
      <Route path="/login" element={<GuestRoute user={user}><AuthPage initialFlow="login" /></GuestRoute>} />
      <Route path="/signup" element={<GuestRoute user={user}><AuthPage initialFlow="register" /></GuestRoute>} />
      <Route path="/reset-password" element={<GuestRoute user={user}><ResetPasswordPage /></GuestRoute>} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute user={user}>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute user={user} requiredRole="admin">
            <AdminPage onBack={() => navigate('/dashboard')} onSignOut={signOut} />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider><App /></AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);
