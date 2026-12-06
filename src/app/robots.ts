import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    // /builder and /auth stay crawlable (they carry noindex), so search engines can see that tag.
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/__/'] }],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
