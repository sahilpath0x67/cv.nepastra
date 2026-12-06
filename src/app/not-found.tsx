'use client';

import Link from 'next/link';
import { BrandMark, Icon } from '@/components/ui/Icon';
import { useT } from '@/lib/i18n/I18nProvider';

export default function NotFound() {
  const t = useT();
  return (
    <main className="not-found">
      <Link href="/" className="brand" aria-label="NepAstra CV">
        <BrandMark size={32} />
      </Link>
      <p className="not-found-code">404</p>
      <h1 className="display display-sm">{t('notFound.title')}</h1>
      <div className="not-found-actions">
        <Link href="/builder" className="btn btn-primary btn-lg">{t('notFound.back')}<Icon name="arrowRight" size={16} /></Link>
        <Link href="/" className="btn btn-lg">{t('top.home')}</Link>
      </div>
    </main>
  );
}
