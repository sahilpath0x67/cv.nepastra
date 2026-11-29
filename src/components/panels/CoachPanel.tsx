'use client';

import type { ReactNode } from 'react';
import { useT } from '@/lib/i18n/I18nProvider';
import { starterPaths, type ActionTone, type CoachAction, type CoachGo, type CoachStatus, type PathId } from '@/lib/resume/coach';
import type { FitAdvice, FitTone, PageFit, PageLayout } from '@/lib/resume/pages';
import type { Progress, SectionProgress, SectionState } from '@/lib/resume/progress';
import type { Section } from '@/lib/resume/review';
import type { Design, ResumeDoc } from '@/lib/resume/types';
import { PageMinis } from '../preview/Preview';
import { Icon, type IconName } from '../ui/Icon';
import { reveal } from '../ui/reveal';

const CHIP: Record<ActionTone | FitTone, string> = {
  danger: 'chip-danger', warn: 'chip-warn', ok: 'chip-ok', info: 'chip-primary', neutral: '',
};

const STATE_KEY: Record<SectionState, 'sections.complete' | 'sections.attention' | 'sections.todo' | 'sections.optional'> = {
  done: 'sections.complete', partial: 'sections.attention', todo: 'sections.todo', optional: 'sections.optional',
};

export interface CoachPanelProps {
  doc: ResumeDoc;
  status: CoachStatus;
  actions: CoachAction[];
  progress: Progress;
  sections: SectionProgress[];
  counts: Partial<Record<Section, { n: number; level: 'danger' | 'warn' }>>;
  mustFix: number;
  improve: number;
  fit: PageFit;
  layout: PageLayout;
  /** Job keyword coverage 0–1, or null when no job ad is pasted. */
  coverage: number | null;
  path: PathId | null;
  onPath: (path: PathId | null) => void;
  onGo: (go: CoachGo) => void;
  onDesign: (patch: Partial<Design>, label: string) => void;
}

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  reveal(el);
  el.focus({ preventScroll: true });
}

function ActionItem({ a, big, onGo }: { a: CoachAction; big?: boolean; onGo: (go: CoachGo) => void }) {
  return (
    <div className={`coach-action${big ? ' coach-action-big' : ''}`} data-tone={a.tone}>
      <span className="coach-action-dot" aria-hidden="true" />
      <div className="coach-action-text">
        <p className="coach-action-tag">{a.tag}</p>
        <p className="coach-action-title">{a.title}</p>
        <p className="finding-detail">{a.detail}</p>
      </div>
      <button type="button" className={`btn ${big ? 'btn-primary' : 'btn-sm'}`} onClick={() => onGo(a.go)} aria-label={`${a.cta}: ${a.title}`}>
        {a.cta}
        <Icon name="chevronRight" size={14} />
      </button>
    </div>
  );
}

function Measure({ label, value, tone, meter, explain, action }: {
  label: string;
  value: ReactNode;
  tone?: ActionTone | FitTone;
  meter?: number;
  explain: string;
  action: { label: string; onClick: () => void };
}) {
  return (
    <div className="coach-measure">
      <p className="coach-measure-label">{label}</p>
      <p className={`coach-measure-value${tone ? ` tone-${tone}` : ''}`}>{value}</p>
      {meter !== undefined && <div className="meter" aria-hidden="true"><div style={{ width: `${Math.round(meter * 100)}%` }} /></div>}
      <p className="field-help">{explain}</p>
      <button type="button" className="btn btn-ghost btn-sm coach-measure-link" onClick={action.onClick}>
        {action.label}
        <Icon name="chevronRight" size={14} />
      </button>
    </div>
  );
}

function StateIcon({ state }: { state: SectionState }) {
  return (
    <span className="coach-state" data-state={state} aria-hidden="true">
      {state === 'done' && <Icon name="check" size={12} />}
      {state === 'partial' && <Icon name="alert" size={12} />}
    </span>
  );
}

