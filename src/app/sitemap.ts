import type { MetadataRoute } from 'next';
import type { LocaleId } from '@/lib/i18n/core';
import { abs } from '@/lib/site';
import { HOME_PATHS, TEMPLATE_PATHS } from '@/lib/site/meta';

/** Bump when public page content changes meaningfully, so crawlers revisit. */
const UPDATED = new Date('2026-12-06');

function localized(paths: Record<LocaleId, string>, priority: number): MetadataRoute.Sitemap {
  const languages = { en: abs(paths.en), ne: abs(paths.ne), hi: abs(paths.hi), 'x-default': abs(paths.en) };
  return (Object.keys(paths) as LocaleId[]).map(lang => ({
    url: abs(paths[lang]),
    lastModified: UPDATED,
    changeFrequency: 'monthly',
    priority: lang === 'en' ? priority : priority - 0.1,
    alternates: { languages },
  }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...localized(HOME_PATHS, 1),
    ...localized(TEMPLATE_PATHS, 0.8),
    { url: abs('/privacy'), lastModified: UPDATED, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
