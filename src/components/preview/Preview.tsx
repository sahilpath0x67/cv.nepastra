'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ResumeDoc } from '@/lib/resume/types';
import { ResumeDocument } from './ResumeDocument';

const MM = 96 / 25.4;
const PAGE_W = 210 * MM;
const PAGE_H = 297 * MM;
// Must match @page rules in resume.css: first page has no top margin, every page has 12mm bottom.
const FIRST_PAGE_FLOW = (297 - 12) * MM;
const NEXT_PAGE_FLOW = (297 - 24) * MM;
const BOTTOM_PAD = 12 * MM;

export function pageCount(contentHeight: number): number {
  const flow = Math.max(0, contentHeight - BOTTOM_PAD);
  if (flow <= FIRST_PAGE_FLOW + 1) return 1;
  return 1 + Math.ceil((flow - FIRST_PAGE_FLOW - 1) / NEXT_PAGE_FLOW);
}

export function Preview({ doc, zoom, onPages }: { doc: ResumeDoc; zoom: 'fit' | 'actual'; onPages: (n: number) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(PAGE_W);
  const [height, setHeight] = useState(PAGE_H);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => {
      const style = getComputedStyle(wrap);
      setAvail(wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    });
    ro.observe(wrap);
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

  const pages = pageCount(height);
  useEffect(() => onPages(pages), [pages, onPages]);

  const scale = zoom === 'fit' ? Math.min(1, Math.max(0.3, avail / PAGE_W)) : 1;
  const paperH = Math.max(PAGE_H, height);
  const breaks = Array.from({ length: pages - 1 }, (_, i) => FIRST_PAGE_FLOW + i * NEXT_PAGE_FLOW);

  return (
    <div ref={wrapRef} className="preview-wrap">
      <div style={{ width: PAGE_W * scale, height: paperH * scale, margin: '0 auto' }}>
        <div className="page-frame" style={{ width: PAGE_W, transform: `scale(${scale})` }}>
          <div ref={paperRef} className="page-paper" style={{ minHeight: PAGE_H }}>
            <ResumeDocument doc={doc} ghost />
            {breaks.map((y, i) => (
              <div key={i} className="page-break" style={{ top: y }} aria-hidden="true">
                <span>Page {i + 2}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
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
        <ResumeDocument doc={doc} />
      </div>
    </div>
  );
}
