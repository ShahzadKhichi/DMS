import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock3, ShieldCheck, X } from 'lucide-react';
import { api } from '../api/client';
import type { AuditRecord, Document } from '../types';

export function DocumentAuditDialog({
  document,
  onClose,
}: {
  document: Document;
  onClose(): void;
}) {
  const [items, setItems] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.documentAudit(document.id).then(
      (result) => {
        if (active) setItems(result.items);
      },
      (reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load audit history.');
      },
    ).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [document.id, attempt]);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-40 flex items-center justify-center bg-forest-950/35 p-4 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <motion.section
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-title"
          className="max-h-[85vh] w-full max-w-[620px] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="audit-title" className="text-xl font-semibold tracking-tight">Audit history</h2>
              <p className="mt-1 truncate text-xs text-slate-400">{document.title}</p>
            </div>
            <button type="button" aria-label="Close dialog" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <X size={17} />
            </button>
          </div>

          {loading && <p role="status" className="py-10 text-center text-sm text-slate-500">Loading audit history…</p>}
          {error && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p role="alert">{error}</p>
              <button type="button" onClick={() => setAttempt((value) => value + 1)} className="mt-3 font-semibold underline underline-offset-2">
                Try again
              </button>
            </div>
          )}
          {!loading && !error && items.length === 0 && (
            <p className="py-10 text-center text-sm text-slate-500">No audit events have been recorded for this document yet.</p>
          )}
          {!loading && !error && items.length > 0 && (
            <ol className="mt-6 space-y-3">
              {items.map((item) => (
                <li key={item.id} className="rounded-xl border border-slate-100 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-700">{item.eventType}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.actorEmail ?? 'System'}</p>
                    </div>
                    <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Clock3 size={13} />{new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <details className="mt-4 border-t border-slate-100 pt-3">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-semibold text-slate-500">
                      <ShieldCheck size={14} className="text-[#70944e]" /> Record integrity and details
                    </summary>
                    <div className="mt-3 grid gap-3 text-xs">
                      <div>
                        <p className="mb-1 font-semibold text-slate-500">Record hash</p>
                        <p className="break-all font-mono text-[10px] text-slate-600">{item.recordHash}</p>
                      </div>
                      <div>
                        <p className="mb-1 font-semibold text-slate-500">Previous hash</p>
                        <p className="break-all font-mono text-[10px] text-slate-600">{item.prevHash}</p>
                      </div>
                      <div>
                        <p className="mb-1 font-semibold text-slate-500">Metadata</p>
                        <pre className="overflow-x-auto rounded-lg bg-[#fbfcfd] p-3 font-mono text-[10px] text-slate-600">{JSON.stringify(item.metadata, null, 2)}</pre>
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </motion.section>
      </motion.div>
    </AnimatePresence>
  );
}
