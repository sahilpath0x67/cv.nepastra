import type { Metadata } from 'next';
import { Landing } from '@/components/site/Landing';
import { hi } from '@/lib/i18n/hi';
import { hi as copy } from '@/lib/site/copy';
import { HOME_PATHS, localizedMetadata } from '@/lib/site/meta';

export const metadata: Metadata = localizedMetadata({ lang: 'hi', title: copy.meta.title, description: copy.meta.description, paths: HOME_PATHS });

export default function HomeHi() {
  return <Landing copy={copy} messages={hi} alternates={HOME_PATHS} />;
}
