import type {
  Design,
  EducationEntry,
  ExperienceEntry,
  FontId,
  ProjectEntry,
  ResumeDoc,
  ResumeLang,
  SizeId,
  TemplateId,
} from './types';

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export type TemplateGroup = 'classic' | 'modern' | 'colorful' | 'photo';

export interface TemplateInfo {
  id: TemplateId;
  /** Gallery grouping by look. Names and descriptions live in the translations (templates.<id>). */
  group: TemplateGroup;
  /**
   * True when everything reads in one column, top to bottom. Some job portals
   * extract text from uploads and can read two-column layouts out of order.
   * This says nothing about how any system or person ranks a resume.
   */
  singleColumn: boolean;
  /** Prints the profile photo. */
  photo?: boolean;
  /** The colour and typeface the template arrives with, until the user picks their own (see withTemplate). */
  accent: string;
  font: FontId;
}

export const TEMPLATES: TemplateInfo[] = [
  { id: 'standard', group: 'classic', singleColumn: true, accent: '#1d4ed8', font: 'serif' },
  { id: 'executive', group: 'classic', singleColumn: true, accent: '#111827', font: 'serif' },
  { id: 'technical', group: 'classic', singleColumn: true, accent: '#0f766e', font: 'sans' },
  { id: 'compact', group: 'classic', singleColumn: true, accent: '#334155', font: 'sans' },
  { id: 'modern', group: 'modern', singleColumn: true, accent: '#0e7490', font: 'figtree' },
  { id: 'graduate', group: 'modern', singleColumn: true, accent: '#15803d', font: 'serif' },
  { id: 'split', group: 'modern', singleColumn: false, accent: '#9f1239', font: 'sans' },
  { id: 'aurora', group: 'colorful', singleColumn: true, accent: '#6d28d9', font: 'figtree' },
  { id: 'pastel', group: 'colorful', singleColumn: true, accent: '#be185d', font: 'figtree' },
  { id: 'bold', group: 'colorful', singleColumn: true, accent: '#c2410c', font: 'figtree' },
  { id: 'photo', group: 'photo', singleColumn: true, photo: true, accent: '#0f766e', font: 'figtree' },
  { id: 'sidebar', group: 'photo', singleColumn: false, photo: true, accent: '#6d28d9', font: 'sans' },
  { id: 'spotlight', group: 'photo', singleColumn: false, photo: true, accent: '#1d4ed8', font: 'figtree' },
];

export const TEMPLATE_GROUPS: TemplateGroup[] = ['classic', 'modern', 'colorful', 'photo'];

/** Templates that were retired, and the closest one that replaces them in saved resumes and old links. */
const RETIRED: Record<string, TemplateId> = { banner: 'aurora', timeline: 'modern' };

/** A known template id for any stored or linked value (retired ids map to their replacement). */
export function templateId(value: unknown): TemplateId | null {
  if (typeof value !== 'string') return null;
  if (TEMPLATES.some(t => t.id === value)) return value as TemplateId;
  return RETIRED[value] ?? null;
}

