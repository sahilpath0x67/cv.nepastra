import { lines } from './model';
import type { Section } from './review';
import type { ResumeDoc } from './types';

/**
 * What a resume needs before it's worth sending, as a checklist. Not a score:
 * it only says which parts have content, so a first-time user knows what's left.
 */
export interface ProgressStep {
  id: string;
  label: string;
  /** Shown under the label: what counts as done. */
  hint: string;
  section: Section;
  done: boolean;
  optional: boolean;
}

export interface Progress {
  steps: ProgressStep[];
  done: number;
  total: number;
  /** First essential step still missing, if any. */
  next?: ProgressStep;
}

export function resumeProgress(doc: ResumeDoc): Progress {
  const p = doc.profile;
  const job = doc.experience.some(e => (e.role.trim() || e.org.trim()) && lines(e.bullets).length > 0);
  const project = doc.projects.some(x => x.name.trim() && lines(x.bullets).length > 0);
  const steps: ProgressStep[] = [
    { id: 'contact', label: 'Name and email', hint: 'So a recruiter knows who you are and can reply.', section: 'profile', done: !!(p.name.trim() && p.email.trim()), optional: false },
    { id: 'title', label: 'Target job title', hint: 'The role you are applying for.', section: 'profile', done: !!p.title.trim(), optional: false },
    { id: 'experience', label: 'Experience or a project', hint: 'At least one entry with a title and a few lines about what you did.', section: job || !project ? 'experience' : 'projects', done: job || project, optional: false },
    { id: 'education', label: 'Education', hint: 'At least one qualification or school.', section: 'education', done: doc.education.some(e => e.degree.trim() || e.school.trim()), optional: false },
    { id: 'skills', label: 'Skills', hint: 'Tools, languages and methods a job ad would name.', section: 'skills', done: !!doc.skills.trim(), optional: false },
    { id: 'summary', label: 'Summary', hint: 'Two or three sentences about what you do.', section: 'profile', done: !!p.summary.trim(), optional: true },
    { id: 'projects', label: 'Projects', hint: 'Useful for students and career changers.', section: 'projects', done: project, optional: true },
    { id: 'more', label: 'Certifications, languages or interests', hint: 'In the More section. Each prints only when it has content.', section: 'more', done: !!(doc.certifications.trim() || doc.languages.trim() || doc.interests.trim()), optional: true },
  ];
  const essentials = steps.filter(s => !s.optional);

  return {
    steps,
    done: essentials.filter(s => s.done).length,
    total: essentials.length,
    next: essentials.find(s => !s.done),
  };
}
