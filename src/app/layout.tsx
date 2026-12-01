import type { Metadata, Viewport } from 'next';
import { themeScript } from '@/components/ThemeToggle';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
// Fonts are self-hosted (public/fonts, declared in fonts.css): Geist for the interface; Noto Sans/Serif
// Devanagari for Nepali and Hindi; IBM Plex Sans, Source Serif 4 and EB Garamond for the resume page.
// Not next/font/google: it downloads fonts at build time, and Google's font CDN intermittently returns
// links it can't read, which failed clean Docker builds.
import './fonts.css';
import './globals.css';
import './resume.css';

const SITE_URL = (process.env.NEXT_PUBLIC_URL || 'https://cv.nepastra.com').replace(/\/+$/, '');
const TITLE = 'NepAstra CV: free resume builder with honest AI editing';
const DESCRIPTION =
  'Free resume and CV builder by NepAstra, in English, Nepali and Hindi. Printable templates, specific review checks, and AI editing that can’t invent facts. Export PDF and Word.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: '%s · NepAstra CV' },
  description: DESCRIPTION,
  applicationName: 'NepAstra CV',
  keywords: ['resume builder', 'CV builder', 'cover letter', 'resume Nepal', 'CV maker Nepal', 'बायोडाटा', 'NepAstra'],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'NepAstra CV',
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'NepAstra CV' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og-image.png'] },
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon.ico' }], apple: '/apple-touch-icon.png' },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Android Chrome: shrink the page when the keyboard opens, so the focused field and toolbar stay visible.
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfcfd' },
    { media: '(prefers-color-scheme: dark)', color: '#161c24' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The interface font, needed on first paint. Other faces load only when text uses them. */}
        <link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
