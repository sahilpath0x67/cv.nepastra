import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { displayUrl, hrefFor, lines, list, period, skillGroups } from '@/lib/resume/model';
import type { ResumeDoc, TemplateId } from '@/lib/resume/types';

type Block = 'summary' | 'experience' | 'projects' | 'education' | 'skills' | 'certifications' | 'languages' | 'interests';

const DEFAULT_ORDER: Block[] = ['summary', 'experience', 'projects', 'education', 'skills', 'certifications', 'languages', 'interests'];

/**
 * Section order per single-column template. Technical leads with skills; Graduate
 * leads with education and projects. The DOM follows this order, so print,
 * screen readers and text extraction all read the same sequence.
 */
const ORDER: Partial<Record<TemplateId, Block[]>> = {
  technical: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'languages', 'interests'],
  graduate: ['summary', 'education', 'projects', 'experience', 'skills', 'certifications', 'languages', 'interests'],
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cv-section">
      <h2 className="cv-h">{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function Bullets({ text }: { text: string }) {
  const items = lines(text);
  if (!items.length) return null;
  return (
    <ul className="cv-bullets">
      {items.map((b, i) => <li key={i}>{b}</li>)}
    </ul>
  );
}

/**
 * The printable resume. Pure: same output on screen, in print and in
 * template thumbnails. `ghost` fills blank name/title with placeholders.
 */
export function ResumeDocument({ doc, ghost = false }: { doc: ResumeDoc; ghost?: boolean }) {
  const { profile: p, design } = doc;
  const sidebar = design.template === 'sidebar';
  // In Timeline's narrow date column, keep each date whole so a line can only break after the dash.
  const dates = (text: string) => (design.template === 'timeline'
    ? text.split(' – ').map(part => part.replace(/ /g, '\u00a0')).join('\u00a0– ')
    : text);

  const contact = [
    p.email && <a href={`mailto:${p.email}`}>{p.email}</a>,
    p.phone && <span>{p.phone}</span>,
    p.location && <span>{p.location}</span>,
    p.linkedin && <a href={hrefFor(p.linkedin)}>{displayUrl(p.linkedin)}</a>,
    p.website && <a href={hrefFor(p.website)}>{displayUrl(p.website)}</a>,
  ].filter(Boolean);

  const jobs = doc.experience.filter(e => e.role || e.org || e.bullets.trim());
  const schools = doc.education.filter(e => e.degree || e.school);
  const projects = doc.projects.filter(x => x.name || x.bullets.trim());
  const groups = skillGroups(doc.skills);
  const certs = lines(doc.certifications);
  const languages = list(doc.languages);
  const interests = list(doc.interests);

  const headerText = (
    <>
      <h1 className={`cv-name${!p.name && ghost ? ' cv-ghost' : ''}`}>{p.name || (ghost ? 'Your Name' : '')}</h1>
      {(p.title || ghost) && <p className={`cv-title${!p.title ? ' cv-ghost' : ''}`}>{p.title || 'Target job title'}</p>}
      {!sidebar && contact.length > 0 && (
        <ul className="cv-contact">{contact.map((c, i) => <li key={i}>{c}</li>)}</ul>
      )}
    </>
  );
  // The Photo template sets the photo beside the name. On screen, an empty circle shows where it goes; it never prints.
  const header = design.template === 'photo' ? (
    <header className="cv-header">
      {p.photo ? <img className="cv-photo" src={p.photo} alt="" /> : ghost ? <span className="cv-photo cv-photo-ghost" aria-hidden="true" /> : null}
      <div className="cv-header-text">{headerText}</div>
    </header>
  ) : (
    <header className="cv-header">{headerText}</header>
  );

  const summary = p.summary.trim() && (
    <Section title={sidebar ? 'Profile' : 'Summary'}>
      <p className="cv-summary">{p.summary.trim()}</p>
    </Section>
  );

  const experience = jobs.length > 0 && (
    <Section title="Experience">
      {jobs.map(e => (
        <div className="cv-entry" key={e.id}>
          <div className="cv-entry-head">
            <div>
              <h3 className="cv-entry-title">{e.role || e.org}</h3>
              {(e.role && e.org) || e.location ? (
                <p className="cv-entry-sub">{[e.role ? e.org : '', e.location].filter(Boolean).join(', ')}</p>
              ) : null}
            </div>
            {period(e.start, e.end) && <p className="cv-date">{dates(period(e.start, e.end))}</p>}
          </div>
          <Bullets text={e.bullets} />
        </div>
      ))}
    </Section>
  );

  const projectSection = projects.length > 0 && (
    <Section title="Projects">
      {projects.map(x => (
        <div className="cv-entry" key={x.id}>
          <div className="cv-entry-head">
            <h3 className="cv-entry-title">{x.name}</h3>
            {x.link && <p className="cv-date cv-link"><a href={hrefFor(x.link)}>{displayUrl(x.link)}</a></p>}
          </div>
          <Bullets text={x.bullets} />
        </div>
      ))}
    </Section>
  );

  const education = schools.length > 0 && (
    <Section title="Education">
      {schools.map(e => (
        <div className="cv-entry" key={e.id}>
          <div className="cv-entry-head">
            <div>
              <h3 className="cv-entry-title">{e.degree || e.school}</h3>
              {(e.degree && e.school) || e.location ? (
                <p className="cv-entry-sub">{[e.degree ? e.school : '', e.location].filter(Boolean).join(', ')}</p>
              ) : null}
            </div>
            {period(e.start, e.end) && <p className="cv-date">{dates(period(e.start, e.end))}</p>}
          </div>
          {lines(e.details).map((d, i) => <p className="cv-details" key={i}>{d}</p>)}
        </div>
      ))}
    </Section>
  );

  const skills = groups.length > 0 && (
    <Section title="Skills">
      <div className="cv-skills">
        {groups.map((g, i) => (
          <p key={i}>
            {g.label && <span className="cv-skill-label">{g.label}{sidebar ? '' : ': '}</span>}
            <span>{g.items.join(', ')}</span>
          </p>
        ))}
      </div>
    </Section>
  );

  const certifications = certs.length > 0 && (
    <Section title="Certifications">
      <ul className={sidebar ? 'cv-plain-list' : 'cv-bullets'}>{certs.map((c, i) => <li key={i}>{c}</li>)}</ul>
    </Section>
  );

  const langSection = languages.length > 0 && (
    <Section title="Languages">
      {sidebar
        ? <ul className="cv-plain-list">{languages.map((l, i) => <li key={i}>{l}</li>)}</ul>
        : <p className="cv-inline">{languages.join(', ')}</p>}
    </Section>
  );

  const interestSection = interests.length > 0 && (
    <Section title="Interests">
      <p className="cv-inline">{interests.join(', ')}</p>
    </Section>
  );

  const style = { '--cv-accent': design.accent } as CSSProperties;
  const className = `cv cv--${design.template}`;

  if (sidebar) {
    return (
      <article className={className} data-font={design.font} data-size={design.size} style={style}>
        <aside className="cv-aside">
          {p.photo && <img className="cv-photo" src={p.photo} alt="" />}
          {contact.length > 0 && (
            <section className="cv-section">
              <h2 className="cv-h">Contact</h2>
              <ul className="cv-contact">{contact.map((c, i) => <li key={i}>{c}</li>)}</ul>
            </section>
          )}
          {skills}
          {langSection}
          {certifications}
          {interestSection}
        </aside>
        <div className="cv-main">
          {header}
          {summary}
          {experience}
          {projectSection}
          {education}
        </div>
      </article>
    );
  }

  const blocks: Record<Block, ReactNode> = {
    summary, experience, projects: projectSection, education, skills, certifications, languages: langSection, interests: interestSection,
  };
  return (
    <article className={className} data-font={design.font} data-size={design.size} style={style}>
      {header}
      {(ORDER[design.template] ?? DEFAULT_ORDER).map(key => <Fragment key={key}>{blocks[key]}</Fragment>)}
    </article>
  );
}
