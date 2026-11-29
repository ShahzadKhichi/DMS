import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthPage } from '../../pages/AuthPage';
import { ResetPasswordPage } from '../../pages/ResetPasswordPage';

const auth = vi.hoisted(() => ({
  signIn: vi.fn(),
  startSignUp: vi.fn(),
  verifySignUp: vi.fn(),
}));

const api = vi.hoisted(() => ({
  requestPasswordReset: vi.fn(),
  verifyPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../api/client', () => ({ api }));

describe('AuthPage verification and recovery flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it('requires the emailed OTP to finish creating an account', async () => {
    auth.startSignUp.mockResolvedValue(undefined);
    auth.verifySignUp.mockResolvedValue(undefined);
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AuthPage /></MemoryRouter>);
    expect(screen.queryByRole('link', { name: /credits/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    await screen.findByLabelText('Username');
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'new@example.com' } });
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'newuser' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create secure account' }));

    await screen.findByRole('heading', { name: 'Check your email' });
    expect(auth.startSignUp).toHaveBeenCalledWith('new@example.com', 'newuser', 'Password12345');
    expect(auth.verifySignUp).not.toHaveBeenCalled();

    await screen.findByLabelText(/verification code/i);
    fireEvent.change(screen.getByLabelText(/verification code/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /verify email/i }));
    await waitFor(() => expect(auth.verifySignUp).toHaveBeenCalledWith('new@example.com', '123456'));
  });

  it('keeps the same illustration on the left through login, signup, and recovery', async () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthPage initialFlow="login" />
      </MemoryRouter>,
    );

    const illustration = screen.getByRole('img', { name: 'Secure document access illustration' });
    expect(illustration).toHaveAttribute('src', '/illustrations/storyset-secure-login.svg');
    expect(illustration.closest('section')).toHaveClass('lg:flex');

    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await screen.findByRole('heading', { name: 'Forgot your password?' });
    expect(screen.getByRole('img', { name: 'Secure document access illustration' })).toHaveAttribute(
      'src',
      '/illustrations/storyset-secure-login.svg',
    );

    fireEvent.click(screen.getByRole('button', { name: /back to sign in/i }));
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    await screen.findByRole('heading', { name: 'Create your account' });
    expect(screen.getByRole('img', { name: 'Secure document access illustration' })).toHaveAttribute(
      'src',
      '/illustrations/storyset-secure-login.svg',
    );
  });

  it('verifies a password-reset OTP before routing to the new-password page', async () => {
    api.requestPasswordReset.mockResolvedValue({
      message: 'If an account exists for that email, a password reset code has been sent.',
    });
    api.verifyPasswordReset.mockResolvedValue({ verified: true });
    api.resetPassword.mockResolvedValue(undefined);
    render(
      <MemoryRouter initialEntries={['/login']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await screen.findByRole('button', { name: 'Send reset code' });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send reset code/i }));

    await screen.findByText(/if an account exists/i);
    expect(api.requestPasswordReset).toHaveBeenCalledWith('user@example.com');

    await screen.findByLabelText(/verification code/i);
    fireEvent.change(screen.getByLabelText(/verification code/i), { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: /verify code/i }));

    await waitFor(() => {
      expect(api.verifyPasswordReset).toHaveBeenCalledWith('user@example.com', '654321');
    });
    expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'BetterPassword123' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'BetterPassword123' } });
    fireEvent.click(screen.getByRole('button', { name: /save new password/i }));

    await waitFor(() => expect(api.resetPassword).toHaveBeenCalledWith('BetterPassword123'));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });
});
