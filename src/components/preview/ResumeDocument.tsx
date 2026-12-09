import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { resumeWords } from '@/lib/resume/headings';
import { displayUrl, hrefFor, lines, list, period, skillGroups } from '@/lib/resume/model';
import type { ResumeDoc, TemplateId } from '@/lib/resume/types';

type Block = 'summary' | 'experience' | 'projects' | 'education' | 'skills' | 'certifications' | 'languages' | 'interests';
type ContactKind = 'email' | 'phone' | 'location' | 'linkedin' | 'website';

const DEFAULT_ORDER: Block[] = ['summary', 'experience', 'projects', 'education', 'skills', 'certifications', 'languages', 'interests'];

/** First letter of the first and last word, for Spotlight's monogram when there's no photo. */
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

/** Templates with a side column for contact and reference details. */
const SIDE_COLUMN: TemplateId[] = ['sidebar', 'spotlight'];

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
  const tpl = design.template;
  const side = SIDE_COLUMN.includes(tpl);
  const split = tpl === 'split';
  /** Lists in a narrow column read better one item per line. */
  const narrowLists = side || split;

  const contact: { k: ContactKind; node: ReactNode }[] = [];
  // Decorative pages split the address with a tag so it isn't a literal email in the HTML: Cloudflare's
  // email obfuscation would otherwise rewrite it to "[email protected]" and add a render-blocking script.
  if (p.email) {
    contact.push({
      k: 'email',
      node: decorative
        ? <span>{p.email.split('@')[0]}<span>@</span>{p.email.split('@').slice(1).join('@')}</span>
        : link(`mailto:${p.email}`, p.email),
    });
  }
  if (p.phone) contact.push({ k: 'phone', node: <span>{p.phone}</span> });
  if (p.location) contact.push({ k: 'location', node: <span>{p.location}</span> });
  if (p.linkedin) contact.push({ k: 'linkedin', node: link(hrefFor(p.linkedin), displayUrl(p.linkedin)) });
  if (p.website) contact.push({ k: 'website', node: link(hrefFor(p.website), displayUrl(p.website)) });
  const contactList = contact.length > 0 && (
    <ul className="cv-contact">{contact.map(c => <li key={c.k} data-k={c.k}>{c.node}</li>)}</ul>
  );

  const jobs = doc.experience.filter(e => e.role || e.org || e.bullets.trim());
  const schools = doc.education.filter(e => e.degree || e.school);
  const projects = doc.projects.filter(x => x.name || x.bullets.trim());
  const groups = skillGroups(doc.skills);
  const certs = lines(doc.certifications);
  const languages = list(doc.languages);
  const interests = list(doc.interests);

  const header = (
    <header className="cv-header" data-edit={ed('profile:field:name')}>
      {/* The Photo template sets the photo beside the name. On screen, an empty circle shows where it goes; it never prints. */}
      {tpl === 'photo' && (p.photo ? <img className="cv-photo" src={p.photo} alt="" /> : ghost ? <span className="cv-photo cv-photo-ghost" aria-hidden="true" /> : null)}
      <div className="cv-header-text">
        <H1 className={`cv-name${!p.name && ghost ? ' cv-ghost' : ''}`}>{p.name || (ghost ? w.ghostName : '')}</H1>
        {(p.title || ghost) && <p className={`cv-title${!p.title ? ' cv-ghost' : ''}`}>{p.title || w.ghostTitle}</p>}
        {!side && contactList}
      </div>
    </header>
  );

  const summary = p.summary.trim() && (
    <SectionBlock tags={tags} edit={ed('profile:field:summary')} title={side ? w.profile : w.summary}>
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
            {period(e.start, e.end) && <p className="cv-date">{period(e.start, e.end)}</p>}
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
            {period(e.start, e.end) && <p className="cv-date">{period(e.start, e.end)}</p>}
          </div>
          {lines(e.details).map((d, i) => <p className="cv-details" key={i}>{d}</p>)}
        </div>
      ))}
    </SectionBlock>
  );

  // Each skill is its own element so templates can set them as pills. The comma stays in the
  // text (inside the item, hidden by pill templates), so copied and extracted text still reads "a, b, c".
  const skills = groups.length > 0 && (
    <SectionBlock tags={tags} edit={ed('skills:field:skills')} title={w.skills}>
      <div className="cv-skills">
        {groups.map((g, i) => (
          <p className="cv-skill-row" key={i}>
            {g.label && <><span className="cv-skill-label">{g.label}<span className="cv-colon">:</span></span>{' '}</>}
            <span className="cv-skill-items">
              {g.items.map((s, j) => (
                <Fragment key={j}>
                  <span className="cv-skill">{s}{j < g.items.length - 1 && <span className="cv-sep">,</span>}</span>
                  {j < g.items.length - 1 && ' '}
                </Fragment>
              ))}
            </span>
          </p>
        ))}
      </div>
    </SectionBlock>
  );

  const certifications = certs.length > 0 && (
    <SectionBlock tags={tags} edit={ed('more:field:certifications')} title={w.certifications}>
      <ul className={narrowLists ? 'cv-plain-list' : 'cv-bullets'}>{certs.map((c, i) => <li key={i}>{c}</li>)}</ul>
    </SectionBlock>
  );

  const langSection = languages.length > 0 && (
    <SectionBlock tags={tags} edit={ed('more:field:languages')} title={w.languages}>
      {narrowLists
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
  const className = `cv cv--${tpl}`;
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

  if (side) {
    // Spotlight always has a portrait spot: the photo, or initials when there's none.
    const mono = tpl === 'spotlight' && !p.photo ? initials(p.name || (ghost ? w.ghostName : '')) : '';
    return (
      <article {...attrs}>
        <aside className="cv-aside">
          {p.photo ? <img className="cv-photo" src={p.photo} alt="" /> : mono ? <span className="cv-mono" aria-hidden="true">{mono}</span> : null}
          {contactList && (
            <section className="cv-section cv-section-contact" data-edit={ed('profile:field:email')}>
              <tags.H2 className="cv-h">{w.contact}</tags.H2>
              {contactList}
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
      {(ORDER[tpl] ?? DEFAULT_ORDER).map(key => <Fragment key={key}>{blocks[key]}</Fragment>)}
    </article>
  );
}
