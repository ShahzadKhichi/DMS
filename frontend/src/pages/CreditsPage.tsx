import { motion } from 'framer-motion';
import { ArrowLeft, Fingerprint } from 'lucide-react';
import { Link } from 'react-router-dom';

const illustrations = [
  { label: '404 error illustration', href: 'https://storyset.com/illustration/404-error/rafiki' },
  { label: 'secure login illustration', href: 'https://storyset.com/illustration/secure-login/rafiki' },
  { label: 'documents illustration', href: 'https://storyset.com/illustration/documents/rafiki' },
  { label: 'upload illustration', href: 'https://storyset.com/illustration/upload/rafiki' },
  { label: 'teamwork illustration', href: 'https://storyset.com/illustration/team-work/rafiki' },
  { label: 'server illustration', href: 'https://storyset.com/illustration/server/bro' },
  { label: 'data extraction illustration', href: 'https://storyset.com/illustration/data-extraction/rafiki' },
];

export function CreditsPage() {
  return (
    <motion.main
      className="min-h-screen bg-canvas text-ink-950"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      <header className="flex h-[76px] items-center gap-3 border-b border-slate-200/80 bg-white px-6 sm:px-10">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime-300 text-forest-950">
          <Fingerprint size={20} />
        </span>
        <span className="text-[17px] font-semibold tracking-tight">SecureVault</span>
      </header>
      <section className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#628442]">Project information</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-.045em]">Credits and licenses</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-500">
          SecureVault uses artwork from Storyset under its free-use attribution terms. The original source
          for each illustration is listed below.
        </p>
        <ul className="mt-8 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5">
          {illustrations.map(({ label, href }) => (
            <li key={href} className="py-4">
              <a href={href} target="_blank" rel="noreferrer" className="text-sm font-medium text-[#315d3e] underline decoration-[#b9c9ad] underline-offset-4 hover:text-[#203f2b]">
                {label}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-slate-500">
          Review <a href="https://storyset.com/terms" target="_blank" rel="noreferrer" className="font-medium text-[#315d3e] underline underline-offset-4">Storyset terms</a> for current license conditions.
        </p>
        <Link to="/" className="mt-9 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
          <ArrowLeft size={15} /> Return to SecureVault
        </Link>
      </section>
    </motion.main>
  );
}
