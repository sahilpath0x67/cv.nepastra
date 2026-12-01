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

export type TemplateGroup = 'traditional' | 'modern' | 'technical' | 'early' | 'creative';

export interface TemplateInfo {
  id: TemplateId;
  /** Gallery grouping by use. Names and descriptions live in the translations (templates.<id>). */
  group: TemplateGroup;
  /**
   * True when everything reads in one column, top to bottom. Some job portals
   * extract text from uploads and can read two-column layouts out of order.
   * This says nothing about how any system or person ranks a resume.
   */
  singleColumn: boolean;
  /** Prints the profile photo. */
  photo?: boolean;
}

export const TEMPLATES: TemplateInfo[] = [
  { id: 'standard', group: 'traditional', singleColumn: true },
  { id: 'executive', group: 'traditional', singleColumn: true },
  { id: 'modern', group: 'modern', singleColumn: true },
  { id: 'split', group: 'modern', singleColumn: false },
  { id: 'banner', group: 'modern', singleColumn: true },
  { id: 'technical', group: 'technical', singleColumn: true },
  { id: 'compact', group: 'technical', singleColumn: true },
  { id: 'graduate', group: 'early', singleColumn: true },
  { id: 'bold', group: 'creative', singleColumn: true },
  { id: 'photo', group: 'creative', singleColumn: true, photo: true },
  { id: 'timeline', group: 'creative', singleColumn: false },
  { id: 'sidebar', group: 'creative', singleColumn: false, photo: true },
];

export const TEMPLATE_GROUPS: TemplateGroup[] = ['traditional', 'modern', 'technical', 'early', 'creative'];

export const FONTS: { id: FontId; label: string }[] = [
  { id: 'serif', label: 'Source Serif' },
  { id: 'sans', label: 'IBM Plex Sans' },
  { id: 'garamond', label: 'EB Garamond' },
];

export const SIZES: { id: SizeId; label: string }[] = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Regular' },
  { id: 'lg', label: 'Large' },
];

export const RESUME_LANGS: ResumeLang[] = ['en', 'ne', 'hi'];

export const ACCENTS = ['#1d4ed8', '#0f766e', '#9f1239', '#7c2d12', '#334155', '#111827'];

export const DEFAULT_DESIGN: Design = { template: 'standard', accent: '#1d4ed8', font: 'serif', size: 'md' };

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

export function list(text: string | undefined): string[] {
  return (text || '')
    .split(/[\n,;]/)
    .map(item => item.trim())
    .filter(Boolean);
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
        template: pick(design.template, TEMPLATES.map(t => t.id), DEFAULT_DESIGN.template),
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
