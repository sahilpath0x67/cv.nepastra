import type { Metadata, Viewport } from 'next';
import { EB_Garamond, IBM_Plex_Sans, Source_Serif_4 } from 'next/font/google';
import { themeScript } from '@/components/ThemeToggle';
import './globals.css';
import './resume.css';

const plex = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-plex', display: 'swap' });
const serif = Source_Serif_4({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-source-serif', display: 'swap' });
const garamond = EB_Garamond({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-garamond', display: 'swap' });

const SITE_URL = (process.env.NEXT_PUBLIC_URL || 'https://cv.nepastra.com').replace(/\/+$/, '');
const TITLE = 'NepAstra CV: free resume builder with honest AI editing';
const DESCRIPTION =
  'Free resume and CV builder by NepAstra. Clean ATS-friendly templates, honest review checks, and AI editing that is not allowed to invent facts or use stock phrases. Export PDF and Word.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: '%s · NepAstra CV' },
  description: DESCRIPTION,
  applicationName: 'NepAstra CV',
  keywords: ['resume builder', 'CV builder', 'ATS resume', 'cover letter', 'resume Nepal', 'CV maker Nepal', 'NepAstra'],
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
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#18191c' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plex.variable} ${serif.variable} ${garamond.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
