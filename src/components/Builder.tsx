'use client';

import Link from 'next/link';
import { signOut } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { postAI } from '@/lib/ai/client';
import type { CoverLetterResult, LetterTone, LinkedInResult, PolishScope, RewriteResult } from '@/lib/ai/contract';
import { buildChanges, type Change } from '@/lib/ai/proposals';
import { mergeDrafts, useLinkedInDrafts } from '@/lib/ai/useLinkedInDrafts';
import { deleteSaved, listSaved, upsertSaved, useUser, type SavedResume } from '@/lib/cloud';
import { downloadDocx, downloadLetterDocx } from '@/lib/export/docx';
import { downloadBackup, fileBase, readBackup, saveBlob, toPlainText } from '@/lib/export/files';
import { auth } from '@/lib/firebase';
import { emptyDoc, forAI, isBlank, lines, matchableText, sampleDoc, uid } from '@/lib/resume/model';
import { review, type Finding, type Section } from '@/lib/resume/review';
import { useDismissed } from '@/lib/resume/useDismissed';
import { useWorkspace } from '@/lib/resume/useWorkspace';
import { Editor } from './editor/Editor';
import { JobPanel, type JobState } from './panels/JobPanel';
import type { DraftTarget } from './panels/LinkedInDrafts';
import { LettersPanel } from './panels/LettersPanel';
import { ProposalDialog } from './panels/ProposalDialog';
import { ReviewPanel } from './panels/ReviewPanel';
import { SavedPanel } from './panels/SavedPanel';
import { Preview } from './preview/Preview';
import { ResumeDocument } from './preview/ResumeDocument';
import { BrandMark, Icon, type IconName } from './ui/Icon';
import { Dialog, Menu, MenuItem, ToastProvider, useToast } from './ui/Overlay';
import { TabList, tabPanelProps } from './ui/Tabs';
import { useTheme } from './ThemeToggle';

const ignorePages = () => {};

type SideTab = 'preview' | 'review' | 'job' | 'letters' | 'saved';
const JOB_KEY = 'nepastra-cv:job';

export default function BuilderRoot() {
  return (
    <ToastProvider>
      <Builder />
    </ToastProvider>
  );
}