export function templateInfo(id: TemplateId): TemplateInfo {
  return TEMPLATES.find(t => t.id === id) ?? TEMPLATES[0];
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The design after switching to another template. Each template arrives with
 * its own colour and typeface, like a printed sample; a colour or typeface the
 * user picked themselves (anything other than the current template's own) is
 * kept. Content is never touched.
 */
export function withTemplate(design: Design, id: TemplateId): Design {
  const from = templateInfo(design.template);
  const to = templateInfo(id);
  return {
    ...design,
    template: to.id,
    accent: same(design.accent, from.accent) ? to.accent : design.accent,
    font: design.font === from.font ? to.font : design.font,
  };
}

export const FONTS: { id: FontId; label: string }[] = [
  { id: 'serif', label: 'Source Serif' },
  { id: 'sans', label: 'IBM Plex Sans' },
  { id: 'figtree', label: 'Figtree' },
  { id: 'garamond', label: 'EB Garamond' },
];

export const SIZES: { id: SizeId; label: string }[] = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Regular' },
  { id: 'lg', label: 'Large' },
];

export const RESUME_LANGS: ResumeLang[] = ['en', 'ne', 'hi'];

/** Preset accents. All dark enough for white text, which the Aurora and Spotlight templates set on them. */
export const ACCENTS = ['#1d4ed8', '#0e7490', '#0f766e', '#15803d', '#6d28d9', '#be185d', '#9f1239', '#c2410c', '#334155', '#111827'];

export const DEFAULT_DESIGN: Design = { template: 'standard', accent: '#1d4ed8', font: 'serif', size: 'md' };

/**
 * Stand-in portrait for sample pages of photo templates: a drawn silhouette,
 * never a real person. Used only in previews, never written to a resume.
 */
export const SAMPLE_PHOTO = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1e7de"/><stop offset="1" stop-color="#d9cfe8"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><path d="M60 26c-13 0-21 9-21 22 0 9 4 17 10 21v6c-15 3-27 12-30 45h82c-3-33-15-42-30-45v-6c6-4 10-12 10-21 0-13-8-22-21-22z" fill="#8f7f98"/><path d="M39 46c0-14 9-23 22-23 12 0 20 8 21 19-5-4-13-6-21-4-8 2-15 5-22 8z" fill="#5d4a63"/></svg>`,
)}`;

export const emptyExperience = (): ExperienceEntry => ({ id: uid(), role: '', org: '', location: '', start: '', end: '', bullets: '' });
export const emptyEducation = (): EducationEntry => ({ id: uid(), degree: '', school: '', location: '', start: '', end: '', details: '' });
export const emptyProject = (): ProjectEntry => ({ id: uid(), name: '', link: '', bullets: '' });

export function emptyDoc(): ResumeDoc {
  return {
    version: 2,
    id: uid(),
    label: 'Untitled resume',
    updatedAt: Date.now(),
    design: { ...DEFAULT_DESIGN },
    profile: { name: '', title: '', email: '', phone: '', location: '', linkedin: '', website: '', photo: '', summary: '' },
    experience: [emptyExperience()],
    education: [emptyEducation()],
    projects: [],
    skills: '',
    languages: '',
    certifications: '',
    interests: '',
  };
}

export function sampleDoc(): ResumeDoc {
  return {
    ...emptyDoc(),
    label: 'Sample resume',
    profile: {
      name: 'Aarati Shrestha',
      title: 'Backend Engineer',
      email: 'aarati.shrestha@example.com',
      phone: '+977 98XX XXX XXX',
      location: 'Lalitpur, Nepal',
      linkedin: 'linkedin.com/in/aarati-example',
      website: 'github.com/aarati-example',
      photo: '',
      summary:
        'Backend engineer with five years building payment and logistics systems in Go and PostgreSQL. I care about boring, reliable infrastructure: clear on-call runbooks, migrations that can be rolled back, and APIs other teams can use without asking me.',
    },
    experience: [
      {
        id: uid(),
        role: 'Senior Backend Engineer',
        org: 'Sagarmatha Payments',
        location: 'Kathmandu',
        start: 'Mar 2022',
        end: 'Present',
        bullets: [
          'Rebuilt the merchant settlement service in Go, cutting nightly batch time from 3 hours to 25 minutes',
          'Moved card-transaction reconciliation from cron scripts to an idempotent queue worker; disputed mismatches fell by about 60%',
          'Wrote the incident runbook used by a 9-person on-call rotation and ran the first three game-day drills',
          'Mentor two junior engineers through weekly code review and pairing sessions',
        ].join('\n'),
      },
      {
        id: uid(),
        role: 'Software Engineer',
        org: 'Valley Freight Co.',
        location: 'Lalitpur',
        start: 'Jul 2019',
        end: 'Feb 2022',
        bullets: [
          'Built the shipment-tracking API (Node.js, PostgreSQL) used by 40+ partner couriers',
          'Added read replicas and query indexes that brought p95 API latency from 900 ms to 180 ms',
          'Replaced a hand-maintained pricing spreadsheet with a rules table that operations staff edit themselves',
        ].join('\n'),
      },
    ],
    education: [
      {
        id: uid(),
        degree: 'B.E. Computer Engineering',
        school: 'Tribhuvan University, Pulchowk Campus',
        location: 'Lalitpur',
        start: '2015',
        end: '2019',
        details: 'Final-year project: offline-first inventory app for rural health posts',
      },
    ],
    projects: [
      {
        id: uid(),
        name: 'pgsnap',
        link: 'github.com/aarati-example/pgsnap',
        bullets: 'Open-source CLI that takes consistent PostgreSQL snapshots for local testing; 300 GitHub stars',
      },
    ],
    skills: 'Languages: Go, TypeScript, SQL, Python\nInfrastructure: PostgreSQL, Redis, Kafka, Docker, AWS (ECS, RDS)\nPractices: API design, observability, incident response',
    languages: 'Nepali (native), English (professional), Hindi (conversational)',
    certifications: 'AWS Certified Developer – Associate (2023)',
    interests: 'Trail running, Newari cooking',
  };
}

/* ── Text helpers ─────────────────────────────────────────────────────────── */

export function lines(text: string | undefined): string[] {
  return (text || '')
    .split('\n')
    .map(line => line.replace(/^\s*(?:[-*•·▪◦]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
}

/** Comma, semicolon or line separated items. Separators inside brackets stay put, so "AWS (ECS, RDS)" is one item. */
export function list(text: string | undefined): string[] {
  const items: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text || '') {
    if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
    if ((ch === ',' || ch === ';' || ch === '\n') && depth === 0) {
      items.push(current);
      current = '';
    } else if (ch === '\n') {
      // A line break inside an unclosed bracket still ends the item.
      depth = 0;
      items.push(current);
      current = '';
    } else current += ch;
  }
  items.push(current);
  return items.map(item => item.trim()).filter(Boolean);
}

export interface SkillGroup {
  label: string;
  items: string[];
}

/** "Group: a, b" lines become labelled groups; everything else is one unlabelled group. */
export function skillGroups(text: string | undefined): SkillGroup[] {
  const groups: SkillGroup[] = [];
  const loose: string[] = [];
  for (const raw of (text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(/^([^:,]{1,32}):\s*(.+)$/);
    if (match) groups.push({ label: match[1].trim(), items: list(match[2]) });
    else loose.push(...list(line));
  }
  if (loose.length) groups.unshift({ label: '', items: loose });
  return groups.filter(g => g.items.length);
}

export function period(start: string, end: string): string {
  const s = start.trim();
  const e = end.trim();
  if (s && e) return `${s} – ${e}`;
  return s || e;
}

export function displayUrl(url: string): string {
  return url.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
}

export function hrefFor(url: string): string {
  const u = url.trim();
  if (!u) return '';
  if (/^mailto:|^https?:\/\//i.test(u)) return u;
  return `https://${u}`;
}

