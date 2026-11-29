import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ResetPasswordPage } from '../../pages/ResetPasswordPage';

vi.mock('../../api/client', () => ({
  api: { resetPassword: vi.fn() },
  PASSWORD_RESET_SESSION_KEY: 'test-reset-token-key',
}));

describe('ResetPasswordPage', () => {
  afterEach(() => {
    sessionStorage.clear();
    cleanup();
  });

  it('does not allow choosing a password without a verified reset session', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/session is unavailable or has expired/i);
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute('href', '/login');
  });
});
