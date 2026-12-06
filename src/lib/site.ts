/**
 * Public site settings, shared by metadata, the sitemap, analytics and the
 * landing pages. Everything here ends up in the browser, so nothing secret.
 *
 * NEXT_PUBLIC_* values are inlined at build time. The Docker build ignores
 * .env files, so for production either edit the fallbacks below or pass the
 * variables as build arguments (see Dockerfile).
 */
export const SITE = {
  url: (process.env.NEXT_PUBLIC_URL || 'https://cv.nepastra.com').replace(/\/+$/, ''),
  name: 'NepAstra CV',
  company: 'NepAstra Technology Pvt. Ltd.',
  /** Shown in the footer and the Organization schema. */
  companyUrl: 'https://nepastra.com',
  /**
   * Google Analytics 4 measurement ID, e.g. "G-ABC123XYZ9". Empty turns analytics off.
   * Create it at analytics.google.com → Admin → Data streams → Web.
   */
  gaId: process.env.NEXT_PUBLIC_GA_ID || 'G-6HNQM617M0',
  /**
   * Google Search Console "HTML tag" token (only the content="…" value).
   * Not needed if the domain is verified with a DNS TXT record (recommended).
   */
  googleVerification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '',
  /** Bing Webmaster Tools msvalidate.01 token. Optional. */
  bingVerification: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || '',
} as const;

export const abs = (path: string) => `${SITE.url}${path === '/' ? '' : path}`;
