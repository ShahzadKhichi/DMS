import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Fingerprint, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api, PASSWORD_RESET_SESSION_KEY } from '../api/client';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [resetToken] = useState(() => sessionStorage.getItem(PASSWORD_RESET_SESSION_KEY));
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    if (!resetToken) {
      setError('Your verification session has expired. Request a new code to continue.');
      return;
    }

    setBusy(true);
    try {
      await api.resetPassword(resetToken, password);
      sessionStorage.removeItem(PASSWORD_RESET_SESSION_KEY);
      navigate('/login?passwordReset=1');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.main
      className="grid min-h-screen place-items-center bg-canvas px-6 py-12 text-ink-950"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <section className="w-full max-w-[410px] rounded-3xl border border-slate-200/80 bg-white p-7 shadow-[0_24px_80px_rgba(27,39,32,.08)] sm:p-9">
        <Link to="/" className="mb-9 inline-flex items-center gap-3" aria-label="SecureVault home">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300 text-forest-950">
            <Fingerprint size={22} strokeWidth={2.2} />
          </span>
          <span className="text-xl font-semibold tracking-tight">SecureVault</span>
        </Link>

        <div className="mb-7 grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf4dc] text-[#477322]">
          <LockKeyhole size={21} />
        </div>
        <h1 className="text-3xl font-semibold tracking-[-.04em]">Choose a new password</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {resetToken
            ? 'Your email is verified. Choose a strong password to secure your account.'
            : 'Verify your email with a one-time code before choosing a new password.'}
        </p>

        {!resetToken ? (
          <div className="mt-6">
            <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Your verification session is unavailable or has expired. Request a new code to continue.
            </p>
            <Link to="/login" className="mt-5 flex items-center justify-center gap-2 text-sm font-semibold text-[#315d3e] hover:text-[#203f2b]">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-5">
            <label className="block text-sm font-medium text-slate-700">
              New password
              <input
                required
                minLength={10}
                maxLength={128}
                pattern="(?=.*[A-Za-z])(?=.*[0-9]).{10,128}"
                title="Use 10–128 characters, including at least one letter and one number."
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="input-field mt-2"
                placeholder="At least 10 characters"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Confirm new password
              <input
                required
                minLength={10}
                maxLength={128}
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                className="input-field mt-2"
                placeholder="Enter your new password again"
              />
            </label>
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest-900 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? 'Saving password…' : 'Save new password'}
              {!busy && <ArrowRight size={16} />}
            </button>
          </form>
        )}
        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-400">
          <ShieldCheck size={14} /> Your connection is protected with secure authentication
        </p>
      </section>
    </motion.main>
  );
}
