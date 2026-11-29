import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileClock,
  Fingerprint,
  FolderLock,
  KeyRound,
  LockKeyhole,
  Menu,
  MailCheck,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const features = [
  {
    icon: LockKeyhole,
    title: 'Private by design',
    description:
      'Documents are encrypted before storage and checked for integrity when accessed, helping keep important files protected.',
  },
  {
    icon: Share2,
    title: 'Sharing on your terms',
    description:
      'Give people viewer or editor access when they need it, and revoke their access when you are done.',
  },
  {
    icon: FileClock,
    title: 'A clear activity trail',
    description:
      'Review document activity in a tamper-evident audit history, so important changes do not disappear into the background.',
  },
];

const steps = [
  {
    number: '01',
    title: 'Create your account',
    description: 'Verify your email address with a one-time code to get started.',
    icon: MailCheck,
  },
  {
    number: '02',
    title: 'Add your documents',
    description: 'Keep your important files organized in one private workspace.',
    icon: FolderLock,
  },
  {
    number: '03',
    title: 'Share with confidence',
    description: 'Choose who can view or edit, and stay informed about activity.',
    icon: KeyRound,
  },
];

const questions = [
  {
    question: 'How do I get started?',
    answer: 'Create an account and confirm your email with the one-time code sent during signup.',
  },
  {
    question: 'Can I change or revoke shared access?',
    answer: 'Document owners can review sharing permissions and remove access when it is no longer needed.',
  },
  {
    question: 'What if I forget my password?',
    answer: 'Request an email code, verify it, then choose a new password. Recovery sessions expire automatically.',
  },
  {
    question: 'Can I review document activity?',
    answer: 'Open a document’s activity history to review recorded changes and integrity checks.',
  },
];

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3" aria-label="SecureVault home">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300 text-forest-950">
        <Fingerprint size={22} strokeWidth={2.2} />
      </span>
      <span className="text-xl font-semibold tracking-tight text-ink-950">SecureVault</span>
    </Link>
  );
}

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <main className="overflow-hidden bg-canvas text-ink-950">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-canvas/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-6 sm:px-10">
          <Brand />
          <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
            <a href="#features" className="text-sm font-medium text-slate-600 transition hover:text-forest-900">Features</a>
            <a href="#how-it-works" className="text-sm font-medium text-slate-600 transition hover:text-forest-900">How it works</a>
            <a href="#security" className="text-sm font-medium text-slate-600 transition hover:text-forest-900">Security</a>
            <a href="#faq" className="text-sm font-medium text-slate-600 transition hover:text-forest-900">FAQ</a>
          </nav>
          <nav aria-label="Account navigation" className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-xl text-slate-600 hover:bg-white md:hidden"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <Link to="/login" className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-forest-900 sm:px-4">
              Sign in
            </Link>
            <Link to="/signup" aria-label="Get started" className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-800 sm:px-4">
              <span className="hidden sm:inline">Get started</span>
              <span className="sm:hidden">Sign up</span>
              <ArrowRight size={15} />
            </Link>
          </nav>
        </div>
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className={`${mobileMenuOpen ? 'grid' : 'hidden'} gap-1 border-t border-slate-200/70 bg-canvas px-6 py-3 md:hidden`}
        >
          {[
            ['Features', '#features'],
            ['How it works', '#how-it-works'],
            ['Security', '#security'],
            ['FAQ', '#faq'],
          ].map(([label, href]) => (
            <a
              key={href}
              href={href}
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-forest-900"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      <section className="relative mx-auto grid min-h-[570px] max-w-7xl items-center gap-8 px-6 pb-16 pt-12 md:grid-cols-[1.05fr_.95fr] md:px-10 md:pb-24 md:pt-14">
        <div className="absolute -right-36 -top-40 h-[34rem] w-[34rem] rounded-full border border-[#dfe8d6]" />
        <div className="absolute -right-20 -top-24 h-[25rem] w-[25rem] rounded-full border border-[#e7eddf]" />
        <motion.div
          className="relative z-10 max-w-2xl"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#dce8d1] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#456432]">
            <ShieldCheck size={14} /> Private document management
          </div>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.06] tracking-[-.055em] sm:text-5xl lg:text-6xl xl:text-[4.25rem]">
            Your documents,<br />under your <span className="text-[#6f934d]">control.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-500 sm:text-lg">
            A calmer way to protect, organize, and share the files that matter — with encryption,
            clear permissions, and an audit trail built in.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/signup" className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-forest-900/10 transition hover:-translate-y-0.5 hover:bg-forest-800">
              Create your secure vault <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-600 transition hover:border-[#c5d5b5] hover:text-forest-900">
              I already have an account
            </Link>
          </div>
          <div className="mt-8 flex items-center gap-2 text-xs text-slate-400">
            <LockKeyhole size={14} className="text-[#6f934d]" />
            Encrypted storage. Permissioned sharing. Verifiable activity.
          </div>
        </motion.div>

        <motion.div
          className="relative z-10 flex min-h-[290px] items-center justify-center rounded-[2rem] border border-white/80 bg-white/70 p-5 shadow-[0_24px_80px_rgba(27,39,32,.08)] backdrop-blur sm:min-h-[400px] sm:p-8"
          initial={{ opacity: 0, scale: 0.97, x: 14 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: 'easeOut' }}
        >
          <div className="absolute inset-5 rounded-[1.5rem] bg-[#f7faef]" />
          <motion.img
            src="/illustrations/storyset-server.svg"
            alt="Secure digital infrastructure"
            className="relative z-10 h-64 w-full object-contain sm:h-[360px]"
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div className="absolute right-7 top-7 z-20 hidden items-center gap-2.5 rounded-xl border border-slate-100 bg-white/95 px-3 py-2.5 shadow-sm sm:flex">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#eaf4e5] text-[#568034]"><ShieldCheck size={16} /></span>
            <span><span className="block text-xs font-semibold text-slate-700">Integrity checked</span><span className="mt-0.5 block text-[10px] text-slate-400">Activity you can review</span></span>
          </div>
          <div className="absolute bottom-7 left-7 z-20 flex items-center gap-2 rounded-xl border border-slate-100 bg-white/95 px-3 py-2 text-xs font-medium text-slate-600 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#81a957]" /> Your files, protected
          </div>
        </motion.div>
      </section>

      <section id="features" className="scroll-mt-24 border-y border-slate-200/70 bg-white/75">
        <div className="mx-auto max-w-7xl px-6 py-16 sm:px-10 sm:py-20">
          <motion.div
            className="mb-9 max-w-2xl"
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.35 }}
          >
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#6f934d]">Built for peace of mind</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Security that feels simple.</h2>
            <p className="mt-4 max-w-xl leading-7 text-slate-500">
              The tools you need to manage sensitive documents, without making everyday work feel complicated.
            </p>
          </motion.div>
          <div className="grid gap-4 md:grid-cols-3">
            {features.map(({ icon: Icon, title, description }, index) => (
              <motion.article
                key={title}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: index * 0.07 }}
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eef4e6] text-[#568034]"><Icon size={18} /></span>
                <h3 className="mt-5 text-sm font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 sm:px-10 sm:py-20 lg:grid-cols-2 lg:gap-16">
        <div className="order-2 rounded-[2rem] bg-[#f0f5e9] p-5 sm:p-8 lg:order-1">
          <motion.img
            src="/illustrations/storyset-documents.svg"
            alt="Documents organized in a workspace"
            className="mx-auto h-64 w-full object-contain sm:h-[340px]"
            loading="lazy"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
        <div id="security" className="order-1 scroll-mt-28 lg:order-2">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#6f934d]">Protection with purpose</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">More control over every file.</h2>
          <p className="mt-4 leading-7 text-slate-500">
            SecureVault brings document protection and collaboration into the same straightforward workspace.
            Set access intentionally, verify activity, and keep your files together.
          </p>
          <ul className="mt-6 space-y-3">
            {[
              'Encryption and integrity checks for stored documents',
              'Viewer and editor permissions for shared files',
              'An audit history for reviewing document activity',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm leading-6 text-slate-600">
                <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#e8f0dd] text-[#568034]"><Check size={13} /></span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 border-y border-slate-200/70 bg-[#f0f4eb]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 sm:px-10 sm:py-20 lg:grid-cols-[.9fr_1.1fr] lg:gap-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#6f934d]">A straightforward workflow</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Ready when you are.</h2>
            <p className="mt-4 max-w-lg leading-7 text-slate-500">
              Get set up in a few steps, then manage your files and sharing from one place.
            </p>
            <Link to="/signup" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-forest-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-forest-800">
              Get started <ArrowRight size={16} />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {steps.map(({ number, title, description, icon: Icon }) => (
              <article key={number} className="rounded-2xl border border-white bg-white/85 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-widest text-[#6f934d]">{number}</span>
                  <Icon size={18} className="text-[#6f934d]" />
                </div>
                <h3 className="mt-7 text-sm font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 sm:px-10 sm:py-20 lg:grid-cols-[.8fr_1.2fr] lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.4 }}
          >
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#6f934d]">Good to know</p>
            <h2 id="faq-title" className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Questions, answered.</h2>
            <p className="mt-4 max-w-md leading-7 text-slate-500">
              Clear answers about getting started, sharing files, and staying in control of your account.
            </p>
            <Link to="/signup" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#456432] transition hover:text-forest-900">
              Start with a secure account <ArrowRight size={15} />
            </Link>
          </motion.div>
          <div className="space-y-3">
            {questions.map(({ question, answer }, index) => (
              <motion.details
                key={question}
                className="group rounded-2xl border border-slate-200 bg-[#fbfcfa] px-5 py-4 open:border-[#d8e5ce] open:bg-[#f7faef]"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.3, delay: index * 0.04 }}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown size={17} className="shrink-0 text-[#6f934d] transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 max-w-2xl pr-7 text-sm leading-6 text-slate-500">{answer}</p>
              </motion.details>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16 sm:px-10 sm:py-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-forest-900 px-6 py-12 text-white sm:px-12 sm:py-14">
          <div className="absolute -right-20 -top-32 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -right-8 -top-20 h-48 w-48 rounded-full border border-white/10" />
          <div className="relative max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-lime-300">Your files. Your control.</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Make room for more confident work.</h2>
            <p className="mt-4 max-w-xl leading-7 text-white/70">
              Start with a verified account and a private place for the documents that matter.
            </p>
            <Link to="/signup" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-lime-300 px-5 py-3.5 text-sm font-semibold text-forest-950 transition hover:bg-lime-200">
              Create your secure vault <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-10 sm:px-10">
          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
            <div className="max-w-sm">
              <Brand />
              <p className="mt-4 text-sm leading-6 text-slate-500">
                Private document management, designed around your control.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-10 sm:gap-16">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">Explore</h2>
                <nav aria-label="Footer navigation" className="mt-4 flex flex-col gap-3 text-sm text-slate-600">
                  <a href="#features" className="transition hover:text-forest-900">Features</a>
                  <a href="#how-it-works" className="transition hover:text-forest-900">How it works</a>
                  <a href="#security" className="transition hover:text-forest-900">Security</a>
                  <a href="#faq" className="transition hover:text-forest-900">FAQ</a>
                </nav>
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">Your account</h2>
                <nav aria-label="Account links" className="mt-4 flex flex-col gap-3 text-sm text-slate-600">
                  <Link to="/login" className="transition hover:text-forest-900">Sign in</Link>
                  <Link to="/signup" className="transition hover:text-forest-900">Create account</Link>
                </nav>
              </div>
            </div>
          </div>
          <div className="mt-9 flex flex-col gap-2 border-t border-slate-100 pt-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} SecureVault. All rights reserved.</span>
            <span>Private document management, made simple.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
