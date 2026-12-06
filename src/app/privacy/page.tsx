import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { SITE } from '@/lib/site';
import { en } from '@/lib/site/copy';
import { HOME_PATHS } from '@/lib/site/meta';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What NepAstra CV stores, where it is kept, what is sent to AI tools, and how to delete your data.',
  alternates: { canonical: '/privacy' },
};

const UPDATED = '6 December 2026';
const CONTACT = 'info@nepastra.com';

export default function PrivacyPage() {
  return (
    <div className="site" lang="en">
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader copy={en} alternates={HOME_PATHS} />
      <main id="main" className="container prose-wrap">
        <article className="prose">
          <h1 className="display display-sm">Privacy</h1>
          <p className="prose-meta">Last updated {UPDATED}</p>
          <p>
            NepAstra CV is a resume builder made by {SITE.company}. This page explains, in plain language, what the
            app stores, where, and why. The short version: your resume stays in your own browser unless you choose to
            save it to an account.
          </p>

          <h2>Without an account</h2>
          <p>
            Your resume, cover letter, the job ad you paste and your settings (theme, language, layout) are kept in
            your browser’s local storage, on your device. They are not sent to us. Clearing this site’s data in your
            browser deletes them, so use <strong>Export → Backup</strong> if you want a copy.
          </p>

          <h2>With an account</h2>
          <ul>
            <li>Sign-in is handled by Firebase Authentication, a Google service. It stores your email address and, if you sign in with Google, your name and profile picture.</li>
            <li>Resumes you save to your account are stored in Google Cloud Firestore, linked to your account. Security rules allow only you to read or change them.</li>
            <li>You can keep up to 25 saved resumes. Deleting one in <strong>Saved</strong> removes it from your account.</li>
          </ul>

          <h2>AI tools</h2>
          <p>
            When you use an AI tool (rewrite, tailor, cover letter, LinkedIn drafts), the parts of your resume it
            needs, plus any job ad or note you added, are sent to our server and from there to Google’s Gemini API to
            write the reply. We do not store this text. To keep the tools free, our server counts AI requests per IP
            address for up to a day; that count is kept in memory and not linked to your resume.
          </p>

          <h2>Analytics</h2>
          {SITE.gaId ? (
            <p>
              We use Google Analytics to count visits and see which pages and features are used: pages viewed, device
              and browser type, approximate location derived from your IP address, and the site that referred you.
              Resume content is never sent to analytics. Google Analytics sets cookies (named <code>_ga</code>); you can
              block them with your browser’s tracker blocking or Google’s opt-out browser add-on.
            </p>
          ) : (
            <p>We do not use analytics or advertising trackers on this site.</p>
          )}

          <h2>Cookies and local storage</h2>
          <p>
            The builder uses local storage for your resume and preferences, and Firebase uses browser storage to keep
            you signed in. We do not use advertising cookies.
          </p>

          <h2>Deleting your data</h2>
          <p>
            Delete individual saved resumes from <strong>Saved</strong> in the builder. To delete your account and
            everything saved in it, email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> from the address you sign in
            with, and we will remove it.
          </p>

          <h2>Changes and contact</h2>
          <p>
            If this changes, we will update this page and the date at the top. Questions:{' '}
            <a href={`mailto:${CONTACT}`}>{CONTACT}</a> or <a href={`${SITE.companyUrl}/contact`}>{SITE.companyUrl.replace('https://', '')}/contact</a>.
          </p>
          <p><Link href="/builder">Back to the resume builder</Link></p>
        </article>
      </main>
      <SiteFooter copy={en} alternates={HOME_PATHS} />
    </div>
  );
}
