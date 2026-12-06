'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PolishScope } from '@/lib/ai/contract';
import { useT } from '@/lib/i18n/I18nProvider';
import { errorText } from '@/lib/i18n/text';
import { readPhoto } from '@/lib/image';
import type { CoachAction, CoachGo } from '@/lib/resume/coach';
import { LOCALES } from '@/lib/i18n/locales';
import { isPresent } from '@/lib/resume/dates';
import { resumeWords } from '@/lib/resume/headings';
import { ACCENTS, FONTS, RESUME_LANGS, SIZES, TEMPLATES, isBlank, lines, period, sampleDoc } from '@/lib/resume/model';
import { resumeProgress, type Progress, type SectionProgress } from '@/lib/resume/progress';
import type { Section } from '@/lib/resume/review';
import type { EntryKind } from '@/lib/resume/types';
import type { Workspace } from '@/lib/resume/useWorkspace';
import { Thumbnail } from '../preview/Preview';
import { AreaField, TextField } from '../ui/Field';
import { TemplateTags } from './TemplatePicker';
import { Icon, type IconName } from '../ui/Icon';
import { useToast } from '../ui/Overlay';
import { reveal } from '../ui/reveal';

export const EDITOR_SECTIONS: { id: Section; icon: IconName }[] = [
  { id: 'profile', icon: 'user' },
  { id: 'experience', icon: 'briefcase' },
  { id: 'education', icon: 'cap' },
  { id: 'projects', icon: 'box' },
  { id: 'skills', icon: 'tag' },
  { id: 'more', icon: 'award' },
  { id: 'design', icon: 'palette' },
];

type Counts = Partial<Record<Section, { n: number; level: 'danger' | 'warn' }>>;

export interface EditorProps {
  ws: Workspace;
  section: Section;
  onSection: (s: Section) => void;
  /** Entry to open and scroll to, or "field:<name>" to focus (set by Coach and Review). */
  focus: { id: string; nonce: number } | null;
  counts: Counts;
  aiBusy: string | null;
  onAI: (scope: PolishScope) => void;
  onImport: () => void;
  /** Opens the Review panel (end of the section flow). */
  onOpenReview: () => void;
  /** Per-section status, shown in the section rail. */
  sections: SectionProgress[];
  /** The Coach's next best action, shown in the next-step card. */
  next?: CoachAction;
  onCoachGo: (go: CoachGo) => void;
  onOpenCoach: () => void;
  /** Opens the template chooser. */
  onTemplates: () => void;
}

/**
 * Renders two grid children: the section rail and the editor column. On
 * desktop the rail is a vertical list; on phones it becomes a chip strip
 * above the form (see .rail in globals.css).
 */
