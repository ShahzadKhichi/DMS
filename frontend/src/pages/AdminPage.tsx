import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle, ChevronLeft, ChevronRight, FileText, RefreshCw, ShieldCheck,
  Share2, Users, X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AdminStats, AdminUser, AuditRecord } from '../types';

type AdminTab = 'users' | 'audit';
const PAGE_SIZE = 10;

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange(page: number): void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 text-xs text-slate-400">
      <span>{total === 0 ? 'No records' : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}</span>
      <div className="flex items-center gap-2">
        <button disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={15} /></button>
        <span className="min-w-14 text-center">Page {page} / {pages}</span>
        <button disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={15} /></button>
      </div>
    </div>
  );
}

export function AdminPage({ onBack, onSignOut }: { onBack(): void; onSignOut(): Promise<void> }) {
  const { user } = useAuth();
  const [tab, setTab] = useState<AdminTab>('users');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [events, setEvents] = useState<AuditRecord[]>([]);
  const [eventsTotal, setEventsTotal] = useState(0);
  const [eventsPage, setEventsPage] = useState(1);
  const [eventTypeInput, setEventTypeInput] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingTable, setLoadingTable] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<{ valid: boolean; checked: number; brokenAtId: string | null } | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const result = await api.adminStats();
      setStats(result.stats);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load administrator statistics.');
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingTable(true);
    try {
      const result = await api.adminUsers(usersPage, PAGE_SIZE);
      setUsers(result.items);
      setUsersTotal(result.total);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load users.');
    } finally {
      setLoadingTable(false);
    }
  }, [usersPage]);

  const loadEvents = useCallback(async () => {
    setLoadingTable(true);
    try {
      const result = await api.auditEvents(eventsPage, PAGE_SIZE, eventTypeFilter);
      setEvents(result.items);
      setEventsTotal(result.total);
      setExpandedEvent(null);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load audit events.');
    } finally {
      setLoadingTable(false);
    }
  }, [eventsPage, eventTypeFilter]);

  useEffect(() => { void loadStats(); }, [loadStats]);
  useEffect(() => {
    if (tab === 'users') void loadUsers();
    else void loadEvents();
  }, [tab, loadUsers, loadEvents]);

  async function toggleUser(userToUpdate: AdminUser) {
    const nextActive = !userToUpdate.isActive;
    const action = nextActive ? 'reactivate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${action} ${userToUpdate.email}?`)) return;
    setBusyUserId(userToUpdate.id);
    setError('');
    setNotice('');
    try {
      await api.setUserActive(userToUpdate.id, nextActive);
      setUsers((current) => current.map((item) => item.id === userToUpdate.id ? { ...item, isActive: nextActive } : item));
      setNotice(`${userToUpdate.username} has been ${nextActive ? 'reactivated' : 'deactivated'}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not ${action} this account.`);
    } finally {
      setBusyUserId(null);
    }
  }

  async function verifyChain() {
    setVerifying(true);
    setError('');
    setNotice('');
    try {
      const result = await api.verifyAuditChain();
      setVerification(result.verification);
      setNotice(result.verification.valid
        ? `Audit chain verified: ${result.verification.checked} records checked.`
        : `Audit chain failed at record ${result.verification.brokenAtId ?? 'unknown'}.`);
      await Promise.all([loadStats(), loadEvents()]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not verify the audit chain.');
    } finally {
      setVerifying(false);
    }
  }

  function applyEventFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEventsPage(1);
    setEventTypeFilter(eventTypeInput.trim());
  }

  async function handleSignOut() {
    try {
      await onSignOut();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign out. Please try again.');
    }
  }

  return (
    <motion.div
      className="min-h-screen bg-[#f7f8fa] text-[#202923]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur md:px-9">
        <div>
          <p className="text-xs font-medium text-slate-400">Workspace / Administration</p>
          <h1 className="mt-1 text-[17px] font-semibold tracking-tight">Administration</h1>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:text-sm">Back to documents</button>
          <span className="hidden text-sm font-medium text-slate-600 sm:inline">{user?.username}</span>
          <button onClick={() => void handleSignOut()} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 sm:text-sm">Sign out</button>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 pb-12 pt-8 md:px-9 md:pt-10">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm text-slate-500">System oversight and security controls</p>
            <h2 className="mt-1 text-[30px] font-semibold tracking-[-.04em]">Admin console</h2>
          </div>
          <div className="flex items-center gap-4">
            <motion.img src="/illustrations/storyset-teamwork.svg" alt="People collaborating in a secure workspace" className="hidden h-20 w-28 object-contain sm:block" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} />
            <button onClick={() => { void Promise.all([loadStats(), tab === 'users' ? loadUsers() : loadEvents()]); }} className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><RefreshCw size={14} /> Refresh data</button>
          </div>
        </div>

        {error && <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertTriangle size={17} className="mt-0.5 shrink-0" /><span className="flex-1">{error}</span><button aria-label="Dismiss error" onClick={() => setError('')}><X size={15} /></button></div>}
        {notice && <div role="status" className={`mb-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${verification?.valid === false ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}><ShieldCheck size={17} className="mt-0.5 shrink-0" /><span className="flex-1">{notice}</span><button aria-label="Dismiss message" onClick={() => setNotice('')}><X size={15} /></button></div>}

        <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Registered users" value={stats?.users} loading={loadingStats} icon={Users} tint="bg-[#eef4e6] text-[#568034]" />
          <Metric label="Stored documents" value={stats?.documents} loading={loadingStats} icon={FileText} tint="bg-[#edf2ff] text-[#5978bc]" />
          <Metric label="Active shares" value={stats?.activeShares} loading={loadingStats} icon={Share2} tint="bg-[#fff4e8] text-[#bf8241]" />
          <Metric label="Audit events" value={stats?.auditEvents} loading={loadingStats} icon={ShieldCheck} tint="bg-[#eaf7ef] text-[#388658]" />
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(27,39,32,.025)]">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center md:px-6">
            <div>
              <h3 className="font-semibold tracking-tight">Security and access</h3>
              <p className="mt-1 text-xs text-slate-400">Manage accounts and review the tamper-evident audit trail.</p>
            </div>
            <button disabled={verifying} onClick={() => void verifyChain()} className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-forest-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-forest-800 disabled:cursor-wait disabled:opacity-60">
              <ShieldCheck size={15} />{verifying ? 'Verifying chain…' : 'Verify audit chain'}
            </button>
          </div>
          <div className="flex gap-1 border-b border-slate-100 px-5 md:px-6">
            <button onClick={() => setTab('users')} className={`border-b-2 px-3 py-3 text-xs font-semibold transition ${tab === 'users' ? 'border-[#6f934d] text-[#456432]' : 'border-transparent text-slate-400 hover:text-slate-700'}`}>Users</button>
            <button onClick={() => setTab('audit')} className={`border-b-2 px-3 py-3 text-xs font-semibold transition ${tab === 'audit' ? 'border-[#6f934d] text-[#456432]' : 'border-transparent text-slate-400 hover:text-slate-700'}`}>Audit events</button>
          </div>

          {tab === 'users' ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[690px] text-left">
                  <thead className="bg-[#fbfcfd] text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">
                    <tr><th className="px-6 py-3">Account</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Created</th><th className="px-6 py-3 text-right">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingTable ? <LoadingRows columns={5} /> : users.map((account) => (
                      <tr key={account.id} className="hover:bg-[#fcfdfb]">
                        <td className="px-6 py-3.5"><p className="text-sm font-semibold text-slate-700">{account.username}{account.id === user?.id && <span className="ml-2 text-[10px] font-medium text-slate-400">you</span>}</p><p className="mt-0.5 text-xs text-slate-400">{account.email}</p></td>
                        <td className="px-4 py-3.5"><span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium capitalize text-slate-600">{account.role}</span></td>
                        <td className="px-4 py-3.5"><span className={`inline-flex items-center gap-1.5 text-xs font-medium ${account.isActive ? 'text-emerald-700' : 'text-slate-400'}`}><span className={`h-1.5 w-1.5 rounded-full ${account.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`} />{account.isActive ? 'Active' : 'Inactive'}</span></td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(account.createdAt)}</td>
                        <td className="px-6 py-3.5 text-right">{account.id === user?.id ? <span className="text-[11px] text-slate-300">Current account</span> : <button disabled={busyUserId === account.id} onClick={() => void toggleUser(account)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${account.isActive ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700 hover:bg-emerald-50'}`}>{busyUserId === account.id ? 'Saving…' : account.isActive ? 'Deactivate' : 'Reactivate'}</button>}</td>
                      </tr>
                    ))}
                    {!loadingTable && users.length === 0 && <EmptyRow columns={5} text="No user accounts found." />}
                  </tbody>
                </table>
              </div>
              <Pagination page={usersPage} pageSize={PAGE_SIZE} total={usersTotal} onChange={setUsersPage} />
            </>
          ) : (
            <>
              <form onSubmit={applyEventFilter} className="flex flex-col gap-2 border-b border-slate-100 bg-[#fbfcfd] px-5 py-3 sm:flex-row sm:items-center md:px-6">
                <label htmlFor="audit-event-filter" className="sr-only">Filter by event type</label>
                <input id="audit-event-filter" value={eventTypeInput} onChange={(event) => setEventTypeInput(event.target.value)} placeholder="Filter by event type (e.g. auth.login_failed)" className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#9ab77e] focus:ring-2 focus:ring-[#9ab77e]/15" />
                <button className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">Apply filter</button>
              </form>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left">
                  <thead className="bg-[#fbfcfd] text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">
                    <tr><th className="px-6 py-3">Event</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Time</th><th className="px-6 py-3 text-right">Details</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingTable ? <LoadingRows columns={5} /> : events.map((event) => (
                      <AuditRow
                        key={event.id}
                        event={event}
                        expanded={expandedEvent === event.id}
                        onToggle={() => setExpandedEvent(expandedEvent === event.id ? null : event.id)}
                      />
                    ))}
                    {!loadingTable && events.length === 0 && <EmptyRow columns={5} text="No audit events match this filter." />}
                  </tbody>
                </table>
              </div>
              <Pagination page={eventsPage} pageSize={PAGE_SIZE} total={eventsTotal} onChange={setEventsPage} />
            </>
          )}
        </section>
        <p className="mt-4 flex items-center gap-2 px-1 text-xs text-slate-400"><ShieldCheck size={14} className="text-[#70944e]" /> Audit records are append-only and cryptographically linked.</p>
      </main>
    </motion.div>
  );
}

