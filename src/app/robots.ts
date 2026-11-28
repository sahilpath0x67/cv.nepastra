import type { MetadataRoute } from 'next';

const BASE = (process.env.NEXT_PUBLIC_URL || 'https://cv.nepastra.com').replace(/\/+$/, '');

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
