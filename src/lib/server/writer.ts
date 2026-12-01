import 'server-only';
import type { AIResumeInput } from '../resume/model';
import {
  LINKEDIN_ANGLES,
  type CoverLetterRequest,
  type CoverLetterResult,
  type FlagMap,
  type LinkedInAngle,
  type LinkedInDraft,
  type LinkedInPart,
  type LinkedInRequest,
  type LinkedInResult,
  type PolishScope,
  type RewriteResult,
} from '../ai/contract';
import { BANNED_FOR_PROMPT, checkGenerated, describeIssues, hasIssues, issueFlags, numbersIn, scrub, type TextIssues } from '../guard';
import { checkDraft, problemText } from '../ai/linkedin';
import { resumeWords } from '../resume/headings';
import type { ResumeLang } from '../resume/types';
import { generateJSON, type Schema } from './gemini';
import { BadRequest, record, text } from './http';

/* ── Input validation ────────────────────────────────────────────────────── */

const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const strs = (v: unknown, field: string, maxItems: number, maxLen: number) =>
  arr(v).slice(0, maxItems).map((s, i) => text(s, `${field} ${i + 1}`, maxLen));

export function parseResume(value: unknown): AIResumeInput {
  const r = record(value, 'Resume');
  const p = record(r.profile ?? {}, 'Profile');
  const resume: AIResumeInput = {
    language: (['en', 'ne', 'hi'] as const).includes(r.language as ResumeLang) ? (r.language as ResumeLang) : 'en',
    profile: {
      name: text(p.name, 'Name', 120),
      title: text(p.title, 'Title', 160),
      location: text(p.location, 'Location', 160),
      summary: text(p.summary, 'Summary', 1500),
    },
    experience: arr(r.experience).slice(0, 15).map((e, i) => {
      const x = record(e, `Experience ${i + 1}`);
      return {
        id: text(x.id, 'id', 64, true),
        role: text(x.role, 'Role', 160),
        org: text(x.org, 'Organisation', 160),
        start: text(x.start, 'Start', 40),
        end: text(x.end, 'End', 40),
        bullets: strs(x.bullets, 'Bullet', 15, 600),
      };
    }),
    education: arr(r.education).slice(0, 8).map((e, i) => {
      const x = record(e, `Education ${i + 1}`);
      return { degree: text(x.degree, 'Degree', 200), school: text(x.school, 'School', 200), end: text(x.end, 'End', 40), details: text(x.details, 'Details', 600) };
    }),
    projects: arr(r.projects).slice(0, 10).map((e, i) => {
      const x = record(e, `Project ${i + 1}`);
      return { id: text(x.id, 'id', 64, true), name: text(x.name, 'Project name', 160), bullets: strs(x.bullets, 'Project bullet', 10, 600) };
    }),
    skills: text(r.skills, 'Skills', 2000),
    languages: text(r.languages, 'Languages', 500),
    certifications: strs(r.certifications, 'Certification', 20, 300),
  };
  const hasContent = resume.profile.summary || resume.experience.some(e => e.bullets.length) || resume.projects.some(p => p.bullets.length);
  if (!hasContent && !resume.profile.title) throw new BadRequest('Add a job title and some notes about your experience first.', 'needs_content');
  return resume;
}

export function parseScope(value: unknown): PolishScope {
  const s = record(value ?? { kind: 'all' }, 'Scope');
  if (s.kind === 'all' || s.kind === 'summary') return { kind: s.kind };
  if ((s.kind === 'experience' || s.kind === 'project') && typeof s.id === 'string') return { kind: s.kind, id: s.id };
  throw new BadRequest('Unknown scope.');
}

/* ── Prompts ─────────────────────────────────────────────────────────────── */

/**
 * The resume's own language (set per resume in Design, not the app language).
 * The same factual rules apply in every language; the guard reads Devanagari
 * digits, and Latin-script names (tools, employers) are still checked.
 */
export function languageRule(lang: ResumeLang): string {
  if (lang === 'en') return 'Write in English.';
  const name = resumeWords(lang).promptName;
  return [
    `Write in ${name}, because the candidate set the resume language to ${name}. Use natural, everyday professional wording, not a word-for-word translation of English resume phrases.`,
    'Keep names of employers, products, tools, technologies, certifications and places exactly as the candidate wrote them, in the same script. Do not transliterate or translate them.',
    'Write numbers with the same digits the candidate used.',
  ].join('\n');
}

