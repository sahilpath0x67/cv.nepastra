'use client';

import { useState } from 'react';
import type { Change } from '@/lib/ai/proposals';
import { Icon } from '../ui/Icon';
import { Dialog } from '../ui/Overlay';

export function ProposalDialog({ title, changes, notes, onApply, onClose }: {
  title: string;
  changes: Change[];
  notes?: string[];
  onApply: (accepted: Change[]) => void;
  onClose: () => void;
}) {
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
      subtitle={changes.length
        ? 'Nothing is changed until you apply. Changes flagged for facts you didn’t provide start unticked.'
        : undefined}
      onClose={onClose}
      footer={
        <>
          {changes.length > 1 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicked(count === changes.length ? new Set() : new Set(changes.map(c => c.key)))}>
              {count === changes.length ? 'Untick all' : 'Tick all'}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Discard</button>
          <button type="button" className="btn btn-primary" disabled={!count} onClick={() => onApply(changes.filter(c => picked.has(c.key)))}>
            Apply {count} change{count === 1 ? '' : 's'}
          </button>
        </>
      }
    >
      {notes?.map(n => <div className="notice" key={n} style={{ marginBottom: 10 }}><Icon name="info" size={16} style={{ flexShrink: 0, marginTop: 2 }} />{n}</div>)}
      {changes.length === 0 ? (
        <div className="empty" style={{ padding: '20px 8px' }}>
          <h3>No changes suggested</h3>
          <p>The AI had nothing to improve without adding facts. That usually means the text is already clear, or there isn&rsquo;t enough detail to work with.</p>
        </div>
      ) : (
        changes.map(c => (
          <div className="change" key={c.key}>
            <div className="change-head">
              <label>
                <input type="checkbox" className="checkbox" checked={picked.has(c.key)} onChange={() => toggle(c.key)} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.label}</span>
              </label>
              {c.flags.length > 0 && <span className="chip chip-warn"><Icon name="alert" size={12} />Check</span>}
            </div>
            {c.flags.map(f => <div className="flag" key={f}><Icon name="alert" size={14} style={{ flexShrink: 0, marginTop: 2 }} />{f}</div>)}
            <div className="change-cols">
              <div className="change-col">
                <h5>Before</h5>
                {c.before.length === 0 ? <p style={{ color: 'var(--text-3)' }}>Empty</p>
                  : c.before.length === 1 && c.key === 'summary' ? <p>{c.before[0]}</p>
                  : <ul>{c.before.map((b, i) => <li key={i}>{b}</li>)}</ul>}
              </div>
              <div className="change-col after">
                <h5>After</h5>
                {c.key === 'summary' ? <p>{c.after[0]}</p> : <ul>{c.after.map((b, i) => <li key={i}>{b}</li>)}</ul>}
              </div>
            </div>
          </div>
        ))
      )}
    </Dialog>
  );
}
