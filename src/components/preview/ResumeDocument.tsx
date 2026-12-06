import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { resumeWords } from '@/lib/resume/headings';
import { displayUrl, hrefFor, lines, list, period, skillGroups } from '@/lib/resume/model';
import type { ResumeDoc, TemplateId } from '@/lib/resume/types';

type Block = 'summary' | 'experience' | 'projects' | 'education' | 'skills' | 'certifications' | 'languages' | 'interests';

const DEFAULT_ORDER: Block[] = ['summary', 'experience', 'projects', 'education', 'skills', 'certifications', 'languages', 'interests'];

/** First letter of the first and last word, for the Bold template's monogram. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const first = (w: string) => Array.from(w)[0] ?? '';
  return (first(words[0]) + (words.length > 1 ? first(words[words.length - 1]) : '')).toUpperCase();
}

/**
 * Section order per single-column template. Technical leads with skills; Graduate
 * leads with education and projects. The DOM follows this order, so print,
 * screen readers and text extraction all read the same sequence.
 */
const ORDER: Partial<Record<TemplateId, Block[]>> = {
  technical: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'languages', 'interests'],
  graduate: ['summary', 'education', 'projects', 'experience', 'skills', 'certifications', 'languages', 'interests'],
};

/**
 * Heading and link tags. Decorative renders (marketing pages, the sign-in
 * screen) use neutral tags so a sample resume never adds headings or links to
 * the host page's outline. Every heading class sets its own size and weight,
 * so the page looks identical either way.
 */
type Tags = { H1: 'h1' | 'div'; H2: 'h2' | 'div'; H3: 'h3' | 'div' };
const REAL: Tags = { H1: 'h1', H2: 'h2', H3: 'h3' };
const NEUTRAL: Tags = { H1: 'div', H2: 'div', H3: 'div' };

function SectionBlock({ title, children, tags = REAL, edit }: { title: string; children: ReactNode; tags?: Tags; edit?: string }) {
  const { H2 } = tags;
  return (
    <section className="cv-section" data-edit={edit}>
      <H2 className="cv-h">{title}</H2>
      <div>{children}</div>
    </section>
  );
}

