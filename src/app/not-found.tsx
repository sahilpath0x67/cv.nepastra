'use client';

import Link from 'next/link';
import { useT } from '@/lib/i18n/I18nProvider';

export default function NotFound() {
  const t = useT();
  return (
    <main className="empty" style={{ paddingTop: '20vh' }}>
      <h3>{t('notFound.title')}</h3>
      <Link href="/" className="btn btn-primary" style={{ marginTop: 12 }}>{t('notFound.back')}</Link>
    </main>
  );
}
