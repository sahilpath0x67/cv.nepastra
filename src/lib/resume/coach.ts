import type { ListKey, MsgKey, Translator } from '../i18n/core';
import { lines } from './model';
import type { PageFit } from './pages';
import type { Progress } from './progress';
import type { Finding, Section } from './review';
import type { ResumeDoc, TemplateId } from './types';

/*
 * The Coach turns the existing checks (essentials, Review findings, page fit,
 * job keyword coverage) into one ordered list of next steps. It adds no new
 * scoring: every action points at a check that already explains itself.
 */

export type SideTarget = 'preview' | 'review' | 'job' | 'letters' | 'linkedin' | 'saved';

export type CoachGo =
  | { to: 'edit'; section: Section; target?: string }
  | { to: 'finding'; finding: Finding }
  | { to: 'side'; tab: SideTarget }
  | { to: 'page-fit' }
  | { to: 'export' }
  | { to: 'save' };

export type ActionTone = 'danger' | 'warn' | 'info' | 'ok';

export interface CoachAction {
  id: string;
  /** Short category shown before the title, e.g. "Essential". */
  tag: string;
  tone: ActionTone;
  title: string;
  detail: string;
  cta: string;
  go: CoachGo;
}

/* ── Starter guides ──────────────────────────────────────────────────── */

export type PathId = 'technical' | 'graduate' | 'career-change' | 'leadership';
type PathCopy = 'technical' | 'graduate' | 'change' | 'leadership';

export interface StarterPath {
  id: PathId;
  label: string;
  blurb: string;
  /** Sections to spend time on, in order, with why. */
  focus: { section: Section; why: string }[];
  /** Questions to answer in your own words. */
  prompts: string[];
  /** Bullet shapes with [placeholders]. Resume text, so kept in English. Never inserted into the resume. */
  shapes: string[];
  template?: { id: TemplateId; why: string };
}

const PATH_DEFS: { id: PathId; copy: PathCopy; focus: Section[]; shapes: string[]; template?: TemplateId }[] = [
  {
    id: 'technical', copy: 'technical', focus: ['experience', 'skills', 'projects'], template: 'technical',
    shapes: [
      'Built [system or feature] in [language / tool] for [who used it]',
      'Cut [metric you measured] from [before] to [after] by [what you changed]',
      'Languages: [..]   Tools: [..]   Cloud: [..]',
    ],
  },
  {
    id: 'graduate', copy: 'graduate', focus: ['education', 'projects', 'experience'], template: 'graduate',
    shapes: [
      'Final-year project: [what it does], built with [tools]; [result or grade, if notable]',
      '[Role] at [club / organisation]: organised [what] for [how many people]',
      'Relevant coursework: [course], [course], [course]',
    ],
  },
  {
    id: 'career-change', copy: 'change', focus: ['profile', 'projects', 'experience'],
    shapes: [
      '[Current role] moving into [new field], bringing [transferable strength]',
      '[Transferable task, e.g. reporting, training] for [who], using [tools the new field uses]',
      'Completed [course or certificate] covering [topics relevant to the new role]',
    ],
  },
  {
    id: 'leadership', copy: 'leadership', focus: ['profile', 'experience', 'more'], template: 'executive',
    shapes: [
      'Led [team size] [function] responsible for [area]; [outcome you can verify]',
      'Decided to [change]; as a result [what changed, with a real figure if you have one]',
      'Hired and developed [number] [roles]; [how many] promoted',
    ],
  },
];

export const PATH_IDS: PathId[] = PATH_DEFS.map(p => p.id);

export function starterPaths(t: Translator): StarterPath[] {
  return PATH_DEFS.map(def => {
    const base = `coach.paths.${def.copy}`;
    const why = t.dyn(`${base}.template`);
    return {
      id: def.id,
      label: t.dyn(`${base}.label`),
      blurb: t.dyn(`${base}.blurb`),
      focus: def.focus.map(section => ({ section, why: t.dyn(`${base}.focus.${section}`) })),
      prompts: t.list(`${base}.prompts` as ListKey),
      shapes: def.shapes,
      template: def.template && why ? { id: def.template, why } : undefined,
    };
  });
}

/* ── Status ───────────────────────────────────────────────────────────── */

export interface CoachStatus {
  label: string;
  tone: ActionTone;
  detail: string;
}

export function coachStatus(progress: Progress, mustFix: number, improve: number, fit: PageFit, t: Translator): CoachStatus {
  if (progress.done < progress.total) {
    return { label: t('coach.status.start.label'), tone: 'info', detail: t('coach.status.start.detail', { n: progress.total - progress.done, total: progress.total }) };
  }
  if (mustFix > 0) return { label: t('coach.status.fix.label'), tone: 'danger', detail: t('coach.status.fix.detail', { n: mustFix }) };
  if (fit.needsAction || improve > 0) {
    const parts = [improve > 0 ? t.n('coach.status.worth', improve) : '', fit.needsAction ? t('coach.status.fitWord') : ''].filter(Boolean);
    return { label: t('coach.status.almost.label'), tone: 'warn', detail: t('coach.status.almost.detail', { what: t.join(parts) }) };
  }
  return { label: t('coach.status.ready.label'), tone: 'ok', detail: t('coach.status.ready.detail') };
}

/* ── Actions ──────────────────────────────────────────────────────────── */

/** Findings that repeat an essentials step; the step is shown instead. Page findings are covered by page fit. */
const COVERED = new Set(['name', 'email', 'title', 'no-exp', 'skills', 'pages', 'pages-2']);
const baseId = (id: string) => id.replace(/~\d+$/, '');