const VOICE = `
Write like a careful human editor, not a marketer.
- Use only facts present in the candidate's input. Never add employers, titles, tools, certifications, team sizes, numbers, percentages, money amounts, durations or outcomes that are not stated. If a bullet has no metric, do not invent one: state the concrete work and what it was for.
- Plain, specific words. Never use these words or phrases: ${BANNED_FOR_PROMPT.join(', ')}.
- No em dashes. No exclamation marks. No emoji.
- Keep names of products, companies, technologies and places exactly as the candidate wrote them.
- In English, keep the candidate's spelling variety (US or UK English).`.trim();

const RESUME_RULES = `
Bullet rules:
- One achievement or responsibility per bullet, 8 to 28 words, no full stop at the end, no "I", "my" or "we".
- Start with a strong, specific verb. Past tense for past roles; present tense for a role whose end is "Present" or empty.
- Do not start two bullets in the same role with the same verb.
- If a bullet is already good, return it unchanged. Fix grammar and vagueness, do not add flourish.
- Return the same number of bullets or fewer. Only split a bullet when it clearly holds two separate achievements. Merge duplicates.
- If an entry has no bullets, return an empty list for it. Do not write bullets from the job title alone.
Summary rules:
- 2 or 3 sentences, at most 60 words, no "I". Say what the candidate does, in what domain, and one or two concrete strengths taken from their experience.
- No personality adjectives (motivated, passionate, dedicated, hardworking).
- If there is not enough information for a factual summary, return an empty string.`.trim();

const REWRITE_SCHEMA: Schema = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    experience: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, bullets: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['id', 'bullets'] },
    },
    projects: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, bullets: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['id', 'bullets'] },
    },
    missingKeywords: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['summary', 'experience', 'projects'],
};

interface RawRewrite {
  summary?: string;
  experience?: { id?: string; bullets?: string[] }[];
  projects?: { id?: string; bullets?: string[] }[];
  missingKeywords?: string[];
}

function scopeInstruction(scope: PolishScope, resume: AIResumeInput): string {
  switch (scope.kind) {
    case 'all':
      return 'Rewrite the summary and the bullets of every experience and project entry.';
    case 'summary':
      return 'Rewrite only the summary. Return empty lists for experience and projects.';
    case 'experience': {
      const e = resume.experience.find(x => x.id === scope.id);
      if (!e) throw new BadRequest('That position no longer exists.', 'gone');
      return `Rewrite only the bullets of the experience entry with id "${scope.id}" (${e.role} at ${e.org}). Return an empty summary, only that one entry in experience, and an empty projects list.`;
    }
    case 'project': {
      if (!resume.projects.some(x => x.id === scope.id)) throw new BadRequest('That project no longer exists.', 'gone');
      return `Rewrite only the bullets of the project with id "${scope.id}". Return an empty summary, an empty experience list, and only that project.`;
    }
  }
}

/* ── Guarded rewrite ─────────────────────────────────────────────────────── */

function clean(value: unknown): string {
  return typeof value === 'string' ? scrub(value.replace(/^\s*[-•*]\s*/, '').replace(/\.\s*$/, '').trim()) : '';
}

function normalise(raw: RawRewrite, resume: AIResumeInput, scope: PolishScope) {
  const expIds = new Set(resume.experience.map(e => e.id));
  const projIds = new Set(resume.projects.map(p => p.id));
  const wantSummary = scope.kind === 'all' || scope.kind === 'summary';
  const wantExp = (id: string) => scope.kind === 'all' || (scope.kind === 'experience' && scope.id === id);
  const wantProj = (id: string) => scope.kind === 'all' || (scope.kind === 'project' && scope.id === id);

  const summaryRaw = typeof raw.summary === 'string' ? scrub(raw.summary.trim()) : '';
  return {
    summary: wantSummary && summaryRaw ? summaryRaw : undefined,
    experience: arr(raw.experience)
      .filter(e => typeof e?.id === 'string' && expIds.has(e.id) && wantExp(e.id))
      .map(e => ({ id: e.id as string, bullets: arr(e.bullets).map(clean).filter(Boolean).slice(0, 12) })),
    projects: arr(raw.projects)
      .filter(p => typeof p?.id === 'string' && projIds.has(p.id) && wantProj(p.id))
      .map(p => ({ id: p.id as string, bullets: arr(p.bullets).map(clean).filter(Boolean).slice(0, 8) })),
    missingKeywords: arr(raw.missingKeywords).filter((k): k is string => typeof k === 'string').map(k => k.trim()).filter(Boolean).slice(0, 15),
  };
}

type Normalised = ReturnType<typeof normalise>;

