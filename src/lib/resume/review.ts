import { findSlop } from '../guard';
import type { MsgKey, Translator, Vars } from '../i18n/core';
import { definitelyBefore, parseDate, type ParsedDate } from './dates';
import { lines, list, period, TEMPLATES } from './model';
import type { EducationEntry, ExperienceEntry, ResumeDoc } from './types';

export type Section = 'profile' | 'experience' | 'education' | 'projects' | 'skills' | 'more' | 'design';
export type Severity = 'fix' | 'improve' | 'tip';

export interface Finding {
  /**
   * Stable while the text it is about stays the same, so a dismissal survives
   * unrelated edits. Changing the flagged text produces a new id. Ids never
   * depend on the interface language.
   */
  id: string;
  severity: Severity;
  section: Section;
  /** Entry id to open and scroll to, or "field:<name>" to focus one input. */
  target?: string;
  title: string;
  /** What in the resume triggered the check. */
  why: string;
  /** How to resolve it. */
  fix: string;
  /** When it is reasonable to leave it as is and dismiss the finding. */
  ignore: string;
  /** Exact text the finding refers to, when there is one. */
  quote?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const WEAK_START = /^(responsible for|duties included|tasked with|helped|assisted|worked on|participated in|involved in)\b/i;
// "I", "my", "me" as standalone words. Skips "I/O", "Type-I" style tokens.
const FIRST_PERSON = /(?:^|[^\w/-])(?:I|[Mm]y|me)(?![\w/-])/;
const HAS_NUMBER = /\d/;
const LONG_BULLET = 35;
const REPEAT_IN_ENTRY = 3;
const REPEAT_IN_RESUME = 4;

/** Short, stable fingerprint of a piece of text, for finding ids. */
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const clip = (s: string) => s.slice(0, 80);
const quoted = (s: string) => `“${s}”`;

type Copy = Pick<Finding, 'title' | 'why' | 'fix' | 'ignore'>;

/** Looks up the four texts of a finding under `find.<group>`. */
function copyOf(t: Translator, group: string, vars?: Vars, overrides: Partial<Record<keyof Copy, string>> = {}): Copy {
  const k = (field: keyof Copy) => t.dyn(`find.${group}.${overrides[field] ?? field}`, vars);
  return { title: k('title'), why: k('why'), fix: k('fix'), ignore: k('ignore') };
}

/* ── Stock phrases ─────────────────────────────────────────────────────── */

function slopFindings(t: Translator, text: string, section: Section, idPrefix: string, target?: string): Finding[] {
  const seen = new Map<string, number>();
  return findSlop(text)
    // Weak openings are covered per bullet by WEAK_START, with the bullet quoted.
    .filter(h => h.kind !== 'weak')
    .map(h => {
      const key = `${h.kind}-${hash(h.match.toLowerCase())}`;
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      const c = copyOf(t, `slop.${h.kind}`, { match: h.match.trim() || h.match });
      // The phrase-specific advice is written for English text, which is what the checks read.
      return { id: `${idPrefix}-slop-${key}-${n}`, severity: 'improve' as const, section, target, ...c, fix: t.locale === 'en' ? h.advice : c.fix, quote: h.match };
    });
}

/* ── Bullets (experience and projects) ─────────────────────────────────── */

interface Opening { word: string; display: string; bullet: string }

function opening(bullet: string): Opening | null {
  const first = bullet.split(/\s+/)[0] ?? '';
  const display = first.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
  const word = display.toLowerCase();
  return word.length >= 2 ? { word, display, bullet } : null;
}

function bulletFindings(t: Translator, bullets: string[], section: Section, prefix: string, target: string, label: string): Finding[] {
  const out: Finding[] = [];
  bullets.forEach(b => {
    const words = b.split(/\s+/).length;
    const h = hash(b);
    if (words > LONG_BULLET) out.push({ id: `${prefix}-long-${h}`, severity: 'improve', section, target, ...copyOf(t, 'long', { label, n: words, max: LONG_BULLET }), quote: clip(b) });
    const weak = b.match(WEAK_START);
    if (weak) out.push({ id: `${prefix}-weak-${h}`, severity: 'improve', section, target, ...copyOf(t, 'weak', { label, start: weak[0] }), quote: clip(b) });
    if (FIRST_PERSON.test(b)) out.push({ id: `${prefix}-i-${h}`, severity: 'tip', section, target, ...copyOf(t, 'firstPerson', { label }), quote: clip(b) });
  });

  const groups = new Map<string, { display: string; positions: number[] }>();
  bullets.forEach((b, i) => {
    const o = opening(b);
    if (!o) return;
    const g = groups.get(o.word) ?? { display: o.display, positions: [] };
    g.positions.push(i + 1);
    groups.set(o.word, g);
  });
  for (const [word, g] of groups) {
    if (g.positions.length < REPEAT_IN_ENTRY) continue;
    out.push({
      id: `${prefix}-verb-${word}`, severity: 'tip', section, target,
      ...copyOf(t, 'verbRepeat', { label, n: g.positions.length, word: g.display, positions: t.join(g.positions.map(t.num)) }),
    });
  }
  return out;
}

/* ── Dates ─────────────────────────────────────────────────────────────── */

type DatedKind = 'experience' | 'education';

interface Dated { id: string; label: string; start: ParsedDate; end: ParsedDate; rawStart: string; rawEnd: string }

function dateFindings(t: Translator, kind: DatedKind, d: Dated): Finding[] {
  const out: Finding[] = [];
  const section: Section = kind;
  const base = { section, target: d.id };
  const { label, start: s, end: e } = d;
  const edu = kind === 'education';
  const key = `${kind === 'experience' ? 'exp' : 'edu'}-${d.id}`;
  const h = hash(`${d.rawStart}|${d.rawEnd}`);

  if (s.kind === 'empty' && e.kind === 'empty') {
    out.push(edu
      ? { ...base, id: `${key}-dates`, severity: 'tip', ...copyOf(t, 'datesEdu', { label }) }
      : { ...base, id: `${key}-dates`, severity: 'improve', ...copyOf(t, 'datesExp', { label }) });
    return out;
  }

  if (s.kind === 'present') out.push({ ...base, id: `${key}-start-present-${h}`, severity: 'fix', ...copyOf(t, 'startPresent', { label, raw: s.raw }) });

  for (const [field, p] of [['Start', s], ['End', e]] as const) {
    if (p.kind !== 'unknown') continue;
    const fieldName = t(field === 'Start' ? 'find.fields.start' : 'find.fields.end');
    out.push(p.reason === 'range'
      ? { ...base, id: `${key}-${field.toLowerCase()}-range-${h}`, severity: 'improve', ...copyOf(t, 'range', { label, field: fieldName, raw: p.raw }, { fix: field === 'Start' ? 'fixStart' : 'fixEnd' }) }
      : { ...base, id: `${key}-${field.toLowerCase()}-unread-${h}`, severity: 'tip', ...copyOf(t, 'unread', { label, raw: p.raw }) });
  }

  // A graduation year on its own is normal for education, so only experience needs a start.
  if (!edu && s.kind === 'empty' && e.kind !== 'empty') out.push({ ...base, id: `${key}-no-start-${h}`, severity: 'improve', ...copyOf(t, 'noStart', { label, end: d.rawEnd }) });

  if (s.kind === 'date' && e.kind === 'empty') out.push(edu
    ? { ...base, id: `${key}-no-end-${h}`, severity: 'tip', ...copyOf(t, 'noEndEdu', { label, start: d.rawStart }) }
    : { ...base, id: `${key}-no-end-${h}`, severity: 'improve', ...copyOf(t, 'noEndExp', { label, start: d.rawStart }) });

  if (s.kind === 'date' && e.kind === 'date') {
    if (definitelyBefore(e, s)) out.push({ ...base, id: `${key}-order-${h}`, severity: 'fix', ...copyOf(t, 'order', { label, start: d.rawStart, end: d.rawEnd }) });
    else if ((s.month === null) !== (e.month === null)) out.push({
      ...base, id: `${key}-precision-${h}`, severity: 'tip',
      ...copyOf(t, 'precision', { label, a: s.month ? d.rawStart : d.rawEnd, b: s.month ? d.rawEnd : d.rawStart }),
    });
  }
  return out;
}

/** Most-recent-first check between neighbouring entries, using only dates that parsed. */
function orderFindings(t: Translator, kind: DatedKind, entries: Dated[]): Finding[] {
  const out: Finding[] = [];
  const group = kind === 'experience' ? 'notRecentExp' : 'notRecentEdu';
  const describe = (d: Dated) => `“${d.label}” (${period(d.rawStart, d.rawEnd) || '—'})`;
  for (let i = 0; i < entries.length - 1; i++) {
    const above = entries[i];
    const below = entries[i + 1];
    const endsKnown = (d: Dated) => d.end.kind === 'date' || d.end.kind === 'present';
    if (!endsKnown(above) || !endsKnown(below)) continue;

    let why: 'ended' | 'ongoing' | null = null;
    let severity: Severity = kind === 'experience' ? 'improve' : 'tip';
    if (definitelyBefore(above.end, below.end)) why = 'ended';
    else if (above.end.kind === 'present' && below.end.kind === 'present' && definitelyBefore(above.start, below.start)) {
      why = 'ongoing';
      severity = 'tip';
    }
    if (!why) continue;
    const vars = { above: describe(above), below: describe(below), name: below.label };
    out.push({
      id: `${kind}-order-${above.id}-${below.id}-${hash(`${above.rawStart}|${above.rawEnd}|${below.rawStart}|${below.rawEnd}`)}`,
      severity,
      section: kind,
      target: below.id,
      ...copyOf(t, group, vars, { why }),
    });
  }
  return out;
}

function formatFindings(t: Translator, kind: DatedKind, entries: Dated[]): Finding[] {
  const formats = new Map<string, string>();
  const ongoing = new Map<string, string>();
  for (const d of entries) {
    for (const p of [d.start, d.end]) {
      if (p.kind === 'date' && p.format && !formats.has(p.format)) formats.set(p.format, `“${p.raw}” (${d.label})`);
      if (p.kind === 'present' && !ongoing.has(p.raw.toLowerCase())) ongoing.set(p.raw.toLowerCase(), `“${p.raw}” (${d.label})`);
    }
  }
  const group = kind === 'experience' ? 'formatsExp' : 'formatsEdu';
  const parts: string[] = [];
  if (formats.size > 1) parts.push(t.dyn(`find.${group}.ways`, { n: formats.size, list: t.join([...formats.values()]) }));
  if (ongoing.size > 1) parts.push(t.dyn(`find.${group}.ongoing`, { list: t.join([...ongoing.values()]) }));
  if (!parts.length) return [];
  const c = copyOf(t, group);
  return [{
    id: `${kind}-formats-${hash([...formats.keys(), ...ongoing.keys()].sort().join('|'))}`,
    severity: 'tip',
    section: kind,
    ...c,
    why: parts.join('; ').replace(/^./, ch => ch.toUpperCase()) + '.',
  }];
}

/* ── Entries ───────────────────────────────────────────────────────────── */

function filledFields(t: Translator, fields: ['dates' | 'location' | 'details', string][]): string {
  return t.join(fields.filter(([, v]) => v.trim()).map(([name]) => t(`find.fields.${name}` as MsgKey)));
}

function jobLabel(t: Translator, job: ExperienceEntry, index: number): string {
  return job.role.trim() || job.org.trim() || t('find.position', { n: index + 1 });
}

function eduLabel(t: Translator, ed: EducationEntry, index: number): string {
  return ed.degree.trim() || ed.school.trim() || t('find.educationN', { n: index + 1 });
}

export function review(doc: ResumeDoc, pages: number, t: Translator): Finding[] {
  const out: Finding[] = [];
  const p = doc.profile;
  const push = (f: Finding) => out.push(f);

  // ── Profile ──
  if (!p.name.trim()) push({ id: 'name', severity: 'fix', section: 'profile', target: 'field:name', ...copyOf(t, 'name') });
  if (!p.email.trim()) push({ id: 'email', severity: 'fix', section: 'profile', target: 'field:email', ...copyOf(t, 'email') });
  else if (!EMAIL.test(p.email.trim())) push({ id: `email-format-${hash(p.email.trim())}`, severity: 'fix', section: 'profile', target: 'field:email', ...copyOf(t, 'emailFormat', { email: p.email.trim() }) });
  if (!p.phone.trim()) push({ id: 'phone', severity: 'improve', section: 'profile', target: 'field:phone', ...copyOf(t, 'phone') });
  if (!p.location.trim()) push({ id: 'location', severity: 'tip', section: 'profile', target: 'field:location', ...copyOf(t, 'location') });
  if (!p.title.trim()) push({ id: 'title', severity: 'improve', section: 'profile', target: 'field:title', ...copyOf(t, 'title') });

  const summaryWords = p.summary.trim() ? p.summary.trim().split(/\s+/).length : 0;
  if (summaryWords > 90) push({ id: 'summary-long', severity: 'improve', section: 'profile', target: 'field:summary', ...copyOf(t, 'summaryLong', { n: summaryWords }) });
  if (FIRST_PERSON.test(p.summary)) push({ id: 'summary-i', severity: 'tip', section: 'profile', target: 'field:summary', ...copyOf(t, 'summaryI') });
  out.push(...slopFindings(t, p.summary, 'profile', 'summary', 'field:summary'));

  // ── Experience ──
  const jobs = doc.experience
    .map((job, index) => ({ job, index, label: jobLabel(t, job, index) }))
    .filter(({ job }) => job.role.trim() || job.org.trim() || job.bullets.trim());
  if (!jobs.length && !doc.projects.some(pr => pr.name.trim())) push({ id: 'no-exp', severity: 'fix', section: 'experience', ...copyOf(t, 'noExp') });

  doc.experience.forEach((job, index) => {
    if (job.role.trim() || job.org.trim() || job.bullets.trim()) return;
    const filled = filledFields(t, [['dates', job.start + job.end], ['location', job.location]]);
    if (!filled) return;
    push({ id: `exp-${job.id}-hidden`, severity: 'improve', section: 'experience', target: job.id, ...copyOf(t, 'expHidden', { n: index + 1, filled }) });
  });

  let allBullets = 0;
  let bulletsWithNumbers = 0;
  const dated: Dated[] = [];
  jobs.forEach(({ job, label }) => {
    const bullets = lines(job.bullets);
    allBullets += bullets.length;
    bulletsWithNumbers += bullets.filter(b => HAS_NUMBER.test(b)).length;

    if (!job.role.trim() || !job.org.trim()) {
      const missing = t(!job.role.trim() && !job.org.trim() ? 'find.expNames.both' : !job.role.trim() ? 'find.expNames.role' : 'find.expNames.org');
      push({ id: `exp-${job.id}-names`, severity: 'fix', section: 'experience', target: job.id, ...copyOf(t, 'expNames', { label, missing }) });
    }

    const d: Dated = { id: job.id, label, start: parseDate(job.start), end: parseDate(job.end), rawStart: job.start.trim(), rawEnd: job.end.trim() };
    dated.push(d);
    out.push(...dateFindings(t, 'experience', d));

    if (!bullets.length) push({ id: `exp-${job.id}-empty`, severity: 'improve', section: 'experience', target: job.id, ...copyOf(t, 'expEmpty', { label }) });
    if (bullets.length > 7) push({ id: `exp-${job.id}-many`, severity: 'tip', section: 'experience', target: job.id, ...copyOf(t, 'expMany', { label, n: bullets.length }) });

    out.push(...bulletFindings(t, bullets, 'experience', `exp-${job.id}`, job.id, label));
    out.push(...slopFindings(t, job.bullets, 'experience', `exp-${job.id}`, job.id));
  });
  out.push(...orderFindings(t, 'experience', dated));
  out.push(...formatFindings(t, 'experience', dated));

  if (allBullets >= 4 && bulletsWithNumbers === 0) push({ id: 'no-numbers', severity: 'tip', section: 'experience', ...copyOf(t, 'noNumbers', { n: allBullets }) });

  // ── Projects ──
  doc.projects.forEach((pr, index) => {
    const name = pr.name.trim();
    const bullets = lines(pr.bullets);
    const label = name || t('find.projectN', { n: index + 1 });
    if (!name && !bullets.length) {
      if (pr.link.trim()) push({ id: `proj-${pr.id}-hidden`, severity: 'improve', section: 'projects', target: pr.id, ...copyOf(t, 'projHidden', { label }) });
      return;
    }
    if (!name) push({ id: `proj-${pr.id}-name`, severity: 'fix', section: 'projects', target: pr.id, ...copyOf(t, 'projName', { label }) });
    if (!bullets.length) push({ id: `proj-${pr.id}-empty`, severity: 'improve', section: 'projects', target: pr.id, ...copyOf(t, 'projEmpty', { label }) });
    if (/\s/.test(pr.link.trim())) push({ id: `proj-${pr.id}-link-${hash(pr.link.trim())}`, severity: 'tip', section: 'projects', target: pr.id, ...copyOf(t, 'projLink', { label, link: pr.link.trim() }) });
    out.push(...bulletFindings(t, bullets, 'projects', `proj-${pr.id}`, pr.id, label));
    out.push(...slopFindings(t, pr.bullets, 'projects', `proj-${pr.id}`, pr.id));
  });

  // ── Repetition across entries ──
  const bulletSources = [
    ...jobs.map(({ job, label }) => ({ section: 'experience' as const, label, bullets: lines(job.bullets) })),
    ...doc.projects.filter(pr => pr.name.trim() || pr.bullets.trim()).map((pr, i) => ({ section: 'projects' as const, label: pr.name.trim() || t('find.projectN', { n: i + 1 }), bullets: lines(pr.bullets) })),
  ];
  const openers = new Map<string, { display: string; count: number; labels: Set<string>; sections: Section[] }>();
  const copies = new Map<string, { bullet: string; labels: string[]; section: Section }>();
  for (const src of bulletSources) {
    for (const b of src.bullets) {
      const o = opening(b);
      if (o) {
        const g = openers.get(o.word) ?? { display: o.display, count: 0, labels: new Set<string>(), sections: [] };
        g.count++;
        g.labels.add(src.label);
        g.sections.push(src.section);
        openers.set(o.word, g);
      }
      const norm = b.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (norm.split(' ').length < 4) continue;
      const c = copies.get(norm) ?? { bullet: b, labels: [], section: src.section };
      c.labels.push(src.label);
      copies.set(norm, c);
    }
  }
  for (const [word, g] of openers) {
    if (g.count < REPEAT_IN_RESUME || g.labels.size < 2) continue;
    push({
      id: `opener-${word}-${g.count}`, severity: 'tip',
      section: g.sections.filter(s => s === 'experience').length >= g.sections.length / 2 ? 'experience' : 'projects',
      ...copyOf(t, 'opener', { n: g.count, word: g.display, entries: t.join([...g.labels].map(quoted)) }),
    });
  }
  for (const [norm, c] of copies) {
    if (c.labels.length < 2) continue;
    const places = [...new Set(c.labels)];
    const dup = copyOf(t, 'dup');
    push({
      id: `dup-${hash(norm)}`, severity: 'improve', section: c.section,
      ...dup,
      why: places.length === 1
        ? t('find.dup.whySame', { n: c.labels.length, place: places[0] })
        : t('find.dup.whyPlaces', { places: t.join(places.map(quoted)) }),
      quote: clip(c.bullet),
    });
  }

  // ── Education ──
  const schools: Dated[] = [];
  doc.education.forEach((ed, index) => {
    const label = eduLabel(t, ed, index);
    if (!ed.degree.trim() && !ed.school.trim()) {
      const filled = filledFields(t, [['dates', ed.start + ed.end], ['location', ed.location], ['details', ed.details]]);
      if (filled) push({ id: `edu-${ed.id}-hidden`, severity: 'improve', section: 'education', target: ed.id, ...copyOf(t, 'eduHidden', { n: index + 1, filled }) });
      return;
    }
    if (!ed.degree.trim() || !ed.school.trim()) push({
      id: `edu-${ed.id}-names`, severity: 'improve', section: 'education', target: ed.id,
      ...copyOf(t, 'eduNames', { label, missing: t(ed.degree.trim() ? 'find.eduNames.school' : 'find.eduNames.degree') }),
    });
    const d: Dated = { id: ed.id, label, start: parseDate(ed.start), end: parseDate(ed.end), rawStart: ed.start.trim(), rawEnd: ed.end.trim() };
    schools.push(d);
    out.push(...dateFindings(t, 'education', d));
    out.push(...slopFindings(t, ed.details, 'education', `edu-${ed.id}`, ed.id));
  });
  out.push(...orderFindings(t, 'education', schools));
  out.push(...formatFindings(t, 'education', schools));

  // ── Skills ──
  const skills = list(doc.skills.replace(/^[^:\n]{1,32}:/gm, ''));
  if (!skills.length) push({ id: 'skills', severity: 'improve', section: 'skills', target: 'field:skills', ...copyOf(t, 'skills') });
  else if (skills.length > 30) push({ id: 'skills-many', severity: 'tip', section: 'skills', target: 'field:skills', ...copyOf(t, 'skillsMany', { n: skills.length }) });
  const traitSkills = skills.filter(s => /^(communication|teamwork|leadership|hard ?working|problem[- ]solving|time management|team player|punctual|honest|creative)$/i.test(s));
  if (traitSkills.length) push({
    id: `skills-traits-${hash(traitSkills.join('|').toLowerCase())}`, severity: 'tip', section: 'skills', target: 'field:skills',
    ...copyOf(t, 'skillsTraits', { items: t.join(traitSkills.map(quoted)) }),
  });

  // ── Layout ──
  if (pages > 2) push({ id: 'pages', severity: 'improve', section: 'design', ...copyOf(t, 'pages', { n: pages }) });
  else if (pages === 2 && jobs.length <= 2) push({ id: 'pages-2', severity: 'tip', section: 'design', ...copyOf(t, 'pages2', { n: jobs.length }) });

  const tpl = TEMPLATES.find(x => x.id === doc.design.template);
  if (tpl && !tpl.singleColumn) push({
    id: `ats-columns-${tpl.id}`, severity: 'tip', section: 'design',
    ...copyOf(t, 'columns', { name: t(`templates.${tpl.id}.label` as MsgKey) }),
  });

  // Identical text in two places (e.g. a bullet pasted twice in one entry) would share an id.
  const used = new Map<string, number>();
  for (const f of out) {
    const n = used.get(f.id) ?? 0;
    used.set(f.id, n + 1);
    if (n) f.id = `${f.id}~${n}`;
  }

  const order: Record<Severity, number> = { fix: 0, improve: 1, tip: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}
