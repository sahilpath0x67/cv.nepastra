'use client';

import { useState } from 'react';
import type { Change } from '@/lib/ai/proposals';
import { useT } from '@/lib/i18n/I18nProvider';
import { Icon } from '../ui/Icon';
import { Dialog } from '../ui/Overlay';

export function ProposalDialog({ title, changes, notes, onApply, onClose }: {
  title: string;
  changes: Change[];
  notes?: string[];
  onApply: (accepted: Change[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [picked, setPicked] = useState<Set<string>>(() => new Set(changes.filter(c => !c.risky).map(c => c.key)));
  const toggle = (key: string) => setPicked(s => {
    const n = new Set(s);
    if (n.has(key)) n.delete(key); else n.add(key);
    return n;
  });
  const count = picked.size;

  return (
    <Dialog
      title={title}
      subtitle={changes.length ? t('proposal.sub') : undefined}
      onClose={onClose}
      footer={
        <>
          {changes.length > 1 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicked(count === changes.length ? new Set() : new Set(changes.map(c => c.key)))}>
              {t(count === changes.length ? 'proposal.untickAll' : 'proposal.tickAll')}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{t('proposal.discard')}</button>
          <button type="button" className="btn btn-primary" disabled={!count} onClick={() => onApply(changes.filter(c => picked.has(c.key)))}>
            {t.n('proposal.apply', count)}
          </button>
        </>
      }
    >
      {notes?.map(n => <div className="notice" key={n} style={{ marginBottom: 10 }}><Icon name="info" size={16} style={{ flexShrink: 0, marginTop: 2 }} />{n}</div>)}
      {changes.length === 0 ? (
        <div className="empty" style={{ padding: '20px 8px' }}>
          <h3>{t('proposal.none')}</h3>
          <p>{t('proposal.noneBody')}</p>
        </div>
      ) : (
        changes.map(c => (
          <div className="change" key={c.key}>
            <div className="change-head">
              <label>
                <input type="checkbox" className="checkbox" checked={picked.has(c.key)} onChange={() => toggle(c.key)} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.label}</span>
              </label>
              {c.flags.length > 0 && <span className="chip chip-warn"><Icon name="alert" size={12} />{t('issues.check')}</span>}
            </div>
            {c.flags.map(f => <div className="flag" key={f}><Icon name="alert" size={14} style={{ flexShrink: 0, marginTop: 2 }} />{f}</div>)}
            <div className="change-cols">
              <div className="change-col">
                <h5>{t('proposal.before')}</h5>
                {c.before.length === 0 ? <p style={{ color: 'var(--text-3)' }}>{t('proposal.empty')}</p>
                  : c.before.length === 1 && c.key === 'summary' ? <p>{c.before[0]}</p>
                  : <ul>{c.before.map((b, i) => <li key={i}>{b}</li>)}</ul>}
              </div>
              <div className="change-col after">
                <h5>{t('proposal.after')}</h5>
                {c.key === 'summary' ? <p>{c.after[0]}</p> : <ul>{c.after.map((b, i) => <li key={i}>{b}</li>)}</ul>}
              </div>
            </div>
          </div>
        ))
      )}
    </Dialog>
  );
}