function Metric({
  label,
  value,
  loading,
  icon: Icon,
  tint,
}: {
  label: string;
  value?: number;
  loading: boolean;
  icon: typeof Users;
  tint: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_8px_rgba(27,39,32,.02)] sm:p-5">
      <div className="flex items-start justify-between"><span className="text-xs font-medium text-slate-500">{label}</span><span className={`grid h-9 w-9 place-items-center rounded-xl ${tint}`}><Icon size={17} /></span></div>
      {loading ? <div className="mt-3 h-8 w-20 animate-pulse rounded-md bg-slate-100" /> : <p className="mt-3 text-[26px] font-semibold tracking-[-.04em]">{value ?? '—'}</p>}
      <p className="mt-0.5 text-[11px] text-slate-400">System-wide total</p>
    </div>
  );
}

function LoadingRows({ columns }: { columns: number }) {
  return <tr><td colSpan={columns} className="px-6 py-8"><div className="space-y-3">{[1, 2, 3].map((row) => <div key={row} className="h-8 animate-pulse rounded-md bg-slate-100" />)}</div></td></tr>;
}

function EmptyRow({ columns, text }: { columns: number; text: string }) {
  return <tr><td colSpan={columns} className="px-6 py-12 text-center text-sm text-slate-400">{text}</td></tr>;
}

