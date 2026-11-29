'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createTranslator, type LocaleId, type Messages, type Translator } from './core';
import { en } from './en';
import { LOADERS, LOCALES, isLocale } from './locales';

const KEY = 'nepastra-cv:locale';

interface I18n {
  t: Translator;
  locale: LocaleId;
  setLocale: (locale: LocaleId) => void;
}

const fallback = createTranslator('en', 'en', en, en);
const Ctx = createContext<I18n>({ t: fallback, locale: 'en', setLocale: () => {} });

export const useI18n = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;

/** First visit: follow the browser if it asks for Nepali or Hindi; otherwise English. */
function initialLocale(): LocaleId {
  try {
    const saved = localStorage.getItem(KEY);
    if (isLocale(saved)) return saved;
  } catch { /* ignore */ }
  const nav = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  for (const l of nav) {
    const base = l.toLowerCase().split('-')[0];
    if (base === 'ne' || base === 'hi') return base;
  }
  return 'en';
}

/**
 * Interface language only. The resume's own text is never translated or
 * changed when the language changes.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleId>('en');
  const [messages, setMessages] = useState<Messages>(en);

  const apply = useCallback(async (next: LocaleId) => {
    const dict = next === 'en' ? en : await LOADERS[next]();
    setMessages(dict);
    setLocaleState(next);
    document.documentElement.lang = LOCALES.find(l => l.id === next)?.tag ?? 'en';
  }, []);

  useEffect(() => {
    const first = initialLocale();
    if (first !== 'en') apply(first).catch(() => {});
  }, [apply]);

  const setLocale = useCallback((next: LocaleId) => {
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
    apply(next).catch(() => {});
  }, [apply]);

  const value = useMemo<I18n>(() => {
    const info = LOCALES.find(l => l.id === locale) ?? LOCALES[0];
    return { t: createTranslator(locale, info.tag, messages, en), locale, setLocale };
  }, [locale, messages, setLocale]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
