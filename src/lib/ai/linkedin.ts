import { checkGenerated, issueCount, issueFlags, type TextIssues } from '../guard';
import { LINKEDIN_LIMITS, type LinkedInPart } from './contract';

/**
 * Checks for a LinkedIn draft, shared by the API route (to repair the model's
 * answer) and the Letters panel (to re-check as the user edits).
 */

export type DraftProblem =
  | { code: 'tooLong'; length: number; limit: number }
  | { code: 'hashtags' }
  | { code: 'connect' }
  | { code: 'missing' };

/** Problems beyond the shared guard: LinkedIn's field limits and habits the prompt forbids. */
export function draftProblems(part: LinkedInPart, text: string): DraftProblem[] {
  const out: DraftProblem[] = [];
  if (text.length > LINKEDIN_LIMITS[part]) out.push({ code: 'tooLong', length: text.length, limit: LINKEDIN_LIMITS[part] });
  if (/(?:^|\s)#[A-Za-z]/.test(text)) out.push({ code: 'hashtags' });
  if (/let['’]s connect|feel free to (?:reach out|connect)/i.test(text)) out.push({ code: 'connect' });
  return out;
}

/** English wording, for the model's repair prompt and the server's fallback flags. */
export function problemText(p: DraftProblem): string {
  if (p.code === 'tooLong') return `It is ${p.length.toLocaleString('en')} characters; LinkedIn allows ${p.limit.toLocaleString('en')}.`;
  if (p.code === 'hashtags') return 'It contains hashtags.';
  if (p.code === 'missing') return 'It is missing.';
  return `It ends with a "let's connect" line.`;
}

export interface DraftCheck {
  issues: TextIssues;
  extra: DraftProblem[];
  /** English warnings (server fallback). The interface words its own from `issues` and `extra`. */
  flags: string[];
  score: number;
}

/**
 * `source` is the resume plus the user's note: the only facts a draft may use.
 * With `aiText`, numbers and names are only flagged if the AI wrote them, so
 * facts the user typed into the draft themselves aren't nagged about.
 */
export function checkDraft(part: LinkedInPart, text: string, source: string, sourceNumbers: Set<string>, aiText?: string): DraftCheck {
  const raw = checkGenerated(text, sourceNumbers, source);
  const fromAI = (s: string) => aiText === undefined || aiText.includes(s);
  const issues: TextIssues = { ...raw, invented: raw.invented.filter(fromAI), names: (raw.names ?? []).filter(fromAI) };
  const extra = text.trim() ? draftProblems(part, text) : [];
  return { issues, extra, flags: [...issueFlags(issues), ...extra.map(problemText)], score: issueCount(issues) + extra.length };
}
