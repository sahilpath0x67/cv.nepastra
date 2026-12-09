import Link from 'next/link';
import { ThemeButton } from '@/components/ThemeToggle';
import { BrandMark, Icon } from '@/components/ui/Icon';
import type { LocaleId } from '@/lib/i18n/core';
import { LOCALES } from '@/lib/i18n/locales';
import type { SiteCopy } from '@/lib/site/copy';
import { DraftCta } from './DraftCta';
import { builderHref, homeHref, templatesHref } from './links';

/** Same page in each language, for the language links. */
export type Alternates = Record<LocaleId, string>;

function Brand({ href }: { href: string }) {
  return (
    <Link href={href} className="brand" aria-label="NepAstra CV">
      <BrandMark size={28} />
      <span className="brand-name">NepAstra<span className="brand-sub"> CV</span></span>
    </Link>
  );
}

function LanguageLinks({ current, alternates }: { current: LocaleId; alternates: Alternates }) {
  return (
    <ul className="lang-links">
      {LOCALES.map(l => (
        <li key={l.id}>
          <a href={alternates[l.id]} hrefLang={l.tag} lang={l.tag} aria-current={l.id === current ? 'true' : undefined}>{l.native}</a>
        </li>
      ))}
    </ul>
  );
}

export function SiteHeader({ copy, alternates, followHero = false }: {
  copy: SiteCopy;
  alternates: Alternates;
  /** Home page: on phones the header's call to action appears only after the hero's own buttons scroll away. */
  followHero?: boolean;
}) {
  const { nav } = copy;
  const home = homeHref(copy.lang);
  const anchor = (id: string) => `${home === '/' ? '' : home}/#${id}`;
  return (
    <header className="site-header" data-follow={followHero ? '' : undefined}>
      <div className="container site-header-row">
        <Brand href={home} />
        <nav className="site-nav" aria-label={nav.label}>
          <Link href={templatesHref(copy.lang)}>{nav.templates}</Link>
          <a href={anchor('how')}>{nav.how}</a>
          <a href={anchor('faq')}>{nav.faq}</a>
        </nav>
        <div className="site-actions">
          <ThemeButton label={nav.theme} className="btn btn-ghost btn-icon site-theme" />
          <Link href="/auth?next=/builder" className="site-signin">{nav.signIn}</Link>
          <DraftCta href={builderHref(copy.lang)} label={nav.cta} continueLabel={nav.continue} className="btn btn-primary site-cta" />
          {/* No-JS disclosure for phones. */}
          <details className="site-menu">
            <summary aria-label={nav.menu}><Icon name="menu" size={22} /></summary>
            <div className="site-menu-panel">
              <Link href={templatesHref(copy.lang)}>{nav.templates}</Link>
              <a href={anchor('how')}>{nav.how}</a>
              <a href={anchor('faq')}>{nav.faq}</a>
              <Link href="/auth?next=/builder">{nav.signIn}</Link>
              <ThemeButton label={nav.theme} withLabel className="site-menu-theme" />
              <LanguageLinks current={copy.lang} alternates={alternates} />
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ copy, alternates }: { copy: SiteCopy; alternates: Alternates }) {
  const { footer } = copy;
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Brand href={homeHref(copy.lang)} />
          <p>{footer.tagline}</p>
        </div>
        <nav aria-label={footer.product}>
          <p className="footer-h">{footer.product}</p>
          <ul>
            <li><Link href={builderHref(copy.lang)}>{footer.builder}</Link></li>
            <li><Link href={templatesHref(copy.lang)}>{footer.templates}</Link></li>
            <li><Link href="/auth?next=/builder">{footer.signIn}</Link></li>
            <li><Link href="/privacy">{footer.privacy}</Link></li>
          </ul>
        </nav>
        <div>
          <p className="footer-h">{footer.languages}</p>
          <LanguageLinks current={copy.lang} alternates={alternates} />
        </div>
      </div>
      <div className="container footer-base">
        <p>{footer.rights.replace('{year}', String(new Date().getFullYear()))}</p>
      </div>
    </footer>
  );
}
