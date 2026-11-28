import { motion } from 'framer-motion';
import { ArrowRight, Fingerprint, LockKeyhole, Share2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

const features = [
  {
    icon: LockKeyhole,
    title: 'Protected at rest',
    description: 'Documents are encrypted before storage and checked for integrity when accessed.',
  },
  {
    icon: Share2,
    title: 'Sharing on your terms',
    description: 'Choose viewer or editor access, and revoke sharing whenever you need to.',
  },
  {
    icon: ShieldCheck,
    title: 'Changes you can verify',
    description: 'Review document activity in a tamper-evident audit history.',
  },
];

export function LandingPage() {
  return (
    <main className="overflow-hidden bg-canvas text-ink-950">
      <header className="relative z-10 mx-auto flex h-[76px] max-w-7xl items-center justify-between px-6 sm:px-10">
        <Link to="/" className="flex items-center gap-3" aria-label="SecureVault home">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-lime-300 text-forest-950">
            <Fingerprint size={22} strokeWidth={2.2} />
          </span>
          <span className="text-xl font-semibold tracking-tight">SecureVault</span>
        </Link>
        <nav className="flex items-center gap-3">
          <Link to="/login" className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-forest-900">
            Sign in
          </Link>
          <Link to="/signup" className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-800">
            Get started <ArrowRight size={15} />
          </Link>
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
          <h1 className="mt-6 text-5xl font-semibold leading-[1.06] tracking-[-.055em] sm:text-6xl lg:text-[4.25rem]">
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
          <img
            src="/illustrations/storyset-server.svg"
            alt="Secure digital infrastructure"
            className="relative z-10 h-64 w-full object-contain sm:h-[360px]"
          />
          <div className="absolute bottom-7 left-7 z-20 flex items-center gap-2 rounded-xl border border-slate-100 bg-white/95 px-3 py-2 text-xs font-medium text-slate-600 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#81a957]" /> Your files, protected
          </div>
        </motion.div>
      </section>

      <section className="border-y border-slate-200/70 bg-white/75">
        <div className="mx-auto max-w-7xl px-6 py-14 sm:px-10 sm:py-16">
          <motion.div
            className="mb-8 max-w-xl"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#6f934d]">Built for peace of mind</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Security that feels simple.</h2>
          </motion.div>
          <div className="grid gap-4 md:grid-cols-3">
            {features.map(({ icon: Icon, title, description }, index) => (
              <motion.article
                key={title}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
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

      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-7 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-10">
        <span className="font-semibold text-slate-500">SecureVault</span>
        <span>Private document management, designed around your control.</span>
      </footer>
    </main>
  );
}
