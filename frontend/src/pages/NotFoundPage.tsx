import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Fingerprint } from 'lucide-react';

export function NotFoundPage() {
  return (
    <motion.main
      className="flex min-h-screen flex-col bg-[#f7f8fa] text-[#202923]"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      <header className="flex h-[76px] items-center gap-3 border-b border-slate-200/80 bg-white px-6 sm:px-10">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime-300 text-forest-950"><Fingerprint size={20} /></span>
        <span className="text-[17px] font-semibold tracking-tight">SecureVault</span>
      </header>
      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-10 text-center md:flex-row md:gap-12 md:text-left">
        <img
          src="/illustrations/storyset-404.svg"
          alt="People working together to resolve a missing page"
          className="mb-5 h-64 w-full max-w-md object-contain md:mb-0 md:h-80"
        />
        <div className="max-w-md">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#628442]">Error 404</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-.045em] sm:text-5xl">This page went missing.</h1>
          <p className="mt-4 text-sm leading-6 text-slate-500">The link may be outdated, or the page may have moved. Let’s get you back to your secure workspace.</p>
          <Link to="/" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-forest-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-forest-800">
            <ArrowLeft size={16} /> Return to SecureVault
          </Link>
        </div>
      </section>
      <footer className="pb-6 text-center text-xs text-slate-400">SecureVault</footer>
    </motion.main>
  );
}
