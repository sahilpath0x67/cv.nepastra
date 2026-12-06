import type { CSSProperties } from 'react';
import { ResumeDocument } from '@/components/preview/ResumeDocument';
import type { ResumeDoc } from '@/lib/resume/types';

/**
 * A real resume page, rendered at A4 size and scaled down with CSS, so the
 * pictures on the public pages are the product itself (and stay in sync with
 * the templates). Works without JavaScript. Size comes from the --s custom
 * property (CSS), or from `scale` when set inline.
 *
 * Decorative: headings and links inside are plain elements, and assistive
 * technology gets the `label` (or nothing, when the parent describes it).
 */
export function Sheet({ doc, scale, className, label, page = true }: {
  doc: ResumeDoc;
  /** Inline scale. Leave unset to size from CSS (--s), which lets breakpoints change it. */
  scale?: number;
  className?: string;
  label?: string;
  /** Crop to one A4 page. False shows the whole document height. */
  page?: boolean;
}) {
  return (
    <div
      className={`sheet${page ? '' : ' sheet-flow'}${className ? ` ${className}` : ''}`}
      style={scale ? ({ '--s': scale } as CSSProperties) : undefined}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <div className="sheet-paper">
        <ResumeDocument doc={doc} decorative />
      </div>
    </div>
  );
}
