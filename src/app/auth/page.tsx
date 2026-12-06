import type { Metadata } from 'next';
import { AuthScreen } from '@/components/auth/AuthScreen';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to NepAstra CV to keep your resumes in your account and open them on any device.',
  alternates: { canonical: '/auth' },
  robots: { index: false, follow: true },
};

export default function AuthPage() {
  return <AuthScreen />;
}
