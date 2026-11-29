import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from '../components/ProtectedRoute';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { AuthPage } from '../pages/AuthPage';

const api = vi.hoisted(() => ({
  refreshSession: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  verifyRegistration: vi.fn(),
  logout: vi.fn(),
  requestPasswordReset: vi.fn(),
  verifyPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  setAccessToken: vi.fn(),
  setSessionExpiredHandler: vi.fn(),
}));

vi.mock('../api/client', () => ({
  api,
  setAccessToken: api.setAccessToken,
  setSessionExpiredHandler: api.setSessionExpiredHandler,
}));

function AuthRoutes() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p>Loading session</p>;

  return (
    <>
      <output>{location.pathname}</output>
      <Routes>
        <Route path="/login" element={<GuestRoute user={user}><AuthPage /></GuestRoute>} />
        <Route
          path="/dashboard"
          element={<ProtectedRoute user={user}><h1>Dashboard workspace</h1></ProtectedRoute>}
        />
      </Routes>
    </>
  );
}

describe('authentication redirect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it('replaces the login route with the dashboard after a successful sign-in', async () => {
    api.refreshSession.mockRejectedValue(new Error('No active session'));
    api.login.mockResolvedValue({
      user: {
        id: 'user-1',
        email: 'member@example.com',
        username: 'member',
        role: 'user',
      },
      accessToken: 'short-lived-token',
    });

    render(
      <MemoryRouter initialEntries={['/login']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <AuthRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    await screen.findByLabelText('Email address');
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'member@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'CorrectPassword123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Dashboard workspace' })).toBeInTheDocument();
    expect(screen.getByText('/dashboard')).toBeInTheDocument();
    await waitFor(() => expect(api.login).toHaveBeenCalledWith('member@example.com', 'CorrectPassword123'));
  });
});
