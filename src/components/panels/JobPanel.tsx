'use client';

import { useMemo, useState } from 'react';
import type { Translator } from '@/lib/i18n/core';
import { useT } from '@/lib/i18n/I18nProvider';
import { matchJob, type MatchTerm } from '@/lib/resume/match';
import { AreaField, TextField } from '../ui/Field';
import { Icon } from '../ui/Icon';

export interface JobState {
  description: string;
  company: string;
  recipient: string;
  /** Keys of keyword-coverage terms the user set aside. */
  ignored: string[];
}

/** Why a term is listed, in the interface language. */
function termWhy(t: Translator, term: MatchTerm): string {
  const parts = [t.n('job.term.mentions', term.count)];
  if (term.named) parts.push(t('job.term.named'));
  if (term.found) parts.push(t('job.term.found', { as: term.foundAs ?? term.term }));
  else if (term.partial) parts.push(t('job.term.partial'));
  else if (term.words === 2) {
    const [a, b] = term.term.toLowerCase().split(/[\s-]+/);
    parts.push(t('job.term.pair', { a, b }));
  } else parts.push(t(term.words > 1 ? 'job.term.phrase' : 'job.term.word'));
  return parts.join(' ');
}

function TermDetail({ term, onToggleIgnore }: { term: MatchTerm; onToggleIgnore: (key: string) => void }) {
  const t = useT();
  return (
    <div className="term-detail" role="region" aria-label={t('job.term.about', { term: term.term })}>
      <p className="finding-title">{term.term}</p>
      <p className="finding-detail">{termWhy(t, term)}</p>
      {!term.found && !term.ignored && (
        <p className="finding-detail">
          <span className="finding-label">{t('job.term.fix')}</span>{' '}
          {term.partial ? t('job.term.fixPartial', { term: term.term }) : t('job.term.fixMissing')}
        </p>
      )}
      <p className="finding-ignore">{t(term.ignored ? 'job.term.ignoredNote' : 'job.term.ignoreNote')}</p>
      <button type="button" className="btn btn-sm btn-ghost" style={{ marginTop: 6, paddingLeft: 0 }} onClick={() => onToggleIgnore(term.key)}>
        <Icon name={term.ignored ? 'undo' : 'x'} size={14} />
        {t(term.ignored ? 'job.term.count' : 'job.term.ignore')}
      </button>
    </div>
  );
}

