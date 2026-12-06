import type { Metadata } from 'next';
import ClientBuilder from '@/components/ClientBuilder';

export const metadata: Metadata = {
  title: 'Resume builder',
  description: 'Write, review and export your resume. Free, no sign-up; your work saves in this browser as you type.',
  alternates: { canonical: '/builder' },
  // The app shell has no content of its own for search; the home page is the page to rank.
  robots: { index: false, follow: true },
};

export default function BuilderPage() {
  return (
    <>
      <h1 className="sr-only">NepAstra CV resume builder</h1>
      <ClientBuilder />
    </>
  );
}
