'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LINKEDIN_ANGLES, LINKEDIN_LIMITS, type LinkedInAngle, type LinkedInPart } from '@/lib/ai/contract';
import { checkDraft } from '@/lib/ai/linkedin';
import type { DraftState, LinkedInState } from '@/lib/ai/useLinkedInDrafts';
import { numbersIn } from '@/lib/guard';
import { useT } from '@/lib/i18n/I18nProvider';
import { issueTexts, problemTexts } from '@/lib/i18n/text';
import { TextField } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Overlay';

export type DraftTarget = { part: LinkedInPart; angle: LinkedInAngle };

const NOTE_MAX = 300;
const ROWS: Record<LinkedInPart, number> = { headline: 3, about: 10 };

/** Clipboard API first; falls back to a hidden textarea where it is unavailable (older mobile browsers, plain http). */
async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      el.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function DraftCard({ d, source, sourceNumbers, busy, disabled, onEdit, onReset, onAnother }: {
  d: DraftState;
  source: string;
  sourceNumbers: Set<string>;
  busy: boolean;
  disabled: boolean;
  onEdit: (text: string) => void;
  onReset: () => void;
  onAnother: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const angleLabel = t(`linkedin.angles.${d.angle}.label`);
  const limit = LINKEDIN_LIMITS[d.part];
  const length = d.text.length;
  const over = length > limit;
  const edited = d.text !== d.original;
  // Re-checked on every edit with the same rules the server used, then worded in the interface language.
  const check = useMemo(() => checkDraft(d.part, d.text, source, sourceNumbers, d.original), [d.part, d.text, d.original, source, sourceNumbers]);
  const flags = [...issueTexts(t, check.issues), ...problemTexts(t, check.extra)];
  const countId = `count-${d.part}-${d.angle}`;

  const copy = async () => {
    if (await copyToClipboard(d.text)) {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
      const done = t(d.part === 'headline' ? 'linkedin.copiedHeadline' : 'linkedin.copiedAbout');
      toast(over ? `${done} ${t('linkedin.overLimit')}` : done);
    } else {
      toast(t('common.copyFailed'), { tone: 'error' });
    }
  };

  return (
    <div className={`card draft${busy ? ' draft-busy' : ''}`} aria-busy={busy}>
      <div className="row draft-head">
        <p className="card-title" style={{ margin: 0 }}>{angleLabel}</p>
        {edited && <span className="chip" style={{ height: 20, fontSize: 11 }}>{t('linkedin.edited')}</span>}
        <span className="spacer" />
        <span id={countId} className={`field-hint${over ? ' count-over' : ''}`}>
          {t.num(length)} / {t.num(limit)}{over ? ` (${t('linkedin.over', { n: length - limit })})` : ''}
        </span>
      </div>
      <p className="field-help" style={{ marginBottom: 8 }}>{t(`linkedin.angles.${d.angle}.hint`)}</p>
      <textarea
        className="textarea draft-edit"
        value={d.text}
        rows={ROWS[d.part]}
        onChange={e => onEdit(e.target.value)}
        aria-label={t(d.part === 'headline' ? 'linkedin.headlineAria' : 'linkedin.aboutAria', { angle: angleLabel })}
        aria-describedby={countId}
        aria-invalid={over || undefined}
        readOnly={busy}
      />
      {flags.length > 0 && (
        <div style={{ marginTop: 8 }}>
          {flags.map(f => <div className="flag" key={f}><Icon name="alert" size={16} style={{ flexShrink: 0, marginTop: 1 }} />{f}</div>)}
        </div>
      )}
      <div className="row draft-actions">
        <button type="button" className="btn btn-sm btn-primary" onClick={copy} disabled={!d.text.trim()}>
          <Icon name={copied ? 'check' : 'copy'} size={14} />
          {t(copied ? 'common.copied' : 'common.copy')}
        </button>
        <button type="button" className="btn btn-sm" onClick={onAnother} disabled={disabled}>
          {busy ? <span className="spinner" /> : <Icon name="refresh" size={14} />}
          {t(busy ? 'linkedin.writing' : 'linkedin.another')}
        </button>
        {edited && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={onReset} disabled={busy}>
            <Icon name="undo" size={14} />
            {t('linkedin.undoEdits')}
          </button>
        )}
      </div>
    </div>
  );
}

