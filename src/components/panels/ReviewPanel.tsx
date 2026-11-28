'use client';

import { useState } from 'react';
import type { Finding, Section, Severity } from '@/lib/resume/review';
import { Icon } from '../ui/Icon';

const SECTION_LABEL: Record<Section, string> = {
  profile: 'Profile', experience: 'Experience', education: 'Education', projects: 'Projects', skills: 'Skills', more: 'More', design: 'Design',
};

const GROUPS: { severity: Severity; title: string; note?: string }[] = [
  { severity: 'fix', title: 'Must fix' },
  { severity: 'improve', title: 'Worth improving' },
  { severity: 'tip', title: 'Tips', note: 'Style suggestions. Ignore any that don’t suit your market.' },
];

function FindingRow({ f, isDismissed, onGo, onToggle }: {
  f: Finding;
  isDismissed: boolean;
  onGo: (f: Finding) => void;
  onToggle: (id: string) => void;
}) {
  return (
    <li className={`finding${isDismissed ? ' finding-dismissed' : ''}`}>
      <span className={`finding-icon sev-${f.severity}`} aria-hidden="true">
        <Icon name={f.severity === 'fix' ? 'alert' : f.severity === 'improve' ? 'circle' : 'info'} />
      </span>
      <div className="finding-text">
        <p className="finding-title">{f.title}</p>
        <p className="finding-detail">{f.why}</p>
        {f.quote && f.quote.length > 20 && <p className="finding-quote">&ldquo;{f.quote}{f.quote.length >= 80 ? '…' : ''}&rdquo;</p>}
        {!isDismissed && (
          <>
            <p className="finding-fix"><span className="finding-label">How to fix:</span> {f.fix}</p>
            <p className="finding-ignore">{f.ignore}</p>
          </>
        )}
      </div>
      <div className="finding-actions">
        <button type="button" className="btn btn-sm" onClick={() => onGo(f)}>
          Go to {SECTION_LABEL[f.section]}
          <Icon name="chevronRight" size={14} />
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => onToggle(f.id)} aria-label={`${isDismissed ? 'Restore' : 'Dismiss'}: ${f.title}`}>
          <Icon name={isDismissed ? 'undo' : 'x'} size={14} />
          {isDismissed ? 'Restore' : 'Dismiss'}
        </button>
      </div>
    </li>
  );
}

export function ReviewPanel({ findings, dismissed, pages, aiBusy, canPolish, onGo, onDismiss, onRestore, onRestoreAll, onPolish }: {
  findings: Finding[];
  dismissed: Set<string>;
  pages: number;
  aiBusy: string | null;
  canPolish: boolean;
  onGo: (f: Finding) => void;
  onDismiss: (id: string) => void;
  onRestore: (id: string) => void;
  onRestoreAll: (ids: string[]) => void;
  onPolish: () => void;
}) {
  const [showDismissed, setShowDismissed] = useState(false);
  const active = findings.filter(f => !dismissed.has(f.id));
  const hidden = findings.filter(f => dismissed.has(f.id));
  const fix = active.filter(f => f.severity === 'fix').length;
  const improve = active.filter(f => f.severity === 'improve').length;

  return (
    <div className="panel">
      <h1 className="panel-title">Review</h1>
      <p className="panel-lead">
        Checks run as you type. Each finding says what triggered it and how to fix it. Nothing here is a score to game; dismiss anything that doesn&rsquo;t apply.
      </p>

      <div className="summary-strip">
        <div className="stat"><div className="stat-num sev-fix">{fix}</div><div className="stat-label">Must fix</div></div>
        <div className="stat"><div className="stat-num sev-improve">{improve}</div><div className="stat-label">Worth improving</div></div>
        <div className="stat"><div className="stat-num">{pages}</div><div className="stat-label">{pages === 1 ? 'Page' : 'Pages'}</div></div>
      </div>

      {active.length === 0 ? (
        <div className="card">
          <div className="empty" style={{ padding: '28px 12px' }}>
            <h2 className="empty-title">Nothing to flag</h2>
            <p>
              {hidden.length > 0 ? `${hidden.length} dismissed ${hidden.length === 1 ? 'finding is' : 'findings are'} listed below. ` : 'The basics are covered. '}
              Read it once out loud before you send it; that catches what checks can&rsquo;t.
            </p>
          </div>
        </div>
      ) : (
        GROUPS.map(g => {
          const list = active.filter(f => f.severity === g.severity);
          if (!list.length) return null;
          return (
            <section key={g.severity} className="finding-group" aria-labelledby={`group-${g.severity}`}>
              <h2 id={`group-${g.severity}`} className="finding-group-title">
                <span className={`sev-${g.severity}`} aria-hidden="true"><Icon name={g.severity === 'fix' ? 'alert' : g.severity === 'improve' ? 'circle' : 'info'} size={15} /></span>
                {g.title}
                <span className="tab-count">{list.length}</span>
              </h2>
              {g.note && <p className="field-help" style={{ marginBottom: 6 }}>{g.note}</p>}
              <ul className="card finding-list">
                {list.map(f => <FindingRow key={f.id} f={f} isDismissed={false} onGo={onGo} onToggle={onDismiss} />)}
              </ul>
            </section>
          );
        })
      )}

      {hidden.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div className="row">
            <button type="button" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }} onClick={() => setShowDismissed(s => !s)} aria-expanded={showDismissed} aria-controls="dismissed-findings">
              <Icon name={showDismissed ? 'chevronDown' : 'chevronRight'} size={14} />
              Dismissed ({hidden.length})
            </button>
            <span className="spacer" />
            {showDismissed && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRestoreAll(hidden.map(f => f.id))}>
                <Icon name="undo" size={14} />
                Restore all
              </button>
            )}
          </div>
          {showDismissed && (
            <ul id="dismissed-findings" className="card finding-list" style={{ marginTop: 6 }}>
              {hidden.map(f => <FindingRow key={f.id} f={f} isDismissed onGo={onGo} onToggle={onRestore} />)}
            </ul>
          )}
          <p className="field-help" style={{ marginTop: 6 }}>Dismissals are saved in this browser for this resume only; they don&rsquo;t change the resume. A finding about a specific bullet, date or phrase comes back if you edit that text.</p>
        </div>
      )}

      <div className="card" style={{ marginTop: 20 }}>
        <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h2 className="card-title" style={{ marginBottom: 4 }}>AI edit, with guard rails</h2>
            <p style={{ color: 'var(--text-2)', fontSize: 13 }}>
              Rewrites your summary and bullets for clarity. It may not add numbers, tools or results you didn&rsquo;t write, and banned stock phrases are rejected. You review every change before it&rsquo;s applied.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={onPolish} disabled={!!aiBusy || !canPolish} title={!canPolish ? 'Add some experience or a summary first' : undefined}>
            {aiBusy === 'all' ? <span className="spinner" /> : <Icon name="pen" />}
            {aiBusy === 'all' ? 'Working' : 'Edit whole resume'}
          </button>
        </div>
        {!canPolish && <p className="field-help" style={{ marginTop: 8 }}>Add some experience or a summary first.</p>}
      </div>
    </div>
  );
}
