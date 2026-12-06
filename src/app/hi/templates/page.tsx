import type { Metadata } from 'next';
import { TemplatesPage } from '@/components/site/TemplatesPage';
import { hi } from '@/lib/i18n/hi';
import { hi as copy } from '@/lib/site/copy';
import { localizedMetadata, TEMPLATE_PATHS } from '@/lib/site/meta';

export const metadata: Metadata = localizedMetadata({ lang: 'hi', title: copy.meta.templatesTitle, description: copy.meta.templatesDescription, paths: TEMPLATE_PATHS });

export default function TemplatesHi() {
  return <TemplatesPage copy={copy} messages={hi} alternates={TEMPLATE_PATHS} />;
}
