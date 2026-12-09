'use client';

import { useState, type CSSProperties } from 'react';
import type { TemplateId } from '@/lib/resume/types';
import { sampleFor } from '@/lib/site/samples';
import { Sheet } from './Sheet';

/** Five templates, outer to inner to centre to outer: a spread of layouts and colours. */
const FAN: TemplateId[] = ['modern', 'spotlight', 'aurora', 'pastel', 'bold'];
/** Colours to try. The first choice (null) shows each template in its own colour. */
const COLORS = ['#6d28d9', '#1d4ed8', '#0f766e', '#be185d', '#c2410c', '#111827'];

/**
 * The home page's picture: real resume pages, fanned like a hand of cards,
 * that recolour when a colour is picked, so "any template, any colour" is
 * shown rather than said. Server-rendered in each template's own colour.
 */
export function HeroFan({ label, mixed, groupLabel, colorLabel }: {
  /** Describes the picture for assistive technology. */
  label: string;
  /** Name of the "each template's own colour" choice. */
  mixed: string;
  groupLabel: string;
  /** "Accent {c}" */
  colorLabel: string;
}) {
  const [accent, setAccent] = useState<string | null>(null);
  return (
    <div className="hero-stage">
      <div className="hero-fan" role="img" aria-label={label}>
        {FAN.map((id, i) => (
          <div key={id} className="fan-page" data-pos={i}>
            {/* Re-keyed per colour so the page eases into the new colour instead of snapping. */}
            <Sheet key={accent ?? 'own'} doc={sampleFor(id, accent ? { accent } : {})} className="fan-sheet" />
          </div>
        ))}
      </div>
      <div className="hero-colors" role="group" aria-label={groupLabel}>
        <button type="button" className="hero-color hero-color-mixed" aria-pressed={accent === null} aria-label={mixed} title={mixed} onClick={() => setAccent(null)} />
        {COLORS.map(c => (
          <button
            key={c}
            type="button"
            className="hero-color"
            style={{ '--c': c } as CSSProperties}
            aria-pressed={accent === c}
            aria-label={colorLabel.replace('{c}', c)}
            onClick={() => setAccent(c)}
          />
        ))}
      </div>
    </div>
  );
}
