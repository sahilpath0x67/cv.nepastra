import { findSlop, type SlopKind } from '../guard';
import { definitelyBefore, parseDate, type ParsedDate } from './dates';
import { lines, list, period, TEMPLATES } from './model';
import type { EducationEntry, ExperienceEntry, ResumeDoc } from './types';

export type Section = 'profile' | 'experience' | 'education' | 'projects' | 'skills' | 'more' | 'design';
export type Severity = 'fix' | 'improve' | 'tip';

export interface Finding {
  /**
   * Stable while the text it is about stays the same, so a dismissal survives
   * unrelated edits. Changing the flagged text produces a new id.
   */
  id: string;
  severity: Severity;
  section: Section;
  /** Entry id to scroll to, when the finding is about one entry. */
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
const quoted = (s: string) => `"${s}"`;

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const KIND_TITLE: Record<SlopKind, string> = {
  cliche: 'Stock phrase',
  filler: 'Filler',
  weak: 'Weak opening',
  punctuation: 'Em dash',
};

const KIND_WHY: Record<SlopKind, string> = {
  cliche: 'is on the list of stock phrases that recruiters skim past and that often mark text as machine-written',
  filler: 'adds words without adding information',
  weak: 'describes an assignment rather than what you did',
  punctuation: 'Many readers now take it as a sign of machine-written text',
};

const KIND_IGNORE: Record<SlopKind, string> = {
  cliche: 'Dismiss if it is the literal, accurate word for the thing, for example part of a product or job title.',
  filler: 'Dismiss if cutting it would make the sentence harder to read.',
  weak: 'Dismiss if you only supported the work and want that to be clear.',
  punctuation: 'Style choice. Dismiss if you prefer em dashes.',
};

function slopFindings(text: string, section: Section, idPrefix: string, target?: string): Finding[] {
  const seen = new Map<string, number>();
  return findSlop(text)
    // Weak openings are covered per bullet by WEAK_START, with the bullet quoted.
    .filter(h => h.kind !== 'weak')
    .map(h => {
      const key = `${h.kind}-${hash(h.match.toLowerCase())}`;
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      return {
        id: `${idPrefix}-slop-${key}-${n}`,
        severity: 'improve' as const,
        section,
        target,
        title: `${KIND_TITLE[h.kind]}: "${h.match.trim() || h.match}"`,
        why: h.kind === 'punctuation' ? `This text contains an em dash (—). ${KIND_WHY.punctuation}.` : `"${h.match}" ${KIND_WHY[h.kind]}.`,
        fix: h.advice,
        ignore: KIND_IGNORE[h.kind],
        quote: h.match,
      };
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

function bulletFindings(bullets: string[], section: Section, prefix: string, target: string, label: string): Finding[] {
  const out: Finding[] = [];
  bullets.forEach(b => {
    const words = b.split(/\s+/).length;
    const h = hash(b);
    if (words > LONG_BULLET) out.push({
      id: `${prefix}-long-${h}`, severity: 'improve', section, target,
      title: `${label}: bullet is too long`,
      why: `This bullet is ${words} words; the check flags anything over ${LONG_BULLET}.`,
      fix: 'Split it into two bullets or cut detail. Under 30 words reads in one pass.',
      ignore: 'Dismiss if every part is essential and the line still reads clearly.',
      quote: clip(b),
    });
    const weak = b.match(WEAK_START);
    if (weak) out.push({
      id: `${prefix}-weak-${h}`, severity: 'improve', section, target,
      title: `${label}: weak opening`,
      why: `Starts with "${weak[0]}", which describes what you were assigned rather than what you did.`,
      fix: 'Lead with the action and your part: "Built", "Ran", "Cut", "Wrote".',
      ignore: KIND_IGNORE.weak,
      quote: clip(b),
    });
    if (FIRST_PERSON.test(b)) out.push({
      id: `${prefix}-i-${h}`, severity: 'tip', section, target,
      title: `${label}: bullet uses "I" or "my"`,
      why: 'This bullet contains "I", "my" or "me" as a word.',
      fix: 'Drop the pronoun and start with the verb: "I built the API" becomes "Built the API".',
      ignore: 'Style choice. Dismiss if first person is normal where you are applying.',
      quote: clip(b),
    });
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
      title: `${label}: ${g.positions.length} bullets start with "${g.display}"`,
      why: `Bullets ${joinList(g.positions.map(String))} all open with "${g.display}". The check flags an opening word used ${REPEAT_IN_ENTRY} or more times in one entry.`,
      fix: 'Reword some of them so each line opens with a different verb and reads as a separate achievement.',
      ignore: 'Dismiss if the repetition is deliberate, for example a list of parallel deliverables.',
    });
  }
  return out;
}

/* ── Dates ─────────────────────────────────────────────────────────────── */

type DatedKind = 'experience' | 'education';

interface Dated { id: string; label: string; start: ParsedDate; end: ParsedDate; rawStart: string; rawEnd: string }

function dateFindings(kind: DatedKind, d: Dated): Finding[] {
  const out: Finding[] = [];
  const section: Section = kind;
  const base = { section, target: d.id };
  const { label, start: s, end: e } = d;
  const edu = kind === 'education';
  const key = `${kind === 'experience' ? 'exp' : 'edu'}-${d.id}`;
  const h = hash(`${d.rawStart}|${d.rawEnd}`);

  if (s.kind === 'empty' && e.kind === 'empty') {
    out.push(edu ? {
      ...base, id: `${key}-dates`, severity: 'tip',
      title: `${label}: no dates`,
      why: 'Start and end are both empty.',
      fix: 'Add the year you finished, or "Expected 2026" if you are still studying.',
      ignore: 'Dismiss if you leave graduation years off on purpose, which some people do for older degrees.',
    } : {
      ...base, id: `${key}-dates`, severity: 'improve',
      title: `${label}: add dates`,
      why: 'Start and end are both empty.',
      fix: 'Add month and year, for example "Mar 2022" to "Present".',
      ignore: 'Dismiss if you are leaving dates off on purpose. Expect some readers to assume a gap.',
    });
    return out;
  }

  if (s.kind === 'present') out.push({
    ...base, id: `${key}-start-present-${h}`, severity: 'fix',
    title: `${label}: start date says "${s.raw}"`,
    why: `The Start field contains "${s.raw}", which is a word for an end date.`,
    fix: `Put the month you started in Start and "${s.raw}" in End.`,
    ignore: 'Dismiss only if this check misread the field.',
  });

  for (const [field, p] of [['Start', s], ['End', e]] as const) {
    if (p.kind !== 'unknown') continue;
    out.push(p.reason === 'range' ? {
      ...base, id: `${key}-${field.toLowerCase()}-range-${h}`, severity: 'improve',
      title: `${label}: ${field} holds a whole date range`,
      why: `${field} contains "${p.raw}", which looks like two dates.`,
      fix: field === 'Start' ? 'Keep the first date in Start and move the second into End, so the entry prints like the others.' : 'Put the first date in Start and keep only the second in End.',
      ignore: 'Dismiss if it prints the way you want. The order checks skip this entry until it is split.',
    } : {
      ...base, id: `${key}-${field.toLowerCase()}-unread-${h}`, severity: 'tip',
      title: `${label}: couldn't read "${p.raw}"`,
      why: `${field} is "${p.raw}", which isn't one of the date shapes the checks recognise. Date and order checks skip this entry.`,
      fix: 'Use a form like "Mar 2022", "03/2022" or "2022", or "Present" for something ongoing.',
      ignore: 'Dismiss if it prints the way you want. Only the automatic checks lose out.',
    });
  }

  // A graduation year on its own is normal for education, so only experience needs a start.
  if (!edu && s.kind === 'empty' && e.kind !== 'empty') out.push({
    ...base, id: `${key}-no-start-${h}`, severity: 'improve',
    title: `${label}: add a start date`,
    why: `Only End ("${d.rawEnd}") is filled in, so a reader can't tell how long you were there.`,
    fix: 'Add the month and year you started.',
    ignore: 'Dismiss if you are deliberately showing only the end date.',
  });

  if (s.kind === 'date' && e.kind === 'empty') out.push(edu ? {
    ...base, id: `${key}-no-end-${h}`, severity: 'tip',
    title: `${label}: no end date`,
    why: `Only Start ("${d.rawStart}") is filled in, so it isn't clear whether you finished.`,
    fix: 'Add the end year, "Expected 2026", or "Present".',
    ignore: 'Dismiss if it reads clearly in context.',
  } : {
    ...base, id: `${key}-no-end-${h}`, severity: 'improve',
    title: `${label}: no end date`,
    why: `Only Start ("${d.rawStart}") is filled in, so the entry prints "${d.rawStart}" and a reader can't tell whether you still work there.`,
    fix: 'If you still work there, write "Present" in End. Otherwise add the month you left.',
    ignore: 'Dismiss for a short engagement that started and ended in the same month.',
  });

  if (s.kind === 'date' && e.kind === 'date') {
    if (definitelyBefore(e, s)) out.push({
      ...base, id: `${key}-order-${h}`, severity: 'fix',
      title: `${label}: end date is before start date`,
      why: `Starts "${d.rawStart}" but ends "${d.rawEnd}".`,
      fix: 'Check the years and months. The two fields may be swapped.',
      ignore: 'Dismiss only if this check misread one of the dates.',
    });
    else if ((s.month === null) !== (e.month === null)) out.push({
      ...base, id: `${key}-precision-${h}`, severity: 'tip',
      title: `${label}: dates have different detail`,
      why: `"${s.month ? d.rawStart : d.rawEnd}" has a month but "${s.month ? d.rawEnd : d.rawStart}" is only a year.`,
      fix: 'Give both dates the same detail: month and year for both, or year only for both.',
      ignore: 'Style choice. Dismiss if you prefer it.',
    });
  }
  return out;
}

/** Most-recent-first check between neighbouring entries, using only dates that parsed. */
function orderFindings(kind: DatedKind, entries: Dated[]): Finding[] {
  const out: Finding[] = [];
  const noun = kind === 'experience' ? 'role' : 'entry';
  const describe = (d: Dated) => `"${d.label}" (${period(d.rawStart, d.rawEnd) || 'no dates'})`;
  for (let i = 0; i < entries.length - 1; i++) {
    const above = entries[i];
    const below = entries[i + 1];
    const endsKnown = (d: Dated) => d.end.kind === 'date' || d.end.kind === 'present';
    if (!endsKnown(above) || !endsKnown(below)) continue;

    let why: string | null = null;
    let severity: Severity = kind === 'experience' ? 'improve' : 'tip';
    if (definitelyBefore(above.end, below.end)) {
      why = `${describe(below)} ended more recently but is listed below ${describe(above)}.`;
    } else if (above.end.kind === 'present' && below.end.kind === 'present' && definitelyBefore(above.start, below.start)) {
      why = `Both are ongoing, and ${describe(below)} started more recently but is listed below ${describe(above)}.`;
      severity = 'tip';
    }
    if (!why) continue;
    out.push({
      id: `${kind}-order-${above.id}-${below.id}-${hash(`${above.rawStart}|${above.rawEnd}|${below.rawStart}|${below.rawEnd}`)}`,
      severity,
      section: kind,
      target: below.id,
      title: `${kind === 'experience' ? 'Experience' : 'Education'} is not most recent first`,
      why,
      fix: `Use the Move up arrow on "${below.label}" in ${kind === 'experience' ? 'Experience' : 'Education'}. Most readers expect the most recent ${noun} first.`,
      ignore: `Dismiss if the order is deliberate, for example to put the most relevant ${noun} first.`,
    });
  }
  return out;
}

function formatFindings(kind: DatedKind, entries: Dated[]): Finding[] {
  const formats = new Map<string, string>();
  const ongoing = new Map<string, string>();
  for (const d of entries) {
    for (const p of [d.start, d.end]) {
      if (p.kind === 'date' && p.format && !formats.has(p.format)) formats.set(p.format, `"${p.raw}" (${d.label})`);
      if (p.kind === 'present' && !ongoing.has(p.raw.toLowerCase())) ongoing.set(p.raw.toLowerCase(), `"${p.raw}" (${d.label})`);
    }
  }
  const parts: string[] = [];
  if (formats.size > 1) parts.push(`dates are written ${formats.size} ways: ${joinList([...formats.values()])}`);
  if (ongoing.size > 1) parts.push(`ongoing ${kind === 'experience' ? 'roles' : 'studies'} are written as ${joinList([...ongoing.values()])}`);
  if (!parts.length) return [];
  const sectionName = kind === 'experience' ? 'Experience' : 'Education';
  return [{
    id: `${kind}-formats-${hash([...formats.keys(), ...ongoing.keys()].sort().join('|'))}`,
    severity: 'tip',
    section: kind,
    title: `${sectionName} dates use mixed formats`,
    why: `In ${sectionName}, ${parts.join('; ')}.`,
    fix: 'Pick one style, such as "Mar 2022" and "Present", and use it for every date in the section.',
    ignore: 'Dismiss if the mix is intentional.',
  }];
}

/* ── Entries ───────────────────────────────────────────────────────────── */

function filledFields(fields: [string, string][]): string[] {
  return fields.filter(([, v]) => v.trim()).map(([name]) => name);
}

function jobLabel(job: ExperienceEntry, index: number): string {
  return job.role.trim() || job.org.trim() || `Position ${index + 1}`;
}

function eduLabel(ed: EducationEntry, index: number): string {
  return ed.degree.trim() || ed.school.trim() || `Education ${index + 1}`;
}

export function review(doc: ResumeDoc, pages: number): Finding[] {
  const out: Finding[] = [];
  const p = doc.profile;
  const push = (f: Finding) => out.push(f);

  // ── Profile ──
  if (!p.name.trim()) push({
    id: 'name', severity: 'fix', section: 'profile', title: 'Add your name',
    why: 'The name field is empty.',
    fix: 'Add your full name as you use it on applications. It is the first thing a recruiter reads.',
    ignore: 'Dismiss only while drafting.',
  });
  if (!p.email.trim()) push({
    id: 'email', severity: 'fix', section: 'profile', title: 'Add an email address',
    why: 'The email field is empty, so nobody can reply.',
    fix: 'Add an address you check daily.',
    ignore: 'Dismiss only if every application collects contact details separately.',
  });
  else if (!EMAIL.test(p.email.trim())) push({
    id: `email-format-${hash(p.email.trim())}`, severity: 'fix', section: 'profile', title: 'Email looks wrong',
    why: `"${p.email.trim()}" doesn't have the name@domain.tld shape.`,
    fix: 'Check for typos, spaces or a missing dot.',
    ignore: 'Dismiss if the address is correct and just unusual.',
  });
  if (!p.phone.trim()) push({
    id: 'phone', severity: 'improve', section: 'profile', title: 'Add a phone number',
    why: 'The phone field is empty. Many recruiters call before they email.',
    fix: 'Add a number with the country code, for example +977 98XX XXX XXX.',
    ignore: 'Dismiss if you prefer to be contacted by email only.',
  });
  if (!p.location.trim()) push({
    id: 'location', severity: 'tip', section: 'profile', title: 'Add a city',
    why: 'The location field is empty. Recruiters often filter by location.',
    fix: 'City and country is enough, for example "Lalitpur, Nepal".',
    ignore: 'Dismiss for fully remote roles where location does not matter, or if you prefer not to share it.',
  });
  if (!p.title.trim()) push({
    id: 'title', severity: 'improve', section: 'profile', title: 'Add a target title',
    why: 'The title field is empty, so the top of the resume does not say what you do.',
    fix: 'Use the title of the job you want, for example "Backend Engineer".',
    ignore: 'Dismiss if your summary already makes the target role obvious.',
  });

  const summaryWords = p.summary.trim() ? p.summary.trim().split(/\s+/).length : 0;
  if (summaryWords > 90) push({
    id: 'summary-long', severity: 'improve', section: 'profile', title: 'Summary is long',
    why: `The summary is ${summaryWords} words; the check flags anything over 90.`,
    fix: 'Aim for under 60 words. Recruiters skim it in a few seconds; keep the role, years, main tools and one result.',
    ignore: 'Dismiss for a CV format where a longer profile is expected, such as academic CVs.',
  });
  if (FIRST_PERSON.test(p.summary)) push({
    id: 'summary-i', severity: 'tip', section: 'profile', title: 'Summary uses "I"',
    why: 'The summary contains "I", "my" or "me" as a word.',
    fix: 'Drop the pronoun: "I build payment systems" becomes "Builds payment systems" or "Backend engineer building payment systems".',
    ignore: 'Style choice. First person is normal in many markets; dismiss if it suits yours.',
  });
  out.push(...slopFindings(p.summary, 'profile', 'summary'));

  // ── Experience ──
  const jobs = doc.experience
    .map((job, index) => ({ job, index, label: jobLabel(job, index) }))
    .filter(({ job }) => job.role.trim() || job.org.trim() || job.bullets.trim());
  if (!jobs.length && !doc.projects.some(pr => pr.name.trim())) push({
    id: 'no-exp', severity: 'fix', section: 'experience', title: 'Add experience or projects',
    why: 'There is no experience entry with a title, organisation or bullets, and no named project.',
    fix: 'Internships, freelance work, volunteering and personal projects all count.',
    ignore: 'Dismiss only while drafting.',
  });

  doc.experience.forEach((job, index) => {
    if (job.role.trim() || job.org.trim() || job.bullets.trim()) return;
    const filled = filledFields([['dates', job.start + job.end], ['location', job.location]]);
    if (!filled.length) return;
    push({
      id: `exp-${job.id}-hidden`, severity: 'improve', section: 'experience', target: job.id,
      title: `Position ${index + 1} won't print`,
      why: `This entry has ${joinList(filled)} but no job title, organisation or bullets, so the resume leaves it out.`,
      fix: 'Fill in the job title and organisation, or delete the entry.',
      ignore: 'Dismiss if you are keeping it as a placeholder. It stays off the resume either way.',
    });
  });

  let allBullets = 0;
  let bulletsWithNumbers = 0;
  const dated: Dated[] = [];
  jobs.forEach(({ job, label }) => {
    const bullets = lines(job.bullets);
    allBullets += bullets.length;
    bulletsWithNumbers += bullets.filter(b => HAS_NUMBER.test(b)).length;

    if (!job.role.trim() || !job.org.trim()) {
      const missing = !job.role.trim() && !job.org.trim() ? 'job title and organisation' : !job.role.trim() ? 'job title' : 'organisation';
      push({
        id: `exp-${job.id}-names`, severity: 'fix', section: 'experience', target: job.id,
        title: `${label}: missing ${missing}`,
        why: `The ${missing} ${missing.includes(' and ') ? 'are' : 'is'} empty on this entry.`,
        fix: 'Add both, so a reader knows what you did and where.',
        ignore: 'Dismiss if the entry is self-explanatory, for example "Freelance" with no organisation.',
      });
    }

    const d: Dated = { id: job.id, label, start: parseDate(job.start), end: parseDate(job.end), rawStart: job.start.trim(), rawEnd: job.end.trim() };
    dated.push(d);
    out.push(...dateFindings('experience', d));

    if (!bullets.length) push({
      id: `exp-${job.id}-empty`, severity: 'improve', section: 'experience', target: job.id,
      title: `${label}: no bullet points`,
      why: 'This entry has a title or organisation but no bullets.',
      fix: 'Add 2 to 5 lines about what you did. Rough notes are fine; you can tidy them later.',
      ignore: 'Dismiss for an old or minor role you list only for completeness.',
    });
    if (bullets.length > 7) push({
      id: `exp-${job.id}-many`, severity: 'tip', section: 'experience', target: job.id,
      title: `${label}: ${bullets.length} bullets`,
      why: `This entry has ${bullets.length} bullets; the check flags more than 7.`,
      fix: 'Keep the 4 to 6 strongest. Older roles can have fewer.',
      ignore: 'Dismiss for your main role if every line earns its place.',
    });

    out.push(...bulletFindings(bullets, 'experience', `exp-${job.id}`, job.id, label));
    out.push(...slopFindings(job.bullets, 'experience', `exp-${job.id}`, job.id));
  });
  out.push(...orderFindings('experience', dated));
  out.push(...formatFindings('experience', dated));

  if (allBullets >= 4 && bulletsWithNumbers === 0) push({
    id: 'no-numbers', severity: 'tip', section: 'experience', title: 'No numbers anywhere',
    why: `None of your ${allBullets} experience bullets contains a digit.`,
    fix: 'Where you know them, add real figures: volume, time saved, team size, budget, users. Never guess.',
    ignore: 'Dismiss if your work genuinely has no figures you can share.',
  });

  // ── Projects ──
  doc.projects.forEach((pr, index) => {
    const name = pr.name.trim();
    const bullets = lines(pr.bullets);
    const label = name || `Project ${index + 1}`;
    if (!name && !bullets.length) {
      if (pr.link.trim()) push({
        id: `proj-${pr.id}-hidden`, severity: 'improve', section: 'projects', target: pr.id,
        title: `${label} won't print`,
        why: 'This project has a link but no name or description, so the resume leaves it out.',
        fix: 'Add the project name and a line about it, or delete the entry.',
        ignore: 'Dismiss if you are keeping it as a placeholder. It stays off the resume either way.',
      });
      return;
    }
    if (!name) push({
      id: `proj-${pr.id}-name`, severity: 'fix', section: 'projects', target: pr.id,
      title: `${label}: missing name`,
      why: 'This project has a description but no name, so it prints without a heading.',
      fix: 'Add a short name, for example the repository or product name.',
      ignore: 'Dismiss only if this check misread the entry.',
    });
    if (!bullets.length) push({
      id: `proj-${pr.id}-empty`, severity: 'improve', section: 'projects', target: pr.id,
      title: `${label}: no description`,
      why: 'Only the name is filled in, so a reader can\'t tell what it is or what you did.',
      fix: 'Add a line on what it does, your part, and a result if you have one (users, stars, time saved).',
      ignore: 'Dismiss if the name and link speak for themselves.',
    });
    if (/\s/.test(pr.link.trim())) push({
      id: `proj-${pr.id}-link-${hash(pr.link.trim())}`, severity: 'tip', section: 'projects', target: pr.id,
      title: `${label}: link has a space`,
      why: `"${pr.link.trim()}" contains a space, so it won't open as a link.`,
      fix: 'Remove the spaces, for example github.com/you/project.',
      ignore: 'Dismiss if this field is not meant to be a link.',
    });
    out.push(...bulletFindings(bullets, 'projects', `proj-${pr.id}`, pr.id, label));
    out.push(...slopFindings(pr.bullets, 'projects', `proj-${pr.id}`, pr.id));
  });

  // ── Repetition across entries ──
  const bulletSources = [
    ...jobs.map(({ job, label }) => ({ section: 'experience' as const, label, bullets: lines(job.bullets) })),
    ...doc.projects.filter(pr => pr.name.trim() || pr.bullets.trim()).map((pr, i) => ({ section: 'projects' as const, label: pr.name.trim() || `Project ${i + 1}`, bullets: lines(pr.bullets) })),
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
    const labels = [...g.labels];
    push({
      id: `opener-${word}-${g.count}`, severity: 'tip',
      section: g.sections.filter(s => s === 'experience').length >= g.sections.length / 2 ? 'experience' : 'projects',
      title: `${g.count} bullets start with "${g.display}"`,
      why: `"${g.display}" opens ${g.count} bullets across ${labels.length} entries (${joinList(labels.map(quoted))}). The check flags an opening word used ${REPEAT_IN_RESUME} or more times in the resume.`,
      fix: 'Vary some of them. A different verb makes each line read as a separate achievement.',
      ignore: 'Dismiss if the verb is the most accurate one each time.',
    });
  }
  for (const [norm, c] of copies) {
    if (c.labels.length < 2) continue;
    const places = [...new Set(c.labels)];
    const where = places.length === 1 ? `${c.labels.length} times in "${places[0]}"` : `in ${joinList(places.map(quoted))}`;
    push({
      id: `dup-${hash(norm)}`, severity: 'improve', section: c.section,
      title: 'Same bullet used more than once',
      why: `This line appears ${where}.`,
      fix: 'Keep it where it happened, and describe something different in the other place.',
      ignore: 'Dismiss if both entries really involved the same work and you want that shown.',
      quote: clip(c.bullet),
    });
  }

  // ── Education ──
  const schools: Dated[] = [];
  doc.education.forEach((ed, index) => {
    const label = eduLabel(ed, index);
    if (!ed.degree.trim() && !ed.school.trim()) {
      const filled = filledFields([['dates', ed.start + ed.end], ['location', ed.location], ['details', ed.details]]);
      if (filled.length) push({
        id: `edu-${ed.id}-hidden`, severity: 'improve', section: 'education', target: ed.id,
        title: `Education ${index + 1} won't print`,
        why: `This entry has ${joinList(filled)} but no degree or school, so the resume leaves it out.`,
        fix: 'Add the qualification and where you studied, or delete the entry.',
        ignore: 'Dismiss if you are keeping it as a placeholder. It stays off the resume either way.',
      });
      return;
    }
    if (!ed.degree.trim() || !ed.school.trim()) push({
      id: `edu-${ed.id}-names`, severity: 'improve', section: 'education', target: ed.id,
      title: `${label}: missing ${ed.degree.trim() ? 'school' : 'degree'}`,
      why: `The ${ed.degree.trim() ? 'school' : 'degree'} field is empty on this entry.`,
      fix: 'Include both the qualification and where you studied.',
      ignore: 'Dismiss if one field already says both, for example "BSc, Tribhuvan University" in Degree.',
    });
    const d: Dated = { id: ed.id, label, start: parseDate(ed.start), end: parseDate(ed.end), rawStart: ed.start.trim(), rawEnd: ed.end.trim() };
    schools.push(d);
    out.push(...dateFindings('education', d));
    out.push(...slopFindings(ed.details, 'education', `edu-${ed.id}`, ed.id));
  });
  out.push(...orderFindings('education', schools));
  out.push(...formatFindings('education', schools));

  // ── Skills ──
  const skills = list(doc.skills.replace(/^[^:\n]{1,32}:/gm, ''));
  if (!skills.length) push({
    id: 'skills', severity: 'improve', section: 'skills', title: 'Add skills',
    why: 'The skills section is empty. Recruiters and keyword searches often look here first.',
    fix: 'List tools, languages and methods you actually use, for example "Excel, SQL, Tally". Not personality traits.',
    ignore: 'Dismiss if your skills are already clear from your bullets.',
  });
  else if (skills.length > 30) push({
    id: 'skills-many', severity: 'tip', section: 'skills', title: `${skills.length} skills listed`,
    why: `The skills section lists ${skills.length} items; the check flags more than 30.`,
    fix: 'A long list dilutes the important ones. Group them ("Tools: ...") or trim to what the job needs.',
    ignore: 'Dismiss for a technical role where a long, grouped list is normal.',
  });
  const traitSkills = skills.filter(s => /^(communication|teamwork|leadership|hard ?working|problem[- ]solving|time management|team player|punctual|honest|creative)$/i.test(s));
  if (traitSkills.length) push({
    id: `skills-traits-${hash(traitSkills.join('|').toLowerCase())}`, severity: 'tip', section: 'skills', title: 'Soft skills in the skills list',
    why: `${joinList(traitSkills.map(quoted))} ${traitSkills.length === 1 ? 'is a personality trait' : 'are personality traits'}. Anyone can claim them, so they carry little weight in a list.`,
    fix: 'Show them in bullets instead, for example a team you led or a dispute you settled.',
    ignore: 'Dismiss if the job ad asks for these words explicitly.',
  });

  // ── Layout ──
  if (pages > 2) push({
    id: 'pages', severity: 'fix', section: 'design', title: `${pages} pages`,
    why: `The printed resume runs to ${pages} pages. Two is the usual maximum.`,
    fix: 'Cut older roles to one or two lines, or switch to the Compact template.',
    ignore: 'Dismiss for an academic or medical CV, where longer documents are normal.',
  });
  else if (pages === 2 && jobs.length <= 2) push({
    id: 'pages-2', severity: 'tip', section: 'design', title: 'Spills onto a second page',
    why: `It prints on 2 pages with ${jobs.length} ${jobs.length === 1 ? 'role' : 'roles'}. With this much experience one page is expected.`,
    fix: 'Try the Compact template or a smaller text size.',
    ignore: 'Dismiss if the second page holds content the job needs.',
  });

  const tpl = TEMPLATES.find(t => t.id === doc.design.template);
  if (tpl && !tpl.atsSafe) push({
    id: `ats-columns-${tpl.id}`, severity: 'tip', section: 'design', title: `${tpl.label} template uses two columns`,
    why: `The ${tpl.label} template puts some content in a side column. Some application portals read columns out of order.`,
    fix: 'For online application portals, Standard or Compact parse more reliably.',
    ignore: 'Dismiss if you are emailing the resume to a person.',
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