function audit(result: Normalised, sourceNumbers: Set<string>) {
  const report: { key: string; where: string; issues: TextIssues }[] = [];
  if (result.summary) report.push({ key: 'summary', where: 'Summary', issues: checkGenerated(result.summary, sourceNumbers) });
  for (const e of result.experience) report.push({ key: `experience:${e.id}`, where: `Experience entry ${e.id}`, issues: checkGenerated(e.bullets.join('\n'), sourceNumbers) });
  for (const p of result.projects) report.push({ key: `project:${p.id}`, where: `Project ${p.id}`, issues: checkGenerated(p.bullets.join('\n'), sourceNumbers) });
  return report.filter(r => hasIssues(r.issues));
}

function toFlags(report: ReturnType<typeof audit>): FlagMap {
  const flags: FlagMap = {};
  for (const { key, issues } of report) {
    const list: string[] = [];
    if (issues.invented.length) list.push(`Contains ${issues.invented.map(n => `"${n}"`).join(', ')}, which you didn't provide. Keep it only if it's true.`);
    if (issues.slop.length) list.push(`Still uses ${issues.slop.map(s => `"${s}"`).join(', ')}.`);
    flags[key] = list;
  }
  return flags;
}

async function guardedRewrite(resume: AIResumeInput, scope: PolishScope, task: string, extra = ''): Promise<RewriteResult> {
  const sourceNumbers = numbersIn(JSON.stringify(resume));
  const prompt = [
    task,
    scopeInstruction(scope, resume),
    extra,
    'Candidate input (JSON):',
    JSON.stringify(resume),
  ].filter(Boolean).join('\n\n');

  const convo = await generateJSON<RawRewrite>({
    system: `You edit resumes.\n\n${VOICE}\n\n${RESUME_RULES}\n\n${languageRule(resume.language)}`,
    prompt,
    schema: REWRITE_SCHEMA,
    temperature: 0.4,
  });

  let result = normalise(convo.value, resume, scope);
  let report = audit(result, sourceNumbers);

  if (report.length) {
    const revised = await convo.revise(
      `Your answer broke the rules:\n${describeIssues(report)}\n\nReturn the full corrected JSON in the same shape. Change only what is needed to fix these problems.`,
    );
    const next = normalise(revised, resume, scope);
    const nextReport = audit(next, sourceNumbers);
    if (nextReport.length <= report.length) {
      result = next;
      report = nextReport;
    }
  }

  // Structured issues let the client word the warnings in the user's language; flags are the English fallback.
  return { ...result, flags: toFlags(report), issues: Object.fromEntries(report.map(r => [r.key, r.issues])) };
}

export function polish(resume: AIResumeInput, scope: PolishScope) {
  return guardedRewrite(resume, scope, 'Edit this resume so it is clear, specific and easy to scan. Fix grammar and vague wording. Keep every fact.');
}

