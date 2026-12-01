import type { Metadata, Viewport } from 'next';
import { EB_Garamond, Geist, IBM_Plex_Sans, Noto_Sans_Devanagari, Noto_Serif_Devanagari, Source_Serif_4 } from 'next/font/google';
import { themeScript } from '@/components/ThemeToggle';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import './globals.css';
import './resume.css';

// Interface font. Deliberately not one of the resume typefaces below, so the app's chrome never looks like part of the page.
const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' });
// Devanagari for the Nepali and Hindi interface. Geist has no Devanagari, so the browser falls back to this per character.
const deva = Noto_Sans_Devanagari({ subsets: ['devanagari'], weight: ['400', '500', '600', '700'], variable: '--font-deva', display: 'swap', preload: false });
// Devanagari partner for the serif resume faces, so a Nepali or Hindi resume keeps a serif look. Downloaded only when Devanagari text appears.
// Variable weight on purpose: Google serves this family's fixed weights from URLs next/font can't download, which breaks clean (Docker) builds.
const devaSerif = Noto_Serif_Devanagari({ subsets: ['devanagari'], variable: '--font-deva-serif', display: 'swap', preload: false });
// Resume typefaces (chosen per resume in Design).
const plex = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-plex', display: 'swap' });
const serif = Source_Serif_4({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-source-serif', display: 'swap' });
const garamond = EB_Garamond({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-garamond', display: 'swap' });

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
    <html lang="en" className={`${geist.variable} ${deva.variable} ${devaSerif.variable} ${plex.variable} ${serif.variable} ${garamond.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