function ContactTitle({ tags, children }: { tags: Tags; children: ReactNode }) {
  const { H2 } = tags;
  return <H2 className="cv-h">{children}</H2>;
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
 * `editable` marks each block with where it is edited ("section" or
 * "section:target", see Preview's click-to-edit); it adds attributes only.
 */
export function ResumeDocument({ doc, ghost = false, decorative = false, editable = false }: { doc: ResumeDoc; ghost?: boolean; decorative?: boolean; editable?: boolean }) {
  const { profile: p, design } = doc;
  const ed = (where: string) => (editable ? where : undefined);
  const tags = decorative ? NEUTRAL : REAL;
  const { H1, H3 } = tags;
  const link = (href: string, text: string) => (decorative ? <span>{text}</span> : <a href={href}>{text}</a>);
  const w = resumeWords(design.lang);
  const sidebar = design.template === 'sidebar';
  const split = design.template === 'split';
  // In Timeline's narrow date column, keep each date whole so a line can only break after the dash.
  const dates = (text: string) => (design.template === 'timeline'
    ? text.split(' – ').map(part => part.replace(/ /g, '\u00a0')).join('\u00a0– ')
    : text);

  const contact = [
    // Decorative pages split the address with a tag so it isn't a literal email in the HTML: Cloudflare's
    // email obfuscation would otherwise rewrite it to "[email protected]" and add a render-blocking script.
    p.email && (decorative
      ? <span>{p.email.split('@')[0]}<span>@</span>{p.email.split('@').slice(1).join('@')}</span>
      : link(`mailto:${p.email}`, p.email)),
    p.phone && <span>{p.phone}</span>,
    p.location && <span>{p.location}</span>,
    p.linkedin && link(hrefFor(p.linkedin), displayUrl(p.linkedin)),
    p.website && link(hrefFor(p.website), displayUrl(p.website)),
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
      <H1 className={`cv-name${!p.name && ghost ? ' cv-ghost' : ''}`}>{p.name || (ghost ? w.ghostName : '')}</H1>
      {(p.title || ghost) && <p className={`cv-title${!p.title ? ' cv-ghost' : ''}`}>{p.title || w.ghostTitle}</p>}
      {!sidebar && contact.length > 0 && (
        <ul className="cv-contact">{contact.map((c, i) => <li key={i}>{c}</li>)}</ul>
      )}
    </>
  );
  const mono = initials(p.name || (ghost ? w.ghostName : ''));
  // The Photo template sets the photo beside the name. On screen, an empty circle shows where it goes; it never prints.
  const header = design.template === 'bold' ? (
    <header className="cv-header" data-edit={ed('profile:field:name')}>
      {mono && <span className="cv-mono" aria-hidden="true">{mono}</span>}
      <div className="cv-header-text">{headerText}</div>
    </header>
  ) : design.template === 'photo' ? (
    <header className="cv-header" data-edit={ed('profile:field:name')}>
      {p.photo ? <img className="cv-photo" src={p.photo} alt="" /> : ghost ? <span className="cv-photo cv-photo-ghost" aria-hidden="true" /> : null}
      <div className="cv-header-text">{headerText}</div>
    </header>
  ) : (
    <header className="cv-header" data-edit={ed('profile:field:name')}>{headerText}</header>
  );

  const summary = p.summary.trim() && (
    <SectionBlock tags={tags} edit={ed('profile:field:summary')} title={sidebar ? w.profile : w.summary}>
      <p className="cv-summary">{p.summary.trim()}</p>
    </SectionBlock>
  );

  const experience = jobs.length > 0 && (
    <SectionBlock tags={tags} edit={ed('experience')} title={w.experience}>
      {jobs.map(e => (
        <div className="cv-entry" key={e.id} data-edit={ed(`experience:${e.id}`)}>
          <div className="cv-entry-head">
            <div>
              <H3 className="cv-entry-title">{e.role || e.org}</H3>
              {(e.role && e.org) || e.location ? (
                <p className="cv-entry-sub">{[e.role ? e.org : '', e.location].filter(Boolean).join(', ')}</p>
              ) : null}
            </div>
            {period(e.start, e.end) && <p className="cv-date">{dates(period(e.start, e.end))}</p>}
          </div>
          <Bullets text={e.bullets} />
        </div>
      ))}
    </SectionBlock>
  );

  const projectSection = projects.length > 0 && (
    <SectionBlock tags={tags} edit={ed('projects')} title={w.projects}>
      {projects.map(x => (
        <div className="cv-entry" key={x.id} data-edit={ed(`projects:${x.id}`)}>
          <div className="cv-entry-head">
            <H3 className="cv-entry-title">{x.name}</H3>
            {x.link && <p className="cv-date cv-link">{link(hrefFor(x.link), displayUrl(x.link))}</p>}
          </div>
          <Bullets text={x.bullets} />
        </div>
      ))}
    </SectionBlock>
  );

  const education = schools.length > 0 && (
    <SectionBlock tags={tags} edit={ed('education')} title={w.education}>
      {schools.map(e => (
        <div className="cv-entry" key={e.id} data-edit={ed(`education:${e.id}`)}>
          <div className="cv-entry-head">
            <div>
              <H3 className="cv-entry-title">{e.degree || e.school}</H3>
              {(e.degree && e.school) || e.location ? (
                <p className="cv-entry-sub">{[e.degree ? e.school : '', e.location].filter(Boolean).join(', ')}</p>
              ) : null}
            </div>
            {period(e.start, e.end) && <p className="cv-date">{dates(period(e.start, e.end))}</p>}
          </div>
          {lines(e.details).map((d, i) => <p className="cv-details" key={i}>{d}</p>)}
        </div>
      ))}
    </SectionBlock>
  );

  const skills = groups.length > 0 && (
    <SectionBlock tags={tags} edit={ed('skills:field:skills')} title={w.skills}>
      <div className="cv-skills">
        {groups.map((g, i) => (
          <p key={i}>
            {g.label && <span className="cv-skill-label">{g.label}{sidebar || split ? '' : ': '}</span>}
            <span>{g.items.join(', ')}</span>
          </p>
        ))}
      </div>
    </SectionBlock>
  );

  const certifications = certs.length > 0 && (
    <SectionBlock tags={tags} edit={ed('more:field:certifications')} title={w.certifications}>
      <ul className={sidebar || split ? 'cv-plain-list' : 'cv-bullets'}>{certs.map((c, i) => <li key={i}>{c}</li>)}</ul>
    </SectionBlock>
  );

  const langSection = languages.length > 0 && (
    <SectionBlock tags={tags} edit={ed('more:field:languages')} title={w.languages}>
      {sidebar || split
        ? <ul className="cv-plain-list">{languages.map((l, i) => <li key={i}>{l}</li>)}</ul>
        : <p className="cv-inline">{languages.join(', ')}</p>}
    </SectionBlock>
  );

  const interestSection = interests.length > 0 && (
    <SectionBlock tags={tags} edit={ed('more:field:interests')} title={w.interests}>
      <p className="cv-inline">{interests.join(', ')}</p>
    </SectionBlock>
  );

  const style = { '--cv-accent': design.accent } as CSSProperties;
  const className = `cv cv--${design.template}`;
  // lang drives Devanagari line height and font fallback (resume.css), hyphenation, and screen-reader pronunciation.
  const attrs = { className, lang: w.tag, 'data-font': design.font, 'data-size': design.size, style };

  if (split) {
    // Header across the page, then the main story on the left and reference details on the right.
    return (
      <article {...attrs}>
        {header}
        <div className="cv-body">
          <div className="cv-main">
            {summary}
            {experience}
            {projectSection}
          </div>
          <aside className="cv-aside">
            {skills}
            {education}
            {certifications}
            {langSection}
            {interestSection}
          </aside>
        </div>
      </article>
    );
  }

  if (sidebar) {
    return (
      <article {...attrs}>
        <aside className="cv-aside">
          {p.photo && <img className="cv-photo" src={p.photo} alt="" />}
          {contact.length > 0 && (
            <section className="cv-section" data-edit={ed('profile:field:email')}>
              <ContactTitle tags={tags}>{w.contact}</ContactTitle>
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
    <article {...attrs}>
      {header}
      {(ORDER[design.template] ?? DEFAULT_ORDER).map(key => <Fragment key={key}>{blocks[key]}</Fragment>)}
    </article>
  );
}
