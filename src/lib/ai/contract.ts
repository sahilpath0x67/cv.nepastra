import type { TextIssues } from '../guard';
import type { AIResumeInput } from '../resume/model';

/** Shapes shared by the API routes and the client. */

export type PolishScope = { kind: 'all' } | { kind: 'summary' } | { kind: 'experience'; id: string } | { kind: 'project'; id: string };

export interface PolishRequest {
  resume: AIResumeInput;
  scope: PolishScope;
}

export interface TailorRequest {
  resume: AIResumeInput;
  jobDescription: string;
}

/** Keys: "summary", "experience:<id>", "project:<id>". */
export type FlagMap = Record<string, string[]>;

export interface RewriteResult {
  summary?: string;
  experience: { id: string; bullets: string[] }[];
  projects: { id: string; bullets: string[] }[];
  flags: FlagMap;
  /** Only from tailoring: job requirements the resume does not show. */
  missingKeywords?: string[];
  /** The same problems as `flags`, structured, keyed like `flags`. */
  issues?: Record<string, TextIssues>;
}

export type LetterTone = 'direct' | 'warm' | 'brief';

export interface CoverLetterRequest {
  resume: AIResumeInput;
  jobDescription: string;
  company: string;
  recipient: string;
  tone: LetterTone;
}

export interface CoverLetterResult {
  body: string;
  flags: string[];
  issues?: TextIssues;
}

/* ── LinkedIn drafts ─────────────────────────────────────────────────────── */

export type LinkedInPart = 'headline' | 'about';
export type HeadlineAngle = 'role' | 'skills' | 'direction';
export type AboutAngle = 'story' | 'concise' | 'highlights';
export type LinkedInAngle = HeadlineAngle | AboutAngle;

/**
 * Each draft takes a different angle, so the user gets real alternatives, not three wordings of one sentence.
 * Labels and hints here are for the model's prompt; the interface shows translated ones (linkedin.angles.*).
 */
export const LINKEDIN_ANGLES: Record<LinkedInPart, { id: LinkedInAngle; label: string; hint: string }[]> = {
  headline: [
    { id: 'role', label: 'Role and focus', hint: 'Your title and the two or three things you work on.' },
    { id: 'skills', label: 'Skills first', hint: 'Your title and the main tools or domains in your resume.' },
    { id: 'direction', label: 'What you want next', hint: 'Your title and the work you are looking for. Add a note above to steer it.' },
  ],
  about: [
    { id: 'story', label: 'Short story', hint: 'What you do now, what you have done, what you want next.' },
    { id: 'concise', label: 'Concise', hint: 'One short paragraph.' },
    { id: 'highlights', label: 'Highlights', hint: 'A short intro, then a few concrete lines from your resume.' },
  ],
};

/** LinkedIn's own field limits. */
export const LINKEDIN_LIMITS: Record<LinkedInPart, number> = { headline: 220, about: 2600 };

export interface LinkedInRequest {
  resume: AIResumeInput;
  /** The user's own words, e.g. "Looking for remote backend roles". Treated as input, like the resume. */
  note?: string;
  /** Write only these drafts (to get another version of one). Omit for all of them. */
  only?: { part: LinkedInPart; angle: LinkedInAngle }[];
  /** Current drafts the new ones should not repeat. */
  avoid?: string[];
}

export interface LinkedInDraft {
  part: LinkedInPart;
  angle: LinkedInAngle;
  text: string;
  /** Problems the guard still found after one repair attempt. */
  flags: string[];
}

export interface LinkedInResult {
  drafts: LinkedInDraft[];
}
