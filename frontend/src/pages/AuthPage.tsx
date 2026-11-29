import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Fingerprint, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

type AuthFlow = 'login' | 'register' | 'verify-signup' | 'forgot' | 'verify-reset';

const leftPanelContent: Record<AuthFlow, {
  background: string;
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  image: string;
  imageAlt: string;
  footer: string;
}> = {
  login: {
    background: 'bg-forest-950',
    eyebrow: 'Welcome back',
    title: 'Your files. Your keys.',
    highlight: 'Your control.',
    description: 'Sign in to your private document workspace and pick up where you left off.',
    image: '/illustrations/storyset-secure-login.svg',
    imageAlt: 'Secure login illustration',
    footer: 'Encrypted storage · permissioned sharing · audited activity',
  },
  register: {
    background: 'bg-[#203b2e]',
    eyebrow: 'Create your private workspace',
    title: 'A better home for',
    highlight: 'important documents.',
    description: 'Bring the files that matter into one organized vault, with sharing you control.',
    image: '/illustrations/storyset-upload.svg',
    imageAlt: 'Illustration of adding documents to a workspace',
    footer: 'Start with verified email and secure storage',
  },
  'verify-signup': {
    background: 'bg-[#263f32]',
    eyebrow: 'Almost there · step 2 of 2',
    title: 'One quick check.',
    highlight: 'Then your vault is ready.',
    description: 'Enter the code we sent to your inbox to confirm this account belongs to you.',
    image: '/illustrations/storyset-teamwork.svg',
    imageAlt: 'Illustration of people working together',
    footer: 'Your one-time code expires automatically',
  },
  forgot: {
    background: 'bg-[#1c352b]',
    eyebrow: 'Account recovery · step 1 of 2',
    title: 'A safe path back',
    highlight: 'starts with your email.',
    description: 'Request a one-time recovery code. We only confirm account details through your inbox.',
    image: '/illustrations/storyset-documents.svg',
    imageAlt: 'Illustration of protected documents',
    footer: 'Recovery codes are short-lived and single-use',
  },
  'verify-reset': {
    background: 'bg-[#294637]',
    eyebrow: 'Account recovery · step 2 of 2',
    title: 'Confirm it’s you.',
    highlight: 'Then reset with confidence.',
    description: 'Verify the code in your email to open a short-lived session for choosing a new password.',
    image: '/illustrations/storyset-data-extraction.svg',
    imageAlt: 'Illustration of secure data verification',
    footer: 'Your reset session is protected and expires automatically',
  },
};

