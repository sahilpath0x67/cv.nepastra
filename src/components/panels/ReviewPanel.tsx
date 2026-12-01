'use client';

import { useState } from 'react';
import { useT } from '@/lib/i18n/I18nProvider';
import type { Finding, Severity } from '@/lib/resume/review';
import { Icon } from '../ui/Icon';

const GROUPS: { severity: Severity; title: 'review.mustFix' | 'review.worth' | 'review.tips'; note?: 'review.tipsNote' }[] = [
  { severity: 'fix', title: 'review.mustFix' },
  { severity: 'improve', title: 'review.worth' },
  { severity: 'tip', title: 'review.tips', note: 'review.tipsNote' },
];

const icon = (s: Severity) => (s === 'fix' ? 'alert' : s === 'improve' ? 'circle' : 'info');

/**
 * One finding. The title names the problem and the fix says what to change,
 * so those stay visible with the actions; why it was flagged, the quoted text
 * and when to ignore it are one click away.
 */
function FindingRow({ f, isDismissed, onGo, onToggle }: {
  f: Finding;
  isDismissed: boolean;
  onGo: (f: Finding) => void;
  onToggle: (id: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const detailsId = `finding-${f.id}`;
  return (
    <li className={`finding${isDismissed ? ' finding-dismissed' : ''}`}>
      <span className={`finding-icon sev-${f.severity}`} aria-hidden="true"><Icon name={icon(f.severity)} /></span>
      <div className="finding-text">
        <p className="finding-title">{f.title}</p>
        {!isDismissed && <p className="finding-fix">{f.fix}</p>}
        <button type="button" className="finding-more" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(o => !o)}>
          <Icon name={open ? 'chevronDown' : 'chevronRight'} size={13} />
          {t('review.details')}
        </button>
        {open && (
          <div id={detailsId} className="finding-details">
            <p className="finding-detail">{f.why}</p>
            {f.quote && f.quote.length > 20 && <p className="finding-quote">“{f.quote}{f.quote.length >= 80 ? '…' : ''}”</p>}
            <p className="finding-ignore">{f.ignore}</p>
          </div>
        )}
      </div>
      <div className="finding-actions">
        <button type="button" className="btn btn-sm" onClick={() => onGo(f)}>
          {t('review.goTo', { name: t(`sections.${f.section}`) })}
          <Icon name="chevronRight" size={14} />
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => onToggle(f.id)} aria-label={t(isDismissed ? 'review.restoreAria' : 'review.dismissAria', { title: f.title })}>
          <Icon name={isDismissed ? 'undo' : 'x'} size={14} />
          {t(isDismissed ? 'review.restore' : 'common.dismiss')}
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
  const t = useT();
  const [showDismissed, setShowDismissed] = useState(false);
  const active = findings.filter(f => !dismissed.has(f.id));
  const hidden = findings.filter(f => dismissed.has(f.id));
  const fix = active.filter(f => f.severity === 'fix').length;
  const improve = active.filter(f => f.severity === 'improve').length;

  return (
    <div className="panel">
      <h1 className="panel-title">{t('review.title')}</h1>
      <p className="panel-lead">{t('review.lead')}</p>

      <div className="summary-strip">
        <div className="stat"><div className="stat-num sev-fix">{t.num(fix)}</div><div className="stat-label">{t('review.mustFix')}</div></div>
        <div className="stat"><div className="stat-num sev-improve">{t.num(improve)}</div><div className="stat-label">{t('review.worth')}</div></div>
        <div className="stat"><div className="stat-num">{t.num(pages)}</div><div className="stat-label">{t.n('review.page', pages)}</div></div>
      </div>

      {active.length === 0 ? (
        <div className="card">
          <div className="empty" style={{ padding: '28px 12px' }}>
            <h2 className="empty-title">{t('review.nothing')}</h2>
            <p>{hidden.length > 0 ? `${t.n('review.nothingDismissed', hidden.length)} ` : ''}{t('review.nothingBody')}</p>
          </div>
        </div>
      ) : (
        GROUPS.map(g => {
          const items = active.filter(f => f.severity === g.severity);
          if (!items.length) return null;
          return (
            <section key={g.severity} className="finding-group" aria-labelledby={`group-${g.severity}`}>
              <h2 id={`group-${g.severity}`} className="finding-group-title">
                <span className={`sev-${g.severity}`} aria-hidden="true"><Icon name={icon(g.severity)} size={15} /></span>
                {t(g.title)}
                <span className="tab-count">{t.num(items.length)}</span>
              </h2>
              {g.note && <p className="field-help" style={{ marginBottom: 6 }}>{t(g.note)}</p>}
              <ul className="card finding-list">
                {items.map(f => <FindingRow key={f.id} f={f} isDismissed={false} onGo={onGo} onToggle={onDismiss} />)}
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
              {t('review.dismissed', { n: hidden.length })}
            </button>
            <span className="spacer" />
            {showDismissed && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRestoreAll(hidden.map(f => f.id))}>
                <Icon name="undo" size={14} />
                {t('review.restoreAll')}
              </button>
            )}
          </div>
          {showDismissed && (
            <ul id="dismissed-findings" className="card finding-list" style={{ marginTop: 6 }}>
              {hidden.map(f => <FindingRow key={f.id} f={f} isDismissed onGo={onGo} onToggle={onRestore} />)}
            </ul>
          )}
          <p className="field-help" style={{ marginTop: 6 }}>{t('review.dismissedNote')}</p>
        </div>
      )}

      <div className="card" style={{ marginTop: 22 }}>
        <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h2 className="card-title" style={{ marginBottom: 4 }}>{t('review.aiTitle')}</h2>
            <p className="field-help">{t('review.aiBody')}</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={onPolish} disabled={!!aiBusy || !canPolish} title={!canPolish ? t('review.aiNeeds') : undefined}>
            {aiBusy === 'all' ? <span className="spinner" /> : <Icon name="pen" />}
            {aiBusy === 'all' ? t('common.working') : t('review.aiButton')}
          </button>
        </div>
        {!canPolish && <p className="field-help" style={{ marginTop: 8 }}>{t('review.aiNeeds')}</p>}
      </div>
    </div>
  );
}
