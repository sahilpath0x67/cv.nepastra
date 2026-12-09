'use client';

import Link from 'next/link';
import { signOut } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { postAI } from '@/lib/ai/client';
import { track } from '@/lib/analytics';
import type { CoverLetterResult, LetterTone, LinkedInResult, PolishScope, RewriteResult } from '@/lib/ai/contract';
import type { Design } from '@/lib/resume/types';
import { buildChanges, type Change } from '@/lib/ai/proposals';
import { mergeDrafts, useLinkedInDrafts } from '@/lib/ai/useLinkedInDrafts';
import { deleteSaved, listSaved, upsertSaved, useUser, type SavedResume } from '@/lib/cloud';
import { downloadDocx, downloadLetterDocx } from '@/lib/export/docx';
import { downloadBackup, fileBase, readBackup, saveBlob, toPlainText } from '@/lib/export/files';
import { auth } from '@/lib/firebase';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { isLocale, LOCALES } from '@/lib/i18n/locales';
import { errorText, issueTexts } from '@/lib/i18n/text';
import { coachActions, coachStatus, PATH_IDS, type CoachGo, type PathId } from '@/lib/resume/coach';
import { matchJob } from '@/lib/resume/match';
import { emptyDoc, forAI, isBlank, lines, matchableText, SAMPLE_PHOTO, sampleDoc, templateId, TEMPLATES, uid, withTemplate } from '@/lib/resume/model';
import { DEFAULT_LAYOUT, pageFit, type PageLayout } from '@/lib/resume/pages';
import { resumeProgress, sectionProgress } from '@/lib/resume/progress';
import { resumeWords } from '@/lib/resume/headings';
import { review, type Finding, type Section } from '@/lib/resume/review';
import { useDismissed } from '@/lib/resume/useDismissed';
import { useWorkspace } from '@/lib/resume/useWorkspace';
import { Editor } from './editor/Editor';
import { TemplateDialog } from './editor/TemplatePicker';
import { CoachPanel } from './panels/CoachPanel';
import { JobPanel, type JobState } from './panels/JobPanel';
import type { DraftTarget } from './panels/LinkedInDrafts';
import { LettersPanel } from './panels/LettersPanel';
import { ProposalDialog } from './panels/ProposalDialog';
import { ReviewPanel } from './panels/ReviewPanel';
import { SavedPanel } from './panels/SavedPanel';
import { Preview, type Zoom } from './preview/Preview';
import { ResumeDocument } from './preview/ResumeDocument';
import { BrandMark, Icon, type IconName } from './ui/Icon';
import { Dialog, Menu, MenuItem, ToastProvider, useToast } from './ui/Overlay';
import { Resizer } from './ui/Resizer';
import { reveal } from './ui/reveal';
import { TabList, tabPanelProps } from './ui/Tabs';
import { useBackClose } from './ui/useBackClose';
import { ThemeButton, useTheme } from './ThemeToggle';

type SideTab = 'preview' | 'coach' | 'review' | 'job' | 'letters' | 'saved';
const JOB_KEY = 'nepastra-cv:job';
/** Chosen starter guide. Kept in this browser, not in the resume, so exports and saved copies are unchanged. */
const PATH_KEY = 'nepastra-cv:path';
/** Preview zoom, a per-browser convenience. */
const ZOOM_KEY = 'nepastra-cv:zoom';
/** Layout choices kept in this browser: editor width, which panes show, compact spacing. */
const LAYOUT_KEY = 'nepastra-cv:layout';
type Pane = 'both' | 'editor' | 'side';
interface LayoutPrefs { editor?: number; pane?: Pane; compact?: boolean }

export default function BuilderRoot() {
  return (
    <ToastProvider>
      <Builder />
    </ToastProvider>
  );
}

