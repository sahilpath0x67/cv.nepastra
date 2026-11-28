import { checkGenerated, issueCount, issueFlags, type TextIssues } from '../guard';
import { LINKEDIN_LIMITS, type LinkedInPart } from './contract';

/**
 * Checks for a LinkedIn draft, shared by the API route (to repair the model's
 * answer) and the Letters panel (to re-check as the user edits).
 */

/** Problems beyond the shared guard: LinkedIn's field limits and habits the prompt forbids. */
export function draftProblems(part: LinkedInPart, text: string): string[] {
  const out: string[] = [];
  if (text.length > LINKEDIN_LIMITS[part]) out.push(`It is ${text.length.toLocaleString('en')} characters; LinkedIn allows ${LINKEDIN_LIMITS[part].toLocaleString('en')}.`);
  if (/(?:^|\s)#[A-Za-z]/.test(text)) out.push('It contains hashtags.');
  if (/let['’]s connect|feel free to (?:reach out|connect)/i.test(text)) out.push('It ends with a "let\'s connect" line.');
  return out;
}

export interface DraftCheck {
  issues: TextIssues;
  extra: string[];
  /** Plain-language warnings for the user. */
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
  return { issues, extra, flags: [...issueFlags(issues), ...extra], score: issueCount(issues) + extra.length };
}
