import { RequestError } from '../ai/client';
import type { DraftProblem } from '../ai/linkedin';
import type { TextIssues } from '../guard';
import type { PluralKey, Translator, Vars } from './core';

/**
 * An error whose message is a translation key. Thrown by browser-side helpers
 * (photo upload, backup import, account limits) so the UI can show it in the
 * user's language. `message` stays English for logs.
 */
export class AppError extends Error {
  constructor(readonly key: string, english: string, readonly vars: Vars = {}) {
    super(english);
  }
}

const PLURAL_ERRORS = new Set(['rate_day', 'rate_minute']);

/** Any thrown error as a sentence in the interface language. */
export function errorText(t: Translator, err: unknown, fallbackKey = 'errors.server'): string {
  if (err instanceof AppError) return t.dyn(err.key, err.vars, err.message);
  if (err instanceof RequestError) {
    if (PLURAL_ERRORS.has(err.code) && typeof err.vars.n === 'number') return t.n(`errors.${err.code}` as PluralKey, err.vars.n);
    return t.dyn(`errors.${err.code}`, err.vars, err.message);
  }
  return (err as Error)?.message || t.dyn(fallbackKey);
}

const quote = (s: string) => `“${s}”`;

/** Warnings for text the AI wrote that still has problems, worded for the user. */
export function issueTexts(t: Translator, issues: TextIssues): string[] {
  const out: string[] = [];
  if (issues.invented.length) out.push(t('issues.invented', { items: t.join(issues.invented.map(quote)) }));
  if (issues.names?.length) out.push(t.n('issues.names', issues.names.length, { items: t.join(issues.names.map(quote)) }));
  if (issues.slop.length) out.push(t('issues.slop', { items: t.join(issues.slop.map(quote)) }));
  return out;
}

export function problemTexts(t: Translator, problems: DraftProblem[]): string[] {
  return problems.map(p => p.code === 'tooLong'
    ? t('linkedin.problems.tooLong', { n: p.length, max: p.limit })
    : t(`linkedin.problems.${p.code}`));
}
