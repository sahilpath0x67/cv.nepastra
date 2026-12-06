import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import type { Messages } from '@/lib/i18n/core';
import { TEMPLATES } from '@/lib/resume/model';
import type { TemplateId } from '@/lib/resume/types';
import { abs, SITE } from '@/lib/site';
import type { SiteCopy } from '@/lib/site/copy';
import { sampleFor } from '@/lib/site/samples';
import { DraftCta } from './DraftCta';
import { builderHref, templatesHref } from './links';
import { Sheet } from './Sheet';
import { SiteFooter, SiteHeader, type Alternates } from './SiteChrome';

/** Six templates on the home page, one per kind of use; the rest are on /templates. */
const FEATURED: TemplateId[] = ['standard', 'modern', 'technical', 'graduate', 'executive', 'split'];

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

export function TemplateCard({ id, copy, messages }: { id: TemplateId; copy: SiteCopy; messages: Messages }) {
  const info = TEMPLATES.find(x => x.id === id);
  const name = messages.templates[id].label;
  const kind = [info?.singleColumn ? copy.templates.oneColumn : copy.templates.columns, info?.photo ? copy.templates.photo : ''].filter(Boolean).join(' · ');
  return (
    <li className="tcard">
      <Link href={builderHref(copy.lang, id)} className="tcard-link">
        <span className="tcard-frame">
          <Sheet doc={sampleFor(id)} />
        </span>
        <span className="tcard-meta">
          <span className="tcard-name">{name}</span>
          <span className="tcard-kind">{kind}</span>
        </span>
        <span className="tcard-use">{messages.templates[id].use}</span>
        <span className="tcard-go">{copy.templates.use.replace('{name}', name)}<Icon name="chevronRight" size={14} /></span>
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
      <SiteHeader copy={copy} alternates={alternates} />

      <main id="main">
        {/* ── Hero ── */}
        <section className="hero">
          <div className="container hero-grid">
            <div className="hero-text">
              <h1 className="display">{copy.hero.title}</h1>
              <p className="hero-lead">{copy.hero.lead}</p>
              <div className="hero-ctas">
                <DraftCta href={builder} label={copy.hero.cta} continueLabel={copy.nav.continue} className="btn btn-primary btn-xl">
                  <Icon name="chevronRight" size={18} />
                </DraftCta>
                <Link href={templatesHref(copy.lang)} className="btn btn-xl btn-quiet">{copy.hero.secondary}</Link>
              </div>
              <ul className="hero-facts">
                {copy.hero.facts.map(f => <li key={f}><Icon name="check" size={16} strokeWidth={2.25} />{f}</li>)}
              </ul>
            </div>
            <div className="hero-visual" role="img" aria-label={copy.hero.visualLabel}>
              <div className="hero-desk" aria-hidden="true">
                <Sheet doc={sampleFor('executive')} className="hero-sheet hero-sheet-back" />
                <Sheet doc={sampleFor('standard')} className="hero-sheet hero-sheet-front" />
                <FindingCard copy={copy.finding} className="hero-finding" />
              </div>
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how" className="section" aria-labelledby="how-title">
          <div className="container">
            <p className="kicker">{copy.how.kicker}</p>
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
        </section>

        {/* ── Templates ── */}
        <section id="templates" className="section section-tint" aria-labelledby="tpl-title">
          <div className="container">
            <div className="section-head-row">
              <div>
                <p className="kicker">{copy.templates.kicker}</p>
                <h2 id="tpl-title" className="section-h">{copy.templates.title}</h2>
                <p className="section-lead">{copy.templates.lead}</p>
              </div>
              <Link href={templatesHref(copy.lang)} className="text-link">{copy.templates.all}<Icon name="chevronRight" size={16} /></Link>
            </div>
            <ul className="tcard-grid">
              {FEATURED.map(id => <TemplateCard key={id} id={id} copy={copy} messages={messages} />)}
            </ul>
          </div>
        </section>

        {/* ── Review, before and after ── */}
        <section className="section" aria-labelledby="proof-title">
          <div className="container proof">
            <div className="proof-text">
              <p className="kicker">{copy.proof.kicker}</p>
              <h2 id="proof-title" className="section-h">{copy.proof.title}</h2>
              <p className="section-lead">{copy.proof.lead}</p>
            </div>
            <ol className="proof-flow">
              <li className="proof-step">
                <p className="proof-label">{copy.proof.beforeLabel}</p>
                <p className="proof-quote" lang="en"><span className="proof-strike">Responsible for</span> handling customer complaints and refunds</p>
              </li>
              <li className="proof-step proof-step-finding">
                <p className="proof-label">{copy.proof.findingLabel}</p>
                <p className="proof-finding-title"><Icon name="alert" size={16} />{copy.proof.findingTitle}</p>
                <p className="proof-finding-body">{copy.finding.why} {copy.finding.fix}</p>
              </li>
              <li className="proof-step proof-step-after">
                <p className="proof-label">{copy.proof.afterLabel}</p>
                <p className="proof-quote" lang="en">{copy.proof.after}</p>
                <p className="proof-note">{copy.proof.note}</p>
              </li>
            </ol>
          </div>
        </section>

        {/* ── Features ── */}
        <section className="section section-tint" aria-labelledby="features-title">
          <div className="container">
            <p className="kicker">{copy.features.kicker}</p>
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
        <section id="faq" className="section" aria-labelledby="faq-title">
          <div className="container faq-wrap">
            <div>
              <p className="kicker">{copy.faq.kicker}</p>
              <h2 id="faq-title" className="section-h">{copy.faq.title}</h2>
            </div>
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
        <section className="section final" aria-labelledby="final-title">
          <div className="container final-inner">
            <h2 id="final-title" className="section-h">{copy.final.title}</h2>
            <p className="section-lead">{copy.final.lead}</p>
            <DraftCta href={builder} label={copy.final.cta} continueLabel={copy.nav.continue} className="btn btn-primary btn-xl">
              <Icon name="chevronRight" size={18} />
            </DraftCta>
          </div>
        </section>
      </main>

      <SiteFooter copy={copy} alternates={alternates} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(copy)) }} />
    </div>
  );
}
