'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useT } from '@/lib/i18n/I18nProvider';

/** Practical limits. CSS applies the same clamp (see .workspace in globals.css) so a resized window never hides a column. */
export const EDITOR_MIN = 340;
export const EDITOR_MAX = 960;
export const SIDE_MIN = 380;
/** Dragging this far past a limit hides that pane instead (released there). */
const COLLAPSE_PAST = 110;
const STEP = 16;
const BIG_STEP = 64;

/** Widest the editor may be right now: its cap, and enough room left for the side column. */
function maxFor(handle: HTMLElement): number {
  const workspace = handle.parentElement;
  const editor = handle.previousElementSibling as HTMLElement | null;
  if (!workspace || !editor) return EDITOR_MAX;
  const left = editor.getBoundingClientRect().left - workspace.getBoundingClientRect().left;
  return Math.max(EDITOR_MIN, Math.min(EDITOR_MAX, workspace.clientWidth - left - SIDE_MIN));
}

/**
 * Vertical divider between the editor and the side column. Drag with mouse,
 * pen or touch; arrow keys move it (Shift for bigger steps), Home/End jump to
 * the limits, and Enter or double-click resets it. Dragging well past either
 * limit and letting go hides that pane (the Layout menu and the strip left
 * behind bring it back). Hidden on phones, where the views stack instead.
 */
export function Resizer({ width, onChange, onCommit, onReset, onHide }: {
  /** Current editor width in px, or null for the default. */
  width: number | null;
  onChange: (px: number) => void;
  /** Called when a drag or key press ends, to save. */
  onCommit: (px: number) => void;
  onReset: () => void;
  /** Hide a pane: 'side' shows only the preview and tools, 'editor' only the editor. */
  onHide?: (show: 'editor' | 'side') => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startW: number; max: number; last: number; collapse: 'editor' | 'side' | null } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [collapse, setCollapse] = useState<'editor' | 'side' | null>(null);
  // The editor's real width, so screen readers hear the actual value even before the user resizes.
  const [measured, setMeasured] = useState<number | null>(null);
  useEffect(() => {
    const editor = ref.current?.previousElementSibling as HTMLElement | null;
    if (!editor) return;
    const ro = new ResizeObserver(() => setMeasured(Math.round(editor.getBoundingClientRect().width)));
    ro.observe(editor);
    return () => ro.disconnect();
  }, []);

  const current = () => {
    const editor = ref.current?.previousElementSibling as HTMLElement | null;
    return width ?? editor?.getBoundingClientRect().width ?? EDITOR_MIN;
  };
  const clamp = (px: number, max: number) => Math.round(Math.min(max, Math.max(EDITOR_MIN, px)));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !ref.current) return;
    e.preventDefault();
    ref.current.setPointerCapture(e.pointerId);
    const startW = current();
    drag.current = { startX: e.clientX, startW, max: maxFor(ref.current), last: startW, collapse: null };
    setDragging(true);
    document.body.classList.add('is-resizing');
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const raw = d.startW + e.clientX - d.startX;
    // Past the limit by a clear margin: show which pane will hide on release.
    const c = !onHide ? null : raw < EDITOR_MIN - COLLAPSE_PAST ? 'side' : raw > d.max + COLLAPSE_PAST ? 'editor' : null;
    if (c !== d.collapse) { d.collapse = c; setCollapse(c); }
    const next = clamp(raw, d.max);
    if (next !== d.last) {
      d.last = next;
      onChange(next);
    }
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    setCollapse(null);
    document.body.classList.remove('is-resizing');
    ref.current?.releasePointerCapture?.(e.pointerId);
    if (d.collapse && onHide) {
      // Put the width back so the pane returns at the size it had.
      onChange(d.startW);
      onHide(d.collapse);
      return;
    }
    if (d.last !== d.startW) onCommit(d.last);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const max = maxFor(ref.current);
    const w = current();
    const step = e.shiftKey ? BIG_STEP : STEP;
    let next: number | null = null;
    if (e.key === 'ArrowLeft') next = w - step;
    else if (e.key === 'ArrowRight') next = w + step;
    else if (e.key === 'Home') next = EDITOR_MIN;
    else if (e.key === 'End') next = max;
    else if (e.key === 'Enter') { e.preventDefault(); onReset(); return; }
    if (next === null) return;
    e.preventDefault();
    const clamped = clamp(next, max);
    onChange(clamped);
    onCommit(clamped);
  };

  const now = Math.round(width ?? measured ?? EDITOR_MIN);
  return (
    <div
      ref={ref}
      className="resizer"
      data-dragging={dragging || undefined}
      data-collapse={collapse || undefined}
      role="separator"
      aria-orientation="vertical"
      aria-controls="editor-column"
      aria-label={t('layout.resize')}
      aria-valuemin={EDITOR_MIN}
      aria-valuemax={EDITOR_MAX}
      aria-valuenow={now}
      aria-valuetext={t('layout.value', { n: now })}
      tabIndex={0}
      title={t('layout.title')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
    >
      <span className="resizer-grip" aria-hidden="true" />
    </div>
  );
}
