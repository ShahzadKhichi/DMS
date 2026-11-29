import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity, Archive, ArrowDownToLine, Check, CheckCircle2,
  ChevronDown, File, FileImage, FileText, Fingerprint, FolderClosed,
  FolderOpen, HardDrive, LockKeyhole, LogOut, MoreHorizontal, Plus, Search,
  Share2, ShieldCheck, ShieldX, Trash2, UploadCloud, Users, X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Document, Share } from '../types';
import { DocumentAuditDialog } from './DocumentAuditDialog';

type Scope = 'all' | 'owned' | 'shared';
type Toast = { text: string; tone: 'success' | 'error' } | null;

const formats: Record<string, { icon: typeof File; color: string; bg: string }> = {
  pdf: { icon: FileText, color: 'text-rose-600', bg: 'bg-rose-50' },
  png: { icon: FileImage, color: 'text-violet-600', bg: 'bg-violet-50' },
  jpg: { icon: FileImage, color: 'text-violet-600', bg: 'bg-violet-50' },
  jpeg: { icon: FileImage, color: 'text-violet-600', bg: 'bg-violet-50' },
  docx: { icon: FileText, color: 'text-blue-600', bg: 'bg-blue-50' },
  txt: { icon: FileText, color: 'text-slate-500', bg: 'bg-slate-100' },
  md: { icon: FileText, color: 'text-slate-500', bg: 'bg-slate-100' },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

function DocumentIcon({ filename }: { filename: string }) {
  const extension = filename.split('.').pop()?.toLowerCase() ?? '';
  const style = formats[extension] ?? { icon: File, color: 'text-slate-500', bg: 'bg-slate-100' };
  const Icon = style.icon;
  return <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${style.bg} ${style.color}`}><Icon size={19} strokeWidth={1.8} /></span>;
}

export function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [scope, setScope] = useState<Scope>('all');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<Toast>(null);
  const [modal, setModal] = useState<'upload' | 'share' | 'rename' | 'audit' | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [activeDocument, setActiveDocument] = useState<Document | null>(null);
  const [menuDocumentId, setMenuDocumentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [sharePermission, setSharePermission] = useState<'viewer' | 'editor'>('viewer');
  const [shares, setShares] = useState<Share[]>([]);
  const [renameTitle, setRenameTitle] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountMenuTriggerRef = useRef<HTMLButtonElement>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.documents(scope);
      setDocuments(result.documents);
    } catch (reason) {
      setToast({ text: reason instanceof Error ? reason.message : 'Could not load documents', tone: 'error' });
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!accountMenuOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
        accountMenuTriggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountMenuOpen]);

  const filteredDocuments = useMemo(() => {
    const term = search.trim().toLowerCase();
    return documents.filter((document) =>
      !term || document.title.toLowerCase().includes(term) || document.originalFilename.toLowerCase().includes(term),
    );
  }, [documents, search]);

  const verifiedCount = documents.filter((document) => document.integrityStatus === 'verified').length;
  const sharedCount = documents.filter((document) => document.effectivePermission !== 'owner').length;
  const usedSpace = documents.reduce((total, document) => total + document.sizeBytes, 0);

  async function uploadFile(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      await api.upload(file, file.name.replace(/\.[^.]+$/, '') || file.name);
      setToast({ text: 'Document encrypted and added to your vault.', tone: 'success' });
      setModal(null);
      await loadDocuments();
    } catch (reason) {
      setToast({ text: reason instanceof Error ? reason.message : 'Upload failed', tone: 'error' });
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function openShare(document: Document) {
    setActiveDocument(document);
    setShareEmail('');
    setSharePermission('viewer');
    setModal('share');
    try {
      const result = await api.shares(document.id);
      setShares(result.shares);
    } catch (reason) {
      setToast({ text: reason instanceof Error ? reason.message : 'Could not load sharing settings', tone: 'error' });
    }
  }

  async function createShare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeDocument) return;
    setBusy(true);
    try {
      const result = await api.createShare(activeDocument.id, shareEmail, sharePermission);
      setShares((current) => [result.share, ...current.filter((share) => share.grantee.email !== result.share.grantee.email)]);
      setShareEmail('');
      setToast({ text: `Shared with ${result.share.grantee.email}.`, tone: 'success' });
      await loadDocuments();
    } catch (reason) {
      setToast({ text: reason instanceof Error ? reason.message : 'Could not share document', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  async function revokeShare(share: Share) {
    if (!activeDocument) return;
    try {
      await api.revokeShare(activeDocument.id, share.id);
      setShares((current) => current.map((item) => item.id === share.id ? { ...item, status: 'revoked' } : item));
      setToast({ text: `Access removed for ${share.grantee.email}.`, tone: 'success' });
    } catch (reason) {
      setToast({ text: reason instanceof Error ? reason.message : 'Could not revoke access', tone: 'error' });
    }
  }

  async function verifyDocument(document: Document) {
    try {
      const result = await api.verify(document.id);
      setToast({
        text: result.verification.ok ? 'Integrity check passed. Your document is intact.' : `Integrity check failed: ${result.verification.reason ?? 'unknown issue'}`,
        tone: result.verification.ok ? 'success' : 'error',
      });
      await loadDocuments();
    } catch (reason) {
      setToast({ text: reason instanceof Error ? reason.message : 'Integrity check failed', tone: 'error' });
    }
  }

  function openAudit(document: Document) {
    setActiveDocument(document);
    setModal('audit');
    setMenuDocumentId(null);
  }

  async function deleteDocument(document: Document) {
    if (!window.confirm(`Move “${document.title}” to the trash? This also revokes all shared access.`)) return;
    try {
      await api.remove(document.id);
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setToast({ text: 'Document moved to trash.', tone: 'success' });
    } catch (reason) {
      setToast({ text: reason instanceof Error ? reason.message : 'Could not delete document', tone: 'error' });
    } finally {
      setMenuDocumentId(null);
    }
  }

  async function renameDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeDocument) return;
    setBusy(true);
    try {
      await api.rename(activeDocument.id, renameTitle);
      setToast({ text: 'Document renamed.', tone: 'success' });
      setModal(null);
      await loadDocuments();
    } catch (reason) {
      setToast({ text: reason instanceof Error ? reason.message : 'Could not rename document', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
    } catch (reason) {
      setToast({
        text: reason instanceof Error ? reason.message : 'Could not sign out. Please try again.',
        tone: 'error',
      });
    }
  }

  const navItems: { value: Scope; label: string; icon: typeof FolderOpen }[] = [
    { value: 'all', label: 'All documents', icon: FolderOpen },
    { value: 'owned', label: 'My documents', icon: FolderClosed },
    { value: 'shared', label: 'Shared with me', icon: Users },
  ];

  return (
    <motion.div
      className="min-h-screen bg-canvas text-ink-950"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[252px] flex-col border-r border-slate-200/80 bg-white lg:flex">
        <div className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-6">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-lime-300 text-forest-950"><Fingerprint size={20} /></div>
          <span className="text-[17px] font-semibold tracking-tight">SecureVault</span>
        </div>
        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Workspace</p>
          <nav className="space-y-1">
            {navItems.map(({ value, label, icon: Icon }) => (
              <button key={value} onClick={() => setScope(value)} className={`nav-item ${scope === value ? 'nav-item-active' : ''}`}>
                <Icon size={17} strokeWidth={1.8} /> <span className="flex-1 text-left">{label}</span>
                {value === 'shared' && sharedCount > 0 && <span className="rounded-md bg-white/70 px-1.5 py-0.5 text-[10px]">{sharedCount}</span>}
              </button>
            ))}
          </nav>
          {user?.role === 'admin' && (
            <>
              <p className="mb-3 mt-9 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Administration</p>
              <button onClick={() => navigate('/admin')} className="nav-item text-slate-500"><ShieldCheck size={17} strokeWidth={1.8} /><span>Admin console</span></button>
            </>
          )}
        </div>
        <div className="mt-auto p-4">
          <div className="rounded-2xl border border-[#e5ecd9] bg-[#f7faef] p-4">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold text-[#38542a]"><span className="flex items-center gap-2"><HardDrive size={14} /> Vault storage</span><span>Encrypted</span></div>
            <p className="text-[11px] text-slate-500">{formatBytes(usedSpace)} used</p>
            <p className="mt-1 text-[11px] text-slate-500">AES-256 encrypted at rest</p>
          </div>
          <button onClick={() => void handleSignOut()} className="mt-4 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-500 transition hover:bg-slate-50 hover:text-slate-800">
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>

      <main className="min-h-screen lg:ml-[252px]">
        <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur md:px-9">
          <div>
            <p className="text-xs font-medium text-slate-400">Workspace / <span className="text-slate-600">{navItems.find((item) => item.value === scope)?.label}</span></p>
            <h1 className="mt-1 text-[17px] font-semibold tracking-tight">{navItems.find((item) => item.value === scope)?.label}</h1>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setModal('upload')} className="flex items-center gap-2 rounded-xl bg-forest-900 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-800 sm:px-4">
              <Plus size={16} /><span className="hidden sm:inline">Upload document</span><span className="sm:hidden">Upload</span>
            </button>
            <div className="hidden h-9 w-px bg-slate-200 sm:block" />
            <div ref={accountMenuRef} className="relative">
              <button
                ref={accountMenuTriggerRef}
                type="button"
                aria-label={`Account menu for ${user?.username ?? 'current user'}`}
                aria-expanded={accountMenuOpen}
                aria-controls="account-menu"
                onClick={() => setAccountMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-xl p-1.5 pr-2 text-left transition hover:bg-slate-50"
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e7efdc] text-xs font-bold uppercase text-[#38542a]">{user?.username.slice(0, 2)}</span>
                <span className="hidden max-w-32 sm:block"><span className="block truncate text-xs font-semibold">{user?.username}</span><span className="block text-[10px] capitalize text-slate-400">{user?.role}</span></span>
                <ChevronDown size={14} className={`hidden text-slate-400 transition-transform sm:block ${accountMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {accountMenuOpen && (
                <div id="account-menu" role="group" aria-label="Account details" className="absolute right-0 top-full z-30 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-slate-800">{user?.username}</p>
                    <p className="mt-1 truncate text-xs text-slate-500">{user?.email}</p>
                    <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-[#628442]">{user?.role} account</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void handleSignOut();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-700"
                  >
                    <LogOut size={15} />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <nav
          aria-label="Mobile workspace navigation"
          className="flex gap-2 overflow-x-auto border-b border-slate-200/80 bg-white px-5 py-3 lg:hidden"
        >
          {navItems.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={scope === value}
              onClick={() => setScope(value)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                scope === value
                  ? 'bg-[#eef4e6] text-[#456432]'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
              }`}
            >
              <Icon size={15} />
              {label}
              {value === 'shared' && sharedCount > 0 && (
                <span className="rounded-md bg-white/70 px-1.5 py-0.5 text-[10px]">{sharedCount}</span>
              )}
            </button>
          ))}
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
            >
              <ShieldCheck size={15} />
              Admin
            </button>
          )}
        </nav>

        <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-8 md:px-9 md:pt-10">
          <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="text-sm text-slate-500">Good to see you, <span className="font-medium text-slate-700">{user?.username}</span></p>
              <h2 className="mt-1 text-[28px] font-semibold tracking-[-.04em] sm:text-[32px]">Your private workspace</h2>
              <p className="mt-1 text-sm text-slate-500">A secure place for everything important.</p>
            </div>
            <motion.img
              src="/illustrations/storyset-upload.svg"
              alt="Upload files into your secure workspace"
              className="hidden h-20 w-24 object-contain md:block"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            />
            <button onClick={() => fileInput.current?.click()} className="hidden items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 md:flex">
              <UploadCloud size={16} /> Quick upload
            </button>
          </div>

          <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Documents" value={String(documents.length)} caption="In your vault" icon={Archive} iconStyle="bg-[#eef4e6] text-[#568034]" />
            <StatCard label="Shared with you" value={String(sharedCount)} caption="Shared access" icon={Users} iconStyle="bg-[#edf2ff] text-[#5978bc]" />
            <StatCard label="Integrity verified" value={`${verifiedCount}/${documents.length}`} caption={documents.length ? 'Documents checked' : 'No documents yet'} icon={ShieldCheck} iconStyle="bg-[#eaf7ef] text-[#388658]" />
            <StatCard label="Storage used" value={formatBytes(usedSpace)} caption="Encrypted at rest" icon={HardDrive} iconStyle="bg-[#fff4e8] text-[#bf8241]" />
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(27,39,32,.025)]">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center md:px-6">
              <div>
                <h3 className="font-semibold tracking-tight">Your documents</h3>
                <p className="mt-1 text-xs text-slate-400">{filteredDocuments.length} {filteredDocuments.length === 1 ? 'document' : 'documents'} · searchable encrypted vault</p>
              </div>
              <label className="relative block sm:w-[260px]">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-[#fbfcfd] pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#9ab77e] focus:ring-2 focus:ring-[#9ab77e]/15" placeholder="Search documents..." />
              </label>
            </div>

            {loading ? (
              <div className="space-y-4 p-6">{[1, 2, 3].map((item) => <div key={item} className="h-[58px] animate-pulse rounded-lg bg-slate-100" />)}</div>
            ) : filteredDocuments.length === 0 ? (
              <div className="flex min-h-[330px] flex-col items-center justify-center px-6 text-center">
                {search ? (
                  <div className="mb-4 grid h-16 w-16 place-items-center rounded-[20px] bg-[#f1f5ec] text-[#71934d]"><FolderOpen size={27} strokeWidth={1.5} /></div>
                ) : (
                  <motion.img
                    src="/illustrations/storyset-documents.svg"
                    alt="Documents organized in your vault"
                    className="mb-2 h-36 w-56 object-contain"
                    animate={{ y: [0, -5, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
                <h4 className="font-semibold">{search ? 'No matching documents' : 'Your vault is ready'}</h4>
                <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">{search ? 'Try another title or filename.' : 'Upload a document to get started. It will be encrypted before it is stored.'}</p>
                {!search && <button onClick={() => setModal('upload')} className="mt-5 flex items-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-800"><Plus size={16} /> Add your first document</button>}
              </div>
            ) : (
              <>
                <div className="hidden grid-cols-[minmax(230px,1.8fr)_minmax(110px,.75fr)_minmax(105px,.7fr)_minmax(130px,.8fr)_48px] gap-4 border-b border-slate-100 bg-[#fbfcfd] px-6 py-3 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400 md:grid">
                  <span>Name</span><span>Access</span><span>Integrity</span><span>Last updated</span><span />
                </div>
                <div className="divide-y divide-slate-100">
                  {filteredDocuments.map((document, index) => (
                    <motion.div key={document.id} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: Math.min(index * 0.025, 0.2) }} className="group grid gap-3 px-5 py-4 transition hover:bg-[#fcfdfb] md:grid-cols-[minmax(230px,1.8fr)_minmax(110px,.75fr)_minmax(105px,.7fr)_minmax(130px,.8fr)_48px] md:items-center md:gap-4 md:px-6">
                      <div className="flex min-w-0 items-center gap-3">
                        <DocumentIcon filename={document.originalFilename} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-700">{document.title}</p>
                          <p className="mt-1 truncate text-xs text-slate-400">{document.originalFilename} <span className="px-1">·</span> {formatBytes(document.sizeBytes)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 md:block">
                        <span className="w-20 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400 md:hidden">Access</span>
                        <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${document.effectivePermission === 'owner' ? 'bg-[#f1f5ed] text-[#52723b]' : 'bg-[#eef2fc] text-[#5770a8]'}`}>
                          <LockKeyhole size={12} />{document.effectivePermission === 'owner' ? 'Owner' : document.effectivePermission === 'editor' ? 'Editor' : 'Viewer'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 md:block">
                        <span className="w-20 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400 md:hidden">Integrity</span>
                        <IntegrityBadge status={document.integrityStatus} />
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="w-20 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400 md:hidden">Updated</span>{formatDate(document.updatedAt)}
                      </div>
                      <div className="relative flex justify-end">
                        <button aria-label={`Actions for ${document.title}`} onClick={() => setMenuDocumentId(menuDocumentId === document.id ? null : document.id)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><MoreHorizontal size={19} /></button>
                        {menuDocumentId === document.id && (
                          <div className="absolute right-0 top-10 z-10 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
                            <ActionItem icon={ArrowDownToLine} label="Download" onClick={() => { void api.download(document.id, document.originalFilename).catch((error: unknown) => setToast({ text: error instanceof Error ? error.message : 'Download failed', tone: 'error' })); setMenuDocumentId(null); }} />
                            <ActionItem icon={ShieldCheck} label="Verify integrity" onClick={() => { void verifyDocument(document); setMenuDocumentId(null); }} />
                            {document.effectivePermission === 'owner' && <ActionItem icon={Activity} label="View audit history" onClick={() => openAudit(document)} />}
                            {document.canEdit && <ActionItem icon={FileText} label="Rename" onClick={() => { setActiveDocument(document); setRenameTitle(document.title); setModal('rename'); setMenuDocumentId(null); }} />}
                            {document.canShare && <ActionItem icon={Share2} label="Manage sharing" onClick={() => { setMenuDocumentId(null); void openShare(document); }} />}
                            {document.canShare && <ActionItem icon={Trash2} label="Delete" danger onClick={() => void deleteDocument(document)} />}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 bg-[#fbfcfd] px-5 py-3.5 text-xs text-slate-400 md:px-6">
                  <span>Showing {filteredDocuments.length} of {documents.length}</span>
                  <span className="flex items-center gap-1.5"><LockKeyhole size={12} /> Encrypted at rest · access controlled</span>
                </div>
              </>
            )}
          </section>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-400">
            <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-[#70944e]" /> Your documents are encrypted and access-controlled.</span>
          </div>
        </div>
      </main>

      <input ref={fileInput} type="file" accept=".pdf,.txt,.md,.docx,.png,.jpg,.jpeg" className="hidden" onChange={(event) => void uploadFile(event.target.files?.[0])} />
      <AnimatePresence>
      {modal && modal !== 'audit' && (
        <motion.div key={modal} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} className="fixed inset-0 z-40 flex items-center justify-center bg-forest-950/35 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          {modal === 'upload' && (
            <div role="dialog" aria-modal="true" aria-labelledby="upload-title" className="w-full max-w-[470px] rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
              <ModalHeading title="Add to your vault" subtitle="Your file is encrypted before it is safely stored." onClose={() => setModal(null)} />
              <button disabled={busy} onClick={() => fileInput.current?.click()} className="mt-7 flex w-full flex-col items-center rounded-2xl border-2 border-dashed border-slate-200 bg-[#fbfcfa] px-5 py-10 text-center transition hover:border-[#9ab77e] hover:bg-[#f8fbf2] disabled:opacity-60">
                <motion.img
                  src="/illustrations/storyset-upload.svg"
                  alt=""
                  className="mb-3 h-28 w-44 object-contain"
                  animate={{ y: [0, -4, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                />
                <span className="text-sm font-semibold">{busy ? 'Encrypting and uploading…' : 'Click to choose a file'}</span>
                <span className="mt-1 text-xs text-slate-400">PDF, TXT, MD, DOCX, PNG or JPG · max 20 MB</span>
              </button>
              <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-[#f5f8f1] p-3.5 text-xs leading-5 text-slate-500"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#6b9148]" /> Files are encrypted at rest and checked for integrity when downloaded.</div>
              <button onClick={() => setModal(null)} className="mt-5 w-full rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            </div>
          )}
          {modal === 'share' && activeDocument && (
            <div role="dialog" aria-modal="true" aria-labelledby="share-title" className="max-h-[85vh] w-full max-w-[500px] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
              <ModalHeading title="Share document" subtitle={activeDocument.title} onClose={() => setModal(null)} />
              <form onSubmit={(event) => void createShare(event)} className="mt-6">
                <label className="block text-xs font-semibold text-slate-600">Invite by email
                  <input required type="email" value={shareEmail} onChange={(event) => setShareEmail(event.target.value)} className="input-field mt-2" placeholder="colleague@company.com" />
                </label>
                <div className="mt-4 flex items-end gap-3">
                  <label className="block flex-1 text-xs font-semibold text-slate-600">Permission
                    <select value={sharePermission} onChange={(event) => setSharePermission(event.target.value as 'viewer' | 'editor')} className="input-field mt-2">
                      <option value="viewer">Can view</option><option value="editor">Can edit</option>
                    </select>
                  </label>
                  <button disabled={busy} className="h-[44px] rounded-xl bg-forest-900 px-4 text-sm font-semibold text-white hover:bg-forest-800 disabled:opacity-60">{busy ? 'Sharing…' : 'Share'}</button>
                </div>
              </form>
              <div className="mt-7 border-t border-slate-100 pt-5">
                <h4 className="mb-3 text-xs font-semibold text-slate-600">People with access <span className="font-normal text-slate-400">({shares.filter((share) => share.status === 'active').length})</span></h4>
                {shares.length === 0 ? (
                  <div className="flex flex-col items-center rounded-xl bg-slate-50 px-4 py-3 text-center">
                    <img src="/illustrations/storyset-teamwork.svg" alt="" className="h-24 w-40 object-contain" />
                    <p className="text-xs text-slate-400">No one else has access yet.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {shares.map((share) => (
                      <div key={share.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#eef2fc] text-xs font-semibold uppercase text-[#5770a8]">{share.grantee.username.slice(0, 2)}</span>
                          <span className="min-w-0"><span className="block truncate text-xs font-semibold">{share.grantee.username}</span><span className="block truncate text-[11px] text-slate-400">{share.grantee.email}</span></span>
                        </div>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="text-[11px] capitalize text-slate-500">{share.status === 'active' ? share.permission : share.status}</span>
                          {share.status === 'active' && <button aria-label={`Revoke access for ${share.grantee.email}`} onClick={() => void revokeShare(share)} className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><X size={14} /></button>}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={() => setModal(null)} className="mt-5 w-full rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Done</button>
            </div>
          )}
          {modal === 'rename' && activeDocument && (
            <div role="dialog" aria-modal="true" aria-labelledby="rename-title" className="w-full max-w-[420px] rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
              <ModalHeading title="Rename document" subtitle={activeDocument.originalFilename} onClose={() => setModal(null)} />
              <form onSubmit={(event) => void renameDocument(event)} className="mt-6">
                <label className="block text-xs font-semibold text-slate-600">Document title
                  <input required maxLength={200} value={renameTitle} onChange={(event) => setRenameTitle(event.target.value)} className="input-field mt-2" autoFocus />
                </label>
                <div className="mt-5 flex gap-3">
                  <button type="button" onClick={() => setModal(null)} className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                  <button disabled={busy} className="flex-1 rounded-xl bg-forest-900 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 disabled:opacity-60">{busy ? 'Saving…' : 'Save changes'}</button>
                </div>
              </form>
            </div>
          )}
        </motion.div>
      )}
      </AnimatePresence>
      {modal === 'audit' && activeDocument && <DocumentAuditDialog document={activeDocument} onClose={() => setModal(null)} />}

      {toast && <div role="status" className={`fixed bottom-5 right-5 z-50 flex max-w-[calc(100vw-2.5rem)] items-start gap-3 rounded-xl border px-4 py-3.5 text-sm shadow-lg ${toast.tone === 'success' ? 'border-emerald-200 bg-white text-emerald-800' : 'border-red-200 bg-white text-red-700'}`}>{toast.tone === 'success' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <ShieldX size={18} className="mt-0.5 shrink-0" />}<span>{toast.text}</span><button aria-label="Dismiss notification" onClick={() => setToast(null)} className="ml-1 text-slate-400 hover:text-slate-700"><X size={15} /></button></div>}
    </motion.div>
  );
}

function StatCard({ label, value, caption, icon: Icon, iconStyle }: { label: string; value: string; caption: string; icon: typeof Archive; iconStyle: string }) {
  return <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_8px_rgba(27,39,32,.02)] sm:p-5"><div className="flex items-start justify-between"><span className="text-xs font-medium text-slate-500">{label}</span><span className={`grid h-9 w-9 place-items-center rounded-xl ${iconStyle}`}><Icon size={17} /></span></div><p className="mt-3 text-[26px] font-semibold tracking-[-.04em]">{value}</p><p className="mt-0.5 text-[11px] text-slate-400">{caption}</p></div>;
}

function IntegrityBadge({ status }: { status: Document['integrityStatus'] }) {
  const configs = {
    verified: { text: 'Verified', style: 'bg-emerald-50 text-emerald-700', icon: Check },
    unverified: { text: 'Pending', style: 'bg-amber-50 text-amber-700', icon: Activity },
    tampered: { text: 'Tampered', style: 'bg-red-50 text-red-700', icon: ShieldX },
  };
  const { text, style, icon: Icon } = configs[status];
  return <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${style}`}><Icon size={12} />{text}</span>;
}

function ActionItem({ icon: Icon, label, onClick, danger = false }: { icon: typeof File; label: string; onClick: () => void; danger?: boolean }) {
  return <button onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition ${danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-600 hover:bg-slate-50'}`}><Icon size={14} />{label}</button>;
}

function ModalHeading({ title, subtitle, onClose }: { title: string; subtitle: string; onClose: () => void }) {
  return <div className="flex items-start justify-between gap-4"><div><h3 id={title === 'Share document' ? 'share-title' : title === 'Rename document' ? 'rename-title' : 'upload-title'} className="text-xl font-semibold tracking-tight">{title}</h3><p className="mt-1 text-xs text-slate-400">{subtitle}</p></div><button aria-label="Close dialog" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={17} /></button></div>;
}
