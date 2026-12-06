import { Icon } from '@/components/ui/Icon';
import type { Messages } from '@/lib/i18n/core';
import { TEMPLATE_GROUPS, TEMPLATES } from '@/lib/resume/model';
import { abs } from '@/lib/site';
import type { SiteCopy } from '@/lib/site/copy';
import { TemplateCard } from './Landing';
import { homeHref, templatesHref } from './links';
import { SiteFooter, SiteHeader, type Alternates } from './SiteChrome';

export function TemplatesPage({ copy, messages, alternates }: { copy: SiteCopy; messages: Messages; alternates: Alternates }) {
  const page = copy.templatesPage;
  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'NepAstra CV', item: abs(homeHref(copy.lang)) },
      { '@type': 'ListItem', position: 2, name: page.title, item: abs(templatesHref(copy.lang)) },
    ],
  };
  return (
    <div className="site" lang={copy.tag}>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader copy={copy} alternates={alternates} />
      <main id="main">
        <section className="page-hero">
          <div className="container">
            <h1 className="display display-sm">{page.title}</h1>
            <p className="hero-lead">{page.lead}</p>
            <p className="page-note"><Icon name="info" size={16} />{page.columnsNote}</p>
          </div>
        </section>
        {TEMPLATE_GROUPS.map(group => {
          const ids = TEMPLATES.filter(x => x.group === group).map(x => x.id);
          return (
            <section key={group} className="section section-compact" aria-labelledby={`group-${group}`}>
              <div className="container">
                <h2 id={`group-${group}`} className="group-h">{page.groups[group]}</h2>
                <ul className="tcard-grid tcard-grid-lg">
                  {ids.map(id => <TemplateCard key={id} id={id} copy={copy} messages={messages} />)}
                </ul>
              </div>
            </section>
          );
        })}
      </main>
      <SiteFooter copy={copy} alternates={alternates} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
    </div>
  );
}
