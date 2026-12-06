import type { Metadata } from 'next';
import { TemplatesPage } from '@/components/site/TemplatesPage';
import { en } from '@/lib/i18n/en';
import { en as copy } from '@/lib/site/copy';
import { localizedMetadata, TEMPLATE_PATHS } from '@/lib/site/meta';

export const metadata: Metadata = localizedMetadata({ lang: 'en', title: copy.meta.templatesTitle, description: copy.meta.templatesDescription, paths: TEMPLATE_PATHS });

export default function TemplatesEn() {
  return <TemplatesPage copy={copy} messages={en} alternates={TEMPLATE_PATHS} />;
}