function AuditRow({ event, expanded, onToggle }: { event: AuditRecord; expanded: boolean; onToggle(): void }) {
  return (
    <>
      <tr className="hover:bg-[#fcfdfb]">
        <td className="px-6 py-3.5"><span className="rounded-md bg-[#f1f5ed] px-2 py-1 text-[11px] font-medium text-[#52723b]">{event.eventType}</span></td>
        <td className="px-4 py-3.5 text-xs text-slate-600">{event.actorEmail ?? 'System'}</td>
        <td className="px-4 py-3.5 text-xs text-slate-500">{event.targetType ? `${event.targetType}${event.targetId ? ` · ${event.targetId.slice(0, 8)}` : ''}` : '—'}</td>
        <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(event.createdAt)}</td>
        <td className="px-6 py-3.5 text-right"><button onClick={onToggle} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">{expanded ? 'Hide' : 'View'}</button></td>
      </tr>
      {expanded && <tr><td colSpan={5} className="bg-[#fbfcfd] px-6 py-4"><div className="grid gap-3 text-xs sm:grid-cols-2"><div><p className="mb-1 font-semibold text-slate-500">Record hash</p><p className="break-all font-mono text-[10px] text-slate-600">{event.recordHash}</p></div><div><p className="mb-1 font-semibold text-slate-500">Previous hash</p><p className="break-all font-mono text-[10px] text-slate-600">{event.prevHash}</p></div><div className="sm:col-span-2"><p className="mb-1 font-semibold text-slate-500">Metadata</p><pre className="overflow-x-auto rounded-lg bg-white p-3 font-mono text-[10px] text-slate-600">{JSON.stringify(event.metadata, null, 2)}</pre></div></div></td></tr>}
    </>
  );
}