function Builder() {
  const toast = useToast();
  const { t, locale, setLocale } = useI18n();
  const storageMessage = t('toast.storage');
  const onStorageError = useCallback(() => toast(storageMessage, { tone: 'error', ms: 9000 }), [toast, storageMessage]);
  const ws = useWorkspace(onStorageError);
  const { doc } = ws;
  const { user, ready: authReady } = useUser();
  const { theme, toggle: toggleTheme } = useTheme();

  const [section, setSectionState] = useState<Section>('profile');
  const [side, setSideState] = useState<SideTab>('preview');
  const [mobileView, setMobileView] = useState<'edit' | 'side'>('edit');
  /** Phone layout (one pane at a time), matching the 860px breakpoint in globals.css. */
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)');
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  // On phones, Back from Preview, Review or another tool returns to the editor instead of leaving the app.
  useBackClose(phone && mobileView === 'side', () => setMobileView('edit'));
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(null);
  const [layout, setLayout] = useState<PageLayout>(DEFAULT_LAYOUT);
  const pages = layout.pages;
  const onLayout = useCallback((l: PageLayout) => {
    setLayout(prev => (prev.pages === l.pages && prev.fill === l.fill && prev.lastPageLines === l.lastPageLines ? prev : l));
  }, []);
  const [path, setPathState] = useState<PathId | null>(null);
  const [zoom, setZoomState] = useState<Zoom>('width');
  const setZoom = (z: Zoom) => {
    setZoomState(z);
    try { localStorage.setItem(ZOOM_KEY, z); } catch { /* ignore */ }
  };
  useEffect(() => {
    try {
      const z = localStorage.getItem(ZOOM_KEY);
      if (z === 'width' || z === 'page' || z === 'actual') setZoomState(z);
    } catch { /* ignore */ }
  }, []);
  /**
   * Example preview: a sample resume in the user's chosen design, shown only in
   * the preview and never written to their document. "auto" shows it while the
   * resume is blank; the toggle sets it on or off explicitly.
   */
  const [exampleMode, setExampleMode] = useState<'auto' | 'on' | 'off'>('auto');

  /* ── Layout: editor width, which panes show, compact spacing ── */
  const [editorW, setEditorW] = useState<number | null>(null);
  const [pane, setPaneState] = useState<Pane>('both');
  const [compact, setCompactState] = useState(false);
  const prefs = useRef<LayoutPrefs>({});
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? 'null') as LayoutPrefs | null;
      if (!saved || typeof saved !== 'object') return;
      prefs.current = saved;
      if (typeof saved.editor === 'number') setEditorW(saved.editor);
      if (saved.pane === 'editor' || saved.pane === 'side') setPaneState(saved.pane);
      if (saved.compact === true) setCompactState(true);
    } catch { /* ignore */ }
  }, []);
  const saveLayout = (patch: LayoutPrefs) => {
    prefs.current = { ...prefs.current, ...patch };
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(prefs.current)); } catch { /* ignore */ }
  };
  const saveEditorW = (px: number) => saveLayout({ editor: px });
  const setPane = (next: Pane) => { setPaneState(next); saveLayout({ pane: next }); };
  /** Brings back a hidden pane when the user goes somewhere inside it (a rail section, a view tab, a finding). */
  const revealPane = (which: 'editor' | 'side') => {
    if ((which === 'editor' && pane === 'side') || (which === 'side' && pane === 'editor')) setPane('both');
  };
  const setCompact = (on: boolean) => { setCompactState(on); saveLayout({ compact: on }); };
  useEffect(() => {
    if (compact) document.documentElement.dataset.density = 'compact';
    else delete document.documentElement.dataset.density;
  }, [compact]);
  const layoutChanged = editorW !== null || pane !== 'both' || compact;
  const resetLayout = () => {
    setEditorW(null);
    setPaneState('both');
    setCompactState(false);
    prefs.current = {};
    try { localStorage.removeItem(LAYOUT_KEY); } catch { /* ignore */ }
    toast(t('layout.reset'));
  };
  const setSection = (next: Section) => { setSectionState(next); revealPane('editor'); };
  const setSide = (next: SideTab) => { setSideState(next); revealPane('side'); };
  const [templatesOpen, setTemplatesOpen] = useState(false);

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
  const toolsBtn = useRef<HTMLButtonElement>(null);
  const langBtn = useRef<HTMLButtonElement>(null);
  const layoutBtn = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState<'export' | 'more' | 'tools' | 'lang' | 'layout' | null>(null);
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
    const timer = setTimeout(() => { try { localStorage.setItem(JOB_KEY, JSON.stringify(job)); } catch { /* ignore */ } }, 400);
    return () => clearTimeout(timer);
  }, [job]);

  /* ── Arrival from the home page or template gallery: /builder?template=modern&lang=ne ── */
  const arrived = useRef(false);
  /** The "Switched to X" toast waits until a requested interface language has loaded, so it reads in that language. */
  const [arrivalToast, setArrivalToast] = useState<{ template: Design['template']; lang: string } | null>(null);
  useEffect(() => {
    if (!arrivalToast || arrivalToast.lang !== locale) return;
    toast(t('design.switched', { name: t(`templates.${arrivalToast.template}.label`) }), { action: { label: t('common.undo'), run: ws.undo } });
    setArrivalToast(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivalToast, locale, t]);
  useEffect(() => {
    if (!ws.ready || arrived.current) return;
    arrived.current = true;
    const params = new URLSearchParams(window.location.search);
    const lang = params.get('lang');
    const template = params.get('template');
    if (isLocale(lang) && lang !== locale) setLocale(lang);
    const id = templateId(template);
    if (id && id !== ws.doc.design.template) {
      ws.checkpoint();
      ws.setDesign(withTemplate(ws.doc.design, id));
      setArrivalToast({ template: id, lang: isLocale(lang) ? lang : locale });
    }
    if (lang !== null || template !== null) {
      params.delete('lang');
      params.delete('template');
      const q = params.toString();
      // Keep the router's state, so this stays the same history entry.
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${q ? `?${q}` : ''}${window.location.hash}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws.ready]);

  /* ── Starter guide persistence ── */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PATH_KEY);
      if (raw && PATH_IDS.includes(raw as PathId)) setPathState(raw as PathId);
    } catch { /* ignore */ }
  }, []);
  const setPath = (next: PathId | null) => {
    setPathState(next);
    try {
      if (next) localStorage.setItem(PATH_KEY, next);
      else localStorage.removeItem(PATH_KEY);
    } catch { /* ignore */ }
  };

  /* ── Review ── */
  /** Nothing typed yet. Review still lists what's missing, but badges stay quiet until there's something to review. */
  const blank = useMemo(() => isBlank(doc), [doc]);
  const findings = useMemo(() => review(doc, pages, t), [doc, pages, t]);
  const { dismissed, dismiss, restore, restoreAll } = useDismissed(doc.id);
  // Dismissed findings stay listed in the panel but no longer count in the badges.
  const active = useMemo(() => findings.filter(f => !dismissed.has(f.id)), [findings, dismissed]);
  const counts = useMemo(() => {
    const out: Partial<Record<Section, { n: number; level: 'danger' | 'warn' }>> = {};
    if (blank) return out;
    for (const f of active) {
      if (f.severity === 'tip') continue;
      const cur = out[f.section] ?? { n: 0, level: 'warn' as const };
      out[f.section] = { n: cur.n + 1, level: f.severity === 'fix' ? 'danger' : cur.level };
    }
    return out;
  }, [active, blank]);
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
  const [cloud, setCloudState] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  // Set only on a real change, so typing doesn't queue an update per keystroke (see useWorkspace).
  const cloudRef = useRef(cloud);
  const setCloud = useCallback((next: typeof cloud) => {
    if (cloudRef.current === next) return;
    cloudRef.current = next;
    setCloudState(next);
  }, []);
  const [savingNow, setSavingNow] = useState(false);
  const isLinked = !!user && saved.some(s => s.id === doc.id);

  const refreshSaved = useCallback(async () => {
    if (!user) { setSaved([]); return; }
    setSavedLoading(true);
    setSavedError(null);
    try {
      setSaved(await listSaved(user.uid));
    } catch {
      setSavedError(t('toast.loadSavedFailed'));
    } finally {
      setSavedLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
  useEffect(() => { refreshSaved(); }, [refreshSaved]);

  // Auto-sync the open resume once it has been saved to the account.
  const lastSynced = useRef<string>('');
  useEffect(() => {
    if (!user || !isLinked) return;
    const fingerprint = `${doc.updatedAt}:${ws.letter.length}`;
    if (fingerprint === lastSynced.current) return;
    setCloud('syncing');
    const timer = setTimeout(async () => {
      try {
        await upsertSaved(user, doc, ws.letter);
        lastSynced.current = fingerprint;
        setCloud('synced');
        setSaved(list => list.map(s => (s.id === doc.id ? { ...s, label: doc.label, updatedAt: Date.now(), doc } : s)));
      } catch {
        setCloud('error');
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [doc, ws.letter, user, isLinked, setCloud]);

  const saveToAccount = async () => {
    if (!user) return;
    setSavingNow(true);
    try {
      await upsertSaved(user, doc, ws.letter);
      await refreshSaved();
      setCloud('synced');
      toast(t('toast.savedAccount'));
    } catch (e) {
      toast(errorText(t, e, 'toast.saveFailed'), { tone: 'error' });
    } finally {
      setSavingNow(false);
    }
  };

  const openSaved = (item: SavedResume) => {
    ws.replace(item.doc, item.coverLetter);
    lastSynced.current = `${item.doc.updatedAt}:${item.coverLetter.length}`;
    setSide('preview');
    setMobileView('edit');
    toast(t('toast.opened', { name: item.label }), { action: { label: t('common.undo'), run: ws.undo } });
  };

  const duplicateSaved = async (item: SavedResume) => {
    if (!user) return;
    const copy = { ...item.doc, id: uid(), label: t('toast.copySuffix', { name: item.label }) };
    try {
      await upsertSaved(user, copy, item.coverLetter);
      await refreshSaved();
      toast(t('toast.duplicated', { name: copy.label }));
    } catch (e) {
      toast(errorText(t, e, 'toast.saveFailed'), { tone: 'error' });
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
      toast(t('toast.deletedSaved', { name: item.label }));
    } catch {
      toast(t('toast.deleteFailed'), { tone: 'error' });
    }
  };

  /* ── Coach ── */
  const progress = useMemo(() => resumeProgress(doc, t), [doc, t]);
  const sections = useMemo(() => sectionProgress(doc, t), [doc, t]);
  const essentialsDone = progress.done === progress.total;
  const fit = useMemo(() => pageFit(layout, doc, essentialsDone, t), [layout, doc, essentialsDone, t]);
  const hasJobAd = job.description.trim().length > 80;
  // Only worked out while the Coach is showing; Job match computes its own.
  const coverage = useMemo(
    () => (side === 'coach' && hasJobAd ? matchJob(job.description, matchableText(doc), { company: job.company, ignored: job.ignored }).coverage : null),
    [side, hasJobAd, job.description, job.company, job.ignored, doc],
  );
  const actions = useMemo(
    () => coachActions({ doc, progress, findings: active, fit, path, hasJobAd, signedIn: !!user, savedToAccount: isLinked, t }),
    [doc, progress, active, fit, path, hasJobAd, user, isLinked, t],
  );
  const coach = coachStatus(progress, mustFix, worth, fit, t);

  const showPageFit = () => {
    setSide('coach');
    setMobileView('side');
    requestAnimationFrame(() => setTimeout(() => {
      const el = document.getElementById('coach-page-fit');
      if (!el) return;
      reveal(el);
      el.focus({ preventScroll: true });
    }, 0));
  };

  const coachGo = (go: CoachGo) => {
    switch (go.to) {
      case 'edit':
        setSection(go.section);
        if (go.target) setFocus({ id: go.target, nonce: Date.now() });
        setMobileView('edit');
        break;
      case 'finding':
        goToFinding(go.finding);
        break;
      case 'side':
        if (go.tab === 'linkedin' || go.tab === 'letters') setLettersTab(go.tab === 'linkedin' ? 'linkedin' : 'letter');
        showSide(go.tab === 'linkedin' ? 'letters' : go.tab);
        break;
      case 'page-fit':
        showPageFit();
        break;
      case 'export':
        setMenu('export');
        break;
      case 'save':
        if (user) saveToAccount();
        else showSide('saved');
        break;
    }
  };

  /** Layout-only change from the Coach (template or text size). Content is never touched; one click undoes it. */
  const changeDesign = (patch: Partial<Design>, label: string) => {
    ws.checkpoint();
    const { template, ...rest } = patch;
    ws.setDesign(template ? { ...withTemplate(doc.design, template), ...rest } : rest);
    toast(t('design.switched', { name: label }), { action: { label: t('common.undo'), run: ws.undo } });
  };

  /* ── AI ── */
  const resumeForAI = () => forAI(doc);

  const runPolish = async (scope: PolishScope) => {
    const key = scope.kind === 'all' ? 'all' : scope.kind === 'summary' ? 'summary' : `${scope.kind}:${scope.id}`;
    track('ai_tool', { tool: `polish_${scope.kind}` });
    setAiBusy(key);
    try {
      const result = await postAI<RewriteResult>('polish', { resume: resumeForAI(), scope });
      const changes = buildChanges(doc, result, t);
      if (!changes.length) toast(t('toast.noChanges'));
      else setProposal({ title: t(scope.kind === 'all' ? 'proposal.titleAll' : 'proposal.titleOne'), changes });
    } catch (e) {
      toast(errorText(t, e), { tone: 'error' });
    } finally {
      setAiBusy(null);
    }
  };

  const runTailor = async () => {
    setAiBusy('tailor');
    track('ai_tool', { tool: 'tailor' });
    try {
      const result = await postAI<RewriteResult>('tailor', { resume: resumeForAI(), jobDescription: job.description });
      setMissingFromAI(result.missingKeywords ?? []);
      const changes = buildChanges(doc, result, t);
      setProposal({
        title: t('proposal.titleTailor', { company: job.company || t('proposal.thisJob') }),
        changes,
        notes: result.missingKeywords?.length
          ? [t('proposal.tailorNote', { list: t.join(result.missingKeywords.map(k => `“${k}”`)) })]
          : undefined,
      });
    } catch (e) {
      toast(errorText(t, e), { tone: 'error' });
    } finally {
      setAiBusy(null);
    }
  };

  const applyChanges = (accepted: Change[]) => {
    ws.checkpoint();
    ws.update(d => accepted.reduce((acc, c) => c.apply(acc), d));
    setProposal(null);
    toast(t.n('toast.applied', accepted.length), { action: { label: t('common.undo'), run: ws.undo } });
  };

  const runLetter = async (tone: LetterTone) => {
    setAiBusy('letter');
    track('ai_tool', { tool: 'cover_letter' });
    const previous = ws.letter;
    try {
      const result = await postAI<CoverLetterResult>('cover-letter', {
        resume: resumeForAI(), jobDescription: job.description, company: job.company, recipient: job.recipient, tone,
      });
      // Greeting and sign-off follow the resume's language, like the body.
      const words = resumeWords(doc.design.lang);
      const greeting = words.greeting(job.recipient.trim());
      const signoff = `${words.signoff}\n${doc.profile.name || ''}`.trim();
      ws.setLetter(`${greeting}\n\n${result.body}\n\n${signoff}`);
      setLetterFlags(result.issues ? issueTexts(t, result.issues) : result.flags);
      if (previous.trim()) toast(t('toast.newDraft'), { action: { label: t('toast.restorePrevious'), run: () => ws.setLetter(previous) } });
    } catch (e) {
      toast(errorText(t, e), { tone: 'error' });
    } finally {
      setAiBusy(null);
    }
  };

  /** Writes every LinkedIn draft, or another version of one. Never touches the resume. */
  const runLinkedIn = async (target?: DraftTarget) => {
    setAiBusy(target ? `linkedin:${target.part}:${target.angle}` : 'linkedin');
    setLinkedinError(null);
    track('ai_tool', { tool: 'linkedin' });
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
      if (target && !result.drafts.length) toast(t('toast.noNewVersion'));
      else if (replaced.length) {
        toast(t(target ? 'toast.newVersion' : 'toast.newDrafts'), {
          action: { label: t('toast.restorePrevious'), run: () => linkedin.update(st => ({ ...st, drafts: mergeDrafts(st.drafts, replaced) })) },
        });
      }
    } catch (e) {
      setLinkedinError({ message: errorText(t, e), target });
    } finally {
      setAiBusy(null);
    }
  };
  const linkedinSource = useMemo(() => JSON.stringify(forAI(doc)), [doc]);

  /* ── Export ── */
  // Latest values for the print shortcut, which is registered once.
  const printState = useRef({ doc, side, lettersTab, letter: ws.letter });
  printState.current = { doc, side, lettersTab, letter: ws.letter };

  const print = useCallback((target: 'resume' | 'letter') => {
    track('export', { format: target === 'resume' ? 'pdf' : 'letter_pdf' });
    setPrintTarget(target);
    setMenu(null);
    // Let the print root render, and fonts settle, before opening the dialog.
    requestAnimationFrame(() => {
      (document.fonts?.ready ?? Promise.resolve()).then(() => setTimeout(() => {
        // "Save as PDF" names the file after the page title: make it the person's name, not the app's.
        const previous = document.title;
        document.title = fileBase(printState.current.doc, target === 'resume' ? 'Resume' : 'Cover_Letter');
        const restore = () => {
          document.title = previous;
          window.removeEventListener('afterprint', restore);
        };
        window.addEventListener('afterprint', restore);
        window.print();
      }, 50));
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        // On the cover-letter tab, the shortcut prints the letter.
        const { side: s, lettersTab: tab, letter } = printState.current;
        print(s === 'letters' && tab === 'letter' && letter.trim() ? 'letter' : 'resume');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [print]);

  const copyText = async () => {
    setMenu(null);
    track('export', { format: 'copy_text' });
    try {
      await navigator.clipboard.writeText(toPlainText(doc));
      toast(t('export.copiedText'));
    } catch {
      toast(t('export.copyTextFailed'), { tone: 'error' });
    }
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const { doc: next, coverLetter } = await readBackup(file);
      ws.replace(next, coverLetter);
      toast(t('toast.imported'), { action: { label: t('common.undo'), run: ws.undo } });
    } catch (e) {
      toast(errorText(t, e, 'toast.backup.invalid'), { tone: 'error' });
    }
  };

  const startNew = () => {
    setConfirmNew(false);
    ws.replace(emptyDoc(), '');
    setSection('profile');
    setLetterFlags([]);
    // LinkedIn drafts are stored per resume id, so the new resume starts empty and Undo brings the old ones back.
    toast(t('toast.newStarted'), { action: { label: t('common.undo'), run: ws.undo } });
  };

  /* ── Status ── */
  const status = (() => {
    if (ws.localState === 'error') return { dot: 'pending', text: t('top.notSaved') };
    if (isLinked) {
      if (cloud === 'syncing') return { dot: 'pending', text: t('top.syncing') };
      if (cloud === 'error') return { dot: 'pending', text: t('top.syncFailed') };
      return { dot: '', text: t('top.synced') };
    }
    return { dot: ws.localState === 'pending' ? 'pending' : '', text: t('top.savedLocal') };
  })();

  const showSide = (tab: SideTab) => { setSide(tab); setMobileView('side'); };
  const editFromPreview = (s: Section, target?: string) => coachGo({ to: 'edit', section: s, target });
  const openTemplates = () => setTemplatesOpen(true);
  const startWithName = () => coachGo({ to: 'edit', section: 'profile', target: 'field:name' });
  const showExample = exampleMode === 'on' || (exampleMode === 'auto' && blank);
  const exampleDoc = useMemo(() => {
    const sample = sampleDoc();
    // Photo templates show a drawn portrait in the example, so the layout reads as it will with a photo.
    const photo = TEMPLATES.find(x => x.id === doc.design.template)?.photo ? SAMPLE_PHOTO : '';
    return { ...sample, profile: { ...sample.profile, photo }, design: doc.design };
  }, [doc.design]);
  const templateName = t(`templates.${doc.design.template}.label`);
  const canPolish = !!doc.profile.summary.trim() || doc.experience.some(e => lines(e.bullets).length > 0);
  const isGuest = !!user?.isAnonymous;
  /** Phone and guest accounts have no name or email to take a letter from: they get the person icon. */
  const initials = (user?.displayName || user?.email || '').trim()[0]?.toUpperCase();
  const accountLabel = user ? (user.email || user.phoneNumber || (isGuest ? t('menu.guest') : user.displayName)) : '';

  const SIDE_TABS: { id: SideTab; label: string; short: string; icon: IconName }[] = [
    { id: 'preview', label: t('views.preview'), short: t('views.preview'), icon: 'eye' },
    { id: 'coach', label: t('views.coach'), short: t('views.coach'), icon: 'compass' },
    { id: 'review', label: t('views.review'), short: t('views.review'), icon: 'listCheck' },
    { id: 'job', label: t('views.job'), short: t('views.jobShort'), icon: 'target' },
    { id: 'letters', label: t('views.letters'), short: t('views.lettersShort'), icon: 'mail' },
    { id: 'saved', label: t('views.saved'), short: t('views.saved'), icon: 'folder' },
  ];
  const currentLocale = LOCALES.find(l => l.id === locale) ?? LOCALES[0];
  /** On phones, these live behind "More" in the bottom bar. */
  const MORE_TABS: SideTab[] = ['job', 'letters', 'saved'];
  const reviewBadge = !blank && mustFix + worth > 0
    ? <span className={`tab-count ${mustFix ? 'danger' : 'warn'}`}><span aria-hidden="true">{t.num(mustFix + worth)}</span><span className="sr-only">, {t.n('views.toFix', mustFix + worth)}</span></span>
    : undefined;

  // Spoken while an AI request runs; the result is announced by its toast or dialog.
  const busyMessage = !aiBusy ? ''
    : aiBusy === 'all' ? t('busy.all')
    : aiBusy === 'summary' ? t('busy.summary')
    : aiBusy.startsWith('experience:') || aiBusy.startsWith('project:') ? t('busy.bullets')
    : aiBusy === 'tailor' ? t('busy.tailor')
    : aiBusy === 'letter' ? t('busy.letter')
    : aiBusy === 'linkedin' ? t('busy.linkedin')
    : aiBusy.startsWith('linkedin:') ? t('busy.linkedinOne')
    : t('busy.other');

  if (!ws.ready) return <div className="app" aria-busy="true" />;

  return (
    <div className="app">
      <a className="skip-link" href="#editor-column">{t('top.skip')}</a>
      <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={e => { importFile(e.target.files?.[0]); e.target.value = ''; }} />

      {/* ── Top bar ── */}
      {/* Three groups on a centred grid: the document (left), views (centre), actions (right). */}
      <header className="topbar">
        <div className="topbar-start">
          <Link href="/" className="brand" aria-label={t('top.home')}>
            <BrandMark />
            <span className="brand-name">NepAstra<span className="brand-sub"> CV</span></span>
          </Link>
          <span className="topbar-divider hide-sm" />
          <div className="doc-meta">
            <input
              className="doc-title"
              value={doc.label}
              onChange={e => ws.setText('label', e.target.value)}
              aria-label={t('top.docName')}
              title={t('top.docName')}
              size={Math.max(8, Math.min(24, doc.label.length + 1))}
            />
            <span className="save-state hide-sm" aria-live="polite" title={status.text}>
              <span className={`save-dot ${status.dot}`} />
              <span className="save-text">{status.text}</span>
            </span>
          </div>
        </div>

        <nav className="topnav" aria-label={t('views.label')}>
          <TabList
            idPrefix="side"
            label={t('views.label')}
            selected={side}
            onSelect={setSide}
            items={SIDE_TABS.map(tab => ({
              id: tab.id,
              label: <><Icon name={tab.icon} size={15} className="topnav-icon" /><span className="topnav-long">{tab.label}</span><span className="topnav-short">{tab.short}</span></>,
              badge: tab.id === 'review' ? reviewBadge : undefined,
            }))}
          />
        </nav>

        <div className="topbar-end">
        <div className="topbar-tools">
        <button ref={langBtn} type="button" className="btn btn-ghost lang-btn" aria-haspopup="menu" aria-expanded={menu === 'lang'} aria-label={`${t('lang.label')}: ${currentLocale.native}`} onClick={() => setMenu(m => (m === 'lang' ? null : 'lang'))}>
          <Icon name="globe" size={16} />
          <span className="lang-name" lang={currentLocale.tag}>{currentLocale.native}</span>
          <span className="lang-code" lang={currentLocale.tag} aria-hidden="true">{Array.from(currentLocale.native).slice(0, 2).join('').toUpperCase()}</span>
          <Icon name="chevronDown" size={14} className="lang-caret" />
        </button>
        <Menu anchor={langBtn} open={menu === 'lang'} onClose={closeMenu} label={t('lang.label')}>
          <div className="menu-label">{t('lang.note')}</div>
          {LOCALES.map(l => (
            <MenuItem key={l.id} radio checked={l.id === locale} icon={l.id === locale ? 'check' : 'globe'} lang={l.tag} onSelect={() => { setMenu(null); setLocale(l.id); }}>{l.native}</MenuItem>
          ))}
        </Menu>

        {/* Wide screens only; narrower ones have Dark theme in the ⋯ menu instead. */}
        <ThemeButton label={t('top.darkTheme')} className="btn btn-ghost btn-icon hide-md" />

        <button type="button" className="btn btn-ghost btn-icon hide-md" onClick={ws.undo} disabled={!ws.canUndo} aria-label={t('top.undo')} title={t('top.undoTitle')}>
          <Icon name="undo" />
        </button>

        <button ref={layoutBtn} type="button" className="btn btn-ghost btn-icon hide-lg" aria-haspopup="menu" aria-expanded={menu === 'layout'} aria-label={t('layout.menu')} title={t('layout.menu')} onClick={() => setMenu(m => (m === 'layout' ? null : 'layout'))}>
          <Icon name={pane === 'editor' ? 'panelRight' : pane === 'side' ? 'panelLeft' : 'columns'} />
        </button>
        <Menu anchor={layoutBtn} open={menu === 'layout'} onClose={closeMenu} label={t('layout.menu')}>
          <MenuItem icon="columns" radio checked={pane === 'both'} onSelect={() => { setMenu(null); setPane('both'); }}>{t('layout.both')}</MenuItem>
          <MenuItem icon="panelRight" radio checked={pane === 'editor'} onSelect={() => { setMenu(null); setPane('editor'); }}>{t('layout.editorOnly')}</MenuItem>
          <MenuItem icon="panelLeft" radio checked={pane === 'side'} onSelect={() => { setMenu(null); setPane('side'); }}>{t('layout.sideOnly')}</MenuItem>
          <div className="menu-sep" />
          <MenuItem icon="rows" checked={compact} onSelect={() => { setMenu(null); setCompact(!compact); }}>{t('layout.compact')}</MenuItem>
          <MenuItem icon="refresh" onSelect={() => { setMenu(null); resetLayout(); }} disabled={!layoutChanged}>{t('menu.resetLayout')}</MenuItem>
        </Menu>

        </div>
        <span className="topbar-divider hide-md" />

        {authReady && (!user || isGuest) && (
          <Link href="/auth?next=/builder" className="btn btn-ghost hide-xl topbar-signin">{t('menu.signIn')}</Link>
        )}

        <button ref={exportBtn} type="button" className="btn btn-primary topbar-export" aria-label={t('top.export')} aria-haspopup="menu" aria-expanded={menu === 'export'} onClick={() => setMenu(m => (m === 'export' ? null : 'export'))}>
          <Icon name="download" />
          <span className="export-label">{t('top.export')}</span>
        </button>
        <Menu anchor={exportBtn} open={menu === 'export'} onClose={closeMenu} label={t('top.export')}>
          <MenuItem icon="printer" hint="Ctrl+P" onSelect={() => print('resume')}>{t('export.pdf')}</MenuItem>
          <MenuItem icon="fileText" onSelect={() => { setMenu(null); track('export', { format: 'docx' }); downloadDocx(doc).catch(() => toast(t('common.wordFailed'), { tone: 'error' })); }}>{t('export.word')}</MenuItem>
          <MenuItem icon="copy" onSelect={copyText}>{t('export.copyText')}</MenuItem>
          <MenuItem icon="file" onSelect={() => { setMenu(null); track('export', { format: 'txt' }); saveBlob(new Blob([toPlainText(doc)], { type: 'text/plain;charset=utf-8' }), `${fileBase(doc)}.txt`); }}>{t('export.textFile')}</MenuItem>
          <div className="menu-sep" />
          <MenuItem icon="download" onSelect={() => { setMenu(null); track('export', { format: 'backup' }); downloadBackup(doc, ws.letter); }}>{t('export.backup')}</MenuItem>
        </Menu>

        <button ref={moreBtn} type="button" className="btn btn-ghost btn-icon" aria-haspopup="menu" aria-expanded={menu === 'more'} aria-label={t(user ? 'top.account' : 'top.more')} onClick={() => setMenu(m => (m === 'more' ? null : 'more'))}>
          {user ? <span className="avatar">{user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : initials || <Icon name="user" size={16} />}</span> : <Icon name="more" size={20} strokeWidth={2.25} />}
        </button>
        </div>
        <Menu anchor={moreBtn} open={menu === 'more'} onClose={closeMenu} label={t('top.more')}>
          {accountLabel && <div className="menu-label">{accountLabel}</div>}
          <MenuItem icon="plus" onSelect={() => { setMenu(null); if (isBlank(doc)) startNew(); else setConfirmNew(true); }}>{t('menu.newResume')}</MenuItem>
          <MenuItem icon="fileText" onSelect={() => { setMenu(null); ws.replace(sampleDoc()); toast(t('toast.exampleLoaded'), { action: { label: t('common.undo'), run: ws.undo } }); }}>{t('menu.example')}</MenuItem>
          <MenuItem icon="upload" onSelect={() => { setMenu(null); importRef.current?.click(); }}>{t('menu.import')}</MenuItem>
          <MenuItem icon="folder" onSelect={() => { setMenu(null); showSide('saved'); }}>{t('menu.saved')}</MenuItem>
          {/* These have their own top-bar buttons on wide screens, so the menu lists them only where those buttons are hidden
              (Undo and Dark theme below 980px, the layout options below 1180px; see .only-md and .only-lg). */}
          <div className="menu-sep only-lg" />
          <MenuItem className="only-md" icon="undo" onSelect={() => { setMenu(null); ws.undo(); }} disabled={!ws.canUndo}>{t('top.undo')}</MenuItem>
          <MenuItem
            className="only-md"
            icon="moon"
            checked={theme === 'dark'}
            onSelect={() => {
              setMenu(null);
              // After the menu has closed, so it isn't in the transition; the new theme spreads from the ⋯ button.
              const r = moreBtn.current?.getBoundingClientRect();
              requestAnimationFrame(() => toggleTheme(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined));
            }}
          >
            {t('top.darkTheme')}
          </MenuItem>
          <MenuItem className="only-lg" icon="rows" checked={compact} onSelect={() => { setMenu(null); setCompact(!compact); }}>{t('layout.compact')}</MenuItem>
          <MenuItem className="only-lg hide-sm" icon="refresh" onSelect={() => { setMenu(null); resetLayout(); }} disabled={!layoutChanged}>{t('menu.resetLayout')}</MenuItem>
          <div className="menu-sep" />
          {/* A guest who signs out can't get back in, so guests get the way to keep their resumes instead. */}
          {user && !isGuest
            ? <MenuItem icon="logout" onSelect={() => { setMenu(null); signOut(auth); }}>{t('menu.signOut')}</MenuItem>
            : <MenuItem icon="user" onSelect={() => { setMenu(null); window.location.href = '/auth?next=/builder'; }}>{t(isGuest ? 'menu.keepResumes' : 'menu.signIn')}</MenuItem>}
        </Menu>
      </header>

      {/* ── Workspace ── */}
      <main className="workspace" data-view={mobileView} data-pane={pane} id="editor" style={editorW ? ({ '--editor-w': `${editorW}px` } as CSSProperties) : undefined}>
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
          sections={sections}
          next={actions[0]}
          onCoachGo={coachGo}
          onTemplates={openTemplates}
        />

        <Resizer width={editorW} onChange={setEditorW} onCommit={saveEditorW} onReset={resetLayout} onHide={setPane} />

        {/* A hidden pane leaves a slim strip with one button to bring it back. */}
        {pane !== 'both' && (
          <button
            type="button"
            className={`dock dock-${pane === 'side' ? 'editor' : 'side'}`}
            onClick={() => setPane('both')}
            title={t(pane === 'side' ? 'layout.showEditor' : 'layout.showSide')}
          >
            <Icon name={pane === 'side' ? 'panelLeft' : 'panelRight'} size={18} />
            <span className="dock-label">{t(pane === 'side' ? 'layout.showEditor' : 'layout.showSide')}</span>
          </button>
        )}

        <section className="side" aria-label={t('views.label')}>
          {side === 'preview' && (
            <div className="preview-bar">
              {(!essentialsDone || exampleMode === 'on') && (
                <button type="button" className="btn btn-sm btn-ghost" aria-pressed={showExample} onClick={() => setExampleMode(showExample ? 'off' : 'on')}>
                  <Icon name="fileText" size={14} />
                  {t(showExample ? 'preview.exampleOn' : 'preview.showExample')}
                </button>
              )}
              {!showExample && (
                <button type="button" className="fit-pill" data-tone={fit.tone} onClick={showPageFit} title={t('preview.fitTitle')}>
                  <span className="fit-gauge" aria-hidden="true"><span style={{ width: `${pages === 1 ? Math.round(layout.fill * 100) : 100}%` }} /></span>
                  <span className="sr-only">{t('preview.fitLabel')} </span>
                  {fit.short}
                </button>
              )}
              {!showExample && <span className="preview-hint"><Icon name="pen" size={14} />{t('preview.editHint')}</span>}
              <span className="spacer" />
              <button type="button" className="btn btn-sm" onClick={openTemplates} title={t('preview.templateTitle')}>
                <Icon name="layout" size={14} />
                <span>{t('preview.template')}<span className="tpl-name">: {templateName}</span></span>
              </button>
              {/* Phones always fit the page to the screen width (pinch to zoom), so no zoom buttons there. */}
              <div className="segmented hide-sm" role="group" aria-label={t('preview.zoom')}>
                <button type="button" aria-pressed={zoom === 'width'} onClick={() => setZoom('width')} title={t('preview.widthTitle')}>{t('preview.width')}</button>
                <button type="button" aria-pressed={zoom === 'page'} onClick={() => setZoom('page')} title={t('preview.pageTitle')}>{t('preview.page')}</button>
                <button type="button" aria-pressed={zoom === 'actual'} onClick={() => setZoom('actual')} title={t('preview.actualTitle')}>{t('preview.actual')}</button>
              </div>
            </div>
          )}

          <div className={`side-body${side === 'preview' ? ' is-preview' : ''}`} {...tabPanelProps('side', side)}>
            {side === 'preview' && showExample && (
              <div className="preview-note" role="note">
                <Icon name="info" size={18} className="preview-note-icon" />
                <p className="preview-note-body"><span className="preview-note-title">{t('preview.exampleTitle')}.</span></p>
                {phone && (
                  <div className="preview-note-actions">
                    <button type="button" className="btn btn-sm btn-primary" onClick={startWithName}>{t('preview.startName')}</button>
                  </div>
                )}
              </div>
            )}
            {side === 'preview' && (
              <div className="preview-stage">
                <Preview doc={showExample ? exampleDoc : doc} zoom={phone ? 'width' : zoom} example={showExample} onEdit={showExample ? undefined : editFromPreview} />
              </div>
            )}
            {side === 'coach' && (
              <CoachPanel
                doc={doc}
                status={coach}
                actions={actions}
                progress={progress}
                mustFix={mustFix}
                improve={worth}
                fit={fit}
                layout={layout}
                coverage={coverage}
                path={path}
                onPath={setPath}
                onGo={coachGo}
                onDesign={changeDesign}
              />
            )}
            {side === 'review' && (
              <ReviewPanel
                findings={findings}
                dismissed={dismissed}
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
                aiBusy={aiBusy}
                onWriteLetter={runLetter}
                onDownloadLetter={() => downloadLetterDocx(doc, ws.letter).catch(() => toast(t('common.wordFailed'), { tone: 'error' }))}
                onPrintLetter={() => print('letter')}
                linkedin={linkedin.state}
                linkedinError={linkedinError}
                resumeSource={linkedinSource}
                onLinkedInNote={note => linkedin.update(st => ({ ...st, note }))}
                onEditDraft={(target, text) => linkedin.update(st => ({ ...st, drafts: st.drafts.map(d => (d.part === target.part && d.angle === target.angle ? { ...d, text } : d)) }))}
                onResetDraft={target => linkedin.update(st => ({ ...st, drafts: st.drafts.map(d => (d.part === target.part && d.angle === target.angle ? { ...d, text: d.original } : d)) }))}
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
        <Preview doc={doc} zoom="actual" onLayout={onLayout} />
      </div>

      {/* ── Mobile nav ── */}
      <nav className="mobile-nav" aria-label={t('views.label')}>
        <button type="button" aria-current={mobileView === 'edit' ? 'page' : undefined} onClick={() => setMobileView('edit')}>
          <Icon name="edit" size={20} />{t('views.edit')}
        </button>
        {SIDE_TABS.filter(tab => !MORE_TABS.includes(tab.id)).map(tab => (
          <button key={tab.id} type="button" aria-current={mobileView === 'side' && side === tab.id ? 'page' : undefined} onClick={() => showSide(tab.id)}>
            <Icon name={tab.icon} size={20} />
            {tab.short}
            {tab.id === 'review' && !blank && mustFix > 0 && <><span className="dot" aria-hidden="true" /><span className="sr-only">, {t.n('views.mustFix', mustFix)}</span></>}
          </button>
        ))}
        <button
          ref={toolsBtn}
          type="button"
          aria-haspopup="menu"
          aria-expanded={menu === 'tools'}
          aria-current={mobileView === 'side' && MORE_TABS.includes(side) ? 'page' : undefined}
          onClick={() => setMenu(m => (m === 'tools' ? null : 'tools'))}
        >
          <Icon name="grid" size={20} />
          {mobileView === 'side' && MORE_TABS.includes(side) ? SIDE_TABS.find(tab => tab.id === side)?.short : t('views.more')}
        </button>
      </nav>
      <Menu anchor={toolsBtn} open={menu === 'tools'} onClose={closeMenu} label={t('views.moreTools')}>
        <MenuItem icon="target" onSelect={() => { setMenu(null); showSide('job'); }}>{t('menu.jobTools')}</MenuItem>
        <MenuItem icon="mail" onSelect={() => { setMenu(null); setLettersTab('letter'); showSide('letters'); }}>{t('menu.coverLetter')}</MenuItem>
        <MenuItem icon="linkedin" onSelect={() => { setMenu(null); setLettersTab('linkedin'); showSide('letters'); }}>{t('menu.linkedin')}</MenuItem>
        <MenuItem icon="folder" onSelect={() => { setMenu(null); showSide('saved'); }}>{t('menu.saved')}</MenuItem>
      </Menu>

      <p className="sr-only" role="status">{busyMessage}</p>

      {templatesOpen && (
        <TemplateDialog
          doc={doc}
          onPick={id => ws.setDesign(withTemplate(doc.design, id))}
          onCheckpoint={ws.checkpoint}
          onClose={() => setTemplatesOpen(false)}
        />
      )}

      {proposal && <ProposalDialog {...proposal} onApply={applyChanges} onClose={() => setProposal(null)} />}

      {confirmNew && (
        <Dialog
          small
          title={t('dialogs.newTitle')}
          subtitle={t('dialogs.newSub')}
          onClose={() => setConfirmNew(false)}
          footer={<><span className="spacer" /><button type="button" className="btn" onClick={() => setConfirmNew(false)}>{t('common.cancel')}</button><button type="button" className="btn btn-primary" onClick={startNew}>{t('dialogs.startNew')}</button></>}
        >
          <p className="field-help">{t('dialogs.newHint')}</p>
        </Dialog>
      )}

      {pendingDelete && (
        <Dialog
          small
          title={t('dialogs.deleteTitle', { name: pendingDelete.label })}
          subtitle={t('dialogs.deleteSub')}
          onClose={() => setPendingDelete(null)}
          footer={<><span className="spacer" /><button type="button" className="btn" onClick={() => setPendingDelete(null)}>{t('common.cancel')}</button><button type="button" className="btn btn-danger" onClick={confirmDelete}>{t('common.delete')}</button></>}
        >
          <p className="field-help">{t(pendingDelete.id === doc.id ? 'dialogs.deleteCurrent' : 'dialogs.deleteOther')}</p>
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
  const words = resumeWords(doc.design.lang);
  const date = new Date().toLocaleDateString(words.tag, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <article className="cv" lang={words.tag} data-font={doc.design.font} data-size="lg" style={{ padding: '20mm 22mm', ['--cv-accent' as string]: doc.design.accent }}>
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
