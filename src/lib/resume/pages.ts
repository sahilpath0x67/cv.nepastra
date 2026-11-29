import type { Messages, Translator } from '../i18n/core';
import type { Section } from './review';
import type { Design, ResumeDoc } from './types';

/*
 * A4 geometry in CSS pixels. Must match the @page rules in resume.css: the
 * first page has no top margin (the sheet's own padding provides it), and
 * every page has a 12mm bottom margin. Later pages also get 12mm on top.
 */
export const MM = 96 / 25.4;
export const PAGE_W = 210 * MM;
export const PAGE_H = 297 * MM;
export const FIRST_PAGE_FLOW = (297 - 12) * MM;
export const NEXT_PAGE_FLOW = (297 - 24) * MM;
export const BOTTOM_PAD = 12 * MM;
/** Approximate printed line height at the Regular text size (10.25pt × 1.42). */
const LINE_PX = 10.25 * (96 / 72) * 1.42;

export function pageCount(contentHeight: number): number {
  const flow = Math.max(0, contentHeight - BOTTOM_PAD);
  if (flow <= FIRST_PAGE_FLOW + 1) return 1;
  return 1 + Math.ceil((flow - FIRST_PAGE_FLOW - 1) / NEXT_PAGE_FLOW);
}

export interface PageLayout {
  pages: number;
  /** Share of the last page that has content, 0–1, rounded to 2 decimals. */
  fill: number;
  /** Rough number of text lines on the last page (useful when it spills by a little). */
  lastPageLines: number;
}

export function pageLayout(contentHeight: number): PageLayout {
  const pages = pageCount(contentHeight);
  const flow = Math.max(0, contentHeight - BOTTOM_PAD);
  const used = pages === 1 ? flow : flow - FIRST_PAGE_FLOW - (pages - 2) * NEXT_PAGE_FLOW;
  const capacity = pages === 1 ? FIRST_PAGE_FLOW : NEXT_PAGE_FLOW;
  const fill = Math.round(Math.min(1, Math.max(0, used / capacity)) * 100) / 100;
  return { pages, fill, lastPageLines: Math.max(1, Math.round(used / LINE_PX)) };
}

export const DEFAULT_LAYOUT: PageLayout = { pages: 1, fill: 0, lastPageLines: 0 };

/* ── Page-fit guidance ─────────────────────────────────────────────────── */

export type FitKind = 'drafting' | 'sparse' | 'roomy' | 'good' | 'full' | 'spill' | 'two' | 'long';
export type FitTone = 'ok' | 'warn' | 'danger' | 'neutral';

/** One concrete step. Design steps change only layout, never content. */
export interface FitAdvice {
  id: string;
  label: string;
  section?: Section;
  design?: Partial<Design>;
}

export interface PageFit {
  kind: FitKind;
  tone: FitTone;
  /** Chip text, e.g. "1 page, about 40% full". */
  short: string;
  title: string;
  /** What the measurement means and why the recommendation follows from it. */
  explain: string;
  advice: FitAdvice[];
  /** True when the fit is worth acting on before export. */
  needsAction: boolean;
}

/** Fit guidance for the current layout. Content advice only opens a section; nothing is added for the user. */
export function pageFit(layout: PageLayout, doc: ResumeDoc, essentialsDone: boolean, t: Translator): PageFit {
  const { pages, fill, lastPageLines } = layout;
  const d = doc.design;
  const roles = doc.experience.filter(e => e.role.trim() || e.org.trim()).length;
  const pct = Math.round(fill * 100);
  const short = pages === 1 ? t('fit.onePage', { pct }) : t('fit.pages', { n: pages });
  const fit = (kind: FitKind, tone: FitTone, key: 'drafting' | 'long' | 'spill' | 'twoFew' | 'twoOk' | 'sparse' | 'roomy' | 'full' | 'good', needsAction: boolean, advice: FitAdvice[] = [], vars: Record<string, string | number> = {}, chip = short): PageFit => ({
    kind, tone, short: chip, needsAction, advice,
    title: t(`fit.${key}.title`, vars),
    explain: t(`fit.${key}.explain`, vars),
  });
  const a = (id: keyof Messages['fit']['advice'], extra: Omit<FitAdvice, 'id' | 'label'>): FitAdvice => ({ id, label: t(`fit.advice.${id}`), ...extra });

  const smaller: FitAdvice[] = [
    ...(d.size !== 'sm' ? [a('sizeSm', { design: { size: 'sm' } })] : []),
    ...(d.template !== 'compact' ? [a('compact', { design: { template: 'compact' } })] : []),
    a('trim', { section: 'experience' }),
  ];

  if (!essentialsDone && pages === 1) return fit('drafting', 'neutral', 'drafting', false, [], { pct });
  if (pages > 2) return fit('long', 'danger', 'long', true, smaller, { n: pages });

  if (pages === 2) {
    if (fill < 0.2) {
      const lines = lastPageLines <= 3 ? t('fit.fewLines') : t('fit.lines', { n: lastPageLines });
      return fit('spill', 'warn', 'spill', true, smaller, { lines }, t('fit.spillShort', { lines }));
    }
    if (roles <= 2) return fit('two', 'warn', 'twoFew', true, smaller, { n: roles });
    return fit('two', 'ok', 'twoOk', false, [], { n: roles });
  }

  if (fill < 0.45) {
    const advice: FitAdvice[] = [a('detail', { section: 'experience' })];
    if (!doc.projects.some(p => p.name.trim())) advice.push(a('projects', { section: 'projects' }));
    if (!doc.certifications.trim() && !doc.languages.trim()) advice.push(a('more', { section: 'more' }));
    if (d.size !== 'lg') advice.push(a('sizeLg', { design: { size: 'lg' } }));
    return fit('sparse', 'warn', 'sparse', true, advice, { pct });
  }
  if (fill < 0.7) return fit('roomy', 'ok', 'roomy', false, d.size === 'sm' ? [a('sizeMd', { design: { size: 'md' } })] : [], { pct });
  if (fill > 0.95) return fit('full', 'ok', 'full', false);
  return fit('good', 'ok', 'good', false, [], { pct });
}