function Builder() {
  const toast = useToast();
  const onStorageError = useCallback((m: string) => toast(m, { tone: 'error', ms: 9000 }), [toast]);
  const ws = useWorkspace(onStorageError);
  const { doc } = ws;
  const { user, ready: authReady } = useUser();
  const { theme, toggle: toggleTheme } = useTheme();

  const [section, setSection] = useState<Section>('profile');
  const [side, setSide] = useState<SideTab>('preview');
  const [mobileView, setMobileView] = useState<'edit' | 'side'>('edit');
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(null);
  const [pages, setPages] = useState(1);
  const [zoom, setZoom] = useState<'fit' | 'actual'>('fit');

  const [job, setJob] = useState<JobState>({ description: '', company: '', recipient: '', ignored: [] });
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [proposal, setProposal] = useState<{ title: string; changes: Change[]; notes?: string[] } | null>(null);
  const [missingFromAI, setMissingFromAI] = useState<string[]>([]);
  const [letterFlags, setLetterFlags] = useState<string[]>([]);
  const [lettersTab, setLettersTab] = useState<'letter' | 'linkedin'>('letter');
  const linkedin = useLinkedInDrafts(doc.id);
  const [linkedinError, setLinkedinError] = useState<{ message: string; target?: DraftTarget } | null>(null);
  useEffect(() => setLinkedinError(null), [doc.id]);
  const [printTarget, setPrintTarget] = useState<'resume' | 'letter'>('resume');
  const [confirmNew, setConfirmNew] = useState(false);

  const importRef = useRef<HTMLInputElement>(null);
  const exportBtn = useRef<HTMLButtonElement>(null);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState<'export' | 'more' | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);

  /* ── Job ad persistence ── */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(JOB_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        setJob(j => ({ ...j, ...saved, ignored: Array.isArray(saved?.ignored) ? saved.ignored.filter((x: unknown) => typeof x === 'string') : [] }));
      }
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(JOB_KEY, JSON.stringify(job)); } catch { /* ignore */ } }, 400);
    return () => clearTimeout(t);
  }, [job]);

  /* ── Review ── */
  const findings = useMemo(() => review(doc, pages), [doc, pages]);
  const { dismissed, dismiss, restore, restoreAll } = useDismissed(doc.id);
  // Dismissed findings stay listed in the panel but no longer count in the badges.
  const active = useMemo(() => findings.filter(f => !dismissed.has(f.id)), [findings, dismissed]);
  const counts = useMemo(() => {
    const out: Partial<Record<Section, { n: number; level: 'danger' | 'warn' }>> = {};
    for (const f of active) {
      if (f.severity === 'tip') continue;
      const cur = out[f.section] ?? { n: 0, level: 'warn' as const };
      out[f.section] = { n: cur.n + 1, level: f.severity === 'fix' ? 'danger' : cur.level };
    }
    return out;
  }, [active]);
  const mustFix = active.filter(f => f.severity === 'fix').length;
  const worth = active.filter(f => f.severity === 'improve').length;

  const goToFinding = (f: Finding) => {
    setSection(f.section);
    if (f.target) setFocus({ id: f.target, nonce: Date.now() });
    setMobileView('edit');
  };

  /* ── Cloud ── */
  const [saved, setSaved] = useState<SavedResume[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [cloud, setCloud] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [savingNow, setSavingNow] = useState(false);
  const isLinked = !!user && saved.some(s => s.id === doc.id);

  const refreshSaved = useCallback(async () => {
    if (!user) { setSaved([]); return; }
    setSavedLoading(true);
    setSavedError(null);
    try {
      setSaved(await listSaved(user.uid));
    } catch {
      setSavedError('Could not load your saved resumes.');
    } finally {
      setSavedLoading(false);
    }
  }, [user]);
  useEffect(() => { refreshSaved(); }, [refreshSaved]);

  // Auto-sync the open resume once it has been saved to the account.
  const lastSynced = useRef<string>('');
  useEffect(() => {
    if (!user || !isLinked) return;
    const fingerprint = `${doc.updatedAt}:${ws.letter.length}`;
    if (fingerprint === lastSynced.current) return;
    setCloud('syncing');
    const t = setTimeout(async () => {
      try {
        await upsertSaved(user, doc, ws.letter);
        lastSynced.current = fingerprint;
        setCloud('synced');
        setSaved(list => list.map(s => (s.id === doc.id ? { ...s, label: doc.label, updatedAt: Date.now(), doc } : s)));
      } catch {
        setCloud('error');
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [doc, ws.letter, user, isLinked]);

  const saveToAccount = async () => {
    if (!user) return;
    setSavingNow(true);
    try {
      await upsertSaved(user, doc, ws.letter);
      await refreshSaved();
      setCloud('synced');
      toast('Saved to your account. Changes now sync automatically.');
    } catch (e) {
      toast((e as Error).message || 'Could not save.', { tone: 'error' });
    } finally {
      setSavingNow(false);
    }
  };

  const openSaved = (item: SavedResume) => {
    ws.replace(item.doc, item.coverLetter);
    lastSynced.current = `${item.doc.updatedAt}:${item.coverLetter.length}`;
    setSide('preview');
    setMobileView('edit');
    toast(`Opened "${item.label}".`, { action: { label: 'Undo', run: ws.undo } });
  };

  const duplicateSaved = async (item: SavedResume) => {
    if (!user) return;
    const copy = { ...item.doc, id: uid(), label: `${item.label} (copy)` };
    try {
      await upsertSaved(user, copy, item.coverLetter);
      await refreshSaved();
      toast(`Created "${copy.label}".`);
    } catch (e) {
      toast((e as Error).message || 'Could not duplicate.', { tone: 'error' });
    }
  };

  const [pendingDelete, setPendingDelete] = useState<SavedResume | null>(null);
  const confirmDelete = async () => {
    if (!user || !pendingDelete) return;
    const item = pendingDelete;
    setPendingDelete(null);
    try {
      await deleteSaved(user.uid, item.id);
      setSaved(list => list.filter(s => s.id !== item.id));
      toast(`Deleted "${item.label}" from your account.`);
    } catch {
      toast('Could not delete. Try again.', { tone: 'error' });
    }
  };

  /* ── AI ── */
  const resumeForAI = () => forAI(doc);

  const runPolish = async (scope: PolishScope) => {
    const key = scope.kind === 'all' ? 'all' : scope.kind === 'summary' ? 'summary' : `${scope.kind}:${scope.id}`;
    setAiBusy(key);
    try {
      const result = await postAI<RewriteResult>('polish', { resume: resumeForAI(), scope });
      const changes = buildChanges(doc, result);
      if (!changes.length) toast('No changes suggested. The text is already clear, or there is not enough detail to work with.');
      else setProposal({ title: scope.kind === 'all' ? 'Suggested edits' : 'Suggested rewrite', changes });
    } catch (e) {
      toast((e as Error).message, { tone: 'error' });
    } finally {
      setAiBusy(null);
    }
  };

  const runTailor = async () => {
    setAiBusy('tailor');
    try {
      const result = await postAI<RewriteResult>('tailor', { resume: resumeForAI(), jobDescription: job.description });
      setMissingFromAI(result.missingKeywords ?? []);
      const changes = buildChanges(doc, result);
      setProposal({
        title: `Tailor for ${job.company || 'this job'}`,
        changes,
        notes: result.missingKeywords?.length
          ? [`The job also asks for: ${result.missingKeywords.join(', ')}. These were not added, because your resume doesn't mention them. Add any that are true in your own words.`]
          : undefined,
      });
    } catch (e) {
      toast((e as Error).message, { tone: 'error' });
    } finally {
      setAiBusy(null);
    }
  };

  const applyChanges = (accepted: Change[]) => {
    ws.checkpoint();
    ws.update(d => accepted.reduce((acc, c) => c.apply(acc), d));
    setProposal(null);
    toast(`Applied ${accepted.length} change${accepted.length === 1 ? '' : 's'}.`, { action: { label: 'Undo', run: ws.undo } });
  };

  const runLetter = async (tone: LetterTone) => {
    setAiBusy('letter');
    const previous = ws.letter;
    try {
      const result = await postAI<CoverLetterResult>('cover-letter', {
        resume: resumeForAI(), jobDescription: job.description, company: job.company, recipient: job.recipient, tone,
      });
      const greeting = `Dear ${job.recipient.trim() || 'Hiring Manager'},`;
      const signoff = `Kind regards,\n${doc.profile.name || ''}`.trim();
      ws.setLetter(`${greeting}\n\n${result.body}\n\n${signoff}`);
      setLetterFlags(result.flags);
      if (previous.trim()) toast('New draft written.', { action: { label: 'Restore previous', run: () => ws.setLetter(previous) } });
    } catch (e) {
      toast((e as Error).message, { tone: 'error' });
    } finally {
      setAiBusy(null);
    }
  };

  /** Writes every LinkedIn draft, or another version of one. Never touches the resume. */
  const runLinkedIn = async (target?: DraftTarget) => {
    setAiBusy(target ? `linkedin:${target.part}:${target.angle}` : 'linkedin');
    setLinkedinError(null);
    const previous = linkedin.state.drafts;
    try {
      const result = await postAI<LinkedInResult>('linkedin', {
        resume: resumeForAI(),
        note: linkedin.state.note.trim(),
        only: target ? [target] : undefined,
        // Ask for something new, not a rewording of what is already there.
        avoid: target ? previous.filter(d => d.part === target.part).map(d => d.text).filter(Boolean) : undefined,
      });
      const replaced = previous.filter(d => result.drafts.some(r => r.part === d.part && r.angle === d.angle));
      linkedin.update(st => ({ ...st, drafts: mergeDrafts(st.drafts, result.drafts) }));
      if (target && !result.drafts.length) toast('No new version came back. Try again.');
      else if (replaced.length) {
        toast(target ? 'New version written.' : 'New drafts written.', {
          action: { label: 'Restore previous', run: () => linkedin.update(st => ({ ...st, drafts: mergeDrafts(st.drafts, replaced) })) },
        });
      }
    } catch (e) {
      setLinkedinError({ message: (e as Error).message, target });
    } finally {
      setAiBusy(null);
    }
  };
  const linkedinSource = useMemo(() => JSON.stringify(forAI(doc)), [doc]);

  /* ── Export ── */
  const print = useCallback((target: 'resume' | 'letter') => {
    setPrintTarget(target);
    setMenu(null);
    // Let the print root render, and fonts settle, before opening the dialog.
    requestAnimationFrame(() => {
      (document.fonts?.ready ?? Promise.resolve()).then(() => setTimeout(() => window.print(), 50));
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        print('resume');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [print]);

  const copyText = async () => {
    setMenu(null);
    try {
      await navigator.clipboard.writeText(toPlainText(doc));
      toast('Resume copied as plain text. Paste it into application forms.');
    } catch {
      toast('Copy failed. Use Download text instead.', { tone: 'error' });
    }
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const { doc: next, coverLetter } = await readBackup(file);
      ws.replace(next, coverLetter);
      toast('Backup imported.', { action: { label: 'Undo', run: ws.undo } });
    } catch (e) {
      toast((e as Error).message || 'Could not read that file.', { tone: 'error' });
    }
  };

  const startNew = () => {
    setConfirmNew(false);
    ws.replace(emptyDoc(), '');
    setSection('profile');
    setLetterFlags([]);
    // LinkedIn drafts are stored per resume id, so the new resume starts empty and Undo brings the old ones back.
    toast('Started a new resume.', { action: { label: 'Undo', run: ws.undo } });
  };

  /* ── Status ── */
  const status = (() => {
    if (ws.localState === 'error') return { dot: 'pending', text: 'Not saved' };
    if (isLinked) {
      if (cloud === 'syncing') return { dot: 'pending', text: 'Syncing' };
      if (cloud === 'error') return { dot: 'pending', text: 'Sync failed' };
      return { dot: '', text: 'Synced' };
    }
    return { dot: ws.localState === 'pending' ? 'pending' : '', text: 'Saved in browser' };
  })();

  const showSide = (tab: SideTab) => { setSide(tab); setMobileView('side'); };
  const canPolish = !!doc.profile.summary.trim() || doc.experience.some(e => lines(e.bullets).length > 0);
  const initials = (user?.displayName || user?.email || '?').trim()[0]?.toUpperCase();

  const SIDE_TABS: { id: SideTab; label: string; short: string; icon: IconName }[] = [
    { id: 'preview', label: 'Preview', short: 'Preview', icon: 'eye' },
    { id: 'review', label: 'Review', short: 'Review', icon: 'listCheck' },
    { id: 'job', label: 'Job match', short: 'Job', icon: 'target' },
    { id: 'letters', label: 'Letters & LinkedIn', short: 'Letters', icon: 'mail' },
    { id: 'saved', label: 'Saved', short: 'Saved', icon: 'folder' },
  ];

  // Spoken while an AI request runs; the result is announced by its toast or dialog.
  const busyMessage = !aiBusy ? ''
    : aiBusy === 'all' ? 'Editing the whole resume. This can take a little while.'
    : aiBusy === 'summary' ? 'Working on the summary.'
    : aiBusy.startsWith('experience:') || aiBusy.startsWith('project:') ? 'Rewriting the bullets.'
    : aiBusy === 'tailor' ? 'Tailoring the resume to the job.'
    : aiBusy === 'letter' ? 'Writing the cover letter.'
    : aiBusy === 'linkedin' ? 'Writing LinkedIn drafts.'
    : aiBusy.startsWith('linkedin:') ? 'Writing another version of the draft.'
    : 'Working.';

  if (!ws.ready) return <div className="app" aria-busy="true" />;

  return (
    <div className="app">
      <a className="skip-link" href="#editor">Skip to editor</a>
      <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={e => { importFile(e.target.files?.[0]); e.target.value = ''; }} />

      {/* ── Top bar ── */}
      <header className="topbar">
        <Link href="/" className="brand" aria-label="NepAstra CV home">
          <BrandMark />
          <span className="brand-name"><b>Nep</b><i>Astra</i><span className="brand-sub"> CV</span></span>
        </Link>
        <span className="topbar-divider hide-sm" />
        <input
          className="doc-title"
          value={doc.label}
          onChange={e => ws.setText('label', e.target.value)}
          aria-label="Resume name (only you see this)"
          title="Resume name (only you see this)"
          size={Math.max(8, Math.min(28, doc.label.length + 1))}
        />
        <span className="save-state hide-sm" aria-live="polite">
          <span className={`save-dot ${status.dot}`} />
          {status.text}
        </span>
        <span className="spacer" />

        <button type="button" className="btn btn-ghost btn-icon hide-sm" onClick={ws.undo} disabled={!ws.canUndo} aria-label="Undo last big change" title="Undo last big change (AI edits, deletions, imports)">
          <Icon name="undo" />
        </button>
        <button type="button" className="btn btn-ghost btn-icon hide-sm" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'} title="Toggle theme">
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>

        <button ref={exportBtn} type="button" className="btn btn-primary" aria-label="Export" aria-haspopup="menu" aria-expanded={menu === 'export'} onClick={() => setMenu(m => (m === 'export' ? null : 'export'))}>
          <Icon name="download" />
          <span className="hide-sm">Export</span>
        </button>
        <Menu anchor={exportBtn} open={menu === 'export'} onClose={closeMenu} label="Export">
          <MenuItem icon="printer" hint="Ctrl+P" onSelect={() => print('resume')}>PDF</MenuItem>
          <MenuItem icon="fileText" onSelect={() => { setMenu(null); downloadDocx(doc).catch(() => toast('Word export failed.', { tone: 'error' })); }}>Word document</MenuItem>
          <MenuItem icon="copy" onSelect={copyText}>Copy as plain text</MenuItem>
          <MenuItem icon="file" onSelect={() => { setMenu(null); saveBlob(new Blob([toPlainText(doc)], { type: 'text/plain;charset=utf-8' }), `${fileBase(doc)}.txt`); }}>Plain text file</MenuItem>
          <div className="menu-sep" />
          <MenuItem icon="download" onSelect={() => { setMenu(null); downloadBackup(doc, ws.letter); }}>Backup (.json)</MenuItem>
        </Menu>

        <button ref={moreBtn} type="button" className="btn btn-ghost btn-icon" aria-haspopup="menu" aria-expanded={menu === 'more'} aria-label={user ? 'Account and more' : 'More'} onClick={() => setMenu(m => (m === 'more' ? null : 'more'))}>
          {user ? <span className="avatar">{user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : initials}</span> : <Icon name="more" />}
        </button>
        <Menu anchor={moreBtn} open={menu === 'more'} onClose={closeMenu} label="More">
          {user && <div className="menu-label" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>{user.email}</div>}
          <MenuItem icon="plus" onSelect={() => { setMenu(null); if (isBlank(doc)) startNew(); else setConfirmNew(true); }}>New resume</MenuItem>
          <MenuItem icon="fileText" onSelect={() => { setMenu(null); ws.replace(sampleDoc()); toast('Loaded the sample resume.', { action: { label: 'Undo', run: ws.undo } }); }}>Load sample</MenuItem>
          <MenuItem icon="upload" onSelect={() => { setMenu(null); importRef.current?.click(); }}>Import backup</MenuItem>
          <MenuItem icon="folder" onSelect={() => { setMenu(null); showSide('saved'); }}>Saved resumes</MenuItem>
          <div className="menu-sep" />
          <MenuItem icon="undo" onSelect={() => { setMenu(null); ws.undo(); }} disabled={!ws.canUndo}>Undo last big change</MenuItem>
          <MenuItem icon={theme === 'dark' ? 'sun' : 'moon'} onSelect={() => { setMenu(null); toggleTheme(); }}>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</MenuItem>
          <div className="menu-sep" />
          {user
            ? <MenuItem icon="logout" onSelect={() => { setMenu(null); signOut(auth); }}>Sign out</MenuItem>
            : <MenuItem icon="user" onSelect={() => { setMenu(null); window.location.href = '/auth?next=/'; }}>Sign in</MenuItem>}
        </Menu>
      </header>

      {/* ── Workspace ── */}
      <main className="workspace" data-view={mobileView} id="editor">
        <Editor
          ws={ws}
          section={section}
          onSection={setSection}
          focus={focus}
          counts={counts}
          aiBusy={aiBusy}
          onAI={runPolish}
          onImport={() => importRef.current?.click()}
          onOpenReview={() => showSide('review')}
        />

        <section className="side" aria-label="Preview and tools">
          <div className="side-bar">
            <TabList
              idPrefix="side"
              label="Preview and tools"
              selected={side}
              onSelect={setSide}
              items={SIDE_TABS.map(t => ({
                id: t.id,
                label: t.label,
                badge: t.id === 'review' && mustFix + worth > 0
                  ? <span className={`tab-count ${mustFix ? 'danger' : 'warn'}`}><span aria-hidden="true">{mustFix + worth}</span><span className="sr-only">, {mustFix + worth} to fix or improve</span></span>
                  : undefined,
              }))}
            />
            {side === 'preview' && (
              <div className="segmented hide-sm" role="group" aria-label="Zoom">
                <button type="button" aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}>Fit</button>
                <button type="button" aria-pressed={zoom === 'actual'} onClick={() => setZoom('actual')}>100%</button>
              </div>
            )}
          </div>

          <div className="side-body" {...tabPanelProps('side', side)}>
            {side === 'preview' && <Preview doc={doc} zoom={zoom} onPages={ignorePages} />}
            {side === 'review' && (
              <ReviewPanel
                findings={findings}
                dismissed={dismissed}
                pages={pages}
                aiBusy={aiBusy}
                canPolish={canPolish}
                onGo={goToFinding}
                onDismiss={dismiss}
                onRestore={restore}
                onRestoreAll={restoreAll}
                onPolish={() => runPolish({ kind: 'all' })}
              />
            )}
            {side === 'job' && (
              <JobPanel
                job={job}
                onJob={patch => setJob(j => ({ ...j, ...patch }))}
                resumeText={matchableText(doc)}
                aiBusy={aiBusy}
                missingFromAI={missingFromAI}
                onTailor={runTailor}
                onLetter={() => { setSide('letters'); }}
              />
            )}
            {side === 'letters' && (
              <LettersPanel
                letter={ws.letter}
                onLetter={ws.setLetter}
                letterFlags={letterFlags}
                hasJob={job.description.trim().length > 80}
                company={job.company}
                aiBusy={aiBusy}
                onWriteLetter={runLetter}
                onDownloadLetter={() => downloadLetterDocx(doc, ws.letter).catch(() => toast('Word export failed.', { tone: 'error' }))}
                onPrintLetter={() => print('letter')}
                linkedin={linkedin.state}
                linkedinError={linkedinError}
                resumeSource={linkedinSource}
                onLinkedInNote={note => linkedin.update(st => ({ ...st, note }))}
                onEditDraft={(t, text) => linkedin.update(st => ({ ...st, drafts: st.drafts.map(d => (d.part === t.part && d.angle === t.angle ? { ...d, text } : d)) }))}
                onResetDraft={t => linkedin.update(st => ({ ...st, drafts: st.drafts.map(d => (d.part === t.part && d.angle === t.angle ? { ...d, text: d.original } : d)) }))}
                onWriteLinkedIn={runLinkedIn}
                onDismissLinkedInError={() => setLinkedinError(null)}
                onGoToJob={() => setSide('job')}
                tab={lettersTab}
                onTab={setLettersTab}
              />
            )}
            {side === 'saved' && (
              <SavedPanel
                user={user}
                ready={authReady}
                items={saved}
                loading={savedLoading}
                error={savedError}
                currentId={doc.id}
                isLinked={isLinked}
                saving={savingNow}
                onSave={saveToAccount}
                onOpen={openSaved}
                onDuplicate={duplicateSaved}
                onDelete={setPendingDelete}
                onRetry={refreshSaved}
              />
            )}
          </div>
        </section>
      </main>

      {/* Off-screen measurer: keeps the page count right whichever view is showing. */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, width: 900, visibility: 'hidden', pointerEvents: 'none' }}>
        <Preview doc={doc} zoom="actual" onPages={setPages} />
      </div>

      {/* ── Mobile nav ── */}
      <nav className="mobile-nav" aria-label="Views" style={{ ['--cols' as string]: 5 }}>
        <button type="button" aria-current={mobileView === 'edit' ? 'page' : undefined} onClick={() => setMobileView('edit')}>
          <Icon name="edit" size={20} />Edit
        </button>
        {SIDE_TABS.filter(t => t.id !== 'saved').map(t => (
          <button key={t.id} type="button" aria-current={mobileView === 'side' && side === t.id ? 'page' : undefined} onClick={() => showSide(t.id)}>
            <Icon name={t.icon} size={20} />
            {t.short}
            {t.id === 'review' && mustFix > 0 && <><span className="dot" aria-hidden="true" /><span className="sr-only">, {mustFix} must fix</span></>}
          </button>
        ))}
      </nav>

      <p className="sr-only" role="status">{busyMessage}</p>

      {proposal && <ProposalDialog {...proposal} onApply={applyChanges} onClose={() => setProposal(null)} />}

      {confirmNew && (
        <Dialog
          small
          title="Start a new resume?"
          subtitle="The current one is replaced in this browser. Download a backup or save it to your account first if you want to keep it."
          onClose={() => setConfirmNew(false)}
          footer={<><span className="spacer" /><button type="button" className="btn" onClick={() => setConfirmNew(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={startNew}>Start new</button></>}
        >
          <p className="field-help">You can still undo this right after.</p>
        </Dialog>
      )}

      {pendingDelete && (
        <Dialog
          small
          title={`Delete "${pendingDelete.label}"?`}
          subtitle="This removes it from your account. It can't be undone."
          onClose={() => setPendingDelete(null)}
          footer={<><span className="spacer" /><button type="button" className="btn" onClick={() => setPendingDelete(null)}>Cancel</button><button type="button" className="btn btn-danger" onClick={confirmDelete}>Delete</button></>}
        >
          <p className="field-help">{pendingDelete.id === doc.id ? 'The copy open in the editor stays in this browser.' : 'Other saved resumes are not affected.'}</p>
        </Dialog>
      )}

      {/* ── Print target ── */}
      {createPortal(
        <div className="print-root">
          {printTarget === 'resume' ? <ResumeDocument doc={doc} /> : <LetterPrint doc={doc} letter={ws.letter} />}
        </div>,
        document.body,
      )}
    </div>
  );
}

function LetterPrint({ doc, letter }: { doc: ReturnType<typeof emptyDoc>; letter: string }) {
  const p = doc.profile;
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <article className="cv" data-font={doc.design.font} data-size="lg" style={{ padding: '20mm 22mm', ['--cv-accent' as string]: doc.design.accent }}>
      <header style={{ marginBottom: '10mm' }}>
        <h1 className="cv-name" style={{ fontSize: '1.9em' }}>{p.name}</h1>
        <ul className="cv-contact">{[p.email, p.phone, p.location].filter(Boolean).map(c => <li key={c}>{c}</li>)}</ul>
      </header>
      <p style={{ marginBottom: '6mm', color: 'var(--cv-muted)' }}>{date}</p>
      {letter.split(/\n{2,}/).map((par, i) => (
        <p key={i} style={{ marginBottom: '4mm', whiteSpace: 'pre-line', lineHeight: 1.6 }}>{par}</p>
      ))}
    </article>
  );
}
