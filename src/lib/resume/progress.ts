import type { Translator } from '../i18n/core';
import { lines, list, TEMPLATES } from './model';
import type { Section } from './review';
import type { ResumeDoc } from './types';

/**
 * What a resume needs before it's worth sending, as a checklist. Not a score:
 * it only says which parts have content, so a first-time user knows what's left.
 */
export interface ProgressStep {
  id: 'contact' | 'title' | 'experience' | 'education' | 'skills' | 'summary' | 'projects' | 'more';
  label: string;
  /** Shown under the label: what counts as done. */
  hint: string;
  section: Section;
  /** Entry id or "field:<name>" to open and focus when the step is chosen. */
  target?: string;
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

const hasRole = (doc: ResumeDoc) => doc.experience.some(e => (e.role.trim() || e.org.trim()) && lines(e.bullets).length > 0);
const hasProject = (doc: ResumeDoc) => doc.projects.some(x => x.name.trim() && lines(x.bullets).length > 0);

export function resumeProgress(doc: ResumeDoc, t: Translator): Progress {
  const p = doc.profile;
  const job = hasRole(doc);
  const project = hasProject(doc);
  const firstJob = doc.experience.find(e => !(e.role.trim() && lines(e.bullets).length)) ?? doc.experience[0];
  const firstSchool = doc.education[0];
  const step = (id: ProgressStep['id'], section: Section, done: boolean, optional: boolean, target?: string): ProgressStep => ({
    id, label: t(`steps.${id}.label`), hint: t(`steps.${id}.hint`), section, target, done, optional,
  });
  const steps: ProgressStep[] = [
    step('contact', 'profile', !!(p.name.trim() && p.email.trim()), false, p.name.trim() ? 'field:email' : 'field:name'),
    step('title', 'profile', !!p.title.trim(), false, 'field:title'),
    step('experience', job || !project ? 'experience' : 'projects', job || project, false, firstJob?.id),
    step('education', 'education', doc.education.some(e => e.degree.trim() || e.school.trim()), false, firstSchool?.id),
    step('skills', 'skills', !!doc.skills.trim(), false, 'field:skills'),
    step('summary', 'profile', !!p.summary.trim(), true, 'field:summary'),
    step('projects', 'projects', project, true),
    step('more', 'more', !!(doc.certifications.trim() || doc.languages.trim() || doc.interests.trim()), true, 'field:certifications'),
  ];
  const essentials = steps.filter(s => !s.optional);

  return {
    steps,
    done: essentials.filter(s => s.done).length,
    total: essentials.length,
    next: essentials.find(s => !s.done),
  };
}

/* ── Per-section status ───────────────────────────────────────────────── */

/**
 * done: has what the section needs. partial: started but something required
 * is missing. todo: required and empty. optional: optional and empty.
 */
export type SectionState = 'done' | 'partial' | 'todo' | 'optional';

export interface SectionProgress {
  section: Section;
  state: SectionState;
  /** One line on what's there or what's missing. */
  detail: string;
  /** Where "Edit" should land: an entry id or "field:<name>". */
  target?: string;
}

export function sectionProgress(doc: ResumeDoc, t: Translator): SectionProgress[] {
  const p = doc.profile;

  // Profile
  const missing = [!p.name.trim() && t('sectionDetail.name'), !p.email.trim() && t('sectionDetail.email'), !p.title.trim() && t('sectionDetail.title')].filter(Boolean) as string[];
  const contacts = [p.email, p.phone, p.location, p.linkedin, p.website].filter(s => s.trim()).length;
  const anyProfile = !!(p.name.trim() || p.title.trim() || contacts);
  const profileTarget = !p.name.trim() ? 'field:name' : !p.email.trim() ? 'field:email' : !p.title.trim() ? 'field:title' : undefined;
  const contactsText = t.n('sectionDetail.contacts', contacts);

  // Experience
  const roles = doc.experience.filter(e => e.role.trim() || e.org.trim());
  const bullets = roles.flatMap(e => lines(e.bullets));
  const withNumbers = bullets.filter(b => /\d/.test(b)).length;
  const roleNoBullets = roles.find(e => !lines(e.bullets).length);
  const project = hasProject(doc);
  const expState: SectionState = hasRole(doc) ? 'done' : roles.length ? 'partial' : project ? 'optional' : 'todo';
  const expParts = [t.n('sectionDetail.roles', roles.length), t.n('sectionDetail.bullets', bullets.length)];
  if (bullets.length) expParts.push(t('sectionDetail.figures', { n: withNumbers }));

  // Education
  const schools = doc.education.filter(e => e.degree.trim() || e.school.trim());
  const halfSchool = schools.find(e => !e.degree.trim() || !e.school.trim());

  // Projects
  const projects = doc.projects.filter(x => x.name.trim() || x.bullets.trim());
  const projectNoText = projects.find(x => !x.name.trim() || !lines(x.bullets).length);

  // Skills
  const skills = list(doc.skills.replace(/^[^:\n]{1,32}:/gm, ''));

  // More
  const more = [
    doc.certifications.trim() && t('sectionDetail.certifications'),
    doc.languages.trim() && t('sectionDetail.languages'),
    doc.interests.trim() && t('sectionDetail.interests'),
  ].filter(Boolean) as string[];

  const tpl = TEMPLATES.find(x => x.id === doc.design.template);
  const tplName = t(`templates.${tpl?.id ?? 'standard'}.label`);
  const cap = (s: string) => s.replace(/^./, c => c.toUpperCase());

  return [
    {
      section: 'profile',
      state: !missing.length ? 'done' : anyProfile ? 'partial' : 'todo',
      detail: missing.length
        ? t('sectionDetail.missing', { items: t.join(missing) })
        : t(p.summary.trim() ? 'sectionDetail.withSummary' : 'sectionDetail.noSummary', { contacts: contactsText }),
      target: profileTarget,
    },
    {
      section: 'experience', state: expState,
      detail: expState === 'done' ? expParts.join(', ')
        : roleNoBullets ? t('sectionDetail.noBullets', { name: roleNoBullets.role.trim() || roleNoBullets.org.trim() })
        : project ? t('sectionDetail.byProjects')
        : t('sectionDetail.noRoles'),
      target: roleNoBullets?.id ?? doc.experience[0]?.id,
    },
    {
      section: 'education',
      state: !schools.length ? 'todo' : halfSchool ? 'partial' : 'done',
      detail: !schools.length ? t('sectionDetail.noSchool')
        : halfSchool ? t('sectionDetail.schoolMissing', { name: halfSchool.degree.trim() || halfSchool.school.trim(), what: t(halfSchool.degree.trim() ? 'find.eduNames.school' : 'find.eduNames.degree') })
        : t.n('sectionDetail.entries', schools.length),
      target: halfSchool?.id ?? doc.education[0]?.id,
    },
    {
      section: 'projects',
      state: !projects.length ? 'optional' : projectNoText ? 'partial' : 'done',
      detail: !projects.length ? t('sectionDetail.projectsOptional')
        : projectNoText ? t('sectionDetail.projectNeeds', { name: projectNoText.name.trim() || t('sectionDetail.aProject'), what: t(projectNoText.name.trim() ? 'sectionDetail.description' : 'sectionDetail.projectName') })
        : t.n('sectionDetail.projects', projects.length),
      target: projectNoText?.id ?? doc.projects[0]?.id,
    },
    {
      section: 'skills',
      state: skills.length ? 'done' : 'todo',
      detail: skills.length ? t.n('sectionDetail.skills', skills.length) : t('sectionDetail.noSkills'),
      target: 'field:skills',
    },
    {
      section: 'more',
      state: more.length ? 'done' : 'optional',
      detail: more.length ? cap(t.join(more)) : t('sectionDetail.moreOptional'),
      target: 'field:certifications',
    },
    {
      section: 'design', state: 'done',
      detail: t(tpl && !tpl.singleColumn ? 'sectionDetail.templateColumns' : 'sectionDetail.template', { name: tplName }),
    },
  ];
}