export function Editor({ ws, section, onSection, focus, counts, aiBusy, onAI, onImport, onOpenReview, sections, next, onCoachGo, onOpenCoach, onTemplates }: EditorProps) {
  const t = useT();
  const bodyRef = useRef<HTMLDivElement>(null);
  const progress = resumeProgress(ws.doc, t);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [section]);

  // Coach and Review can point at one input ("field:email"): scroll to it and put the cursor there.
  useEffect(() => {
    if (!focus?.id.startsWith('field:')) return;
    const name = focus.id.slice('field:'.length);
    const frame = requestAnimationFrame(() => {
      const el = bodyRef.current?.querySelector<HTMLElement>(`[data-field="${CSS.escape(name)}"]`);
      if (!el) return;
      reveal(el, 'center');
      el.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.nonce]);

  /** Section change from a button inside the panel: move focus to the new heading so keyboard and screen-reader users land at the top. */
  const goTo = (s: Section) => {
    onSection(s);
    requestAnimationFrame(() => bodyRef.current?.querySelector<HTMLElement>('.section-title')?.focus());
  };

  return (
    <>
      <SectionRail section={section} onSelect={onSection} sections={sections} counts={counts} templateLabel={t(`templates.${ws.doc.design.template}.label`)} />
      <section className="editor" id="editor-column" aria-label={t('sections.label')}>
        <div className="editor-body" ref={bodyRef}>
          {/* While the first-visit welcome shows, it is the one message; the checklist arrives once there's something to track. */}
          {!(ws.fresh && isBlank(ws.doc)) && <NextStep progress={progress} next={next} onCoachGo={onCoachGo} onOpenCoach={onOpenCoach} onOpenReview={onOpenReview} />}
          {section === 'profile' && <ProfileSection ws={ws} aiBusy={aiBusy} onAI={onAI} onImport={onImport} />}
          {section === 'experience' && <ExperienceSection ws={ws} focus={focus} aiBusy={aiBusy} onAI={onAI} />}
          {section === 'education' && <EducationSection ws={ws} focus={focus} />}
          {section === 'projects' && <ProjectsSection ws={ws} focus={focus} aiBusy={aiBusy} onAI={onAI} />}
          {section === 'skills' && <SkillsSection ws={ws} />}
          {section === 'more' && <MoreSection ws={ws} />}
          {section === 'design' && <DesignSection ws={ws} onTemplates={onTemplates} />}
          <SectionNav section={section} onSection={goTo} onOpenReview={onOpenReview} />
        </div>
      </section>
    </>
  );
}

/* ── Section rail ─────────────────────────────────────────────────────────── */

function SectionRail({ section, onSelect, sections, counts, templateLabel }: {
  section: Section;
  onSelect: (s: Section) => void;
  sections: SectionProgress[];
  counts: Counts;
  templateLabel: string;
}) {
  const t = useT();
  const listRef = useRef<HTMLOListElement>(null);

  // On phones the rail scrolls sideways; keep the current section in view,
  // including when the layout switches to the phone strip.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const show = () => {
      const item = list.querySelector<HTMLElement>('[aria-current="page"]');
      if (!item || list.scrollWidth <= list.clientWidth) return;
      const left = item.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft;
      if (left < list.scrollLeft || left + item.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = left - 12;
    };
    show();
    const ro = new ResizeObserver(show);
    ro.observe(list);
    return () => ro.disconnect();
  }, [section]);

  return (
    <nav className="rail" aria-label={t('sections.label')}>
      <ol className="rail-list" ref={listRef}>
        {EDITOR_SECTIONS.map(s => {
          const c = counts[s.id];
          const state = s.id === 'design' ? undefined : sections.find(x => x.section === s.id)?.state;
          const status = c && c.n > 0 ? t.n('sections.findings', c.n)
            : state === 'done' ? t('sections.complete')
            : state === 'todo' ? t('sections.todo')
            : state === 'partial' ? t('sections.attention')
            : state === 'optional' ? t('sections.optional')
            : '';
          const label = t(`sections.${s.id}`);
          return (
            <li key={s.id} className={s.id === 'design' ? 'rail-split' : undefined}>
              <button type="button" className="rail-item" aria-current={section === s.id ? 'page' : undefined} onClick={() => onSelect(s.id)} title={label}>
                <Icon name={s.icon} size={18} className="rail-icon" />
                <span className="rail-text">
                  <span className="rail-label">{label}</span>
                  {s.id === 'design' && <span className="rail-sub">{t('sections.templateSub', { name: templateLabel })}</span>}
                </span>
                {c && c.n > 0
                  ? <span className={`tab-count ${c.level}`} aria-hidden="true">{t.num(c.n)}</span>
                  : state === 'done'
                    ? <span className="rail-mark" data-state="done" aria-hidden="true"><Icon name="check" size={11} strokeWidth={2.75} /></span>
                    : state === 'todo' || state === 'partial'
                      ? <span className="rail-mark" data-state="todo" aria-hidden="true" />
                      : null}
                {status && <span className="sr-only">, {status}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ── Next step and checklist ──────────────────────────────────────────────── */

function Ring({ done, total }: { done: number; total: number }) {
  const t = useT();
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ring" width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
      <circle cx="19" cy="19" r={r} className="ring-track" />
      <circle cx="19" cy="19" r={r} className="ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - done / total)} transform="rotate(-90 19 19)" />
      <text x="19" y="19" dominantBaseline="central" textAnchor="middle" className="ring-text">{t.num(done)}/{t.num(total)}</text>
    </svg>
  );
}

function NextStep({ progress, next, onCoachGo, onOpenCoach, onOpenReview }: {
  progress: Progress;
  next?: CoachAction;
  onCoachGo: (go: CoachGo) => void;
  onOpenCoach: () => void;
  onOpenReview: () => void;
}) {
  const t = useT();
  // Collapsed: the next step is always shown, the checklist is one click away.
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState('');
  const previous = useRef(progress.done);
  const { done, total } = progress;

  // Announce a finished step once, not on every keystroke.
  useEffect(() => {
    if (done > previous.current) setAnnounce(done === total ? t('nextStep.announceAll', { total }) : t('nextStep.announce', { done, total }));
    previous.current = done;
  }, [done, total, t]);

  const essentials = progress.steps.filter(s => !s.optional);
  const optional = progress.steps.filter(s => s.optional);
  const step = (s: Progress['steps'][number]) => (
    <li key={s.id} data-done={s.done}>
      <button type="button" className="check-row" onClick={() => onCoachGo({ to: 'edit', section: s.section, target: s.target })}>
        <span className="check-box" aria-hidden="true">{s.done && <Icon name="check" size={12} strokeWidth={2.5} />}</span>
        <span className="check-text">
          <span className="check-label">{s.label}<span className="sr-only">, {t(s.done ? 'nextStep.done' : 'nextStep.todo')}</span></span>
          <span className="check-hint">{s.hint}</span>
        </span>
        <Icon name="chevronRight" size={14} className="check-go" />
      </button>
    </li>
  );

  return (
    <div className="nextstep" data-done={done === total}>
      <div className="nextstep-main">
        <div role="progressbar" aria-label={t('nextStep.label')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-valuetext={t('nextStep.count', { done, total })}>
          <Ring done={done} total={total} />
        </div>
        <div className="nextstep-text">
          <p className="nextstep-kicker">{done === total ? t('nextStep.allIn') : t('nextStep.count', { done, total })}</p>
          <p className="nextstep-title">{next ? next.title : t('nextStep.fallback')}</p>
        </div>
        {next
          ? <button type="button" className="btn btn-sm btn-primary nextstep-go" onClick={() => onCoachGo(next.go)}>{next.cta}</button>
          : <button type="button" className="btn btn-sm btn-primary nextstep-go" onClick={onOpenReview}>{t('nextStep.openReview')}</button>}
      </div>
      <div className="nextstep-foot">
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={open} aria-controls="checklist" onClick={() => setOpen(o => !o)}>
          <Icon name="listCheck" size={14} />
          {t(open ? 'nextStep.hideChecklist' : 'nextStep.checklist')}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenCoach}>
          <Icon name="compass" size={14} />
          {t('nextStep.coach')}
        </button>
      </div>
      {open && (
        <div id="checklist" className="checklist">
          <p className="checklist-head">{t('nextStep.essentials')}</p>
          <ol>{essentials.map(step)}</ol>
          <p className="checklist-head">{t('nextStep.optional')}</p>
          <ol>{optional.map(step)}</ol>
        </div>
      )}
      <p className="sr-only" role="status">{announce}</p>
    </div>
  );
}

function SectionNav({ section, onSection, onOpenReview }: { section: Section; onSection: (s: Section) => void; onOpenReview: () => void }) {
  const t = useT();
  const i = EDITOR_SECTIONS.findIndex(s => s.id === section);
  const prev = EDITOR_SECTIONS[i - 1];
  const next = EDITOR_SECTIONS[i + 1];
  return (
    <nav className="section-nav" aria-label={t('sections.label')}>
      {prev ? (
        <button type="button" className="btn btn-ghost" onClick={() => onSection(prev.id)}>
          <Icon name="chevronRight" size={14} style={{ transform: 'rotate(180deg)' }} />
          {t(`sections.${prev.id}`)}
        </button>
      ) : <span />}
      {next ? (
        <button type="button" className="btn" onClick={() => onSection(next.id)}>
          {t('sections.next', { name: t(`sections.${next.id}`) })}
          <Icon name="chevronRight" size={14} />
        </button>
      ) : (
        <button type="button" className="btn btn-primary" onClick={onOpenReview}>
          <Icon name="listCheck" size={16} />
          {t('sections.toReview')}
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
  const t = useT();
  const p = ws.doc.profile;
  const toast = useToast();
  const photoRef = useRef<HTMLInputElement>(null);
  const hasExperience = ws.doc.experience.some(e => lines(e.bullets).length);
  const printsPhoto = !!TEMPLATES.find(x => x.id === ws.doc.design.template)?.photo;
  const words = p.summary.trim() ? p.summary.trim().split(/\s+/).length : 0;

  const onPhoto = async (file?: File) => {
    if (!file) return;
    try {
      ws.setProfile('photo', await readPhoto(file));
      if (!printsPhoto) toast(t('profile.photoAdded'));
    } catch (e) {
      toast(errorText(t, e), { tone: 'error' });
    }
  };

  return (
    <div className="stack">
      {ws.fresh && (
        <div className="welcome">
          <p className="welcome-title">{t('welcome.title')}</p>
          <p className="welcome-text">{t('welcome.body')}</p>
          <div className="welcome-actions">
            <button type="button" className="link-btn" onClick={() => ws.replace(sampleDoc())} title={t('welcome.exampleTitle')}>
              <Icon name="fileText" size={14} />{t('welcome.example')}
            </button>
            <button type="button" className="link-btn" onClick={onImport}><Icon name="upload" size={14} />{t('welcome.import')}</button>
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm welcome-close" onClick={() => ws.setFresh(false)} aria-label={t('common.dismiss')} title={t('common.dismiss')}>
            <Icon name="x" size={16} />
          </button>
        </div>
      )}

      <Head title={t('profile.title')} sub={t('profile.sub')} />

      <TextField label={t('profile.name')} field="name" value={p.name} onChange={v => ws.setProfile('name', v)} placeholder="Aarati Shrestha" autoComplete="name" />
      <TextField label={t('profile.targetTitle')} field="title" value={p.title} onChange={v => ws.setProfile('title', v)} placeholder="Backend Engineer" />
      <div className="grid-2">
        <TextField label={t('profile.email')} field="email" type="email" inputMode="email" value={p.email} onChange={v => ws.setProfile('email', v)} placeholder="you@example.com" autoComplete="email" />
        <TextField label={t('profile.phone')} field="phone" type="tel" inputMode="tel" value={p.phone} onChange={v => ws.setProfile('phone', v)} placeholder="+977 98XX XXX XXX" autoComplete="tel" />
      </div>
      <TextField label={t('profile.location')} field="location" hint={t('profile.locationHint')} value={p.location} onChange={v => ws.setProfile('location', v)} placeholder="Kathmandu, Nepal" />
      <div className="grid-2">
        <TextField label={t('profile.linkedin')} field="linkedin" inputMode="url" value={p.linkedin} onChange={v => ws.setProfile('linkedin', v)} placeholder="linkedin.com/in/you" />
        <TextField label={t('profile.website')} field="website" inputMode="url" value={p.website} onChange={v => ws.setProfile('website', v)} placeholder="github.com/you" />
      </div>

      <div className="field">
        <span className="field-label">
          <span>{t('profile.photo')}</span>
          <span className="field-hint">{t(printsPhoto ? 'profile.photoShown' : 'profile.photoHidden')}</span>
        </span>
        <div className="photo-box">
          <div className="photo-preview">{p.photo ? <img src={p.photo} alt={t('profile.photoAlt')} /> : <Icon name="user" size={24} />}</div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <input ref={photoRef} type="file" accept="image/*" hidden onChange={e => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
            <button type="button" className="btn btn-sm" onClick={() => photoRef.current?.click()}><Icon name="image" size={14} />{t(p.photo ? 'profile.replace' : 'profile.upload')}</button>
            {p.photo && <button type="button" className="btn btn-sm btn-ghost" onClick={() => ws.setProfile('photo', '')}>{t('profile.remove')}</button>}
          </div>
        </div>
        <p className="field-help">{t('profile.photoHelp')}</p>
      </div>

      <AreaField
        label={t('profile.summary')}
        field="summary"
        hint={t.n('profile.words', words)}
        value={p.summary}
        onChange={v => ws.setProfile('summary', v)}
        placeholder={t('profile.summaryPlaceholder')}
        help={t('profile.summaryHelp')}
      />
      <div className="ai-row">
        <span className="grow">{t(p.summary.trim() ? 'profile.tightenText' : 'profile.draftText')}</span>
        <AIButton
          busy={aiBusy === 'summary'}
          disabled={!!aiBusy || (!p.summary.trim() && !hasExperience)}
          title={!p.summary.trim() && !hasExperience ? t('profile.needExperience') : undefined}
          onClick={() => onAI({ kind: 'summary' })}
        >
          {t(p.summary.trim() ? 'profile.tighten' : 'profile.draft')}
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
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (flash && ref.current) reveal(ref.current);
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
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onUp} disabled={!onUp} aria-label={t('entry.moveUp')} title={t('entry.moveUp')}><Icon name="arrowUp" size={14} /></button>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onDown} disabled={!onDown} aria-label={t('entry.moveDown')} title={t('entry.moveDown')}><Icon name="arrowDown" size={14} /></button>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onRemove} aria-label={t('entry.remove')} title={t('entry.remove')}><Icon name="trash" size={14} /></button>
        </div>
      </div>
      {open && <div className="entry-body">{children}</div>}
    </div>
  );
}

function useOpenState(kind: EntryKind, ws: Workspace, focus: EditorProps['focus']) {
  const t = useT();
  const toast = useToast();
  const entries = ws.doc[kind] as { id: string }[];
  const [open, setOpen] = useState<Set<string>>(() => new Set(entries.length ? [entries[0].id] : []));
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!focus || !entries.some(e => e.id === focus.id)) return;
    setOpen(s => new Set(s).add(focus.id));
    setFlash(focus.id);
    const timer = setTimeout(() => setFlash(null), 1300);
    return () => clearTimeout(timer);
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
  const remove = (id: string, label: string) => {
    ws.removeEntry(kind, id);
    toast(label ? t('entry.deleted', { name: label }) : t('entry.deletedUnnamed'), { action: { label: t('common.undo'), run: ws.undo } });
  };
  return { open, toggle, flash, add, remove, entries };
}

/* ── Experience ───────────────────────────────────────────────────────────── */

function ExperienceSection({ ws, focus, aiBusy, onAI }: Pick<EditorProps, 'ws' | 'focus' | 'aiBusy' | 'onAI'>) {
  const t = useT();
  const { open, toggle, flash, add, remove } = useOpenState('experience', ws, focus);
  const list = ws.doc.experience;

  return (
    <div>
      <Head title={t('experience.title')} sub={t('experience.sub')} />
      {list.map((e, i) => {
        const count = lines(e.bullets).length;
        return (
          <EntryCard
            key={e.id}
            id={e.id}
            title={[e.role, e.org].filter(Boolean).join(' · ')}
            meta={[period(e.start, e.end), count ? t.n('entry.bullets', count) : ''].filter(Boolean).join(' · ')}
            placeholder={t('experience.newEntry')}
            open={open.has(e.id)}
            flash={flash === e.id}
            onToggle={() => toggle(e.id)}
            onUp={i > 0 ? () => ws.moveEntry('experience', e.id, -1) : undefined}
            onDown={i < list.length - 1 ? () => ws.moveEntry('experience', e.id, 1) : undefined}
            onRemove={() => remove(e.id, e.role || e.org)}
          >
            <div className="grid-2">
              <TextField label={t('experience.jobTitle')} value={e.role} onChange={v => ws.updateEntry('experience', e.id, { role: v })} placeholder="Software Engineer" />
              <TextField label={t('experience.org')} value={e.org} onChange={v => ws.updateEntry('experience', e.id, { org: v })} placeholder={t('experience.orgPlaceholder')} />
            </div>
            <div className="grid-2 grid-keep">
              <TextField label={t('entry.start')} value={e.start} onChange={v => ws.updateEntry('experience', e.id, { start: v })} placeholder="Mar 2022" />
              <TextField label={t('entry.end')} value={e.end} onChange={v => ws.updateEntry('experience', e.id, { end: v })} placeholder="Present" />
            </div>
            <label className="check" style={{ marginTop: -8 }}>
              <input
                type="checkbox"
                checked={isPresent(e.end)}
                onChange={ev => ws.updateEntry('experience', e.id, { end: ev.target.checked ? resumeWords(ws.doc.design.lang).present : '' })}
              />
              {t('experience.current')}
            </label>
            <TextField label={t('entry.location')} hint={t('common.optional')} value={e.location} onChange={v => ws.updateEntry('experience', e.id, { location: v })} placeholder="Kathmandu" />
            <AreaField
              label={t('experience.bullets')}
              hint={t('experience.perLine')}
              minRows={4}
              value={e.bullets}
              onChange={v => ws.updateEntry('experience', e.id, { bullets: v })}
              placeholder={'Built the order tracking API used by 40 courier partners\nCut report generation from 2 hours to 10 minutes'}
              help={t('experience.bulletsHelp')}
            />
            <div className="ai-row">
              <span className="grow">{t('experience.rewriteText')}</span>
              <AIButton busy={aiBusy === `experience:${e.id}`} disabled={!!aiBusy || !count} onClick={() => onAI({ kind: 'experience', id: e.id })}>
                {t('experience.rewrite')}
              </AIButton>
            </div>
          </EntryCard>
        );
      })}
      <div className="add-row">
        <button type="button" className="btn" onClick={add}><Icon name="plus" />{t('experience.add')}</button>
      </div>
    </div>
  );
}

/* ── Education ────────────────────────────────────────────────────────────── */

function EducationSection({ ws, focus }: Pick<EditorProps, 'ws' | 'focus'>) {
  const t = useT();
  const { open, toggle, flash, add, remove } = useOpenState('education', ws, focus);
  const list = ws.doc.education;
  return (
    <div>
      <Head title={t('education.title')} sub={t('education.sub')} />
      {list.map((e, i) => (
        <EntryCard
          key={e.id}
          id={e.id}
          title={[e.degree, e.school].filter(Boolean).join(' · ')}
          meta={period(e.start, e.end)}
          placeholder={t('education.newEntry')}
          open={open.has(e.id)}
          flash={flash === e.id}
          onToggle={() => toggle(e.id)}
          onUp={i > 0 ? () => ws.moveEntry('education', e.id, -1) : undefined}
          onDown={i < list.length - 1 ? () => ws.moveEntry('education', e.id, 1) : undefined}
          onRemove={() => remove(e.id, e.degree || e.school)}
        >
          <TextField label={t('education.qualification')} value={e.degree} onChange={v => ws.updateEntry('education', e.id, { degree: v })} placeholder="B.Sc. Computer Science" />
          <TextField label={t('education.school')} value={e.school} onChange={v => ws.updateEntry('education', e.id, { school: v })} placeholder="Tribhuvan University" />
          <div className="grid-2 grid-keep">
            <TextField label={t('entry.start')} value={e.start} onChange={v => ws.updateEntry('education', e.id, { start: v })} placeholder="2018" />
            <TextField label={t('entry.end')} value={e.end} onChange={v => ws.updateEntry('education', e.id, { end: v })} placeholder="2022" />
          </div>
          <TextField label={t('entry.location')} hint={t('common.optional')} value={e.location} onChange={v => ws.updateEntry('education', e.id, { location: v })} placeholder="Kirtipur" />
          <AreaField label={t('education.details')} hint={t('education.detailsHint')} minRows={2} value={e.details} onChange={v => ws.updateEntry('education', e.id, { details: v })} placeholder={'GPA 3.7/4.0\nThesis: route planning for rural deliveries'} />
        </EntryCard>
      ))}
      <div className="add-row">
        <button type="button" className="btn" onClick={add}><Icon name="plus" />{t('education.add')}</button>
      </div>
    </div>
  );
}

/* ── Projects ─────────────────────────────────────────────────────────────── */

function ProjectsSection({ ws, focus, aiBusy, onAI }: Pick<EditorProps, 'ws' | 'focus' | 'aiBusy' | 'onAI'>) {
  const t = useT();
  const { open, toggle, flash, add, remove } = useOpenState('projects', ws, focus);
  const list = ws.doc.projects;
  return (
    <div>
      <Head title={t('projects.title')} sub={t('projects.sub')} />
      {list.length === 0 && <p className="field-help" style={{ marginBottom: 12 }}>{t('projects.empty')}</p>}
      {list.map((x, i) => (
        <EntryCard
          key={x.id}
          id={x.id}
          title={x.name}
          meta={x.link}
          placeholder={t('projects.newEntry')}
          open={open.has(x.id)}
          flash={flash === x.id}
          onToggle={() => toggle(x.id)}
          onUp={i > 0 ? () => ws.moveEntry('projects', x.id, -1) : undefined}
          onDown={i < list.length - 1 ? () => ws.moveEntry('projects', x.id, 1) : undefined}
          onRemove={() => remove(x.id, x.name)}
        >
          <div className="grid-2">
            <TextField label={t('projects.name')} value={x.name} onChange={v => ws.updateEntry('projects', x.id, { name: v })} placeholder="Clinic queue app" />
            <TextField label={t('projects.link')} hint={t('common.optional')} inputMode="url" value={x.link} onChange={v => ws.updateEntry('projects', x.id, { link: v })} placeholder="github.com/you/project" />
          </div>
          <AreaField label={t('projects.bullets')} hint={t('experience.perLine')} value={x.bullets} onChange={v => ws.updateEntry('projects', x.id, { bullets: v })} placeholder={'Android app that lets patients join a clinic queue by SMS\nUsed by 2 clinics in Pokhara for 6 months'} />
          <div className="ai-row">
            <span className="grow">{t('projects.rewriteText')}</span>
            <AIButton busy={aiBusy === `project:${x.id}`} disabled={!!aiBusy || !lines(x.bullets).length} onClick={() => onAI({ kind: 'project', id: x.id })}>
              {t('experience.rewrite')}
            </AIButton>
          </div>
        </EntryCard>
      ))}
      <div className="add-row">
        <button type="button" className="btn" onClick={add}><Icon name="plus" />{t('projects.add')}</button>
      </div>
    </div>
  );
}

/* ── Skills ───────────────────────────────────────────────────────────────── */

function SkillsSection({ ws }: { ws: Workspace }) {
  const t = useT();
  return (
    <div className="stack">
      <Head title={t('skills.title')} sub={t('skills.sub')} />
      <AreaField
        label={t('skills.label')}
        field="skills"
        minRows={5}
        value={ws.doc.skills}
        onChange={v => ws.setText('skills', v)}
        placeholder={'Languages: Python, SQL, JavaScript\nTools: Excel, Power BI, Tally\nMethods: Financial modelling, A/B testing'}
        help={t('skills.help')}
      />
      <p className="field-help">{t('skills.traits')}</p>
    </div>
  );
}

/* ── More ─────────────────────────────────────────────────────────────────── */

function MoreSection({ ws }: { ws: Workspace }) {
  const t = useT();
  return (
    <div className="stack">
      <Head title={t('more.title')} sub={t('more.sub')} />
      <AreaField label={t('more.certs')} field="certifications" hint={t('more.perLine')} minRows={3} value={ws.doc.certifications} onChange={v => ws.setText('certifications', v)} placeholder={'AWS Certified Cloud Practitioner (2024)\nDean\'s List, 2021'} />
      <TextField label={t('more.languages')} field="languages" hint={t('more.commaSeparated')} value={ws.doc.languages} onChange={v => ws.setText('languages', v)} placeholder="Nepali (native), English (fluent)" />
      <TextField label={t('more.interests')} field="interests" hint={t('common.optional')} value={ws.doc.interests} onChange={v => ws.setText('interests', v)} placeholder="Trekking, chess" help={t('more.interestsHelp')} />
    </div>
  );
}

/* ── Design ───────────────────────────────────────────────────────────────── */

function DesignSection({ ws, onTemplates }: { ws: Workspace; onTemplates: () => void }) {
  const t = useT();
  const d = ws.doc.design;
  const base = isBlank(ws.doc) ? { ...sampleDoc(), design: d } : ws.doc;
  const customAccent = !ACCENTS.includes(d.accent);
  const current = TEMPLATES.find(x => x.id === d.template);
  const lang = d.lang ?? 'en';

  return (
    <div className="stack" style={{ gap: 24 }}>
      <Head title={t('design.title')} sub={t('design.sub')} />

      {current && (
        <div className="field">
          <span className="field-label">{t('design.template')}</span>
          <div className="template-current-card">
            <button type="button" className="template-current-thumb" onClick={onTemplates} aria-label={t('design.change')}>
              <Thumbnail doc={base} />
            </button>
            <div className="template-current-text">
              <p className="template-name">{t(`templates.${current.id}.label`)}</p>
              <p className="template-for">{t(`templates.${current.id}.note`)}</p>
              <TemplateTags info={current} />
              <button type="button" className="btn btn-sm" onClick={onTemplates}>
                <Icon name="layout" size={14} />{t('design.change')}
              </button>
            </div>
          </div>
          {!current.singleColumn && <p className="field-help">{t('design.columnsNote')}</p>}
        </div>
      )}

      <div className="field">
        <span className="field-label">{t('design.resumeLang')}</span>
        <div className="segmented" role="group" aria-label={t('design.resumeLang')}>
          {RESUME_LANGS.map(id => {
            const info = LOCALES.find(l => l.id === id);
            return (
              <button key={id} type="button" lang={info?.tag} aria-pressed={lang === id} onClick={() => ws.setDesign({ lang: id === 'en' ? undefined : id })}>
                {info?.native ?? id}
              </button>
            );
          })}
        </div>
        <p className="field-help">{t('design.resumeLangHelp')}</p>
      </div>

      <div className="field">
        <span className="field-label">{t('design.accent')}</span>
        <div className="swatches">
          {ACCENTS.map(c => (
            <button key={c} type="button" className="swatch" style={{ background: c }} aria-pressed={d.accent === c} aria-label={t('design.accentAria', { c })} onClick={() => ws.setDesign({ accent: c })} />
          ))}
          <label className="swatch swatch-custom" aria-pressed={customAccent} style={customAccent ? { background: d.accent } : undefined} title={t('design.custom')}>
            {!customAccent && <Icon name="plus" size={14} />}
            <input type="color" value={d.accent} onChange={e => ws.setDesign({ accent: e.target.value })} aria-label={t('design.custom')} />
          </label>
        </div>
      </div>

      <div className="field">
        <span className="field-label"><span>{t('design.typeface')}</span><span className="field-hint">{t('design.typefaceHint')}</span></span>
        <div className="segmented" role="group" aria-label={t('design.typeface')}>
          {FONTS.map(f => (
            <button key={f.id} type="button" aria-pressed={d.font === f.id} onClick={() => ws.setDesign({ font: f.id })}>{f.label}</button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">{t('design.size')}</span>
        <div className="segmented" role="group" aria-label={t('design.size')}>
          {SIZES.map(s => (
            <button key={s.id} type="button" aria-pressed={d.size === s.id} onClick={() => ws.setDesign({ size: s.id })}>{t(`design.sizes.${s.id}`)}</button>
          ))}
        </div>
        <p className="field-help">{t('design.sizeHelp')}</p>
      </div>
    </div>
  );
}
