import type { Translator } from '../i18n/core';
import { issueTexts } from '../i18n/text';
import { lines } from '../resume/model';
import type { ResumeDoc } from '../resume/types';
import type { RewriteResult } from './contract';

/** One reviewable AI change. Nothing is written to the resume until the user accepts it. */
export interface Change {
  key: string;
  label: string;
  before: string[];
  after: string[];
  flags: string[];
  /** Flagged for invented facts: off by default. */
  risky: boolean;
  apply: (doc: ResumeDoc) => ResumeDoc;
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x.trim() === b[i].trim());

export function buildChanges(doc: ResumeDoc, result: RewriteResult, t: Translator): Change[] {
  const changes: Change[] = [];
  // Prefer structured issues (worded in the user's language); older servers send English flags only.
  const flagsFor = (key: string) => {
    const issues = result.issues?.[key];
    return issues ? issueTexts(t, issues) : result.flags[key] ?? [];
  };
  // A change is risky when it adds a number or name the user never gave.
  const riskyFor = (key: string, flags: string[]) => {
    const issues = result.issues?.[key];
    return issues ? issues.invented.length > 0 || (issues.names?.length ?? 0) > 0 : flags.some(f => f.includes("didn't provide"));
  };

  if (result.summary !== undefined && result.summary.trim() && result.summary.trim() !== doc.profile.summary.trim()) {
    const summary = result.summary.trim();
    const flags = flagsFor('summary');
    changes.push({
      key: 'summary',
      label: t(doc.profile.summary.trim() ? 'proposal.summary' : 'proposal.summaryNew'),
      before: doc.profile.summary.trim() ? [doc.profile.summary.trim()] : [],
      after: [summary],
      flags,
      risky: riskyFor('summary', flags),
      apply: d => ({ ...d, profile: { ...d.profile, summary } }),
    });
  }

  for (const item of result.experience) {
    const entry = doc.experience.find(e => e.id === item.id);
    if (!entry || !item.bullets.length) continue;
    const before = lines(entry.bullets);
    if (same(before, item.bullets)) continue;
    const key = `experience:${item.id}`;
    const flags = flagsFor(key);
    const text = item.bullets.join('\n');
    changes.push({
      key,
      label: entry.role && entry.org ? t('proposal.roleAt', { role: entry.role, org: entry.org }) : entry.role || entry.org || t('proposal.position'),
      before,
      after: item.bullets,
      flags,
      risky: riskyFor(key, flags),
      apply: d => ({ ...d, experience: d.experience.map(e => (e.id === item.id ? { ...e, bullets: text } : e)) }),
    });
  }

  for (const item of result.projects) {
    const entry = doc.projects.find(p => p.id === item.id);
    if (!entry || !item.bullets.length) continue;
    const before = lines(entry.bullets);
    if (same(before, item.bullets)) continue;
    const key = `project:${item.id}`;
    const flags = flagsFor(key);
    const text = item.bullets.join('\n');
    changes.push({
      key,
      label: entry.name || t('proposal.project'),
      before,
      after: item.bullets,
      flags,
      risky: riskyFor(key, flags),
      apply: d => ({ ...d, projects: d.projects.map(p => (p.id === item.id ? { ...p, bullets: text } : p)) }),
    });
  }

  return changes;
}