function findingAction(f: Finding, t: Translator): CoachAction {
  return {
    id: `finding:${f.id}`,
    tag: t(f.severity === 'fix' ? 'coach.tags.fix' : 'coach.tags.improve'),
    tone: f.severity === 'fix' ? 'danger' : 'warn',
    title: f.title,
    detail: f.fix,
    cta: t('coach.actions.fixIt'),
    go: { to: 'finding', finding: f },
  };
}

type NudgeKey = 'link' | 'techProject' | 'groups' | 'gradProject' | 'details' | 'bridge' | 'changeProject' | 'remit' | 'scope';

function pathNudges(path: PathId | null, doc: ResumeDoc, t: Translator): CoachAction[] {
  if (!path) return [];
  const p = doc.profile;
  const out: CoachAction[] = [];
  const noProjects = !doc.projects.some(x => x.name.trim());
  const def = PATH_DEFS.find(x => x.id === path);
  const tag = t('coach.tags.guide', { name: def ? t.dyn(`coach.paths.${def.copy}.label`) : '' });
  const nudge = (key: NudgeKey, section: Section, target?: string) => {
    out.push({
      id: `path:${key}`, tag, tone: 'info',
      title: t(`coach.nudges.${key}.title` as MsgKey), detail: t(`coach.nudges.${key}.detail` as MsgKey), cta: t(`coach.nudges.${key}.cta` as MsgKey),
      go: { to: 'edit', section, target },
    });
  };

  if (path === 'technical') {
    if (!p.website.trim()) nudge('link', 'profile', 'field:website');
    if (noProjects) nudge('techProject', 'projects');
    if (doc.skills.trim() && !/^[^:\n]{1,32}:/m.test(doc.skills)) nudge('groups', 'skills', 'field:skills');
  }
  if (path === 'graduate') {
    if (noProjects) nudge('gradProject', 'projects');
    const school = doc.education.find(e => e.degree.trim() || e.school.trim());
    if (school && !school.details.trim()) nudge('details', 'education', school.id);
  }
  if (path === 'career-change') {
    if (!p.summary.trim()) nudge('bridge', 'profile', 'field:summary');
    if (noProjects) nudge('changeProject', 'projects');
  }
  if (path === 'leadership') {
    if (!p.summary.trim()) nudge('remit', 'profile', 'field:summary');
    const bullets = doc.experience.flatMap(e => lines(e.bullets));
    if (bullets.length >= 4 && bullets.filter(b => /\d/.test(b)).length < bullets.length / 4) nudge('scope', 'experience');
  }
  return out;
}

export interface CoachInput {
  doc: ResumeDoc;
  progress: Progress;
  /** Review findings that are not dismissed. */
  findings: Finding[];
  fit: PageFit;
  path: PathId | null;
  hasJobAd: boolean;
  signedIn: boolean;
  savedToAccount: boolean;
  t: Translator;
}

/** Every suggested step, most important first. The first one is the "next best action". */
export function coachActions({ doc, progress, findings, fit, path, hasJobAd, signedIn, savedToAccount, t }: CoachInput): CoachAction[] {
  const out: CoachAction[] = [];
  const essentialsDone = progress.done === progress.total;

  for (const s of progress.steps) {
    if (s.optional || s.done) continue;
    const key = s.id as 'contact' | 'title' | 'experience' | 'education' | 'skills';
    out.push({
      id: `step:${s.id}`, tag: t('coach.tags.essential'), tone: 'info',
      title: t(`coach.actions.${key}.title`), detail: t(`coach.actions.${key}.detail`), cta: t(`coach.actions.${key}.cta`),
      go: { to: 'edit', section: s.section, target: s.target },
    });
  }

  const usable = findings.filter(f => !COVERED.has(baseId(f.id)));
  usable.filter(f => f.severity === 'fix').forEach(f => out.push(findingAction(f, t)));

  const fitAction = (): CoachAction => ({ id: 'fit', tag: t('coach.tags.fit'), tone: fit.tone === 'danger' ? 'danger' : 'warn', title: fit.title, detail: fit.explain, cta: t('coach.actions.seeFit'), go: { to: 'page-fit' } });
  if (fit.needsAction && fit.kind !== 'sparse' && fit.kind !== 'drafting') out.push(fitAction());

  usable.filter(f => f.severity === 'improve').forEach(f => out.push(findingAction(f, t)));

  out.push(...pathNudges(path, doc, t));

  if (essentialsDone && fit.kind === 'sparse') out.push(fitAction());

  if (essentialsDone && !out.some(a => a.tone === 'danger')) {
    if (signedIn && !savedToAccount) {
      out.push({ id: 'save', tag: t('coach.tags.save'), tone: 'ok', title: t('coach.actions.save.title'), detail: t('coach.actions.save.detail'), cta: t('coach.actions.save.cta'), go: { to: 'save' } });
    }
    out.push({ id: 'export', tag: t('coach.tags.ready'), tone: 'ok', title: t('coach.actions.export.title'), detail: t('coach.actions.export.detail'), cta: t('coach.actions.export.cta'), go: { to: 'export' } });
  }

  // Optional, so it never outranks finishing the resume itself.
  if (essentialsDone && !hasJobAd) {
    out.push({ id: 'job', tag: t('coach.tags.optional'), tone: 'info', title: t('coach.actions.job.title'), detail: t('coach.actions.job.detail'), cta: t('coach.actions.job.cta'), go: { to: 'side', tab: 'job' } });
  }

  return out;
}
