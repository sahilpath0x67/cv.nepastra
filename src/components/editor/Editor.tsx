'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PolishScope } from '@/lib/ai/contract';
import { readPhoto } from '@/lib/image';
import { ACCENTS, FONTS, SIZES, TEMPLATES, lines, period, sampleDoc } from '@/lib/resume/model';
import { resumeProgress, type Progress } from '@/lib/resume/progress';
import type { Section } from '@/lib/resume/review';
import type { EntryKind } from '@/lib/resume/types';
import type { Workspace } from '@/lib/resume/useWorkspace';
import { Thumbnail } from '../preview/Preview';
import { AreaField, TextField } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Overlay';
import { TabList, tabPanelProps } from '../ui/Tabs';

export const EDITOR_SECTIONS: { id: Section; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'more', label: 'More' },
  { id: 'design', label: 'Design' },
];

export interface EditorProps {
  ws: Workspace;
  section: Section;
  onSection: (s: Section) => void;
  /** Entry to open and scroll to (set by Review). */
  focus: { id: string; nonce: number } | null;
  counts: Partial<Record<Section, { n: number; level: 'danger' | 'warn' }>>;
  aiBusy: string | null;
  onAI: (scope: PolishScope) => void;
  onImport: () => void;
  /** Opens the Review panel (end of the section flow). */
  onOpenReview: () => void;
}

export function Editor({ ws, section, onSection, focus, counts, aiBusy, onAI, onImport, onOpenReview }: EditorProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const progress = resumeProgress(ws.doc);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [section]);

  /** Section change from a button inside the panel: move focus to the new heading so keyboard and screen-reader users land at the top. */
  const goTo = (s: Section) => {
    onSection(s);
    requestAnimationFrame(() => bodyRef.current?.querySelector<HTMLElement>('h2')?.focus());
  };

  return (
    <section className="editor" aria-label="Resume editor">
      <TabList
        idPrefix="editor"
        label="Resume sections"
        selected={section}
        onSelect={onSection}
        items={EDITOR_SECTIONS.map(s => {
          const c = counts[s.id];
          return {
            id: s.id,
            label: s.label,
            badge: c && c.n > 0
              ? <span className={`tab-count ${c.level}`}><span aria-hidden="true">{c.n}</span><span className="sr-only">, {c.n} {c.n === 1 ? 'issue' : 'issues'}</span></span>
              : null,
          };
        })}
      />

      <div className="editor-body" ref={bodyRef} {...tabPanelProps('editor', section)}>
        <ProgressCard progress={progress} onSection={goTo} onOpenReview={onOpenReview} />
        {section === 'profile' && <ProfileSection ws={ws} aiBusy={aiBusy} onAI={onAI} onImport={onImport} />}
        {section === 'experience' && <ExperienceSection ws={ws} focus={focus} aiBusy={aiBusy} onAI={onAI} />}
        {section === 'education' && <EducationSection ws={ws} focus={focus} />}
        {section === 'projects' && <ProjectsSection ws={ws} focus={focus} aiBusy={aiBusy} onAI={onAI} />}
        {section === 'skills' && <SkillsSection ws={ws} />}
        {section === 'more' && <MoreSection ws={ws} />}
        {section === 'design' && <DesignSection ws={ws} />}
        <SectionNav section={section} onSection={goTo} onOpenReview={onOpenReview} />
      </div>
    </section>
  );
}

/* ── Progress and section flow ────────────────────────────────────────────── */

