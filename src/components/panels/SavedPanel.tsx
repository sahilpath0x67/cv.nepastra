'use client';

import Link from 'next/link';
import type { User } from 'firebase/auth';
import type { SavedResume } from '@/lib/cloud';
import { Icon } from '../ui/Icon';

function when(ts: number): string {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} h ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function SavedPanel({ user, ready, items, loading, error, currentId, isLinked, saving, onSave, onOpen, onDuplicate, onDelete, onRetry }: {
  user: User | null;
  ready: boolean;
  items: SavedResume[];
  loading: boolean;
  error: string | null;
  currentId: string;
  isLinked: boolean;
  saving: boolean;
  onSave: () => void;
  onOpen: (item: SavedResume) => void;
  onDuplicate: (item: SavedResume) => void;
  onDelete: (item: SavedResume) => void;
  onRetry: () => void;
}) {
  if (!ready) return <div className="panel"><p className="field-help">Loading…</p></div>;

  if (!user) {
    return (
      <div className="panel">
        <h1 className="panel-title">Saved resumes</h1>
        <p className="panel-lead">Your current resume is saved in this browser. Sign in to keep several versions and open them on any device.</p>
        <div className="card">
          <div className="empty" style={{ padding: '24px 12px' }}>
            <Icon name="cloud" size={28} style={{ color: 'var(--text-3)', margin: '0 auto 10px' }} />
            <h3>Keep a copy in your account</h3>
            <p style={{ marginBottom: 16 }}>Free. Email or Google.</p>
            <Link href="/auth?next=/" className="btn btn-primary">Sign in</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <h1 className="panel-title">Saved resumes</h1>
      <p className="panel-lead">
        {isLinked ? 'The resume you are editing syncs to your account automatically.' : 'Save the resume you are editing to sync it to your account. Keep one version per kind of job.'}
      </p>

      {!isLinked && (
        <button type="button" className="btn btn-primary" onClick={onSave} disabled={saving} style={{ marginBottom: 16 }}>
          {saving ? <span className="spinner" /> : <Icon name="cloud" />}
          Save current resume
        </button>
      )}

      {error && (
        <div className="form-error row" style={{ marginBottom: 12 }}>
          <span style={{ flex: 1 }}>{error}</span>
          <button type="button" className="btn btn-sm" onClick={onRetry}>Retry</button>
        </div>
      )}

      {loading && !items.length ? (
        <p className="field-help">Loading your resumes…</p>
      ) : items.length === 0 ? (
        <div className="card"><div className="empty" style={{ padding: '24px 12px' }}><h3>No saved resumes</h3><p>Saved versions appear here.</p></div></div>
      ) : (
        items.map(item => {
          const current = item.id === currentId;
          return (
            <div key={item.id} className={`saved-item${current ? ' current' : ''}`}>
              <Icon name="fileText" size={20} style={{ color: 'var(--text-3)', flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</p>
                <p className="field-help">
                  {[item.doc.profile.title, when(item.updatedAt)].filter(Boolean).join(' · ')}
                  {current && <span className="chip chip-primary" style={{ height: 18, marginLeft: 8, fontSize: 11 }}>Editing</span>}
                </p>
              </div>
              <div className="row" style={{ gap: 4 }}>
                {!current && <button type="button" className="btn btn-sm" onClick={() => onOpen(item)}>Open</button>}
                <button type="button" className="btn btn-sm btn-ghost btn-icon" onClick={() => onDuplicate(item)} aria-label={`Duplicate ${item.label}`} title="Duplicate"><Icon name="copy" size={14} /></button>
                <button type="button" className="btn btn-sm btn-ghost btn-icon" onClick={() => onDelete(item)} aria-label={`Delete ${item.label}`} title="Delete"><Icon name="trash" size={14} /></button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