export async function tailor(resume: AIResumeInput, jobDescription: string): Promise<RewriteResult> {
  const result = await guardedRewrite(
    resume,
    { kind: 'all' },
    'Adapt this resume for the job description below.',
    [
      'How to adapt:',
      '- Put the bullets most relevant to this job first within each entry.',
      '- Where the candidate\'s experience genuinely matches a requirement, use the job\'s terminology (for example "PostgreSQL" if they wrote "Postgres").',
      '- Rewrite the summary so it speaks to this role, using only the candidate\'s facts.',
      '- Never claim a skill, tool or qualification from the job description that the candidate did not mention.',
      '- In missingKeywords, list up to 12 important requirements from the job that the resume does not show. Short noun phrases. These are shown to the candidate, not added to the resume.',
      '',
      'Job description:',
      '"""',
      jobDescription,
      '"""',
    ].join('\n'),
  );
  // These are shown as "the job also asks for…", so each must really come from the ad and really be absent from the resume.
  // The model sometimes pads the list with generic requirements the ad never mentions, or names a tool already in Skills.
  const have = JSON.stringify(resume).toLowerCase();
  const ad = jobDescription.toLowerCase();
  const inAd = (keyword: string) => {
    const words = keyword.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(w => w.length >= 3 || /[+#]/.test(w));
    // Match on a short stem so "documentation" in the ad covers "documenting" in the keyword.
    return words.length > 0 && words.every(w => ad.includes(w.length > 6 ? w.slice(0, 6) : w));
  };
  const missing = result.missingKeywords?.filter(k => inAd(k) && !have.includes(k.toLowerCase()));
  return { ...result, missingKeywords: missing };
}

/* ── Cover letter ────────────────────────────────────────────────────────── */

const TONES: Record<CoverLetterRequest['tone'], string> = {
  direct: 'Direct and confident. 230 to 300 words, 3 or 4 paragraphs.',
  warm: 'Warm and personable but still professional. 230 to 300 words, 3 or 4 paragraphs.',
  brief: 'Brief. 120 to 170 words, 2 or 3 paragraphs.',
};

export async function coverLetter(req: CoverLetterRequest): Promise<CoverLetterResult> {
  const sourceNumbers = numbersIn(JSON.stringify(req.resume) + '\n' + req.jobDescription);
  const prompt = [
    `Write the body of a cover letter for ${req.resume.profile.name || 'the candidate'}${req.company ? ` applying to ${req.company}` : ''}.`,
    `Tone: ${TONES[req.tone]}`,
    'Structure:',
    '- Open with a specific reason this role or company fits the candidate, tied to something in the job description. Never open with "I am writing to", "I am excited to apply" or similar.',
    '- Middle: one or two concrete examples from the resume that match the job\'s main requirements. Use the candidate\'s numbers only if they appear in the resume.',
    '- Close with one plain sentence about next steps. No "I look forward to hearing from you at your earliest convenience".',
    '- Do not include a greeting, date, address, or sign-off. Paragraphs separated by a blank line.',
    '- Do not claim skills or experience missing from the resume. If the job needs something the candidate lacks, do not mention it.',
    '',
    req.jobDescription ? `Job description:\n"""\n${req.jobDescription}\n"""` : 'No job description was provided. Write a general letter for the candidate\'s target title.',
    '',
    `Candidate resume (JSON):\n${JSON.stringify(req.resume)}`,
  ].join('\n');

  const convo = await generateJSON<{ body?: string }>({
    system: `You write cover letters in the candidate's own voice (first person).\n\n${VOICE}\n\n${languageRule(req.resume.language)}`,
    prompt,
    schema: { type: 'OBJECT', properties: { body: { type: 'STRING' } }, required: ['body'] },
    temperature: 0.6,
  });

  const tidy = (v: unknown) => (typeof v === 'string' ? v.split(/\n{2,}/).map(p => scrub(p.replace(/\s*\n\s*/g, ' '))).filter(Boolean).join('\n\n') : '');
  let body = tidy(convo.value.body);
  let issues = checkGenerated(body, sourceNumbers);
  if (hasIssues(issues)) {
    const revised = tidy((await convo.revise(`Fix these problems and return the full letter in the same JSON shape:\n${describeIssues([{ where: 'Letter', issues }])}`)).body);
    const nextIssues = checkGenerated(revised, sourceNumbers);
    if (revised && nextIssues.slop.length + nextIssues.invented.length <= issues.slop.length + issues.invented.length) {
      body = revised;
      issues = nextIssues;
    }
  }
  if (!body) throw new BadRequest('The AI could not write a letter from this resume. Add more detail and try again.', 'no_letter');

  return { body, flags: issueFlags(issues), issues };
}

/* ── LinkedIn ────────────────────────────────────────────────────────────── */

const isAngle = (part: unknown, angle: unknown): part is LinkedInPart =>
  (part === 'headline' || part === 'about') && LINKEDIN_ANGLES[part].some(a => a.id === angle);

export function parseLinkedIn(body: unknown): LinkedInRequest {
  const b = record(body, 'Request');
  const only = arr(b.only).slice(0, 6).map((o, i) => {
    const x = record(o, `Draft ${i + 1}`);
    if (!isAngle(x.part, x.angle)) throw new BadRequest('Unknown draft type.');
    return { part: x.part, angle: x.angle as LinkedInAngle };
  });
  return {
    resume: parseResume(b.resume),
    note: text(b.note, 'Note', 300),
    only: only.length ? only : undefined,
    avoid: strs(b.avoid, 'Earlier draft', 6, 2600),
  };
}

const ANGLE_RULES: Record<LinkedInAngle, string> = {
  role: 'Current or target title, then the two or three things they work on, separated by " · ".',
  skills: 'Title, then the main tools, methods or domains the resume names, separated by " · ". Only tools the resume names.',
  direction: 'Title, then the kind of work they want next. Take the direction only from the candidate\'s note or target title. If neither states one, describe the area they work in instead. Never invent goals.',
  story: '120 to 220 words in 2 or 3 short paragraphs separated by a blank line: what they do now, concrete work they have done, and what they want next.',
  concise: '50 to 90 words in a single paragraph.',
  highlights: 'One or two opening sentences, a blank line, then 3 to 5 lines that each start with "- " and state one concrete thing from the resume.',
};

const LINKEDIN_SCHEMA: Schema = {
  type: 'OBJECT',
  properties: {
    drafts: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { part: { type: 'STRING' }, angle: { type: 'STRING' }, text: { type: 'STRING' } },
        required: ['part', 'angle', 'text'],
      },
    },
  },
  required: ['drafts'],
};

