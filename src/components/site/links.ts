import type { LocaleId } from '@/lib/i18n/core';
import type { TemplateId } from '@/lib/resume/types';

/** Addresses of the public pages in each language. English has no prefix. */
export const homeHref = (lang: LocaleId) => (lang === 'en' ? '/' : `/${lang}`);
export const templatesHref = (lang: LocaleId) => (lang === 'en' ? '/templates' : `/${lang}/templates`);

/** The builder. `lang` switches its interface language on arrival; `template` preselects a design. */
export function builderHref(lang: LocaleId, template?: TemplateId): string {
  const params = new URLSearchParams();
  if (template) params.set('template', template);
  if (lang !== 'en') params.set('lang', lang);
  const q = params.toString();
  return q ? `/builder?${q}` : '/builder';
}