export function AuthPage({ initialFlow = 'login' }: { initialFlow?: 'login' | 'register' }) {
  const { signIn, startSignUp, verifySignUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [flow, setFlow] = useState<AuthFlow>(initialFlow);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState(
    new URLSearchParams(location.search).has('passwordReset')
      ? 'Your password has been reset. Sign in with your new password.'
      : '',
  );
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (flow === 'login') {
        await signIn(email, password);
        navigate('/dashboard', { replace: true });
      } else if (flow === 'register') {
        await startSignUp(email, username, password);
        setInfo('Check your email for a six-digit verification code.');
        setFlow('verify-signup');
      } else if (flow === 'verify-signup') {
        await verifySignUp(email, code);
        navigate('/dashboard', { replace: true });
      } else if (flow === 'forgot') {
        const result = await api.requestPasswordReset(email);
        setInfo(result.message);
        setFlow('verify-reset');
      } else if (flow === 'verify-reset') {
        await api.verifyPasswordReset(email, code);
        setCode('');
        navigate('/reset-password');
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
    'verify-reset': 'Verify your email',
  }[flow];
  const subtitle = {
    login: 'Sign in to your private document workspace.',
    register: 'Start protecting your documents in a few steps.',
    'verify-signup': `Enter the six-digit code sent to ${email}.`,
    forgot: 'Enter your email and we’ll send a reset code if an account exists.',
    'verify-reset': `Enter the six-digit code sent to ${email} to continue resetting your password.`,
  }[flow];
  const leftPanel = leftPanelContent[flow];
  return (
    <motion.main
      className="min-h-screen bg-[#f7f8fa] lg:grid lg:grid-cols-[1.05fr_.95fr]"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <section className={`relative hidden min-h-screen overflow-hidden p-12 text-white transition-colors duration-500 lg:flex lg:flex-col lg:justify-between xl:p-16 ${leftPanel.background}`}>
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
            <ShieldCheck size={14} /> {leftPanel.eyebrow}
          </div>
          <h1 className="text-5xl font-semibold leading-[1.1] tracking-[-.045em] xl:text-6xl">
            {leftPanel.title}<br />{' '}<span className="text-lime-300">{leftPanel.highlight}</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-white/60">
            {leftPanel.description}
          </p>
          <motion.img
            key={leftPanel.image}
            src={leftPanel.image}
            alt={leftPanel.imageAlt}
            className="relative z-10 mt-4 h-56 w-full max-w-lg object-contain object-left xl:h-64"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0, y: [0, -6, 0] }}
            transition={{ duration: 0.4, ease: 'easeOut', y: { duration: 5, repeat: Infinity, ease: 'easeInOut' } }}
          />
          <div className="mt-8 flex items-center gap-2 text-sm text-white/70">
            <ShieldCheck size={16} className="shrink-0 text-lime-300" />
            <span>{leftPanel.footer}</span>
          </div>
        </div>
        <div className="relative z-10 flex justify-between text-xs text-white/40">
          <span>© {new Date().getFullYear()} SecureVault</span><span>Built for privacy by design</span>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-[410px]">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300 text-forest-950"><Fingerprint size={22} /></div>
            <span className="text-xl font-semibold tracking-tight text-[#17231d]">SecureVault</span>
          </div>
          <div className="mb-7 flex items-center gap-3 rounded-2xl border border-[#dce7d1] bg-[#f1f5ea] px-3 py-2.5 lg:hidden">
            <img src={leftPanel.image} alt="" className="h-24 w-32 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#628442]">{leftPanel.eyebrow}</p>
              <p className="mt-1 text-xs font-semibold leading-4 text-forest-950">{leftPanel.title} {leftPanel.highlight}</p>
            </div>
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
                {(flow === 'verify-signup' || flow === 'verify-reset') && (
                  <label className="block text-sm font-medium text-slate-700">
                    Verification code
                    <span className="group relative mt-2 block rounded-xl focus-within:ring-4 focus-within:ring-[#8ab55b]/15">
                      <span aria-hidden="true" className="pointer-events-none grid grid-cols-6 gap-2">
                        {Array.from({ length: 6 }, (_, index) => (
                          <span
                            key={index}
                            data-testid="otp-digit-slot"
                            className="grid h-12 min-w-0 place-items-center rounded-xl border border-[#dfe8d5] bg-white text-xl font-semibold text-slate-800 shadow-sm transition group-focus-within:border-[#7caa4e]"
                          >
                            {code[index] ?? ''}
                          </span>
                        ))}
                      </span>
                      <input
                        id="verification-code"
                        required
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        autoCapitalize="off"
                        spellCheck={false}
                        autoFocus
                        maxLength={6}
                        pattern="[0-9]{6}"
                        value={code}
                        onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        onPaste={(event) => {
                          const pastedCode = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                          if (!pastedCode) return;
                          event.preventDefault();
                          setCode(pastedCode);
                        }}
                        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
                        aria-describedby="verification-code-help"
                      />
                    </span>
                    <span id="verification-code-help" className="sr-only">
                      Enter or paste the six-digit code from your email.
                    </span>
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
                {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
                <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest-900 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60">
                  {busy ? 'Please wait…' : flow === 'login' ? 'Sign in' : flow === 'register' ? 'Create secure account' : flow === 'verify-signup' ? 'Verify email' : flow === 'forgot' ? 'Send reset code' : 'Verify code'}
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