/** Every piece of printable text in the resume, used for matching and checks. */
export function plainText(doc: ResumeDoc): string {
  const p = doc.profile;
  return [
    p.name, p.title, p.summary,
    ...doc.experience.flatMap(e => [e.role, e.org, e.location, e.bullets]),
    ...doc.education.flatMap(e => [e.degree, e.school, e.details]),
    ...doc.projects.flatMap(e => [e.name, e.bullets]),
    doc.skills, doc.languages, doc.certifications, doc.interests,
  ].filter(Boolean).join('\n');
}

/**
 * Text for job matching: everything a job ad could ask for, without the
 * candidate's name, so an initial like "R." or a surname can't match a skill.
 */
export function matchableText(doc: ResumeDoc): string {
  const p = doc.profile;
  return plainText({ ...doc, profile: { ...p, name: '' } });
}

export function isBlank(doc: ResumeDoc): boolean {
  const p = doc.profile;
  return !(
    p.name || p.title || p.summary || p.email ||
    doc.experience.some(e => e.role || e.org || e.bullets) ||
    doc.education.some(e => e.degree || e.school) ||
    doc.projects.some(e => e.name || e.bullets) ||
    doc.skills
  );
}

/* ── Normalisation & migration ────────────────────────────────────────────── */

const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const joinList = (v: unknown): string => (Array.isArray(v) ? v.map(str).filter(Boolean).join(', ') : str(v));
const joinLines = (v: unknown): string => (Array.isArray(v) ? v.map(str).filter(Boolean).join('\n') : str(v));

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function splitPeriod(value: unknown): [string, string] {
  const parts = str(value).split(/\s+[–—-]\s+|\s+to\s+/i);
  return [parts[0]?.trim() || '', parts.slice(1).join(' - ').trim()];
}

