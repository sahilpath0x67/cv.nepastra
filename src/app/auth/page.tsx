'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { FirebaseError } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { ensureProfile } from '@/lib/cloud';
import { BrandMark, Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/Field';

type Mode = 'signin' | 'signup' | 'reset';

function message(err: unknown): string {
  const code = err instanceof FirebaseError ? err.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is wrong.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in instead.';
    case 'auth/weak-password':
      return 'Use at least 8 characters for the password.';
    case 'auth/invalid-email':
      return 'That email address doesn\'t look right.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection.';
    default:
      return 'Something went wrong. Try again.';
  }
}

function safeNext(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'form' | 'google' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => onAuthStateChanged(auth, u => { if (u) router.replace(next); }), [router, next]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (mode === 'signup' && password.length < 8) { setError('Use at least 8 characters for the password.'); return; }
    setBusy('form');
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice('If an account exists for that email, a reset link is on its way.');
        setMode('signin');
      } else if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
        await ensureProfile(cred.user);
      }
    } catch (err) {
      // Don't reveal whether an email is registered on reset.
      if (mode === 'reset') setNotice('If an account exists for that email, a reset link is on its way.');
      else setError(message(err));
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    setError('');
    setBusy('google');
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      await ensureProfile(cred.user);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(null);
    }
  };

  const heading = mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create an account' : 'Reset your password';

  return (
    <div className="auth-card">
      <Link href="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 28, paddingLeft: 4 }}>
        <Icon name="chevronRight" size={14} style={{ transform: 'rotate(180deg)' }} />
        Back to the builder
      </Link>
      <h1 className="panel-title" style={{ marginBottom: 6 }}>{heading}</h1>
      <p style={{ color: 'var(--text-2)', marginBottom: 22 }}>
        {mode === 'reset' ? 'We\'ll email you a link to choose a new password.' : 'Save resumes to your account and open them on any device. Free.'}
      </p>

      {mode !== 'reset' && (
        <>
          <button type="button" className="btn btn-lg btn-block" onClick={google} disabled={!!busy}>
            {busy === 'google' ? <span className="spinner" /> : (
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
            )}
            Continue with Google
          </button>
          <div className="auth-divider">or with email</div>
        </>
      )}

      <form className="stack" onSubmit={submit} noValidate>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-ok" role="status">{notice}</p>}
        {mode === 'signup' && <TextField label="Name" hint="Optional" value={name} onChange={setName} autoComplete="name" />}
        <TextField label="Email" type="email" inputMode="email" value={email} onChange={setEmail} autoComplete="email" />
        {mode !== 'reset' && (
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            hint={mode === 'signin'
              ? <button type="button" className="btn btn-ghost btn-sm" style={{ height: 'auto', padding: 0, color: 'var(--primary-text)' }} onClick={() => { setMode('reset'); setError(''); }}>Forgot?</button>
              : 'At least 8 characters'}
          />
        )}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!!busy || !email.trim() || (mode !== 'reset' && !password)}>
          {busy === 'form' && <span className="spinner" />}
          {mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
        </button>
      </form>

      <p style={{ marginTop: 18, fontSize: 13, color: 'var(--text-2)', textAlign: 'center' }}>
        {mode === 'signin' ? 'New here? ' : mode === 'signup' ? 'Already have an account? ' : 'Remembered it? '}
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ height: 'auto', padding: 0, color: 'var(--primary-text)', fontWeight: 600 }}
          onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setNotice(''); }}
        >
          {mode === 'signin' ? 'Create an account' : 'Sign in'}
        </button>
      </p>
      <p className="field-help" style={{ textAlign: 'center', marginTop: 24 }}>You don&rsquo;t need an account to build or export a resume.</p>
    </div>
  );
}

export default function AuthPage() {
  return (
    <div className="auth">
      <aside className="auth-aside">
        <Link href="/" className="brand">
          <BrandMark />
          <span className="brand-name"><b>Nep</b><i>Astra</i><span className="brand-sub"> CV</span></span>
        </Link>
        <div>
          <p className="auth-quote">A resume that sounds like you wrote it, because you did.</p>
          <ul className="auth-points">
            <li><Icon name="check" /><span>AI edits are checked before you see them. No invented numbers, no stock phrases.</span></li>
            <li><Icon name="check" /><span>Every suggested change is shown side by side. Nothing is applied without your say.</span></li>
            <li><Icon name="check" /><span>Real-text PDF and Word exports that applicant tracking systems can read.</span></li>
          </ul>
        </div>
        <p className="field-help">NepAstra Technology Pvt. Ltd.</p>
      </aside>
      <main className="auth-main">
        <Suspense fallback={null}>
          <AuthForm />
        </Suspense>
      </main>
    </div>
  );
}
