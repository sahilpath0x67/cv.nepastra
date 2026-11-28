'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LINKEDIN_ANGLES, LINKEDIN_LIMITS, type LinkedInAngle, type LinkedInPart } from '@/lib/ai/contract';
import { checkDraft } from '@/lib/ai/linkedin';
import type { DraftState, LinkedInState } from '@/lib/ai/useLinkedInDrafts';
import { numbersIn } from '@/lib/guard';
import { TextField } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Overlay';

export type DraftTarget = { part: LinkedInPart; angle: LinkedInAngle };

const NOTE_MAX = 300;
const fmt = (n: number) => n.toLocaleString('en');

const SECTIONS: Record<LinkedInPart, { title: string; help: string; rows: number }> = {
  headline: { title: 'Headlines', help: `LinkedIn allows ${fmt(LINKEDIN_LIMITS.headline)} characters. The headline shows next to your name in search and comments.`, rows: 3 },
  about: { title: 'About', help: `LinkedIn allows ${fmt(LINKEDIN_LIMITS.about)} characters. Only the opening lines show before "see more", so lead with what matters most.`, rows: 10 },
};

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
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const angle = LINKEDIN_ANGLES[d.part].find(a => a.id === d.angle)!;
  const limit = LINKEDIN_LIMITS[d.part];
  const length = d.text.length;
  const over = length > limit;
  const edited = d.text !== d.original;
  // Re-checked on every edit with the same rules the server used.
  const { flags } = useMemo(() => checkDraft(d.part, d.text, source, sourceNumbers, d.original), [d.part, d.text, d.original, source, sourceNumbers]);
  const countId = `count-${d.part}-${d.angle}`;

  const copy = async () => {
    if (await copyToClipboard(d.text)) {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
      toast(`${d.part === 'headline' ? 'Headline' : 'About section'} copied.${over ? ' It is over LinkedIn’s limit, so trim it before pasting.' : ''}`);
    } else {
      toast('Copy failed. Select the text and copy it manually.', { tone: 'error' });
    }
  };

  return (
    <div className={`card draft${busy ? ' draft-busy' : ''}`} aria-busy={busy}>
      <div className="row draft-head">
        <p className="card-title" style={{ margin: 0 }}>{angle.label}</p>
        {edited && <span className="chip" style={{ height: 20, fontSize: 11 }}>Edited</span>}
        <span className="spacer" />
        <span id={countId} className={`field-hint${over ? ' count-over' : ''}`}>
          {fmt(length)} / {fmt(limit)}{over ? ` (${fmt(length - limit)} over)` : ''}
        </span>
      </div>
      <p className="field-help" style={{ marginBottom: 8 }}>{angle.hint}</p>
      <textarea
        className="textarea draft-edit"
        value={d.text}
        rows={SECTIONS[d.part].rows}
        onChange={e => onEdit(e.target.value)}
        aria-label={`${angle.label} ${d.part === 'headline' ? 'headline' : 'About section'}`}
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
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="btn btn-sm" onClick={onAnother} disabled={disabled}>
          {busy ? <span className="spinner" /> : <Icon name="refresh" size={14} />}
          {busy ? 'Writing' : 'Another version'}
        </button>
        {edited && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={onReset} disabled={busy}>
            <Icon name="undo" size={14} />
            Undo my edits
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
  const note = state.note;
  const source = `${resumeSource}\n${note.trim()}`;
  const sourceNumbers = useMemo(() => numbersIn(source), [source]);
  const writingAll = aiBusy === 'linkedin';
  const noteTooLong = note.length > NOTE_MAX;
  const has = state.drafts.length > 0;
  const total = LINKEDIN_ANGLES.headline.length + LINKEDIN_ANGLES.about.length;

  return (
    <>
      <p className="panel-lead">
        Headline and About drafts in your own voice, written only from your resume. Each takes a different angle. Edit any of them, ask for another version, and copy the one you like. Nothing here changes your resume or posts to LinkedIn.
      </p>

      <div className="card stack">
        <TextField
          label="Anything to steer it?"
          hint={`Optional · ${note.length}/${NOTE_MAX}`}
          value={note}
          onChange={onNote}
          placeholder="e.g. Looking for remote backend roles in payments"
          help={noteTooLong
            ? <span style={{ color: 'var(--danger)' }}>Shorten the note to {NOTE_MAX} characters.</span>
            : 'Treated as your own words, like the resume. It can set direction; the AI still won’t add employers, skills or results.'}
        />
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className="field-help">{has ? 'Writing again replaces every draft. You can restore the previous ones afterwards.' : `Writes ${LINKEDIN_ANGLES.headline.length} headlines and ${LINKEDIN_ANGLES.about.length} About drafts.`}</span>
          <span className="spacer" />
          <button type="button" className="btn btn-primary" onClick={() => onWrite()} disabled={!!aiBusy || noteTooLong}>
            {writingAll ? <span className="spinner" /> : <Icon name="pen" />}
            {writingAll ? 'Writing' : has ? 'Write all again' : 'Write drafts'}
          </button>
        </div>
      </div>

      {error && (
        <div className="flag" role="alert" style={{ marginTop: 12, flexWrap: 'wrap' }}>
          <Icon name="alert" size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span style={{ flex: 1, minWidth: 180 }}>
            {error.target ? 'Couldn’t write another version. ' : 'Couldn’t write the drafts. '}
            {error.message}{has ? ' Your current drafts are unchanged.' : ''}
          </span>
          <span className="row" style={{ gap: 4 }}>
            <button type="button" className="btn btn-sm" onClick={() => onWrite(error.target)} disabled={!!aiBusy || noteTooLong}>
              <Icon name="refresh" size={14} />Try again
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onDismissError} aria-label="Dismiss error"><Icon name="x" size={14} /></button>
          </span>
        </div>
      )}

      {!has && (
        <div className="card" style={{ marginTop: 12 }} aria-live="polite">
          <div className="empty" style={{ padding: '28px 12px' }}>
            {writingAll ? (
              <>
                <span className="spinner" style={{ display: 'block', margin: '0 auto 10px' }} />
                <h3>Writing {total} drafts</h3>
                <p>Each one is checked for numbers, names and stock phrases that aren&rsquo;t from your resume, and repaired once if needed.</p>
              </>
            ) : (
              <>
                <h3>Nothing written yet</h3>
                <p>Works best once your experience section has real bullets.</p>
              </>
            )}
          </div>
        </div>
      )}

      {(['headline', 'about'] as const).map(part => {
        const drafts = state.drafts.filter(d => d.part === part);
        if (!drafts.length) return null;
        return (
          <section key={part} className="draft-section" aria-label={SECTIONS[part].title}>
            <h2 className="field-label" style={{ fontSize: 13 }}>{SECTIONS[part].title}</h2>
            <p className="field-help" style={{ marginBottom: 8 }}>{SECTIONS[part].help}</p>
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
