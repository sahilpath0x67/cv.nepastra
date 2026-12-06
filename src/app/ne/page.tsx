import type { Metadata } from 'next';
import { Landing } from '@/components/site/Landing';
import { ne } from '@/lib/i18n/ne';
import { ne as copy } from '@/lib/site/copy';
import { HOME_PATHS, localizedMetadata } from '@/lib/site/meta';

export const metadata: Metadata = localizedMetadata({ lang: 'ne', title: copy.meta.title, description: copy.meta.description, paths: HOME_PATHS });

export default function HomeNe() {
  return <Landing copy={copy} messages={ne} alternates={HOME_PATHS} />;
}
