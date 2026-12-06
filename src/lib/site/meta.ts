import type { Metadata } from 'next';
import type { LocaleId } from '@/lib/i18n/core';
import { SITE } from '@/lib/site';

const OG_LOCALE: Record<LocaleId, string> = { en: 'en_US', ne: 'ne_NP', hi: 'hi_IN' };

/**
 * Metadata for a public page that exists in all three languages: canonical
 * address, hreflang alternates (with x-default on English), Open Graph and
 * Twitter cards.
 */
export function localizedMetadata({ lang, title, description, paths }: {
  lang: LocaleId;
  title: string;
  description: string;
  /** The same page in each language. */
  paths: Record<LocaleId, string>;
}): Metadata {
  const path = paths[lang];
  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: path,
      languages: { en: paths.en, ne: paths.ne, hi: paths.hi, 'x-default': paths.en },
    },
    openGraph: {
      type: 'website',
      url: path,
      siteName: SITE.name,
      title,
      description,
      locale: OG_LOCALE[lang],
      alternateLocale: (Object.keys(OG_LOCALE) as LocaleId[]).filter(l => l !== lang).map(l => OG_LOCALE[l]),
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: SITE.name }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
  };
}

export const HOME_PATHS: Record<LocaleId, string> = { en: '/', ne: '/ne', hi: '/hi' };
export const TEMPLATE_PATHS: Record<LocaleId, string> = { en: '/templates', ne: '/ne/templates', hi: '/hi/templates' };
