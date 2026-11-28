import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Fingerprint, LockKeyhole, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

type AuthFlow = 'login' | 'register' | 'verify-signup' | 'forgot' | 'reset-password';

export function AuthPage() {
  const { signIn, startSignUp, verifySignUp } = useAuth();
  const [flow, setFlow] = useState<AuthFlow>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (flow === 'login') {
        await signIn(email, password);
      } else if (flow === 'register') {
        await startSignUp(email, username, password);
        setInfo('Check your email for a six-digit verification code.');
        setFlow('verify-signup');
      } else if (flow === 'verify-signup') {
        await verifySignUp(email, code);
      } else if (flow === 'forgot') {
        const result = await api.requestPasswordReset(email);
        setInfo(result.message);
        setFlow('reset-password');
      } else {
        await api.resetPassword(email, code, newPassword);
        setPassword('');
        setCode('');
        setNewPassword('');
        setInfo('Your password has been reset. You can now sign in.');
        setFlow('login');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const title = {
    login: 'Welcome back',
    register: 'Create your account',
    'verify-signup': 'Check your email',
    forgot: 'Forgot your password?',
    'reset-password': 'Reset your password',
  }[flow];
  const subtitle = {
    login: 'Sign in to your private document workspace.',
    register: 'Start protecting your documents in a few steps.',
    'verify-signup': `Enter the six-digit code sent to ${email}.`,
    forgot: 'Enter your email and we’ll send a reset code if an account exists.',
    'reset-password': 'Enter the code from your email and choose a new password.',
  }[flow];
  const heroImage = flow === 'login'
    ? '/illustrations/storyset-secure-login.svg'
    : flow === 'register' || flow === 'verify-signup'
      ? '/illustrations/storage.svg'
      : '/illustrations/secure.svg';

  return (
    <motion.main
      className="min-h-screen bg-[#f7f8fa] lg:grid lg:grid-cols-[1.05fr_.95fr]"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <section className="relative hidden min-h-screen overflow-hidden bg-forest-950 p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="absolute -right-36 -top-32 h-[34rem] w-[34rem] rounded-full border border-white/10" />
        <div className="absolute -right-12 -top-8 h-[25rem] w-[25rem] rounded-full border border-white/10" />
        <div className="absolute bottom-[-18rem] left-[-10rem] h-[40rem] w-[40rem] rounded-full bg-[#1f493c]/80 blur-3xl" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300 text-forest-950">
            <Fingerprint size={22} strokeWidth={2.2} />
          </div>
          <span className="text-xl font-semibold tracking-tight">SecureVault</span>
        </div>
        <div className="relative z-10 max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#d9f4b2]">
            <ShieldCheck size={14} /> Privacy-first document management
          </div>
          <h1 className="text-5xl font-semibold leading-[1.1] tracking-[-.045em] xl:text-6xl">
            Your files.<br />Your keys.<br /><span className="text-lime-300">Your control.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-white/60">
            Keep sensitive documents protected with client-side access controls, encrypted storage, and a tamper-evident audit trail.
          </p>
          <img
            src={heroImage}
            alt=""
            className="relative z-10 mt-5 h-40 w-full max-w-sm object-contain object-left xl:h-48"
          />
          <div className="mt-10 flex items-center gap-3 text-sm text-white/70">
            <span className="flex -space-x-2">
              {['M', 'A', 'J'].map((initial, index) => (
                <span key={initial} className={`grid h-8 w-8 place-items-center rounded-full border-2 border-forest-950 text-xs font-semibold text-forest-950 ${['bg-lime-300', 'bg-sage-300', 'bg-sage-100'][index]}`}>{initial}</span>
              ))}
            </span>
            <span>Trusted for the documents that matter.</span>
          </div>
        </div>
        <div className="relative z-10 flex justify-between text-xs text-white/40">
          <span>© 2025 SecureVault</span><span>Built for privacy by design</span>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-[410px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300 text-forest-950"><Fingerprint size={22} /></div>
            <span className="text-xl font-semibold tracking-tight text-[#17231d]">SecureVault</span>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={flow}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              <div className="mb-8">
                <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf4dc] text-[#477322]"><LockKeyhole size={21} /></div>
                <h2 className="text-3xl font-semibold tracking-[-.04em] text-[#17231d]">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">{subtitle}</p>
              </div>
              {info && <p role="status" className="mb-5 rounded-xl border border-[#dce9cf] bg-[#f7faef] px-4 py-3 text-sm text-[#38542a]">{info}</p>}
              <form onSubmit={(event) => void submit(event)} className="space-y-5">
                {(flow === 'login' || flow === 'register' || flow === 'forgot') && (
                  <label className="block text-sm font-medium text-slate-700">
                    Email address
                    <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="input-field mt-2" placeholder="you@company.com" />
                  </label>
                )}
                {flow === 'register' && (
                  <label className="block text-sm font-medium text-slate-700">
                    Username
                    <input required minLength={3} maxLength={32} pattern="[A-Za-z0-9_]+" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className="input-field mt-2" placeholder="Choose a username" />
                  </label>
                )}
                {(flow === 'verify-signup' || flow === 'reset-password') && (
                  <label className="block text-sm font-medium text-slate-700">
                    Verification code
                    <input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="input-field mt-2 tracking-[.25em]" placeholder="6-digit code" />
                  </label>
                )}
                {(flow === 'login' || flow === 'register') && (
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="auth-password" className="text-sm font-medium text-slate-700">Password</label>
                      {flow === 'login' && (
                        <button type="button" onClick={() => { setFlow('forgot'); setError(''); setInfo(''); }} className="text-xs font-semibold text-[#315d3e] hover:text-[#203f2b]">
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <span className="relative mt-2 block">
                      <input id="auth-password" required minLength={flow === 'register' ? 10 : 1} type={showPassword ? 'text' : 'password'} autoComplete={flow === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} className="input-field pr-12" placeholder={flow === 'register' ? 'At least 10 characters' : 'Enter your password'} />
                      <button type="button" onClick={() => setShowPassword((current) => !current)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-400 hover:text-slate-700" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </span>
                  </div>
                )}
                {flow === 'reset-password' && (
                  <label className="block text-sm font-medium text-slate-700">
                    New password
                    <input required minLength={10} type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="input-field mt-2" placeholder="At least 10 characters" />
                  </label>
                )}
                {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
                <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest-900 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60">
                  {busy ? 'Please wait…' : flow === 'login' ? 'Sign in' : flow === 'register' ? 'Create secure account' : flow === 'verify-signup' ? 'Verify email' : flow === 'forgot' ? 'Send reset code' : 'Reset password'}
                  {!busy && <ArrowRight size={16} />}
                </button>
              </form>
              {(flow === 'login' || flow === 'register') && (
                <p className="mt-7 text-center text-sm text-slate-500">
                  {flow === 'register' ? 'Already have an account?' : 'New to SecureVault?'}{' '}
                  <button type="button" onClick={() => { setFlow(flow === 'register' ? 'login' : 'register'); setError(''); setInfo(''); }} className="font-semibold text-[#315d3e] hover:text-[#203f2b]">
                    {flow === 'register' ? 'Sign in' : 'Create an account'}
                  </button>
                </p>
              )}
              {flow !== 'login' && flow !== 'register' && (
                <button type="button" onClick={() => { setFlow('login'); setError(''); setInfo(''); }} className="mt-6 flex w-full items-center justify-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800">
                  <ArrowLeft size={15} /> Back to sign in
                </button>
              )}
            </motion.div>
          </AnimatePresence>
          <p className="mt-10 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-400">
            <ShieldCheck size={14} /> Your connection is protected with secure authentication
          </p>
        </div>
      </section>
    </motion.main>
  );
}
