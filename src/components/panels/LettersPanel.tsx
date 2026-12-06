'use client';

import { useMemo, useState } from 'react';
import type { LetterTone } from '@/lib/ai/contract';
import type { LinkedInState } from '@/lib/ai/useLinkedInDrafts';
import { findSlop } from '@/lib/guard';
import { useT } from '@/lib/i18n/I18nProvider';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Overlay';
import { LinkedInDrafts, type DraftTarget } from './LinkedInDrafts';

const TONES: LetterTone[] = ['direct', 'warm', 'brief'];

export function LettersPanel({
  letter, onLetter, letterFlags, hasJob, company, aiBusy, onWriteLetter, onDownloadLetter, onPrintLetter,
  linkedin, linkedinError, resumeSource, onLinkedInNote, onEditDraft, onResetDraft, onWriteLinkedIn, onDismissLinkedInError, onGoToJob, tab, onTab, resumeLang,
}: {
  letter: string;
  onLetter: (text: string) => void;
  letterFlags: string[];
  hasJob: boolean;
  company: string;
  aiBusy: string | null;
  onWriteLetter: (tone: LetterTone) => void;
  onDownloadLetter: () => void;
  onPrintLetter: () => void;
  linkedin: LinkedInState;
  linkedinError: { message: string; target?: DraftTarget } | null;
  resumeSource: string;
  onLinkedInNote: (note: string) => void;
  onEditDraft: (target: DraftTarget, text: string) => void;
  onResetDraft: (target: DraftTarget) => void;
  onWriteLinkedIn: (target?: DraftTarget) => void;
  onDismissLinkedInError: () => void;
  onGoToJob: () => void;
  /** Kept by the parent so the LinkedIn view stays open when you switch views and come back. */
  tab: 'letter' | 'linkedin';
  onTab: (tab: 'letter' | 'linkedin') => void;
  /** Name of the resume's language, which AI drafts are written in. */
  resumeLang: string;
}) {
  const t = useT();
  /** Writing by hand, without the AI: shows the editor before there's any text. */
  const [manual, setManual] = useState(false);
  const [tone, setTone] = useState<LetterTone>('direct');
  const toast = useToast();
  const slop = useMemo(() => findSlop(letter).filter(h => h.kind !== 'weak'), [letter]);
  const words = letter.trim() ? letter.trim().split(/\s+/).length : 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      toast(t('letters.copied'));
    } catch {
      toast(t('common.copyFailed'), { tone: 'error' });
    }
  };

  return (
    <div className="panel">
      <div className="row" style={{ marginBottom: 6, flexWrap: 'wrap' }}>
        <h1 className="panel-title">{t('letters.title')}</h1>
        <span className="spacer" />
        <div className="segmented" role="group" aria-label={t('letters.type')}>
          <button type="button" aria-pressed={tab === 'letter'} onClick={() => onTab('letter')}>{t('letters.cover')}</button>
          <button type="button" aria-pressed={tab === 'linkedin'} onClick={() => onTab('linkedin')}>{t('letters.linkedin')}</button>
        </div>
      </div>
      {/* AI follows the resume's language, never the interface language, so the checks for invented facts see the same text the user wrote. */}
      <p className="field-help" style={{ marginBottom: 14 }}>{t('letters.aiLanguage', { lang: resumeLang })}</p>

      {tab === 'letter' ? (
        <>
          <p className="panel-lead">{hasJob && company.trim() ? t('letters.leadCompany', { company: company.trim() }) : t('letters.lead')}</p>

          {!hasJob && (
            <div className="notice" style={{ marginBottom: 12 }}>
              <Icon name="info" size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ flex: 1 }}>
                {t('letters.needJob')}{' '}
                <button type="button" className="link-btn" onClick={onGoToJob}>{t('letters.addJob')}</button>
              </span>
            </div>
          )}

          <div className="row" style={{ flexWrap: 'wrap', marginBottom: 14 }}>
            <div className="segmented" role="group" aria-label={t('letters.tone')}>
              {TONES.map(id => <button key={id} type="button" aria-pressed={tone === id} onClick={() => setTone(id)}>{t(`letters.tones.${id}`)}</button>)}
            </div>
            <span className="spacer" />
            {!letter.trim() && !manual && (
              <button type="button" className="btn btn-ghost" onClick={() => setManual(true)}>{t('letters.writeOwn')}</button>
            )}
            <button type="button" className="btn btn-primary" onClick={() => onWriteLetter(tone)} disabled={!!aiBusy}>
              {aiBusy === 'letter' ? <span className="spinner" /> : <Icon name="pen" />}
              {t(letter.trim() ? 'letters.writeAgain' : 'letters.write')}
            </button>
          </div>

          {letterFlags.map(f => (
            <div className="flag" key={f}><Icon name="alert" size={16} style={{ flexShrink: 0, marginTop: 1 }} />{f}</div>
          ))}

          {letter.trim() || manual || aiBusy === 'letter' ? (
            <>
              <textarea
                className="textarea letter-edit"
                value={letter}
                onChange={e => onLetter(e.target.value)}
                aria-label={t('letters.editLabel')}
                style={{ marginTop: letterFlags.length ? 10 : 0 }}
                placeholder={aiBusy === 'letter' ? t('letters.writing') : ''}
              />
              <div className="row" style={{ marginTop: 8, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-3)' }}>
                <span>{t.n('profile.words', words)}</span>
                {slop.length > 0 && (
                  <span className="chip chip-warn" title={slop.map(s => `${s.match}: ${s.advice}`).join('\n')}>
                    {t.n('letters.stock', slop.length, { list: [...new Set(slop.map(s => s.match))].slice(0, 3).join(', ') })}
                  </span>
                )}
                <span className="spacer" />
                <button type="button" className="btn btn-sm" onClick={copy} disabled={!letter.trim()}><Icon name="copy" size={14} />{t('common.copy')}</button>
                <button type="button" className="btn btn-sm" onClick={onDownloadLetter} disabled={!letter.trim()}><Icon name="download" size={14} />{t('letters.word')}</button>
                <button type="button" className="btn btn-sm" onClick={onPrintLetter} disabled={!letter.trim()}><Icon name="printer" size={14} />{t('letters.pdf')}</button>
              </div>
            </>
          ) : (
            <div className="card"><div className="empty" style={{ padding: '28px 12px' }}><h3>{t('letters.emptyTitle')}</h3><p>{t('letters.emptyBody')}</p></div></div>
          )}
        </>
      ) : (
        <LinkedInDrafts
          state={linkedin}
          resumeSource={resumeSource}
          aiBusy={aiBusy}
          error={linkedinError}
          onNote={onLinkedInNote}
          onEdit={onEditDraft}
          onReset={onResetDraft}
          onWrite={onWriteLinkedIn}
          onDismissError={onDismissLinkedInError}
        />
      )}
    </div>
  );
}