type RawDrafts = { drafts?: { part?: string; angle?: string; text?: string }[] };
type Wanted = { part: LinkedInPart; angle: LinkedInAngle };

function tidyDraft(part: LinkedInPart, raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const t = raw.trim().replace(/^["“]([\s\S]*)["”]$/, '$1').trim();
  if (part === 'headline') return scrub(t.replace(/\s*\n+\s*/g, ' '));
  return t.split('\n').map(line => (line.trim() ? scrub(line) : '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function collect(raw: RawDrafts, wanted: Wanted[]) {
  const byKey = new Map<string, string>();
  for (const d of arr(raw.drafts)) {
    const key = `${d?.part}:${d?.angle}`;
    if (!isAngle(d?.part, d?.angle) || byKey.has(key)) continue;
    const text = tidyDraft(d.part as LinkedInPart, d.text);
    if (text) byKey.set(key, text);
  }
  return wanted.map(w => ({ ...w, text: byKey.get(`${w.part}:${w.angle}`) ?? '' }));
}

export async function linkedIn(req: LinkedInRequest): Promise<LinkedInResult> {
  const { resume, note = '', avoid = [] } = req;
  const wanted: Wanted[] = req.only ?? (['headline', 'about'] as const).flatMap(part => LINKEDIN_ANGLES[part].map(a => ({ part, angle: a.id })));
  // The note is the user's own input, so its facts are allowed. Earlier drafts are not a source.
  const sourceText = `${JSON.stringify(resume)}\n${note}`;
  const sourceNumbers = numbersIn(sourceText);

  const prompt = [
    `Write these LinkedIn profile drafts from the candidate's resume${note ? ' and note' : ''}. Each draft takes its own angle, so together they read as genuinely different options.`,
    'Headlines: one line, at most 200 characters, no personality adjectives, no hashtags, no emoji.',
    'About sections: first person, plain sentences, no closing slogan, no "let\'s connect" line, no hashtags, no emoji.',
    '',
    'Drafts to write (return each with its part and angle exactly as given):',
    ...wanted.map(w => `- part "${w.part}", angle "${w.angle}": ${ANGLE_RULES[w.angle]}`),
    '',
    'Facts: use only what the resume and the note state. Never add employers, job titles, skills, tools, certifications, results or numbers that are not there. If the resume is thin, write a shorter draft rather than filling gaps.',
    avoid.length ? `Write something clearly different from these earlier drafts:\n${avoid.map(a => `"""\n${a}\n"""`).join('\n')}` : '',
    note ? `Candidate's note, in their own words. It can set goals and focus; it does not add achievements:\n"""\n${note}\n"""` : '',
    `Resume (JSON):\n${JSON.stringify(resume)}`,
  ].filter(Boolean).join('\n');

  const convo = await generateJSON<RawDrafts>({
    system: `You write LinkedIn profile drafts in the candidate's own voice.\n\n${VOICE}\n\n${languageRule(req.resume.language)}`,
    prompt,
    schema: LINKEDIN_SCHEMA,
    temperature: avoid.length ? 0.8 : 0.6,
  });

  const audit = (d: { part: LinkedInPart; text: string }) => {
    const check = checkDraft(d.part, d.text, sourceText, sourceNumbers);
    return d.text ? check : { ...check, extra: [{ code: 'missing' as const }], score: check.score + 1 };
  };

  let drafts = collect(convo.value, wanted).map(d => ({ ...d, ...audit(d) }));
  const broken = drafts.filter(d => d.score > 0);
  if (broken.length) {
    const feedback = broken.map(d => {
      const where = `The ${d.part} with angle "${d.angle}"`;
      return [hasIssues(d.issues) ? describeIssues([{ where, issues: d.issues }]) : '', ...d.extra.map(e => `${where}: ${problemText(e)}`)].filter(Boolean).join('\n');
    });
    const revised = collect(
      await convo.revise(`Some drafts broke the rules:\n${feedback.join('\n')}\n\nReturn all the drafts again in the same JSON shape. Change only what is needed to fix these problems.`),
      wanted,
    );
    // Keep whichever version of each draft has fewer problems.
    drafts = drafts.map((d, i) => {
      const next = { ...revised[i], ...audit(revised[i]) };
      return next.text && next.score <= d.score ? next : d;
    });
  }

  const out: LinkedInDraft[] = drafts
    .filter(d => d.text)
    .map(d => ({ part: d.part, angle: d.angle, text: d.text, flags: d.flags }));
  if (!out.length) throw new BadRequest('The AI could not write a profile from this resume. Add more detail to your experience and try again.', 'no_profile');
  return { drafts: out };
}