function ProgressCard({ progress, onSection, onOpenReview }: { progress: Progress; onSection: (s: Section) => void; onOpenReview: () => void }) {
  // Collapsed: the next step is always shown, the full list is one click away.
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState('');
  const previous = useRef(progress.done);
  const { done, total, next } = progress;

  // Announce a finished step once, not on every keystroke.
  useEffect(() => {
    if (done > previous.current) setAnnounce(done === total ? `All ${total} essentials done.` : `${done} of ${total} essentials done.`);
    previous.current = done;
  }, [done, total]);

  return (
    <div className="progress-card">
      <div className="progress-head">
        <div className="progress-text">
          <p className="progress-title" id="progress-title">
            {done === total ? 'Essentials done' : 'Resume progress'}
            <span className="progress-count">{done} of {total} essentials</span>
          </p>
          <div
            className="meter progress-meter"
            role="progressbar"
            aria-labelledby="progress-title"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            aria-valuetext={`${done} of ${total} essentials done`}
          >
            <div style={{ width: `${Math.round((done / total) * 100)}%` }} />
          </div>
        </div>
        <button type="button" className="btn btn-sm btn-ghost" aria-expanded={open} aria-controls="progress-steps" onClick={() => setOpen(o => !o)}>
          {open ? 'Hide steps' : 'Show steps'}
          <Icon name="chevronDown" size={14} style={{ transform: open ? 'rotate(180deg)' : undefined }} />
        </button>
      </div>
      {!open && (next ? (
        <button type="button" className="progress-next" onClick={() => onSection(next.section)}>
          Next: {next.label}
          <Icon name="chevronRight" size={14} />
        </button>
      ) : (
        <button type="button" className="progress-next" onClick={onOpenReview}>
          Check the details in Review, then export
          <Icon name="chevronRight" size={14} />
        </button>
      ))}
      {open && (
        <ol id="progress-steps" className="progress-steps">
          {progress.steps.map(s => (
            <li key={s.id} data-done={s.done}>
              <span className="progress-icon" aria-hidden="true">{s.done ? <Icon name="check" size={12} /> : null}</span>
              <div style={{ minWidth: 0 }}>
                <button type="button" className="progress-step-link" onClick={() => onSection(s.section)}>
                  {s.label}
                  <span className="sr-only">{s.done ? ', done' : ', to do'}{s.optional ? ', optional' : ''}</span>
                </button>
                {s.optional && <span className="progress-optional" aria-hidden="true">Optional</span>}
                <p className="field-help">{s.hint}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="sr-only" role="status">{announce}</p>
    </div>
  );
}

function SectionNav({ section, onSection, onOpenReview }: { section: Section; onSection: (s: Section) => void; onOpenReview: () => void }) {
  const i = EDITOR_SECTIONS.findIndex(s => s.id === section);
  const prev = EDITOR_SECTIONS[i - 1];
  const next = EDITOR_SECTIONS[i + 1];
  return (
    <nav className="section-nav" aria-label="Section steps">
      {prev ? (
        <button type="button" className="btn btn-ghost" onClick={() => onSection(prev.id)}>
          <Icon name="chevronRight" size={14} style={{ transform: 'rotate(180deg)' }} />
          {prev.label}
        </button>
      ) : <span />}
      {next ? (
        <button type="button" className="btn" onClick={() => onSection(next.id)}>
          Next: {next.label}
          <Icon name="chevronRight" size={14} />
        </button>
      ) : (
        <button type="button" className="btn btn-primary" onClick={onOpenReview}>
          <Icon name="listCheck" size={16} />
          Check in Review
        </button>
      )}
    </nav>
  );
}

function Head({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="section-head">
      <div>
        <h2 className="section-title" tabIndex={-1}>{title}</h2>
        {sub && <p className="section-sub">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

function AIButton({ busy, disabled, onClick, children, title }: { busy: boolean; disabled?: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button type="button" className="btn btn-sm" onClick={onClick} disabled={busy || disabled} title={title}>
      {busy ? <span className="spinner" /> : <Icon name="pen" size={14} />}
      {children}
    </button>
  );
}

/* ── Profile ──────────────────────────────────────────────────────────────── */

function ProfileSection({ ws, aiBusy, onAI, onImport }: Pick<EditorProps, 'ws' | 'aiBusy' | 'onAI' | 'onImport'>) {
  const p = ws.doc.profile;
  const toast = useToast();
  const photoRef = useRef<HTMLInputElement>(null);
  const hasExperience = ws.doc.experience.some(e => lines(e.bullets).length);
  const sidebar = ws.doc.design.template === 'sidebar';

  const onPhoto = async (file?: File) => {
    if (!file) return;
    try {
      ws.setProfile('photo', await readPhoto(file));
      if (!sidebar) toast('Photo added. It shows on the Sidebar template; switch in Design.');
    } catch (e) {
      toast((e as Error).message, { tone: 'error' });
    }
  };

  return (
    <div className="stack">
      {ws.fresh && (
        <div className="notice">
          <Icon name="info" size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ flex: 1 }}>
            <p style={{ color: 'var(--text)', fontWeight: 500 }}>New here? Three steps:</p>
            <ol className="first-steps">
              <li>Fill in each section. The progress bar above shows what&rsquo;s left.</li>
              <li>Open <b>Review</b> to see anything worth fixing.</li>
              <li><b>Export</b> a PDF or Word file with the download button at the top.</li>
            </ol>
            <p style={{ marginTop: 6 }}>Everything saves in this browser as you type. Sign in to keep copies in your account.</p>
            <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm" onClick={() => ws.replace(sampleDoc())}>Load sample resume</button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={onImport}><Icon name="upload" size={14} />Import backup</button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => ws.setFresh(false)}>Got it</button>
            </div>
          </div>
        </div>
      )}

      <Head title="Profile" sub="How recruiters reach you. Only fill in what you want printed." />

      <TextField label="Full name" value={p.name} onChange={v => ws.setProfile('name', v)} placeholder="Aarati Shrestha" autoComplete="name" />
      <TextField label="Target job title" hint="What you're applying for" value={p.title} onChange={v => ws.setProfile('title', v)} placeholder="Backend Engineer" />
      <div className="grid-2">
        <TextField label="Email" type="email" inputMode="email" value={p.email} onChange={v => ws.setProfile('email', v)} placeholder="you@example.com" autoComplete="email" />
        <TextField label="Phone" type="tel" inputMode="tel" value={p.phone} onChange={v => ws.setProfile('phone', v)} placeholder="+977 98XX XXX XXX" autoComplete="tel" />
      </div>
      <TextField label="Location" hint="City, country" value={p.location} onChange={v => ws.setProfile('location', v)} placeholder="Kathmandu, Nepal" />
      <div className="grid-2">
        <TextField label="LinkedIn" inputMode="url" value={p.linkedin} onChange={v => ws.setProfile('linkedin', v)} placeholder="linkedin.com/in/you" />
        <TextField label="Website or GitHub" inputMode="url" value={p.website} onChange={v => ws.setProfile('website', v)} placeholder="github.com/you" />
      </div>

      <div className="field">
        <span className="field-label">
          <span>Photo</span>
          <span className="field-hint">{sidebar ? 'Shown on this template' : 'Only the Sidebar template shows it'}</span>
        </span>
        <div className="photo-box">
          <div className="photo-preview">{p.photo ? <img src={p.photo} alt="Your photo" /> : <Icon name="user" size={24} />}</div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <input ref={photoRef} type="file" accept="image/*" hidden onChange={e => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
            <button type="button" className="btn btn-sm" onClick={() => photoRef.current?.click()}><Icon name="image" size={14} />{p.photo ? 'Replace' : 'Upload'}</button>
            {p.photo && <button type="button" className="btn btn-sm btn-ghost" onClick={() => ws.setProfile('photo', '')}>Remove</button>}
          </div>
        </div>
        <p className="field-help">Many employers in the US, UK and Canada prefer no photo. Common in Nepal, India, Europe and the Gulf.</p>
      </div>

      <AreaField
        label="Summary"
        hint={`${p.summary.trim() ? p.summary.trim().split(/\s+/).length : 0} words`}
        value={p.summary}
        onChange={v => ws.setProfile('summary', v)}
        placeholder="Two or three sentences: what you do, where, and what you're known for."
        help="Optional. Keep it under 60 words. Skip it if you're early in your career."
      />
      <div className="ai-row">
        <span className="grow">{p.summary.trim() ? 'Tighten the summary using only facts from your resume.' : 'Draft a summary from your experience. Nothing gets invented.'}</span>
        <AIButton
          busy={aiBusy === 'summary'}
          disabled={!!aiBusy || (!p.summary.trim() && !hasExperience)}
          title={!p.summary.trim() && !hasExperience ? 'Add some experience first' : undefined}
          onClick={() => onAI({ kind: 'summary' })}
        >
          {p.summary.trim() ? 'Tighten' : 'Draft'}
        </AIButton>
      </div>
    </div>
  );
}

/* ── Entries (shared) ─────────────────────────────────────────────────────── */

function EntryCard({ id, title, meta, placeholder, open, onToggle, onUp, onDown, onRemove, flash, children }: {
  id: string; title: string; meta: string; placeholder: string; open: boolean; flash: boolean;
  onToggle: () => void; onUp?: () => void; onDown?: () => void; onRemove: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (flash) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [flash]);
  return (
    <div ref={ref} id={`entry-${id}`} className={`entry${flash ? ' flash' : ''}`} data-open={open}>
      <div className="entry-head" onClick={onToggle}>
        <Icon name="chevronRight" className="entry-chevron" />
        <div className="entry-head-text">
          <button
            type="button"
            className={`entry-name${title ? '' : ' placeholder'}`}
            style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', maxWidth: '100%', display: 'block' }}
            aria-expanded={open}
            onClick={e => { e.stopPropagation(); onToggle(); }}
          >
            {title || placeholder}
          </button>
          {meta && <p className="entry-meta">{meta}</p>}
        </div>
        <div className="row" style={{ gap: 2 }} onClick={e => e.stopPropagation()}>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onUp} disabled={!onUp} aria-label="Move up"><Icon name="arrowUp" size={14} /></button>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onDown} disabled={!onDown} aria-label="Move down"><Icon name="arrowDown" size={14} /></button>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onRemove} aria-label="Delete entry"><Icon name="trash" size={14} /></button>
        </div>
      </div>
      {open && <div className="entry-body">{children}</div>}
    </div>
  );
}

function useOpenState(kind: EntryKind, ws: Workspace, focus: EditorProps['focus']) {
  const entries = ws.doc[kind] as { id: string }[];
  const [open, setOpen] = useState<Set<string>>(() => new Set(entries.length ? [entries[0].id] : []));
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!focus || !entries.some(e => e.id === focus.id)) return;
    setOpen(s => new Set(s).add(focus.id));
    setFlash(focus.id);
    const t = setTimeout(() => setFlash(null), 1300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.nonce]);

  const toggle = (id: string) => setOpen(s => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });
  const add = () => {
    const id = ws.addEntry(kind);
    setOpen(s => new Set(s).add(id));
    setFlash(id);
    setTimeout(() => setFlash(null), 1300);
  };
  const remove = (id: string, label: string, toast: ReturnType<typeof useToast>) => {
    ws.removeEntry(kind, id);
    toast(`Deleted ${label || 'entry'}.`, { action: { label: 'Undo', run: ws.undo } });
  };
  return { open, toggle, flash, add, remove, entries };
}

/* ── Experience ───────────────────────────────────────────────────────────── */

function ExperienceSection({ ws, focus, aiBusy, onAI }: Pick<EditorProps, 'ws' | 'focus' | 'aiBusy' | 'onAI'>) {
  const toast = useToast();
  const { open, toggle, flash, add, remove } = useOpenState('experience', ws, focus);
  const list = ws.doc.experience;

  return (
    <div>
      <Head title="Experience" sub="Most recent first. Jobs, internships, freelance and volunteer work all count." />
      {list.map((e, i) => {
        const count = lines(e.bullets).length;
        return (
          <EntryCard
            key={e.id}
            id={e.id}
            title={[e.role, e.org].filter(Boolean).join(' · ')}
            meta={[period(e.start, e.end), count ? `${count} bullet${count === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}
            placeholder="New position"
            open={open.has(e.id)}
            flash={flash === e.id}
            onToggle={() => toggle(e.id)}
            onUp={i > 0 ? () => ws.moveEntry('experience', e.id, -1) : undefined}
            onDown={i < list.length - 1 ? () => ws.moveEntry('experience', e.id, 1) : undefined}
            onRemove={() => remove(e.id, e.role || e.org, toast)}
          >
            <div className="grid-2">
              <TextField label="Job title" value={e.role} onChange={v => ws.updateEntry('experience', e.id, { role: v })} placeholder="Software Engineer" />
              <TextField label="Organisation" value={e.org} onChange={v => ws.updateEntry('experience', e.id, { org: v })} placeholder="Company name" />
            </div>
            <div className="grid-2 grid-keep">
              <TextField label="Start" value={e.start} onChange={v => ws.updateEntry('experience', e.id, { start: v })} placeholder="Mar 2022" />
              <TextField label="End" value={e.end} onChange={v => ws.updateEntry('experience', e.id, { end: v })} placeholder="Present" />
            </div>
            <TextField label="Location" hint="Optional" value={e.location} onChange={v => ws.updateEntry('experience', e.id, { location: v })} placeholder="Kathmandu or Remote" />
            <AreaField
              label="What you did"
              hint="One per line"
              minRows={4}
              value={e.bullets}
              onChange={v => ws.updateEntry('experience', e.id, { bullets: v })}
              placeholder={'Built the order tracking API used by 40 courier partners\nCut report generation from 2 hours to 10 minutes\nTrained 3 new support staff on the billing system'}
              help="Rough notes are fine. Include real numbers where you know them: volume, time saved, team size, money. Never guess."
            />
            <div className="ai-row">
              <span className="grow">Rewrite these lines into clear bullets. Your facts stay; nothing is added.</span>
              <AIButton busy={aiBusy === `experience:${e.id}`} disabled={!!aiBusy || !count} onClick={() => onAI({ kind: 'experience', id: e.id })}>
                Rewrite
              </AIButton>
            </div>
          </EntryCard>
        );
      })}
      <div className="add-row">
        <button type="button" className="btn" onClick={add}><Icon name="plus" />Add position</button>
      </div>
    </div>
  );
}

/* ── Education ────────────────────────────────────────────────────────────── */

function EducationSection({ ws, focus }: Pick<EditorProps, 'ws' | 'focus'>) {
  const toast = useToast();
  const { open, toggle, flash, add, remove } = useOpenState('education', ws, focus);
  const list = ws.doc.education;
  return (
    <div>
      <Head title="Education" sub="Degrees, diplomas and relevant courses. Leave out school-level results once you have a degree." />
      {list.map((e, i) => (
        <EntryCard
          key={e.id}
          id={e.id}
          title={[e.degree, e.school].filter(Boolean).join(' · ')}
          meta={period(e.start, e.end)}
          placeholder="New education"
          open={open.has(e.id)}
          flash={flash === e.id}
          onToggle={() => toggle(e.id)}
          onUp={i > 0 ? () => ws.moveEntry('education', e.id, -1) : undefined}
          onDown={i < list.length - 1 ? () => ws.moveEntry('education', e.id, 1) : undefined}
          onRemove={() => remove(e.id, e.degree || e.school, toast)}
        >
          <TextField label="Qualification" value={e.degree} onChange={v => ws.updateEntry('education', e.id, { degree: v })} placeholder="B.Sc. Computer Science" />
          <TextField label="School" value={e.school} onChange={v => ws.updateEntry('education', e.id, { school: v })} placeholder="Tribhuvan University" />
          <div className="grid-2 grid-keep">
            <TextField label="Start" value={e.start} onChange={v => ws.updateEntry('education', e.id, { start: v })} placeholder="2018" />
            <TextField label="End" value={e.end} onChange={v => ws.updateEntry('education', e.id, { end: v })} placeholder="2022" />
          </div>
          <TextField label="Location" hint="Optional" value={e.location} onChange={v => ws.updateEntry('education', e.id, { location: v })} placeholder="Kirtipur" />
          <AreaField label="Details" hint="Optional, one per line" minRows={2} value={e.details} onChange={v => ws.updateEntry('education', e.id, { details: v })} placeholder={'GPA 3.7/4.0\nThesis: route planning for rural deliveries'} />
        </EntryCard>
      ))}
      <div className="add-row">
        <button type="button" className="btn" onClick={add}><Icon name="plus" />Add education</button>
      </div>
    </div>
  );
}

/* ── Projects ─────────────────────────────────────────────────────────────── */

function ProjectsSection({ ws, focus, aiBusy, onAI }: Pick<EditorProps, 'ws' | 'focus' | 'aiBusy' | 'onAI'>) {
  const toast = useToast();
  const { open, toggle, flash, add, remove } = useOpenState('projects', ws, focus);
  const list = ws.doc.projects;
  return (
    <div>
      <Head title="Projects" sub="Optional. Strong for students, career changers and engineers: personal builds, open source, research, competitions." />
      {list.length === 0 && (
        <p className="field-help" style={{ marginBottom: 12 }}>No projects yet. This section is hidden on the resume until you add one.</p>
      )}
      {list.map((x, i) => (
        <EntryCard
          key={x.id}
          id={x.id}
          title={x.name}
          meta={x.link}
          placeholder="New project"
          open={open.has(x.id)}
          flash={flash === x.id}
          onToggle={() => toggle(x.id)}
          onUp={i > 0 ? () => ws.moveEntry('projects', x.id, -1) : undefined}
          onDown={i < list.length - 1 ? () => ws.moveEntry('projects', x.id, 1) : undefined}
          onRemove={() => remove(x.id, x.name, toast)}
        >
          <div className="grid-2">
            <TextField label="Name" value={x.name} onChange={v => ws.updateEntry('projects', x.id, { name: v })} placeholder="Clinic queue app" />
            <TextField label="Link" hint="Optional" inputMode="url" value={x.link} onChange={v => ws.updateEntry('projects', x.id, { link: v })} placeholder="github.com/you/project" />
          </div>
          <AreaField label="What it is and what you did" hint="One per line" value={x.bullets} onChange={v => ws.updateEntry('projects', x.id, { bullets: v })} placeholder={'Android app that lets patients join a clinic queue by SMS\nUsed by 2 clinics in Pokhara for 6 months'} />
          <div className="ai-row">
            <span className="grow">Rewrite into clear bullets using only what you wrote.</span>
            <AIButton busy={aiBusy === `project:${x.id}`} disabled={!!aiBusy || !lines(x.bullets).length} onClick={() => onAI({ kind: 'project', id: x.id })}>
              Rewrite
            </AIButton>
          </div>
        </EntryCard>
      ))}
      <div className="add-row">
        <button type="button" className="btn" onClick={add}><Icon name="plus" />Add project</button>
      </div>
    </div>
  );
}

/* ── Skills ───────────────────────────────────────────────────────────────── */

function SkillsSection({ ws }: { ws: Workspace }) {
  return (
    <div className="stack">
      <Head title="Skills" sub="Tools, languages, methods and certifications that a job ad would name. Applicant tracking systems match on these words." />
      <AreaField
        label="Skills"
        minRows={5}
        value={ws.doc.skills}
        onChange={v => ws.setText('skills', v)}
        placeholder={'Languages: Python, SQL, JavaScript\nTools: Excel, Power BI, Tally\nMethods: Financial modelling, A/B testing'}
        help={<>Separate with commas. To group them, start a line with a label and a colon, like <b>Tools: Excel, Tally</b>.</>}
      />
      <div className="notice">
        <Icon name="info" size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>Leave out traits like &ldquo;hardworking&rdquo; or &ldquo;team player&rdquo;. They don&rsquo;t match job filters and every applicant claims them. Show them in your experience instead.</span>
      </div>
    </div>
  );
}

/* ── More ─────────────────────────────────────────────────────────────────── */

function MoreSection({ ws }: { ws: Workspace }) {
  return (
    <div className="stack">
      <Head title="More" sub="Certifications, awards, languages and interests. Each prints on the resume only when it has content." />
      <AreaField label="Certifications and awards" hint="One per line" minRows={3} value={ws.doc.certifications} onChange={v => ws.setText('certifications', v)} placeholder={'AWS Certified Cloud Practitioner (2024)\nDean\'s List, 2021'} />
      <TextField label="Languages" hint="Comma separated" value={ws.doc.languages} onChange={v => ws.setText('languages', v)} placeholder="Nepali (native), English (fluent)" />
      <TextField label="Interests" hint="Optional" value={ws.doc.interests} onChange={v => ws.setText('interests', v)} placeholder="Trekking, chess" help="Include only if they're specific or relevant. They make good interview small talk." />
    </div>
  );
}

/* ── Design ───────────────────────────────────────────────────────────────── */

function DesignSection({ ws }: { ws: Workspace }) {
  const d = ws.doc.design;
  const sample = sampleDoc();
  const customAccent = !ACCENTS.includes(d.accent);
  return (
    <div className="stack" style={{ gap: 22 }}>
      <Head title="Design" sub="Layout and type. Your content stays the same across templates." />

      <div className="field">
        <span className="field-label">Template</span>
        <div className="option-grid">
          {TEMPLATES.map(t => (
            <button key={t.id} type="button" className="template-card" aria-pressed={d.template === t.id} onClick={() => ws.setDesign({ template: t.id })} title={t.note}>
              <Thumbnail doc={{ ...sample, design: { ...d, template: t.id } }} />
              <span className="template-name">
                {t.label}
                {t.atsSafe ? <span className="chip chip-ok" style={{ height: 18, fontSize: 10.5, padding: '0 6px' }}>ATS</span> : null}
              </span>
            </button>
          ))}
        </div>
        <p className="field-help">{TEMPLATES.find(t => t.id === d.template)?.note}</p>
      </div>

      <div className="field">
        <span className="field-label">Accent colour</span>
        <div className="swatches">
          {ACCENTS.map(c => (
            <button key={c} type="button" className="swatch" style={{ background: c }} aria-pressed={d.accent === c} aria-label={`Accent ${c}`} onClick={() => ws.setDesign({ accent: c })} />
          ))}
          <label className="swatch swatch-custom" aria-pressed={customAccent} style={customAccent ? { background: d.accent } : undefined} title="Custom colour">
            {!customAccent && <Icon name="plus" size={14} />}
            <input type="color" value={d.accent} onChange={e => ws.setDesign({ accent: e.target.value })} aria-label="Custom accent colour" />
          </label>
        </div>
      </div>

      <div className="field">
        <span className="field-label">Typeface</span>
        <div className="segmented" role="group" aria-label="Typeface">
          {FONTS.map(f => (
            <button key={f.id} type="button" aria-pressed={d.font === f.id} onClick={() => ws.setDesign({ font: f.id })}>{f.label}</button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">Text size</span>
        <div className="segmented" role="group" aria-label="Text size">
          {SIZES.map(s => (
            <button key={s.id} type="button" aria-pressed={d.size === s.id} onClick={() => ws.setDesign({ size: s.id })}>{s.label}</button>
          ))}
        </div>
        <p className="field-help">If the resume runs a few lines onto page two, try Small or the Compact template before cutting content.</p>
      </div>
    </div>
  );
}
