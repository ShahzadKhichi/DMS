import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../../context/AuthContext';

const session = vi.hoisted(() => ({
  refreshSession: vi.fn(),
  setAccessToken: vi.fn(),
}));

vi.mock('../../api/client', () => ({
  api: { refreshSession: session.refreshSession },
  setAccessToken: session.setAccessToken,
}));

function SessionStatus() {
  const { user, loading } = useAuth();
  return <p role="status">{loading ? 'Restoring session' : user?.username ?? 'Signed out'}</p>;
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
});