export function JobPanel({ job, onJob, resumeText, aiBusy, missingFromAI, onTailor, onLetter }: {
  job: JobState;
  onJob: (patch: Partial<JobState>) => void;
  resumeText: string;
  aiBusy: string | null;
  missingFromAI: string[];
  onTailor: () => void;
  onLetter: () => void;
}) {
  const t = useT();
  const report = useMemo(
    () => (job.description.trim().length > 80 ? matchJob(job.description, resumeText, { company: job.company, ignored: job.ignored }) : null),
    [job.description, job.company, job.ignored, resumeText],
  );
  const [showFound, setShowFound] = useState(false);
  const [showIgnored, setShowIgnored] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const pct = report ? Math.round(report.coverage * 100) : 0;
  const terms = report?.terms ?? [];
  const missing = terms.filter(x => !x.found && !x.ignored);
  const found = terms.filter(x => x.found && !x.ignored);
  const ignored = terms.filter(x => x.ignored);
  const counted = missing.length + found.length;

  const toggleIgnore = (key: string) => {
    const set = new Set(job.ignored);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    onJob({ ignored: [...set] });
    setSelected(null);
  };

  const chips = (items: MatchTerm[], tone: string) => (
    <>
      <div className="term-list">
        {items.map(x => (
          <button key={x.key} type="button" className={`chip ${tone}`} aria-pressed={selected === x.key} onClick={() => setSelected(s => (s === x.key ? null : x.key))}>
            {x.found && !x.ignored && <Icon name="check" size={12} />}
            {x.term}
            {x.partial && !x.ignored && <span aria-label={t('job.separately')}> ~</span>}
          </button>
        ))}
      </div>
      {items.map(x => (selected === x.key ? <TermDetail key={x.key} term={x} onToggleIgnore={toggleIgnore} /> : null))}
    </>
  );

  return (
    <div className="panel">
      <h1 className="panel-title">{t('job.title')}</h1>
      <p className="panel-lead">{t('job.lead')}</p>

      <div className="card stack">
        <div className="grid-2">
          <TextField label={t('job.company')} hint={t('common.optional')} value={job.company} onChange={v => onJob({ company: v })} placeholder={t('job.companyPlaceholder')} />
          <TextField label={t('job.manager')} hint={t('common.optional')} value={job.recipient} onChange={v => onJob({ recipient: v })} placeholder={t('job.managerPlaceholder')} />
        </div>
        <AreaField label={t('job.description')} minRows={8} value={job.description} onChange={v => onJob({ description: v })} placeholder={t('job.descriptionPlaceholder')} />
        {job.description.trim().length > 0 && job.description.trim().length < 80 && <p className="field-help">{t('job.tooShort')}</p>}
      </div>

      {report && (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <p className="card-title" style={{ margin: 0 }}>{t('job.coverage')}</p>
            <span className="spacer" />
            <span className={`chip ${pct >= 70 ? 'chip-ok' : pct >= 45 ? 'chip-warn' : 'chip-danger'}`}>{t.num(pct)}%</span>
          </div>
          <div className="meter" aria-hidden="true"><div style={{ width: `${pct}%` }} /></div>
          <p className="field-help" style={{ marginTop: 8 }}>{t.n('job.coverageHelp', counted, { pct })}</p>
          {report.excluded.length > 0 && <p className="field-help" style={{ marginTop: 4 }}>{t('job.excluded', { terms: t.join(report.excluded.map(e => `“${e.term}”`)) })}</p>}

          {missing.length > 0 && (
            <>
              <p className="field-label" style={{ marginTop: 14, marginBottom: 6 }}>{t('job.missing')}</p>
              {chips(missing, 'chip-warn')}
              <p className="field-help" style={{ marginTop: 6 }}>{t('job.selectHint')}</p>
            </>
          )}
          {found.length > 0 && (
            <>
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 12, paddingLeft: 0 }} onClick={() => setShowFound(s => !s)} aria-expanded={showFound}>
                <Icon name={showFound ? 'chevronDown' : 'chevronRight'} size={14} />
                {t('job.covered', { n: found.length })}
              </button>
              {showFound && <div style={{ marginTop: 6 }}>{chips(found, 'chip-ok')}</div>}
            </>
          )}
          {ignored.length > 0 && (
            <>
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8, paddingLeft: 0, display: 'flex' }} onClick={() => setShowIgnored(s => !s)} aria-expanded={showIgnored}>
                <Icon name={showIgnored ? 'chevronDown' : 'chevronRight'} size={14} />
                {t('job.ignored', { n: ignored.length })}
              </button>
              {showIgnored && <div style={{ marginTop: 6 }}>{chips(ignored, '')}</div>}
            </>
          )}
        </div>
      )}

      {missingFromAI.length > 0 && (
        <div className="card" style={{ marginTop: 12 }}>
          <p className="card-title">{t('job.aiMissing')}</p>
          <p className="field-help" style={{ marginBottom: 8 }}>{t('job.aiMissingHelp')}</p>
          <div className="term-list">{missingFromAI.map(x => <span key={x} className="chip">{x}</span>)}</div>
        </div>
      )}

      <div className="row" style={{ marginTop: 16, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" disabled={!!aiBusy || job.description.trim().length < 80} onClick={onTailor}>
          {aiBusy === 'tailor' ? <span className="spinner" /> : <Icon name="target" />}
          {t('job.tailor')}
        </button>
        <button type="button" className="btn" disabled={!!aiBusy} onClick={onLetter}>
          <Icon name="mail" />
          {t('job.letter')}
        </button>
      </div>
    </div>
  );
}