export function LinkedInDrafts({ state, resumeSource, aiBusy, error, onNote, onEdit, onReset, onWrite, onDismissError }: {
  state: LinkedInState;
  /** The resume as sent to the AI, for re-checking drafts as they're edited. */
  resumeSource: string;
  aiBusy: string | null;
  error: { message: string; target?: DraftTarget } | null;
  onNote: (note: string) => void;
  onEdit: (target: DraftTarget, text: string) => void;
  onReset: (target: DraftTarget) => void;
  onWrite: (target?: DraftTarget) => void;
  onDismissError: () => void;
}) {
  const t = useT();
  const note = state.note;
  const source = `${resumeSource}\n${note.trim()}`;
  const sourceNumbers = useMemo(() => numbersIn(source), [source]);
  const writingAll = aiBusy === 'linkedin';
  const noteTooLong = note.length > NOTE_MAX;
  const has = state.drafts.length > 0;
  const total = LINKEDIN_ANGLES.headline.length + LINKEDIN_ANGLES.about.length;
  const sections: Record<LinkedInPart, { title: string; help: string }> = {
    headline: { title: t('linkedin.headlines'), help: t('linkedin.headlinesHelp', { max: LINKEDIN_LIMITS.headline }) },
    about: { title: t('linkedin.about'), help: t('linkedin.aboutHelp', { max: LINKEDIN_LIMITS.about }) },
  };

  return (
    <>
      <p className="panel-lead">{t('linkedin.lead')}</p>

      <div className="card stack">
        <TextField
          label={t('linkedin.note')}
          hint={t('linkedin.noteHint', { n: note.length, max: NOTE_MAX })}
          value={note}
          onChange={onNote}
          placeholder={t('linkedin.notePlaceholder')}
          help={noteTooLong ? <span style={{ color: 'var(--danger)' }}>{t('linkedin.noteTooLong', { max: NOTE_MAX })}</span> : t('linkedin.noteHelp')}
        />
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {has && <span className="field-help">{t('linkedin.replaceHint')}</span>}
          <span className="spacer" />
          <button type="button" className="btn btn-primary" onClick={() => onWrite()} disabled={!!aiBusy || noteTooLong}>
            {writingAll ? <span className="spinner" /> : <Icon name="pen" />}
            {t(writingAll ? 'linkedin.writing' : has ? 'linkedin.writeAgain' : 'linkedin.write')}
          </button>
        </div>
      </div>

      {error && (
        <div className="flag" role="alert" style={{ marginTop: 12, flexWrap: 'wrap' }}>
          <Icon name="alert" size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span style={{ flex: 1, minWidth: 180 }}>
            {t(error.target ? 'linkedin.errorOne' : 'linkedin.errorAll')} {error.message}{has ? ` ${t('linkedin.keptDrafts')}` : ''}
          </span>
          <span className="row" style={{ gap: 4 }}>
            <button type="button" className="btn btn-sm" onClick={() => onWrite(error.target)} disabled={!!aiBusy || noteTooLong}>
              <Icon name="refresh" size={14} />{t('common.tryAgain')}
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onDismissError} aria-label={t('linkedin.dismissError')}><Icon name="x" size={14} /></button>
          </span>
        </div>
      )}

      {!has && (
        <div className="card" style={{ marginTop: 12 }} aria-live="polite">
          <div className="empty" style={{ padding: '28px 12px' }}>
            {writingAll ? (
              <>
                <span className="spinner" style={{ display: 'block', margin: '0 auto 10px' }} />
                <h3>{t.n('linkedin.writingAll', total)}</h3>
                <p>{t('linkedin.writingBody')}</p>
              </>
            ) : (
              <>
                <h3>{t('linkedin.emptyTitle')}</h3>
                <p>{t('linkedin.emptyBody')}</p>
              </>
            )}
          </div>
        </div>
      )}

      {(['headline', 'about'] as const).map(part => {
        const drafts = state.drafts.filter(d => d.part === part);
        if (!drafts.length) return null;
        return (
          <section key={part} className="draft-section" aria-label={sections[part].title}>
            <h2 className="field-label" style={{ fontSize: 13.5 }}>{sections[part].title}</h2>
            <p className="field-help" style={{ marginBottom: 8 }}>{sections[part].help}</p>
            {drafts.map(d => {
              const target = { part: d.part, angle: d.angle };
              const busy = writingAll || aiBusy === `linkedin:${d.part}:${d.angle}`;
              return (
                <DraftCard
                  key={`${d.part}:${d.angle}`}
                  d={d}
                  source={source}
                  sourceNumbers={sourceNumbers}
                  busy={busy}
                  disabled={!!aiBusy || noteTooLong}
                  onEdit={text => onEdit(target, text)}
                  onReset={() => onReset(target)}
                  onAnother={() => onWrite(target)}
                />
              );
            })}
          </section>
        );
      })}
    </>
  );
}
