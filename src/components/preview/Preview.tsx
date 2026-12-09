'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { FIRST_PAGE_FLOW, MM, NEXT_PAGE_FLOW, PAGE_H, PAGE_W, pageLayout, type PageLayout } from '@/lib/resume/pages';
import { useT } from '@/lib/i18n/I18nProvider';
import type { Section } from '@/lib/resume/review';
import type { ResumeDoc } from '@/lib/resume/types';
import { ResumeDocument } from './ResumeDocument';

export { pageCount } from '@/lib/resume/pages';

export type Zoom = 'width' | 'page' | 'actual';

/**
 * Live A4 preview. Zoom "width" fills the column's width; "page" fits a whole
 * page into the visible area (width and height), which is how page fit is
 * judged; "actual" is 100%. `example` labels the page as sample content.
 * With `onEdit`, clicking a part of the page opens it in the editor.
 */
export function Preview({ doc, zoom, onLayout, example = false, onEdit }: {
  doc: ResumeDoc;
  zoom: Zoom;
  onLayout?: (layout: PageLayout) => void;
  example?: boolean;
  /** Section to open, and the entry id or "field:<name>" to focus. */
  onEdit?: (section: Section, target?: string) => void;
}) {
  const t = useT();
  const wrapRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState({ w: PAGE_W, h: PAGE_H });
  const [height, setHeight] = useState(PAGE_H);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const box = wrap.parentElement;
    const update = () => {
      const style = getComputedStyle(wrap);
      const w = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      // The scroll container's visible height, minus this wrapper's own vertical padding.
      const h = (box?.clientHeight ?? PAGE_H) - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      setAvail(a => (a.w === w && a.h === h ? a : { w, h }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    if (box) ro.observe(box);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const article = paperRef.current?.firstElementChild as HTMLElement | null;
    if (!article) return;
    const measure = () => setHeight(article.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(article);
    // Web fonts change line heights once they load.
    document.fonts?.ready.then(measure).catch(() => {});
    return () => ro.disconnect();
  }, [doc.design.template]);

  const layout = pageLayout(height);
  const { pages, fill, lastPageLines } = layout;
  useEffect(() => onLayout?.({ pages, fill, lastPageLines }), [pages, fill, lastPageLines, onLayout]);

  const byWidth = avail.w / PAGE_W;
  const scale = zoom === 'actual' ? 1
    : zoom === 'page' ? Math.min(1, Math.max(0.2, Math.min(byWidth, avail.h / PAGE_H)))
    : Math.min(1.15, Math.max(0.3, byWidth));
  const paperH = Math.max(PAGE_H, height);

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!onEdit) return;
    const target = e.target as HTMLElement;
    // Links on the page (email, LinkedIn) open the editor here, not the mail app or a new tab.
    if (target.closest('a')) e.preventDefault();
    const where = target.closest<HTMLElement>('[data-edit]')?.dataset.edit;
    if (!where) return;
    const i = where.indexOf(':');
    onEdit((i < 0 ? where : where.slice(0, i)) as Section, i < 0 ? undefined : where.slice(i + 1));
  };
  const breaks = Array.from({ length: pages - 1 }, (_, i) => FIRST_PAGE_FLOW + i * NEXT_PAGE_FLOW);

  return (
    <div ref={wrapRef} className="preview-wrap" data-zoom={zoom}>
      <div className="page-holder" style={{ width: PAGE_W * scale, height: paperH * scale }}>
        <div className="page-frame" style={{ width: PAGE_W, transform: `scale(${scale})` }}>
          <div
            ref={paperRef}
            className="page-paper"
            // The measurer (onLayout) reads the content's own height, so side-column templates don't count their stretch to the page foot as content.
            style={{ minHeight: PAGE_H, ...(onLayout ? { '--cv-fill': '0px' } : {}) } as CSSProperties}
            data-editable={onEdit ? '' : undefined}
            onClick={onEdit ? onClick : undefined}
          >
            {/* Decorative tags: the page's own heading is the builder's; the printed copy (print-root) keeps real headings. */}
            <ResumeDocument doc={doc} ghost={!example} editable={!!onEdit} decorative />
            {breaks.map((y, i) => (
              <div key={i} className="page-break" style={{ top: y }} aria-hidden="true">
                <span>{t('preview.pageN', { n: i + 2 })}</span>
              </div>
            ))}
          </div>
        </div>
        {example && <span className="example-tag" aria-hidden="true">{t('preview.example')}</span>}
      </div>
    </div>
  );
}

/**
 * Small, non-interactive view of each printed page (up to three), cut at the
 * same page breaks the preview draws. Used by the Coach's page-fit card.
 */
export function PageMinis({ doc, pages, width = 92 }: { doc: ResumeDoc; pages: number; width?: number }) {
  const t = useT();
  const scale = width / PAGE_W;
  const shown = Math.min(pages, 3);
  return (
    <div className="page-minis" aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => {
        const start = i === 0 ? 0 : FIRST_PAGE_FLOW + (i - 1) * NEXT_PAGE_FLOW;
        const top = i === 0 ? 0 : 12 * MM;
        const flow = i === 0 ? FIRST_PAGE_FLOW : NEXT_PAGE_FLOW;
        return (
          <div key={i} className="page-mini-wrap">
            <div className="page-mini" style={{ width, height: PAGE_H * scale }}>
              <div style={{ position: 'absolute', left: 0, top: top * scale, width, height: flow * scale, overflow: 'hidden' }}>
                <div style={{ width: PAGE_W, transform: `scale(${scale}) translateY(${-start}px)`, transformOrigin: 'top left', pointerEvents: 'none' }}>
                  <ResumeDocument doc={doc} decorative />
                </div>
              </div>
            </div>
            <span className="page-mini-label">{t('preview.pageN', { n: i + 1 })}</span>
          </div>
        );
      })}
      {pages > shown && <span className="page-mini-label">{t('coach.fitCard.morePages', { n: pages - shown })}</span>}
    </div>
  );
}

/** Scaled-down live render used for template pickers. Fills its container's width. */
export function Thumbnail({ doc }: { doc: ResumeDoc }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(120);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="template-thumb" aria-hidden="true" style={{ pointerEvents: 'none' }}>
      <div style={{ width: PAGE_W, transform: `scale(${width / PAGE_W})`, transformOrigin: 'top left' }}>
        <ResumeDocument doc={doc} decorative />
      </div>
    </div>
  );
}
