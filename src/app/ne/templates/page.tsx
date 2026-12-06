import type { Metadata } from 'next';
import { TemplatesPage } from '@/components/site/TemplatesPage';
import { ne } from '@/lib/i18n/ne';
import { ne as copy } from '@/lib/site/copy';
import { localizedMetadata, TEMPLATE_PATHS } from '@/lib/site/meta';

export const metadata: Metadata = localizedMetadata({ lang: 'ne', title: copy.meta.templatesTitle, description: copy.meta.templatesDescription, paths: TEMPLATE_PATHS });

export default function TemplatesNe() {
  return <TemplatesPage copy={copy} messages={ne} alternates={TEMPLATE_PATHS} />;
}
