'use client';

import { useMemo, useState } from 'react';
import type { LetterTone } from '@/lib/ai/contract';
import type { LinkedInState } from '@/lib/ai/useLinkedInDrafts';
import { findSlop } from '@/lib/guard';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Overlay';
import { LinkedInDrafts, type DraftTarget } from './LinkedInDrafts';

const TONES: { id: LetterTone; label: string }[] = [
  { id: 'direct', label: 'Direct' },
  { id: 'warm', label: 'Warm' },
  { id: 'brief', label: 'Brief' },
];

export function LettersPanel({
  letter, onLetter, letterFlags, hasJob, company, aiBusy, onWriteLetter, onDownloadLetter, onPrintLetter,
  linkedin, linkedinError, resumeSource, onLinkedInNote, onEditDraft, onResetDraft, onWriteLinkedIn, onDismissLinkedInError, onGoToJob, tab, onTab,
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
  /** Kept by the parent so the LinkedIn view stays open when you switch tabs and come back. */
  tab: 'letter' | 'linkedin';
  onTab: (tab: 'letter' | 'linkedin') => void;
}) {
  const setTab = onTab;
  const [tone, setTone] = useState<LetterTone>('direct');
  const toast = useToast();
  const slop = useMemo(() => findSlop(letter).filter(h => h.kind !== 'weak'), [letter]);
  const words = letter.trim() ? letter.trim().split(/\s+/).length : 0;

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copied.`);
    } catch {
      toast('Copy failed. Select the text and copy it manually.', { tone: 'error' });
    }
  };

  return (
    <div className="panel">
      <div className="row" style={{ marginBottom: 6, flexWrap: 'wrap' }}>
        <h1 className="panel-title">Letters</h1>
        <span className="spacer" />
        <div className="segmented" role="group" aria-label="Letter type">
          <button type="button" aria-pressed={tab === 'letter'} onClick={() => setTab('letter')}>Cover letter</button>
          <button type="button" aria-pressed={tab === 'linkedin'} onClick={() => setTab('linkedin')}>LinkedIn</button>
        </div>
      </div>

      {tab === 'letter' ? (
        <>
          <p className="panel-lead">
            Written from your resume{hasJob ? ` and the job ad${company ? ` for ${company}` : ''}` : ''}. Generic openers are rejected and any number you didn&rsquo;t supply is flagged.
          </p>

          {!hasJob && (
            <div className="notice" style={{ marginBottom: 12 }}>
              <Icon name="info" size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ flex: 1 }}>Letters are much better with the job ad. <button type="button" className="btn btn-sm btn-ghost" style={{ padding: 0, height: 'auto', color: 'var(--primary-text)' }} onClick={onGoToJob}>Add it in Job match</button></span>
            </div>
          )}

          <div className="row" style={{ flexWrap: 'wrap', marginBottom: 14 }}>
            <div className="segmented" role="group" aria-label="Tone">
              {TONES.map(t => <button key={t.id} type="button" aria-pressed={tone === t.id} onClick={() => setTone(t.id)}>{t.label}</button>)}
            </div>
            <span className="spacer" />
            <button type="button" className="btn btn-primary" onClick={() => onWriteLetter(tone)} disabled={!!aiBusy}>
              {aiBusy === 'letter' ? <span className="spinner" /> : <Icon name="pen" />}
              {letter.trim() ? 'Write a new draft' : 'Write draft'}
            </button>
          </div>

          {letterFlags.map(f => (
            <div className="flag" key={f}><Icon name="alert" size={16} style={{ flexShrink: 0, marginTop: 1 }} />{f}</div>
          ))}

          {letter.trim() || aiBusy === 'letter' ? (
            <>
              <textarea
                className="textarea letter-edit"
                value={letter}
                onChange={e => onLetter(e.target.value)}
                aria-label="Cover letter"
                style={{ marginTop: letterFlags.length ? 10 : 0 }}
                placeholder={aiBusy === 'letter' ? 'Writing…' : ''}
              />
              <div className="row" style={{ marginTop: 8, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-3)' }}>
                <span>{words} words</span>
                {slop.length > 0 && (
                  <span className="chip chip-warn" title={slop.map(s => `${s.match}: ${s.advice}`).join('\n')}>
                    {slop.length} stock phrase{slop.length === 1 ? '' : 's'}: {[...new Set(slop.map(s => s.match))].slice(0, 3).join(', ')}
                  </span>
                )}
                <span className="spacer" />
                <button type="button" className="btn btn-sm" onClick={() => copy(letter, 'Letter')} disabled={!letter.trim()}><Icon name="copy" size={14} />Copy</button>
                <button type="button" className="btn btn-sm" onClick={onDownloadLetter} disabled={!letter.trim()}><Icon name="download" size={14} />Word</button>
                <button type="button" className="btn btn-sm" onClick={onPrintLetter} disabled={!letter.trim()}><Icon name="printer" size={14} />PDF</button>
              </div>
            </>
          ) : (
            <div className="card"><div className="empty" style={{ padding: '28px 12px' }}><h3>No letter yet</h3><p>Pick a tone and write a draft. You can edit every word afterwards.</p></div></div>
          )}
        </>
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}
