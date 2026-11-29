import { AppError } from '../i18n/text';
import { displayUrl, lines, list, normalizeDoc, period, skillGroups } from '../resume/model';
import type { ResumeDoc } from '../resume/types';

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function fileBase(doc: ResumeDoc, suffix = 'Resume'): string {
  const name = doc.profile.name.trim() || doc.label.trim() || 'Resume';
  return `${name.replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '_')}_${suffix}`;
}

/* ── Plain text ─────────────────────────────────────────────────────────── */

export function toPlainText(doc: ResumeDoc): string {
  const p = doc.profile;
  const out: string[] = [];
  const section = (title: string, body: string[]) => {
    const content = body.filter(Boolean);
    if (content.length) out.push('', title.toUpperCase(), ...content);
  };

  out.push(p.name, p.title, [p.email, p.phone, p.location, displayUrl(p.linkedin), displayUrl(p.website)].filter(Boolean).join(' | '));
  section('Summary', [p.summary]);
  section('Experience', doc.experience.filter(e => e.role || e.org).flatMap(e => [
    '',
    [e.role, e.org].filter(Boolean).join(', ') + (period(e.start, e.end) ? ` (${period(e.start, e.end)})` : ''),
    ...lines(e.bullets).map(b => `- ${b}`),
  ]));
  section('Projects', doc.projects.filter(x => x.name).flatMap(x => ['', x.name + (x.link ? ` (${displayUrl(x.link)})` : ''), ...lines(x.bullets).map(b => `- ${b}`)]));
  section('Education', doc.education.filter(e => e.degree || e.school).flatMap(e => [
    [e.degree, e.school].filter(Boolean).join(', ') + (period(e.start, e.end) ? ` (${period(e.start, e.end)})` : ''),
    ...lines(e.details).map(d => `  ${d}`),
  ]));
  section('Skills', skillGroups(doc.skills).map(g => (g.label ? `${g.label}: ` : '') + g.items.join(', ')));
  section('Certifications', lines(doc.certifications).map(c => `- ${c}`));
  section('Languages', [list(doc.languages).join(', ')]);
  section('Interests', [list(doc.interests).join(', ')]);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/* ── Backup ─────────────────────────────────────────────────────────────── */

export interface Backup {
  app: 'nepastra-cv';
  version: 2;
  exportedAt: string;
  doc: ResumeDoc;
  coverLetter: string;
}

export function downloadBackup(doc: ResumeDoc, coverLetter: string) {
  const backup: Backup = { app: 'nepastra-cv', version: 2, exportedAt: new Date().toISOString(), doc, coverLetter };
  saveBlob(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), `${fileBase(doc, 'backup')}.json`);
}

/** Reads a v2 backup or a v1 backup from the old app. */
export async function readBackup(file: File): Promise<{ doc: ResumeDoc; coverLetter: string }> {
  if (file.size > 5 * 1024 * 1024) throw new AppError('toast.backup.size', 'File is too large to be a resume backup.');
  const data = JSON.parse(await file.text()) as Record<string, unknown>;
  if (data.app === 'nepastra-cv' && data.doc) {
    return { doc: normalizeDoc(data.doc), coverLetter: typeof data.coverLetter === 'string' ? data.coverLetter : '' };
  }
  if (data.version === 1 && data.form) {
    return { doc: normalizeDoc(data), coverLetter: typeof data.coverLetter === 'string' ? data.coverLetter : '' };
  }
  throw new AppError('toast.backup.invalid', 'This file is not a NepAstra CV backup.');
}
