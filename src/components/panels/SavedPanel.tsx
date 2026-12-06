'use client';

import Link from 'next/link';
import type { User } from 'firebase/auth';
import type { SavedResume } from '@/lib/cloud';
import type { Translator } from '@/lib/i18n/core';
import { useT } from '@/lib/i18n/I18nProvider';
import { Icon } from '../ui/Icon';

function when(t: Translator, ts: number): string {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60_000) return t('saved.justNow');
  const rtf = new Intl.RelativeTimeFormat(t.tag, { numeric: 'auto', style: 'short' });
  if (diff < 3_600_000) return rtf.format(-Math.floor(diff / 60_000), 'minute');
  if (diff < 86_400_000) return rtf.format(-Math.floor(diff / 3_600_000), 'hour');
  return new Date(ts).toLocaleDateString(t.tag, { day: 'numeric', month: 'short', year: 'numeric' });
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
  const t = useT();
  if (!ready) return <div className="panel"><p className="field-help">{t('common.loading')}</p></div>;

  if (!user) {
    return (
      <div className="panel">
        <h1 className="panel-title">{t('saved.title')}</h1>
        <p className="panel-lead">{t('saved.leadSignedOut')}</p>
        <div className="card">
          <div className="empty" style={{ padding: '24px 12px' }}>
            <Icon name="cloud" size={28} style={{ color: 'var(--text-3)', margin: '0 auto 10px' }} />
            <h3>{t('saved.signInTitle')}</h3>
            <p style={{ marginBottom: 16 }}>{t('saved.signInBody')}</p>
            <Link href="/auth?next=/builder" className="btn btn-primary">{t('saved.signIn')}</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <h1 className="panel-title">{t('saved.title')}</h1>
      <p className="panel-lead">{t(isLinked ? 'saved.leadLinked' : 'saved.leadUnlinked')}</p>

      {user.isAnonymous && (
        <div className="saved-guest" role="note">
          <Icon name="info" size={16} />
          <div>
            <p>{t('saved.guestNote')}</p>
            <Link href="/auth?next=/builder" className="btn btn-sm">{t('saved.guestAction')}</Link>
          </div>
        </div>
      )}

      {!isLinked && (
        <button type="button" className="btn btn-primary" onClick={onSave} disabled={saving} style={{ marginBottom: 16 }}>
          {saving ? <span className="spinner" /> : <Icon name="cloud" />}
          {t('saved.saveCurrent')}
        </button>
      )}

      {error && (
        <div className="form-error row" style={{ marginBottom: 12 }}>
          <span style={{ flex: 1 }}>{error}</span>
          <button type="button" className="btn btn-sm" onClick={onRetry}>{t('common.retry')}</button>
        </div>
      )}

      {loading && !items.length ? (
        <p className="field-help">{t('saved.loadingList')}</p>
      ) : items.length === 0 ? (
        <div className="card"><div className="empty" style={{ padding: '24px 12px' }}><h3>{t('saved.emptyTitle')}</h3><p>{t('saved.emptyBody')}</p></div></div>
      ) : (
        items.map(item => {
          const current = item.id === currentId;
          return (
            <div key={item.id} className={`saved-item${current ? ' current' : ''}`}>
              <Icon name="fileText" size={20} style={{ color: 'var(--text-3)', flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</p>
                <p className="field-help">
                  {[item.doc.profile.title, when(t, item.updatedAt)].filter(Boolean).join(' · ')}
                  {current && <span className="chip chip-primary" style={{ height: 18, marginLeft: 8, fontSize: 11 }}>{t('saved.editing')}</span>}
                </p>
              </div>
              <div className="row" style={{ gap: 4 }}>
                {!current && <button type="button" className="btn btn-sm" onClick={() => onOpen(item)}>{t('common.open')}</button>}
                <button type="button" className="btn btn-sm btn-ghost btn-icon" onClick={() => onDuplicate(item)} aria-label={t('saved.duplicateAria', { name: item.label })} title={t('saved.duplicate')}><Icon name="copy" size={14} /></button>
                <button type="button" className="btn btn-sm btn-ghost btn-icon" onClick={() => onDelete(item)} aria-label={t('saved.deleteAria', { name: item.label })} title={t('common.delete')}><Icon name="trash" size={14} /></button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
