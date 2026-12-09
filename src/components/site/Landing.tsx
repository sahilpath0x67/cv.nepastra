import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Messages } from '@/lib/i18n/core';
import { TEMPLATES } from '@/lib/resume/model';
import type { TemplateId } from '@/lib/resume/types';
import { abs, SITE } from '@/lib/site';
import type { SiteCopy } from '@/lib/site/copy';
import { sampleFor } from '@/lib/site/samples';
import { DraftCta } from './DraftCta';
import { HeroFan } from './HeroFan';
import { PastHero } from './PastHero';
import { builderHref, templatesHref } from './links';
import { Sheet } from './Sheet';
import { SiteFooter, SiteHeader, type Alternates } from './SiteChrome';

/** Eight templates on the home page, calm and colourful in turn; all of them are on /templates. */
const FEATURED: TemplateId[] = ['standard', 'aurora', 'technical', 'pastel', 'executive', 'spotlight', 'modern', 'bold'];

export function FindingCard({ copy, className }: { copy: SiteCopy['finding']; className?: string }) {
  return (
    <div className={`finding-card${className ? ` ${className}` : ''}`}>
      <p className="finding-card-label"><span className="finding-card-dot" aria-hidden="true" />{copy.label}</p>
      <p className="finding-card-title">{copy.title}</p>
      <p className="finding-card-why">{copy.why}</p>
      <p className="finding-card-fix">{copy.fix}</p>
    </div>
  );
}

/** A template as a card: the real first page standing on a wash of its own colour, then its name and use. */
export function TemplateCard({ id, copy, messages }: { id: TemplateId; copy: SiteCopy; messages: Messages }) {
  const info = TEMPLATES.find(x => x.id === id);
  const name = messages.templates[id].label;
  return (
    <li className="tcard">
      <Link href={builderHref(copy.lang, id)} className="tcard-link">
        <span className="tcard-frame" style={{ '--tc-accent': info?.accent } as CSSProperties}>
          <Sheet doc={sampleFor(id)} />
          <span className="tcard-go" aria-hidden="true">{copy.templates.use.replace('{name}', name)}</span>
        </span>
        <span className="tcard-meta">
          <span className="tcard-name">{name}</span>
          <span className="tcard-tags">
            <span className="tcard-tag">{info?.singleColumn ? copy.templates.oneColumn : copy.templates.columns}</span>
            {info?.photo && <span className="tcard-tag">{copy.templates.photo}</span>}
          </span>
        </span>
        <span className="tcard-use">{messages.templates[id].use}</span>
      </Link>
    </li>
  );
}

function structuredData(copy: SiteCopy) {
  const url = abs(copy.home);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE.name,
      url,
      description: copy.meta.description,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      inLanguage: ['en', 'ne', 'hi'],
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@type': 'Organization', name: SITE.company, url: SITE.companyUrl, logo: abs('/icon-512.png') },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: copy.tag,
      mainEntity: copy.faq.items.map(item => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  ];
}

export function Landing({ copy, messages, alternates }: { copy: SiteCopy; messages: Messages; alternates: Alternates }) {
  const builder = builderHref(copy.lang);
  return (
    <div className="site" lang={copy.tag}>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader copy={copy} alternates={alternates} followHero />
      <PastHero target=".hero-ctas" />

      <main id="main">
        {/* ── Hero: the promise, then the product itself ── */}
        <section className="hero">
          <div className="container hero-head">
            <h1 className="display hero-title">{copy.hero.title}</h1>
            <div className="hero-side">
              <p className="hero-lead">{copy.hero.lead}</p>
              <div className="hero-ctas">
                <DraftCta href={builder} label={copy.hero.cta} continueLabel={copy.nav.continue} className="btn btn-primary btn-xl" />
                <Link href={templatesHref(copy.lang)} className="btn btn-xl btn-quiet">{copy.hero.secondary}</Link>
              </div>
              <ul className="hero-facts">
                {copy.hero.facts.map(f => <li key={f}><Icon name="check" size={15} strokeWidth={2.4} />{f}</li>)}
              </ul>
            </div>
          </div>
          <HeroFan label={copy.hero.visualLabel} mixed={copy.hero.mixed} groupLabel={messages.design.accent} colorLabel={messages.design.accentAria} />
        </section>

        {/* ── Templates ── */}
        <section id="templates" className="section" aria-labelledby="tpl-title">
          <div className="container">
            <div className="section-head-row">
              <div>
                <h2 id="tpl-title" className="section-h">{copy.templates.title}</h2>
                <p className="section-lead">{copy.templates.lead}</p>
              </div>
              <Link href={templatesHref(copy.lang)} className="text-link">{copy.templates.all}<Icon name="arrowRight" size={16} /></Link>
            </div>
            <ul className="tcard-grid">
              {FEATURED.map(id => <TemplateCard key={id} id={id} copy={copy} messages={messages} />)}
            </ul>
          </div>
        </section>

        {/* ── How it works: three steps beside a real Review finding ── */}
        <section id="how" className="section section-tint" aria-labelledby="how-title">
          <div className="container how">
            <div>
              <h2 id="how-title" className="section-h">{copy.how.title}</h2>
              <ol className="steps">
                {copy.how.steps.map((s, i) => (
                  <li key={s.title} className="step">
                    <span className="step-n" aria-hidden="true">{i + 1}</span>
                    <h3 className="step-title">{s.title}</h3>
                    <p className="step-body">{s.body}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="how-visual" aria-hidden="true">
              <Sheet doc={sampleFor('standard')} className="how-sheet" />
              <FindingCard copy={copy.finding} className="how-finding" />
            </div>
          </div>
        </section>

        {/* ── Features ── */}
        <section className="section" aria-labelledby="features-title">
          <div className="container">
            <h2 id="features-title" className="section-h">{copy.features.title}</h2>
            <ul className="features">
              {copy.features.items.map(f => (
                <li key={f.title} className="feature">
                  <span className="feature-icon" aria-hidden="true"><Icon name={f.icon} size={20} /></span>
                  <h3 className="feature-title">{f.title}</h3>
                  <p className="feature-body">{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section id="faq" className="section section-tint" aria-labelledby="faq-title">
          <div className="container faq-wrap">
            <h2 id="faq-title" className="section-h">{copy.faq.title}</h2>
            <div className="faq">
              {copy.faq.items.map((item, i) => (
                <details key={item.q} className="faq-item" open={i === 0}>
                  <summary>{item.q}<Icon name="plus" size={18} className="faq-icon" /></summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Final call to action ── */}
        <section className="final" aria-labelledby="final-title">
          <div className="container final-inner">
            <h2 id="final-title" className="section-h">{copy.final.title}</h2>
            <p className="section-lead">{copy.final.lead}</p>
            <DraftCta href={builder} label={copy.final.cta} continueLabel={copy.nav.continue} className="btn btn-xl final-cta" />
          </div>
        </section>
      </main>

      <SiteFooter copy={copy} alternates={alternates} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(copy)) }} />
    </div>
  );
}
