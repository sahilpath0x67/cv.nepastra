import type { Metadata } from 'next';
import { Landing } from '@/components/site/Landing';
import { en } from '@/lib/i18n/en';
import { en as copy } from '@/lib/site/copy';
import { HOME_PATHS, localizedMetadata } from '@/lib/site/meta';

export const metadata: Metadata = localizedMetadata({ lang: 'en', title: copy.meta.title, description: copy.meta.description, paths: HOME_PATHS });

export default function Home() {
  return <Landing copy={copy} messages={en} alternates={HOME_PATHS} />;
}
