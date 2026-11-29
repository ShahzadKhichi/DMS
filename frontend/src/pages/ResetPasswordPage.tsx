import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await api.resetPassword(password);
      navigate('/login?passwordReset=1');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.main
      className="min-h-screen bg-canvas text-ink-950 lg:grid lg:grid-cols-2"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <aside className="relative hidden min-h-screen overflow-hidden bg-[#eaf0e1] px-10 py-8 lg:flex lg:flex-col lg:justify-between xl:px-16 xl:py-10">
        <div className="absolute -right-36 -top-32 h-[34rem] w-[34rem] rounded-full border border-[#d1ddc4]" />
        <div className="absolute -bottom-40 -left-36 h-[34rem] w-[34rem] rounded-full bg-[#dfe9d2]/80 blur-3xl" />
        <Link to="/" className="relative z-10 inline-flex w-fit items-center gap-3" aria-label="SecureVault home">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-900 text-lime-300">
            <Fingerprint size={22} strokeWidth={2.2} />
          </span>
          <span className="text-xl font-semibold tracking-tight text-forest-950">SecureVault</span>
        </Link>

        <div className="relative z-10 mx-auto w-full max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#d6e0cb] bg-white/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-[.12em] text-[#52723b]">
            <KeyRound size={14} /> Account recovery
          </div>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-[-.05em] text-forest-950 xl:text-5xl">
            A fresh start,<br />with your security intact.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-slate-600">
            Your email is verified. Choose a new password to restore access to your private workspace.
          </p>
          <motion.img
            src="/illustrations/storyset-server.svg"
            alt="Secure password recovery illustration"
            className="mt-4 h-56 w-full max-w-lg object-contain xl:h-64"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
          />
          <ol aria-label="Password reset progress" className="mt-4 grid gap-3 sm:grid-cols-2">
            <li className="flex items-center gap-2.5 rounded-xl border border-white/80 bg-white/70 px-3 py-2.5 text-xs font-medium text-[#42632e]">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[#e1ebd5]"><Check size={14} /></span>
              Email verified
            </li>
            <li aria-current="step" className="flex items-center gap-2.5 rounded-xl border border-[#bdcfaa] bg-white px-3 py-2.5 text-xs font-semibold text-forest-900 shadow-sm">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-forest-900 text-white"><span>2</span></span>
              Choose a new password
            </li>
          </ol>
        </div>
        <p className="relative z-10 text-xs text-slate-500">Your recovery session expires automatically for your protection.</p>
      </aside>

      <section className="flex min-h-screen items-center justify-center px-5 py-8 sm:px-8 lg:px-12">
        <div className="w-full max-w-[500px]">
          <div className="mb-7 flex items-center justify-between lg:hidden">
            <Link to="/" className="inline-flex items-center gap-3" aria-label="SecureVault home">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300 text-forest-950">
                <Fingerprint size={22} strokeWidth={2.2} />
              </span>
              <span className="text-xl font-semibold tracking-tight">SecureVault</span>
            </Link>
            <Link to="/login" className="text-sm font-semibold text-[#456432] hover:text-forest-900">Sign in</Link>
          </div>
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-[#dce7d1] bg-[#f1f5ea] px-3 py-2.5 lg:hidden">
            <img src="/illustrations/storyset-server.svg" alt="" className="h-[76px] w-24 shrink-0 object-contain" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#628442]">Account recovery</p>
              <p className="mt-1 text-xs font-semibold leading-4 text-forest-950">A fresh start, with your security intact.</p>
            </div>
          </div>

          <div className="mb-5 hidden items-center justify-between text-xs font-medium text-slate-400 lg:flex">
            <span className="uppercase tracking-[.14em]">Recovery · Step 2 of 2</span>
            <Link to="/login" className="text-[#456432] transition hover:text-forest-900">Cancel recovery</Link>
          </div>

          <div className="rounded-[1.75rem] border border-slate-200/80 bg-white p-6 shadow-[0_24px_80px_rgba(27,39,32,.07)] sm:p-9">
            <div className="mb-7 flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf4dc] text-[#477322]">
                <LockKeyhole size={21} />
              </span>
              <span className="text-xs font-semibold uppercase tracking-[.13em] text-[#628442]">Recovery verified</span>
            </div>
            <h2 className="text-3xl font-semibold tracking-[-.045em] text-forest-950">Choose a new password</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Use a strong password you have not used before. Your new password must be at least 10 characters and include a letter and a number.
            </p>

            <form onSubmit={(event) => void submit(event)} className="mt-7 space-y-5">
              <label className="block text-sm font-medium text-slate-700">
                New password
                <span className="relative mt-2 block">
                  <input
                    required
                    minLength={10}
                    maxLength={128}
                    pattern="(?=.*[A-Za-z])(?=.*[0-9]).{10,128}"
                    title="Use 10–128 characters, including at least one letter and one number."
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="input-field pr-12"
                    placeholder="At least 10 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-400 transition hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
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
              {error && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  <p>{error}</p>
                  {error.toLowerCase().includes('session') && (
                    <Link to="/login" className="mt-2 inline-flex font-semibold underline underline-offset-2">
                      Restart password recovery
                    </Link>
                  )}
                </div>
              )}
              <button
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest-900 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? 'Saving password…' : 'Save new password'}
                {!busy && <ArrowRight size={16} />}
              </button>
            </form>

            <p className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
              <ShieldCheck size={14} className="text-[#70944e]" /> This one-time recovery session expires automatically.
            </p>
          </div>
        </div>
      </section>
    </motion.main>
  );
}
