import type { Metadata, Viewport } from 'next';
import { Analytics } from '@/components/Analytics';
import { themeScript } from '@/components/ThemeToggle';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import { abs, SITE } from '@/lib/site';
// Fonts are self-hosted (public/fonts, declared in fonts.css): Geist for the interface; Noto Sans/Serif
// Devanagari for Nepali and Hindi; IBM Plex Sans, Source Serif 4 and EB Garamond for the resume page.
// Not next/font/google: it downloads fonts at build time, and Google's font CDN intermittently returns
// links it can't read, which failed clean Docker builds.
import './fonts.css';
import './globals.css';
import './site.css';
import './resume.css';

const TITLE = 'NepAstra CV: free resume builder with honest AI editing';
const DESCRIPTION =
  'Free resume and CV builder by NepAstra, in English, Nepali and Hindi. Printable templates, specific review checks, and AI editing that can’t invent facts. Export PDF and Word.';

const verification: Metadata['verification'] = {
  ...(SITE.googleVerification ? { google: SITE.googleVerification } : {}),
  ...(SITE.bingVerification ? { other: { 'msvalidate.01': SITE.bingVerification } } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: TITLE, template: '%s · NepAstra CV' },
  description: DESCRIPTION,
  applicationName: SITE.name,
  creator: SITE.company,
  publisher: SITE.company,
  keywords: ['resume builder', 'CV builder', 'free resume maker', 'cover letter', 'resume Nepal', 'CV format Nepal', 'biodata', 'बायोडाटा', 'रिजुमे', 'NepAstra'],
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: SITE.name }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og-image.png'] },
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon.ico', sizes: 'any' }], apple: '/apple-touch-icon.png' },
  manifest: '/manifest.json',
  formatDetection: { telephone: false, email: false, address: false },
  ...(Object.keys(verification).length ? { verification } : {}),
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Android Chrome: shrink the page when the keyboard opens, so the focused field and toolbar stay visible.
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0e0d16' },
  ],
};

/** Who publishes the site, for search engines' knowledge panels and site names in results. */
const siteSchema = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE.url}/#org`,
    name: SITE.company,
    url: SITE.companyUrl,
    logo: abs('/icon-512.png'),
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE.url}/#site`,
    name: SITE.name,
    alternateName: ['NepAstra Resume Builder', 'NepAstra CV Builder'],
    url: SITE.url,
    inLanguage: ['en', 'ne', 'hi'],
    publisher: { '@id': `${SITE.url}/#org` },
  },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The interface font, needed on first paint. Other faces load only when text uses them. */}
        <link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteSchema) }} />
      </head>
      <body>
        <I18nProvider>{children}</I18nProvider>
        <Analytics />
      </body>
    </html>
  );
}
