import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { CreditsPage } from './pages/CreditsPage';
import { LandingPage } from './pages/LandingPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import './styles/index.css';

function App() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-[#f7f8fa]"><div className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-[#638542]" /></div>;
  }
  return (
    <Routes>
      <Route path="/credits" element={<CreditsPage />} />
      <Route path="/" element={user ? <DashboardPage /> : <LandingPage />} />
      <Route path="/login" element={user ? <DashboardPage /> : <AuthPage initialFlow="login" />} />
      <Route path="/signup" element={user ? <DashboardPage /> : <AuthPage initialFlow="register" />} />
      <Route path="/reset-password" element={user ? <DashboardPage /> : <ResetPasswordPage />} />
      <Route path="/dashboard" element={user ? <DashboardPage /> : <AuthPage />} />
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