function Tool({ icon, title, detail, badge, onClick }: { icon: IconName; title: string; detail: string; badge?: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="coach-tool" onClick={onClick}>
      <span className="coach-tool-icon" aria-hidden="true"><Icon name={icon} size={18} /></span>
      <span className="coach-tool-text">
        <span className="coach-tool-title">{title}{badge}</span>
        <span className="coach-tool-detail">{detail}</span>
      </span>
    </button>
  );
}

export function CoachPanel(props: CoachPanelProps) {
  const { doc, status, actions, progress, sections, counts, mustFix, improve, fit, layout, coverage, path, onPath, onGo, onDesign } = props;
  const t = useT();
  const { pages } = layout;
  const [top, ...rest] = actions;
  const later = rest.slice(0, 3);
  const paths = starterPaths(t);
  const guide = paths.find(p => p.id === path) ?? null;
  const coveragePct = coverage === null ? null : Math.round(coverage * 100);

  const applyAdvice = (a: FitAdvice) => {
    if (a.design) onDesign(a.design, a.design.template ? t(`templates.${a.design.template}.label`) : a.label);
    else if (a.section) onGo({ to: 'edit', section: a.section });
  };

  return (
    <div className="panel coach">
      <h1 className="panel-title">{t('coach.title')}</h1>
      <p className="panel-lead">{t('coach.lead')}</p>

      {/* ── Next best action ── */}
      <section className="card coach-next" aria-labelledby="coach-next-title">
        <div className="coach-head">
          <h2 id="coach-next-title" className="coach-h">{t('coach.next')}</h2>
          <span className={`chip ${CHIP[status.tone]}`}>{status.label}</span>
        </div>
        <p className="field-help" style={{ marginBottom: 12 }}>{status.detail}</p>
        {top && <ActionItem a={top} big onGo={onGo} />}
        {later.length > 0 && (
          <>
            <h3 className="coach-sub">{t('coach.after')}</h3>
            <ol className="coach-actions">
              {later.map(a => <li key={a.id}><ActionItem a={a} onGo={onGo} /></li>)}
            </ol>
          </>
        )}
        {rest.length > later.length && (
          <p className="field-help" style={{ marginTop: 8 }}>
            {t.n('coach.more', rest.length - later.length)}{' '}
            <button type="button" className="link-btn" onClick={() => onGo({ to: 'side', tab: 'review' })}>{t('coach.openReview')}</button>
          </p>
        )}
      </section>

      {/* ── At a glance ── */}
      <section className="coach-block" aria-labelledby="coach-glance-title">
        <h2 id="coach-glance-title" className="coach-h">{t('coach.glance')}</h2>
        <p className="field-help" style={{ marginBottom: 10 }}>{t('coach.glanceNote')}</p>
        <div className="coach-measures">
          <Measure
            label={t('coach.measures.essentials')}
            value={`${t.num(progress.done)} / ${t.num(progress.total)}`}
            tone={progress.done === progress.total ? 'ok' : undefined}
            meter={progress.done / progress.total}
            explain={t('coach.measures.essentialsHelp')}
            action={{ label: t('coach.measures.seeSections'), onClick: () => scrollToId('coach-sections') }}
          />
          <Measure
            label={t('coach.measures.findings')}
            value={mustFix ? t('coach.measures.mustFix', { n: mustFix }) : improve ? t('coach.measures.worth', { n: improve }) : t('coach.measures.none')}
            tone={mustFix ? 'danger' : improve ? 'warn' : 'ok'}
            explain={t('coach.measures.findingsHelp')}
            action={{ label: t('coach.openReview'), onClick: () => onGo({ to: 'side', tab: 'review' }) }}
          />
          <Measure
            label={t('coach.measures.fit')}
            value={fit.short}
            tone={fit.tone}
            meter={pages === 1 ? layout.fill : undefined}
            explain={t('coach.measures.fitHelp')}
            action={{ label: t('coach.measures.seeFit'), onClick: () => scrollToId('coach-page-fit') }}
          />
          <Measure
            label={t('coach.measures.keywords')}
            value={coveragePct === null ? t('coach.measures.noAd') : t('coach.measures.covered', { pct: coveragePct })}
            tone={coveragePct === null ? undefined : coveragePct >= 70 ? 'ok' : coveragePct >= 45 ? 'warn' : 'danger'}
            meter={coverage ?? undefined}
            explain={t('coach.measures.keywordsHelp')}
            action={{ label: t(coveragePct === null ? 'coach.measures.pasteAd' : 'coach.measures.openJob'), onClick: () => onGo({ to: 'side', tab: 'job' }) }}
          />
        </div>
      </section>

      {/* ── Page fit ── */}
      <section id="coach-page-fit" className="card coach-block" tabIndex={-1} aria-labelledby="coach-fit-title">
        <div className="coach-head">
          <h2 id="coach-fit-title" className="coach-h">{t('coach.fitCard.title')}</h2>
          <span className={`chip ${CHIP[fit.tone]}`}>{fit.short}</span>
        </div>
        <div className="coach-fit">
          <PageMinis doc={doc} pages={pages} />
          <div className="coach-fit-text">
            <p className="coach-action-title">{fit.title}</p>
            <p className="finding-detail">{fit.explain}</p>
            {fit.advice.length > 0 && (
              <>
                <p className="coach-sub" style={{ marginTop: 12 }}>{t('coach.fitCard.canDo')}</p>
                <div className="coach-advice">
                  {fit.advice.map(a => (
                    <button key={a.id} type="button" className="btn btn-sm" onClick={() => applyAdvice(a)}>
                      <Icon name={a.design ? 'layout' : 'edit'} size={14} />
                      {a.label}
                    </button>
                  ))}
                </div>
                {fit.advice.some(a => a.design) && <p className="field-help" style={{ marginTop: 6 }}>{t('coach.fitCard.layoutNote')}</p>}
              </>
            )}
            <button type="button" className="btn btn-sm btn-ghost" style={{ marginTop: 10, paddingLeft: 0 }} onClick={() => onGo({ to: 'side', tab: 'preview' })}>
              <Icon name="eye" size={14} />
              {t('coach.fitCard.inspect')}
            </button>
          </div>
        </div>
        <p className="field-help" style={{ marginTop: 10 }}>{t('coach.fitCard.note')}</p>
      </section>

      {/* ── Sections ── */}
      <section id="coach-sections" className="card coach-block" tabIndex={-1} aria-labelledby="coach-sections-title">
        <h2 id="coach-sections-title" className="coach-h" style={{ marginBottom: 4 }}>{t('coach.sectionsCard.title')}</h2>
        <ul className="coach-sections">
          {sections.map(s => {
            const c = counts[s.section];
            const name = t(`sections.${s.section}`);
            return (
              <li key={s.section} data-state={s.state}>
                <StateIcon state={s.state} />
                <div className="coach-section-text">
                  <p className="coach-section-name">
                    {name}
                    <span className="sr-only">: {t(STATE_KEY[s.state])}.</span>
                    {c && c.n > 0 && <span className={`tab-count ${c.level}`}>{t.num(c.n)}<span className="sr-only"> {t.n('sections.findings', c.n)}</span></span>}
                  </p>
                  <p className="field-help">{s.detail}</p>
                </div>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => onGo({ to: 'edit', section: s.section, target: s.target })} aria-label={t('coach.sectionsCard.editAria', { name })}>
                  {t('common.edit')}
                  <Icon name="chevronRight" size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── Starter guides ── */}
      <section className="card coach-block" aria-labelledby="coach-guides-title">
        <h2 id="coach-guides-title" className="coach-h" style={{ marginBottom: 4 }}>{t('coach.guides.title')}</h2>
        <p className="field-help" style={{ marginBottom: 10 }}>{t('coach.guides.lead')}</p>
        <div className="coach-paths" role="group" aria-label={t('coach.guides.label')}>
          {paths.map(p => (
            <button key={p.id} type="button" className="chip" aria-pressed={path === p.id} onClick={() => onPath(path === p.id ? null : p.id)}>
              {path === p.id && <Icon name="check" size={12} />}
              {p.label}
            </button>
          ))}
        </div>

        {guide && (
          <div className="coach-guide">
            <p className="finding-detail">{guide.blurb}</p>

            <p className="coach-sub">{t('coach.guides.focus')}</p>
            <ol className="coach-guide-focus">
              {guide.focus.map(f => {
                const name = t(`sections.${f.section}`);
                return (
                  <li key={f.section}>
                    <div>
                      <p className="coach-section-name">{name}</p>
                      <p className="field-help">{f.why}</p>
                    </div>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => onGo({ to: 'edit', section: f.section, target: f.section === 'profile' ? 'field:summary' : undefined })} aria-label={t('coach.guides.openAria', { name })}>
                      {t('common.open')}
                      <Icon name="chevronRight" size={14} />
                    </button>
                  </li>
                );
              })}
            </ol>

            <p className="coach-sub">{t('coach.guides.prompts')}</p>
            <ul className="coach-guide-list">{guide.prompts.map(q => <li key={q}>{q}</li>)}</ul>

            <p className="coach-sub">{t('coach.guides.shapes')}</p>
            <ul className="coach-guide-list coach-shapes" lang="en">{guide.shapes.map(s => <li key={s}>{s}</li>)}</ul>
            <p className="field-help">{t('coach.guides.shapesNote')}</p>

            {guide.template && (
              <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
                <p className="field-help" style={{ flex: 1, minWidth: 200 }}>
                  {t('coach.guides.template', { name: t(`templates.${guide.template.id}.label`) })} {guide.template.why}
                </p>
                {doc.design.template !== guide.template.id ? (
                  <button type="button" className="btn btn-sm" onClick={() => guide.template && onDesign({ template: guide.template.id }, t(`templates.${guide.template.id}.label`))}>
                    <Icon name="layout" size={14} />
                    {t('coach.guides.use')}
                  </button>
                ) : <span className="chip chip-ok"><Icon name="check" size={12} />{t('coach.guides.inUse')}</span>}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── Tools ── */}
      <section className="coach-block" aria-labelledby="coach-tools-title">
        <h2 id="coach-tools-title" className="coach-h" style={{ marginBottom: 10 }}>{t('coach.tools.title')}</h2>
        <div className="coach-tools">
          <Tool icon="eye" title={t('views.preview')} detail={t('coach.tools.preview')} onClick={() => onGo({ to: 'side', tab: 'preview' })} />
          <Tool
            icon="listCheck"
            title={t('views.review')}
            detail={t('coach.tools.review')}
            badge={mustFix + improve > 0 ? <span className={`tab-count ${mustFix ? 'danger' : 'warn'}`}>{t.num(mustFix + improve)}<span className="sr-only"> {t.n('views.toFix', mustFix + improve)}</span></span> : undefined}
            onClick={() => onGo({ to: 'side', tab: 'review' })}
          />
          <Tool icon="target" title={t('views.job')} detail={t('coach.tools.job')} onClick={() => onGo({ to: 'side', tab: 'job' })} />
          <Tool icon="mail" title={t('menu.coverLetter')} detail={t('coach.tools.letter')} onClick={() => onGo({ to: 'side', tab: 'letters' })} />
          <Tool icon="linkedin" title={t('letters.linkedin')} detail={t('coach.tools.linkedin')} onClick={() => onGo({ to: 'side', tab: 'linkedin' })} />
          <Tool icon="folder" title={t('menu.saved')} detail={t('coach.tools.saved')} onClick={() => onGo({ to: 'side', tab: 'saved' })} />
          <Tool icon="download" title={t('top.export')} detail={t('coach.tools.export')} onClick={() => onGo({ to: 'export' })} />
        </div>
      </section>
    </div>
  );
}
