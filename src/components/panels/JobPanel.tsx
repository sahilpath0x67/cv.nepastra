'use client';

import { useMemo, useState } from 'react';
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

function TermDetail({ t, onToggleIgnore }: { t: MatchTerm; onToggleIgnore: (key: string) => void }) {
  return (
    <div className="term-detail" role="region" aria-label={`About ${t.term}`}>
      <p className="finding-title">{t.term}</p>
      <p className="finding-detail">{t.why}</p>
      {!t.found && !t.ignored && (
        <p className="finding-detail">
          <span className="finding-label">Fix:</span>{' '}
          {t.partial
            ? `If it describes your work, use the phrase "${t.term}" where it applies.`
            : 'If you have this experience, use the ad’s wording in a bullet or your skills. If you don’t, leave it out.'}
        </p>
      )}
      <p className="finding-ignore">
        {t.ignored
          ? 'Ignored: not counted in the coverage figure.'
          : 'Ignore it if it isn’t a skill (a place, a benefit, the employer’s product) or doesn’t apply to you. Ignored terms don’t count toward coverage.'}
      </p>
      <button type="button" className="btn btn-sm btn-ghost" style={{ marginTop: 6, paddingLeft: 0 }} onClick={() => onToggleIgnore(t.key)}>
        <Icon name={t.ignored ? 'undo' : 'x'} size={14} />
        {t.ignored ? 'Count it again' : 'Ignore this term'}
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
  const report = useMemo(
    () => (job.description.trim().length > 80 ? matchJob(job.description, resumeText, { company: job.company, ignored: job.ignored }) : null),
    [job.description, job.company, job.ignored, resumeText],
  );
  const [showFound, setShowFound] = useState(false);
  const [showIgnored, setShowIgnored] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const pct = report ? Math.round(report.coverage * 100) : 0;
  const terms = report?.terms ?? [];
  const missing = terms.filter(t => !t.found && !t.ignored);
  const found = terms.filter(t => t.found && !t.ignored);
  const ignored = terms.filter(t => t.ignored);
  const counted = missing.length + found.length;

  const toggleIgnore = (key: string) => {
    const set = new Set(job.ignored);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    onJob({ ignored: [...set] });
    setSelected(null);
  };

  const chips = (list: MatchTerm[], tone: string) => (
    <>
      <div className="term-list">
        {list.map(t => (
          <button
            key={t.key}
            type="button"
            className={`chip ${tone}`}
            aria-pressed={selected === t.key}
            onClick={() => setSelected(s => (s === t.key ? null : t.key))}
          >
            {t.found && !t.ignored && <Icon name="check" size={12} />}
            {t.term}
            {t.partial && !t.ignored && <span aria-label="words found separately"> ~</span>}
          </button>
        ))}
      </div>
      {list.map(t => (selected === t.key ? <TermDetail key={t.key} t={t} onToggleIgnore={toggleIgnore} /> : null))}
    </>
  );

  return (
    <div className="panel">
      <h1 className="panel-title">Match a job</h1>
      <p className="panel-lead">Paste a job ad to see which of its key terms your resume already uses, then tailor the resume or write a cover letter for it.</p>

      <div className="card stack">
        <div className="grid-2">
          <TextField label="Company" hint="Optional" value={job.company} onChange={v => onJob({ company: v })} placeholder="Company name" />
          <TextField label="Hiring manager" hint="Optional" value={job.recipient} onChange={v => onJob({ recipient: v })} placeholder="Name, if you know it" />
        </div>
        <AreaField label="Job description" minRows={8} value={job.description} onChange={v => onJob({ description: v })} placeholder="Paste the full job ad, including requirements." />
      </div>

      {report && (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <p className="card-title" style={{ margin: 0 }}>Keyword coverage</p>
            <span className="spacer" />
            <span className={`chip ${pct >= 70 ? 'chip-ok' : pct >= 45 ? 'chip-warn' : 'chip-danger'}`}>{pct}%</span>
          </div>
          <div className="meter" aria-hidden="true"><div style={{ width: `${pct}%` }} /></div>
          <p className="field-help" style={{ marginTop: 8 }}>
            {counted} {counted === 1 ? 'term' : 'terms'} from the ad, weighted by how often each appears; names of tools and standards count extra. {pct}% of that weight appears in your resume.
            This is keyword coverage, not an ATS score, and it doesn&rsquo;t predict whether you&rsquo;ll be shortlisted. Use it to spot gaps; don&rsquo;t chase 100%. Add a term only if it&rsquo;s true for you.
          </p>
          {report.excluded.length > 0 && (
            <p className="field-help" style={{ marginTop: 4 }}>
              Left out: {report.excluded.map(e => `“${e.term}”`).join(', ')} (matches the company name you entered).
            </p>
          )}

          {missing.length > 0 && (
            <>
              <p className="field-label" style={{ marginTop: 14, marginBottom: 6 }}>Not on your resume</p>
              {chips(missing, 'chip-warn')}
              <p className="field-help" style={{ marginTop: 6 }}>Select a term to see why it&rsquo;s listed. ~ means each word appears in your resume, but not as one phrase.</p>
            </>
          )}
          {found.length > 0 && (
            <>
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 12, paddingLeft: 0 }} onClick={() => setShowFound(s => !s)} aria-expanded={showFound}>
                <Icon name={showFound ? 'chevronDown' : 'chevronRight'} size={14} />
                Already covered ({found.length})
              </button>
              {showFound && <div style={{ marginTop: 6 }}>{chips(found, 'chip-ok')}</div>}
            </>
          )}
          {ignored.length > 0 && (
            <>
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8, paddingLeft: 0, display: 'flex' }} onClick={() => setShowIgnored(s => !s)} aria-expanded={showIgnored}>
                <Icon name={showIgnored ? 'chevronDown' : 'chevronRight'} size={14} />
                Ignored ({ignored.length})
              </button>
              {showIgnored && <div style={{ marginTop: 6 }}>{chips(ignored, '')}</div>}
            </>
          )}
        </div>
      )}

      {missingFromAI.length > 0 && (
        <div className="card" style={{ marginTop: 12 }}>
          <p className="card-title">Requirements the AI couldn&rsquo;t find in your resume</p>
          <p className="field-help" style={{ marginBottom: 8 }}>If you have this experience, add it in your own words. If not, leave it out.</p>
          <div className="term-list">{missingFromAI.map(t => <span key={t} className="chip">{t}</span>)}</div>
        </div>
      )}

      <div className="row" style={{ marginTop: 16, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" disabled={!!aiBusy || job.description.trim().length < 80} onClick={onTailor}>
          {aiBusy === 'tailor' ? <span className="spinner" /> : <Icon name="target" />}
          Tailor resume to this job
        </button>
        <button type="button" className="btn" disabled={!!aiBusy} onClick={onLetter}>
          <Icon name="mail" />
          Write cover letter
        </button>
      </div>
      {job.description.trim().length > 0 && job.description.trim().length < 80 && (
        <p className="field-help" style={{ marginTop: 8 }}>Paste the whole ad; that&rsquo;s too short to match against.</p>
      )}
    </div>
  );
}
