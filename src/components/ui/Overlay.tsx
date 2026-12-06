'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '@/lib/i18n/I18nProvider';
import { Icon, type IconName } from './Icon';
import { useBackClose } from './useBackClose';

/* ── Menu ─────────────────────────────────────────────────────────────────── */

export function Menu({
  anchor,
  open,
  onClose,
  label,
  align = 'end',
  children,
}: {
  anchor: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  label: string;
  align?: 'start' | 'end';
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      const m = ref.current;
      if (!a || !m) return;
      const w = m.offsetWidth;
      const h = m.offsetHeight;
      let left = align === 'end' ? a.right - w : a.left;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      let top = a.bottom + 6;
      if (top + h > window.innerHeight - 8 && a.top - h - 6 > 8) top = a.top - h - 6;
      setPos({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, anchor, align]);

  useEffect(() => {
    if (!open) return;
    // Items can be hidden at some widths (see .only-md in globals.css): only visible ones take focus.
    const visibleItems = () => [...(ref.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])].filter(el => el.getClientRects().length > 0);
    visibleItems()[0]?.focus();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchor.current?.contains(t)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        anchor.current?.focus();
      }
      // Tabbing out of an open menu closes it, as native menus do.
      if (e.key === 'Tab') onClose();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = visibleItems();
        const i = items.indexOf(document.activeElement as HTMLElement);
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, anchor]);

  if (!open) return null;
  return createPortal(
    <div ref={ref} className="menu" role="menu" aria-label={label} style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden', top: 0, left: 0 }}>
      {children}
    </div>,
    document.body,
  );
}

export function MenuItem({ icon, children, hint, onSelect, disabled, danger, lang, checked, radio, className }: {
  /** Extra classes, e.g. .only-md to show an item only where the top bar has no button for it. */
  className?: string;
  /** Language of the label, when it differs from the interface (the language picker). */
  lang?: string;
  /** Set for options that are on or off, so screen readers announce the state. */
  checked?: boolean;
  /** With `checked`: one of a set (menuitemradio) rather than a toggle (menuitemcheckbox). */
  radio?: boolean;
  icon?: IconName;
  children: ReactNode;
  hint?: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role={checked === undefined ? 'menuitem' : radio ? 'menuitemradio' : 'menuitemcheckbox'}
      aria-checked={checked}
      className={className ? `menu-item ${className}` : 'menu-item'}
      onClick={onSelect}
      disabled={disabled}
      lang={lang}
      style={danger ? { color: 'var(--danger)' } : undefined}
    >
      {icon && <Icon name={icon} />}
      <span>{children}</span>
      {hint && <span className="menu-hint">{hint}</span>}
    </button>
  );
}

/* ── Dialog ───────────────────────────────────────────────────────────────── */

export function Dialog({
  title,
  subtitle,
  onClose,
  children,
  footer,
  small,
  wide,
}: {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  small?: boolean;
  /** For galleries: nearly the full viewport width. */
  wide?: boolean;
}) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  // Back (Android system back, browser back) closes the dialog instead of leaving the page.
  useBackClose(true, onClose);
  // Callers pass inline arrows, so keep the latest in a ref: the setup below must run once per
  // opening, or every parent re-render (autosave, picking a template) would steal focus back.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, textarea, button:not([data-close])')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key === 'Tab' && ref.current) {
        const nodes = [...ref.current.querySelectorAll<HTMLElement>('button, input, textarea, select, a[href]')].filter(n => !n.hasAttribute('disabled'));
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="scrim" onPointerDown={e => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`dialog${small ? ' dialog-sm' : ''}${wide ? ' dialog-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="dialog-head row" style={{ alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id="dialog-title" className="dialog-title">{title}</h2>
            {subtitle && <p className="dialog-sub">{subtitle}</p>}
          </div>
          <button type="button" data-close className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="x" />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ── Toasts ───────────────────────────────────────────────────────────────── */

interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'error';
  action?: { label: string; run: () => void };
}

type Notify = (message: string, opts?: { tone?: 'info' | 'error'; action?: ToastItem['action']; ms?: number }) => void;

const ToastContext = createContext<Notify>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => setItems(list => list.filter(t => t.id !== id)), []);
  const notify = useCallback<Notify>((message, opts = {}) => {
    const id = ++counter.current;
    setItems(list => [...list.slice(-2), { id, message, tone: opts.tone ?? 'info', action: opts.action }]);
    setTimeout(() => dismiss(id), opts.ms ?? (opts.action ? 7000 : opts.tone === 'error' ? 6000 : 3200));
  }, [dismiss]);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map(item => (
          <div key={item.id} className={`toast${item.tone === 'error' ? ' error' : ''}`} role={item.tone === 'error' ? 'alert' : 'status'}>
            <span className="toast-msg">{item.message}</span>
            {item.action && (
              <button type="button" onClick={() => { item.action?.run(); dismiss(item.id); }}>
                {item.action.label}
              </button>
            )}
            <button type="button" onClick={() => dismiss(item.id)} aria-label={t('common.dismiss')} style={{ textDecoration: 'none', opacity: 0.7 }}>
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
