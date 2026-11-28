'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
  /** Count or status shown after the label. Give it its own screen-reader text. */
  badge?: ReactNode;
}

const tabId = (prefix: string, id: string) => `${prefix}-tab-${id}`;
const panelId = (prefix: string) => `${prefix}-panel`;

/**
 * ARIA tabs with automatic activation: one tab stop, arrow keys / Home / End
 * move and select. The selected tab scrolls into view, and a fade on either
 * edge shows when more tabs are hidden (narrow screens).
 */
export function TabList<T extends string>({ items, selected, onSelect, label, idPrefix }: {
  items: TabItem<T>[];
  selected: T;
  onSelect: (id: T) => void;
  label: string;
  idPrefix: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdges({ start: el.scrollLeft > 2, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', update); ro.disconnect(); };
  }, []);

  useEffect(() => {
    const list = ref.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !tab) return;
    // Scroll only the tab strip, never the page.
    const left = tab.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft) list.scrollLeft = left - 16;
    else if (left + tab.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = left + tab.offsetWidth - list.clientWidth + 16;
  }, [selected]);

  const onKeyDown = (e: KeyboardEvent) => {
    const i = items.findIndex(t => t.id === selected);
    const n = e.key === 'ArrowRight' ? (i + 1) % items.length
      : e.key === 'ArrowLeft' ? (i - 1 + items.length) % items.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? items.length - 1
      : -1;
    if (n < 0) return;
    e.preventDefault();
    onSelect(items[n].id);
    document.getElementById(tabId(idPrefix, items[n].id))?.focus();
  };

  return (
    <div ref={ref} className="tabs" role="tablist" aria-label={label} data-fade-start={edges.start} data-fade-end={edges.end} onKeyDown={onKeyDown}>
      {items.map(t => (
        <button
          key={t.id}
          id={tabId(idPrefix, t.id)}
          type="button"
          role="tab"
          className="tab"
          aria-selected={t.id === selected}
          aria-controls={panelId(idPrefix)}
          tabIndex={t.id === selected ? 0 : -1}
          onClick={() => onSelect(t.id)}
        >
          {t.label}
          {t.badge}
        </button>
      ))}
    </div>
  );
}

/** Props for the panel a TabList controls. */
export function tabPanelProps(idPrefix: string, selected: string) {
  return { role: 'tabpanel' as const, id: panelId(idPrefix), 'aria-labelledby': tabId(idPrefix, selected) };
}
