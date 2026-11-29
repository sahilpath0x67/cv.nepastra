import type { LocaleId, Messages } from './core';

export interface LocaleInfo {
  id: LocaleId;
  /** Name in the language itself, as shown in the picker. */
  native: string;
  /** BCP 47 tag used for Intl formatting and the html lang attribute. */
  tag: string;
}

export const LOCALES: LocaleInfo[] = [
  { id: 'en', native: 'English', tag: 'en' },
  { id: 'ne', native: 'नेपाली', tag: 'ne-NP' },
  { id: 'hi', native: 'हिन्दी', tag: 'hi-IN' },
];

/** Non-English dictionaries load on demand, so English users don't download them. */
export const LOADERS: Record<Exclude<LocaleId, 'en'>, () => Promise<Messages>> = {
  ne: () => import('./ne').then(m => m.ne),
  hi: () => import('./hi').then(m => m.hi),
};

export const isLocale = (v: unknown): v is LocaleId => LOCALES.some(l => l.id === v);