/** Accepts a v2 doc, or a v1 form / generated resume from the old app, and returns a valid v2 doc. */
export function normalizeDoc(input: unknown): ResumeDoc {
  const raw = obj(input);
  const base = emptyDoc();

  if (raw.version === 2) {
    const design = obj(raw.design);
    const profile = obj(raw.profile);
    const doc: ResumeDoc = {
      ...base,
      id: str(raw.id) || base.id,
      label: str(raw.label) || base.label,
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
      design: {
        template: templateId(design.template) ?? DEFAULT_DESIGN.template,
        accent: /^#[0-9a-f]{6}$/i.test(str(design.accent)) ? str(design.accent) : DEFAULT_DESIGN.accent,
        font: pick(design.font, FONTS.map(f => f.id), DEFAULT_DESIGN.font),
        size: pick(design.size, SIZES.map(s => s.id), DEFAULT_DESIGN.size),
        ...(RESUME_LANGS.includes(design.lang as ResumeLang) && design.lang !== 'en' ? { lang: design.lang as ResumeLang } : {}),
      },
      profile: {
        name: str(profile.name), title: str(profile.title), email: str(profile.email),
        phone: str(profile.phone), location: str(profile.location), linkedin: str(profile.linkedin),
        website: str(profile.website), photo: str(profile.photo), summary: str(profile.summary),
      },
      experience: arr(raw.experience).map(obj).map(e => ({
        id: str(e.id) || uid(), role: str(e.role), org: str(e.org), location: str(e.location),
        start: str(e.start), end: str(e.end), bullets: str(e.bullets),
      })),
      education: arr(raw.education).map(obj).map(e => ({
        id: str(e.id) || uid(), degree: str(e.degree), school: str(e.school), location: str(e.location),
        start: str(e.start), end: str(e.end), details: str(e.details),
      })),
      projects: arr(raw.projects).map(obj).map(e => ({
        id: str(e.id) || uid(), name: str(e.name), link: str(e.link), bullets: str(e.bullets),
      })),
      skills: str(raw.skills),
      languages: str(raw.languages),
      certifications: str(raw.certifications),
      interests: str(raw.interests),
    };
    return doc;
  }

  // ── Legacy (v1) shapes from the old app ──
  // Saved CV: { name, resume, formData }   Backup: { version: 1, form, resume }
  // Or a bare form ({ skills: "a, b", experience[].desc }) / bare generated resume ({ skills: [] }).
  const looksLikeForm = typeof raw.skills === 'string' || 'desc' in obj(arr(raw.experience)[0]);
  const form = obj(raw.formData ?? raw.form ?? (looksLikeForm ? raw : undefined));
  const generated = obj(raw.resume ?? (!looksLikeForm && Array.isArray(raw.skills) ? raw : undefined));
  const hasGenerated = Object.keys(generated).length > 0;
  const source = hasGenerated ? generated : form;

  const experience = hasGenerated && arr(generated.experience).length
    ? arr(generated.experience).map(obj).map(e => {
        const [start, end] = splitPeriod(e.period);
        return { ...emptyExperience(), role: str(e.role), org: str(e.company), start, end, bullets: joinLines(e.bullets) };
      })
    : arr(form.experience).map(obj).map(e => ({
        ...emptyExperience(), role: str(e.role), org: str(e.company), start: str(e.start), end: str(e.end), bullets: str(e.desc),
      }));

  const education = hasGenerated && arr(generated.education).length
    ? arr(generated.education).map(obj).map(e => {
        const [start, end] = splitPeriod(e.period);
        return { ...emptyEducation(), degree: str(e.degree), school: str(e.institution), start, end };
      })
    : arr(form.education).map(obj).map(e => ({
        ...emptyEducation(), degree: str(e.degree), school: str(e.institution), start: str(e.start), end: str(e.end),
      }));

  return {
    ...base,
    label: (raw.resume ? str(raw.name).replace(/^⟳\s*/, '') : '') || base.label,
    profile: {
      ...base.profile,
      name: str(source.name), title: str(source.title), email: str(source.email), phone: str(source.phone),
      location: str(source.location), linkedin: str(source.linkedin), photo: str(source.photo), summary: str(source.summary),
    },
    experience: experience.filter(e => e.role || e.org || e.bullets).length ? experience : [emptyExperience()],
    education: education.filter(e => e.degree || e.school).length ? education : [emptyEducation()],
    skills: joinList(source.skills),
    languages: joinList(source.languages),
    certifications: joinLines(source.achievements),
    interests: joinList(source.hobbies),
  };
}

/** Copy of the doc without the photo, for sending to the AI endpoints. */
export function forAI(doc: ResumeDoc) {
  const { profile, experience, education, projects, skills, languages, certifications } = doc;
  return {
    /** The resume's own language; AI drafts are written in it. */
    language: doc.design.lang ?? 'en',
    profile: { name: profile.name, title: profile.title, location: profile.location, summary: profile.summary },
    experience: experience
      .filter(e => e.role || e.org || e.bullets)
      .map(e => ({ id: e.id, role: e.role, org: e.org, start: e.start, end: e.end, bullets: lines(e.bullets) })),
    education: education
      .filter(e => e.degree || e.school)
      .map(e => ({ degree: e.degree, school: e.school, end: e.end, details: e.details })),
    projects: projects
      .filter(p => p.name || p.bullets)
      .map(p => ({ id: p.id, name: p.name, bullets: lines(p.bullets) })),
    skills,
    languages,
    certifications: lines(certifications),
  };
}

export type AIResumeInput = ReturnType<typeof forAI>;
