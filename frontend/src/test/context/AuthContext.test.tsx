import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../../context/AuthContext';

const session = vi.hoisted(() => ({
  refreshSession: vi.fn(),
  logout: vi.fn(),
  setAccessToken: vi.fn(),
  setSessionExpiredHandler: vi.fn(),
}));

vi.mock('../../api/client', () => ({
  api: { refreshSession: session.refreshSession, logout: session.logout },
  setAccessToken: session.setAccessToken,
  setSessionExpiredHandler: session.setSessionExpiredHandler,
}));

function SessionStatus() {
  const { user, loading } = useAuth();
  return <p role="status">{loading ? 'Restoring session' : user?.username ?? 'Signed out'}</p>;
}

function SessionActions() {
  const { signOut } = useAuth();
  return <button onClick={() => { void signOut().catch(() => undefined); }}>Sign out</button>;
}

describe('AuthProvider session restoration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it('restores a logged-in user using the HttpOnly refresh session', async () => {
    session.refreshSession.mockResolvedValue({
      user: { id: 'user-1', email: 'user@example.com', username: 'vaultuser', role: 'user' },
      accessToken: 'short-lived-token',
    });

    render(
      <AuthProvider>
        <SessionStatus />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('vaultuser'));
    expect(session.refreshSession).toHaveBeenCalledOnce();
    expect(session.setAccessToken).toHaveBeenCalledWith('short-lived-token');
    expect(localStorage.getItem('securevault_access_token')).toBeNull();
  });

  it('clears the local session after the server confirms logout', async () => {
    session.refreshSession.mockResolvedValue({
      user: { id: 'user-1', email: 'user@example.com', username: 'vaultuser', role: 'user' },
      accessToken: 'short-lived-token',
    });
    session.logout.mockResolvedValue(undefined);

    render(
      <AuthProvider>
        <SessionStatus />
        <SessionActions />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('vaultuser'));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Signed out'));
    expect(session.logout).toHaveBeenCalledOnce();
    expect(session.setAccessToken).toHaveBeenLastCalledWith(null);
  });

  it('keeps the session active when logout cannot reach the server', async () => {
    session.refreshSession.mockResolvedValue({
      user: { id: 'user-1', email: 'user@example.com', username: 'vaultuser', role: 'user' },
      accessToken: 'short-lived-token',
    });
    session.logout.mockRejectedValue(new Error('Network unavailable'));

    render(
      <AuthProvider>
        <SessionStatus />
        <SessionActions />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('vaultuser'));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(session.logout).toHaveBeenCalledOnce());
    expect(screen.getByRole('status')).toHaveTextContent('vaultuser');
    expect(session.setAccessToken).not.toHaveBeenLastCalledWith(null);
  });
});
