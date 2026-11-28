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

export function buildChanges(doc: ResumeDoc, result: RewriteResult): Change[] {
  const changes: Change[] = [];
  const flagsFor = (key: string) => result.flags[key] ?? [];
  const risky = (flags: string[]) => flags.some(f => f.includes("didn't provide"));

  if (result.summary !== undefined && result.summary.trim() && result.summary.trim() !== doc.profile.summary.trim()) {
    const summary = result.summary.trim();
    const flags = flagsFor('summary');
    changes.push({
      key: 'summary',
      label: doc.profile.summary.trim() ? 'Summary' : 'Summary (new)',
      before: doc.profile.summary.trim() ? [doc.profile.summary.trim()] : [],
      after: [summary],
      flags,
      risky: risky(flags),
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
      label: [entry.role, entry.org].filter(Boolean).join(' at ') || 'Position',
      before,
      after: item.bullets,
      flags,
      risky: risky(flags),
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
      label: entry.name || 'Project',
      before,
      after: item.bullets,
      flags,
      risky: risky(flags),
      apply: d => ({ ...d, projects: d.projects.map(p => (p.id === item.id ? { ...p, bullets: text } : p)) }),
    });
  }

  return changes;
}
