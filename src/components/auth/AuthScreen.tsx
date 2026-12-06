'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useState, type FormEvent } from 'react';
import { FirebaseError } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { embeddedBrowser, finishRedirectSignIn, safeNext, signInWithGoogle } from '@/lib/auth';
import { ensureProfile } from '@/lib/cloud';
import { auth } from '@/lib/firebase';
import type { Translator } from '@/lib/i18n/core';
import { useT } from '@/lib/i18n/I18nProvider';
import { sampleFor } from '@/lib/site/samples';
import { Sheet } from '@/components/site/Sheet';
import { BrandMark, Icon } from '@/components/ui/Icon';
import { ThemeButton } from '@/components/ThemeToggle';

type Mode = 'signin' | 'signup' | 'reset';

function message(t: Translator, err: unknown): string {
  const code = err instanceof FirebaseError ? err.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/missing-password':
      return t('auth.errors.credentials');
    case 'auth/email-already-in-use':
      return t('auth.errors.inUse');
    case 'auth/weak-password':
      return t('auth.errors.weak');
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return t('auth.errors.badEmail');
    case 'auth/too-many-requests':
      return t('auth.errors.tooMany');
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return '';
    case 'auth/popup-blocked':
      return t('auth.errors.popupBlocked');
    case 'auth/network-request-failed':
    case 'auth/timeout':
      return t('auth.errors.network');
    case 'auth/web-storage-unsupported':
      return t('auth.errors.storage');
    // Setup problems on the site's side, not the user's: say so, so they aren't left retrying.
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
      return t('auth.errors.unavailable');
    default:
      // Logged so a setup problem can be diagnosed from the browser console.
      console.error('Sign-in failed:', code || err);
      return t('auth.errors.other');
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function Field({ label, error, aside, children }: { label: string; error?: string; aside?: React.ReactNode; children: (id: string, describedBy?: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      {children(id, error ? `${id}-err` : undefined)}
      {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
    </div>
  );
}

function AuthForm() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'form' | 'google' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [done, setDone] = useState(false);
  const [embedded, setEmbedded] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => setEmbedded(embeddedBrowser()), []);

  // Signed in (now or already): go to where the user was heading.
  useEffect(() => onAuthStateChanged(auth, u => {
    if (!u) return;
    setDone(true);
    router.replace(next);
  }), [router, next]);

  // Returning from a redirect sign-in (used when the browser blocks popups).
  useEffect(() => {
    finishRedirectSignIn()
      .then(to => { if (to) router.replace(safeNext(to)); })
      .catch(err => setError(message(t, err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError('');
    setNotice('');
    setFieldErrors({});
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const errs: typeof fieldErrors = {};
    if (!EMAIL.test(email.trim())) errs.email = t('auth.errors.badEmail');
    if (mode === 'signup' && password.length < 8) errs.password = t('auth.errors.weak');
    if (mode === 'signin' && !password) errs.password = t('auth.errors.credentials');
    setFieldErrors(errs);
    if (errs.email || errs.password) return;

    setBusy('form');
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice(t('auth.resetSent'));
        setMode('signin');
      } else if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
        await ensureProfile(cred.user).catch(() => {});
      }
    } catch (err) {
      // Don't reveal whether an email is registered on reset.
      if (mode === 'reset') { setNotice(t('auth.resetSent')); setMode('signin'); }
      else setError(message(t, err));
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    setError('');
    setNotice('');
    setBusy('google');
    try {
      const result = await signInWithGoogle(next);
      // On 'redirecting' the page is about to leave for Google; keep the spinner.
      if (result === 'redirecting') return;
    } catch (err) {
      setError(message(t, err));
    }
    setBusy(null);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch { /* clipboard blocked: the URL bar still works */ }
  };

  if (done) {
    return (
      <div className="auth-card auth-done" role="status">
        <span className="spinner spinner-lg" />
        <p>{t('auth.signedIn')}</p>
      </div>
    );
  }

  const title = t(mode === 'signin' ? 'auth.titleSignIn' : mode === 'signup' ? 'auth.titleSignUp' : 'auth.reset');
  const lead = t(mode === 'signin' ? 'auth.leadSignIn' : mode === 'signup' ? 'auth.leadSignUp' : 'auth.leadReset');

  return (
    <div className="auth-card">
      <h1 className="auth-title">{title}</h1>
      <p className="auth-lead">{lead}</p>

      {mode !== 'reset' && (
        <div className="segmented segmented-block auth-modes" role="group" aria-label={t('auth.modes')}>
          <button type="button" aria-pressed={mode === 'signin'} onClick={() => switchMode('signin')}>{t('auth.signIn')}</button>
          <button type="button" aria-pressed={mode === 'signup'} onClick={() => switchMode('signup')}>{t('auth.signUp')}</button>
        </div>
      )}

      {error && <p className="form-error" role="alert"><Icon name="alert" size={16} />{error}</p>}
      {notice && <p className="form-ok" role="status"><Icon name="check" size={16} />{notice}</p>}

      {mode !== 'reset' && (
        <>
          {embedded && (
            <div className="auth-embedded" role="note">
              <p>{embedded === 'app' ? t('auth.embeddedGeneric') : t('auth.embedded', { app: embedded })}</p>
              <button type="button" className="btn btn-sm" onClick={copyLink}>
                <Icon name={copied ? 'check' : 'copy'} size={14} />
                {copied ? t('auth.linkCopied') : t('auth.copyLink')}
              </button>
            </div>
          )}
          <button type="button" className="btn btn-lg btn-block btn-google" onClick={google} disabled={!!busy}>
            {busy === 'google' ? <span className="spinner" /> : <GoogleLogo />}
            {busy === 'google' ? t('auth.redirecting') : t('auth.google')}
          </button>
          <div className="auth-divider"><span>{t('auth.or')}</span></div>
        </>
      )}

      <form className="auth-form" onSubmit={submit} noValidate>
        {mode === 'signup' && (
          <Field label={t('auth.name')} aside={<span className="field-hint">{t('common.optional')}</span>}>
            {id => <input id={id} className="input input-lg" value={name} onChange={e => setName(e.target.value)} autoComplete="name" />}
          </Field>
        )}
        <Field label={t('auth.email')} error={fieldErrors.email}>
          {(id, describedBy) => (
            <input
              id={id}
              className="input input-lg"
              type="email"
              inputMode="email"
              value={email}
              onChange={e => { setEmail(e.target.value); if (fieldErrors.email) setFieldErrors(f => ({ ...f, email: undefined })); }}
              autoComplete="email"
              aria-invalid={!!fieldErrors.email}
              aria-describedby={describedBy}
              autoFocus={mode === 'reset'}
            />
          )}
        </Field>
        {mode !== 'reset' && (
          <Field
            label={t('auth.password')}
            error={fieldErrors.password}
            aside={mode === 'signin'
              ? <button type="button" className="link-btn" onClick={() => switchMode('reset')}>{t('auth.forgot')}</button>
              : <span className="field-hint">{t('auth.minLength')}</span>}
          >
            {(id, describedBy) => (
              <div className="input-wrap">
                <input
                  id={id}
                  className="input input-lg"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); if (fieldErrors.password) setFieldErrors(f => ({ ...f, password: undefined })); }}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  aria-invalid={!!fieldErrors.password}
                  aria-describedby={describedBy}
                />
                <button
                  type="button"
                  className="input-addon"
                  onClick={() => setShowPassword(s => !s)}
                  aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                  aria-pressed={showPassword}
                  title={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                >
                  <Icon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
                </button>
              </div>
            )}
          </Field>
        )}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!!busy}>
          {busy === 'form' && <span className="spinner" />}
          {t(mode === 'signin' ? 'auth.submitSignIn' : mode === 'signup' ? 'auth.submitSignUp' : 'auth.submitReset')}
        </button>
      </form>

      {mode === 'reset' ? (
        <button type="button" className="btn btn-ghost auth-back" onClick={() => switchMode('signin')}>
          <Icon name="arrowLeft" size={16} />{t('auth.backToSignIn')}
        </button>
      ) : (
        <p className="auth-fine">
          {t('auth.privacyNote')} <Link href="/privacy">{t('auth.privacy')}</Link>.
        </p>
      )}
    </div>
  );
}

export function AuthScreen() {
  const t = useT();
  return (
    <div className="auth">
      <div className="auth-main">
        <header className="auth-top">
          <Link href="/" className="brand" aria-label="NepAstra CV">
            <BrandMark size={28} />
            <span className="brand-name">NepAstra<span className="brand-sub"> CV</span></span>
          </Link>
          <div className="auth-top-actions">
            <ThemeButton label={t('top.darkTheme')} />
            <Link href="/builder" className="auth-skip">
              {t('auth.withoutAccount')}<Icon name="arrowRight" size={16} />
            </Link>
          </div>
        </header>
        <main className="auth-center">
          <Suspense fallback={<div className="auth-card" />}>
            <AuthForm />
          </Suspense>
        </main>
        <footer className="auth-foot">
          <span>© {new Date().getFullYear()} NepAstra Technology Pvt. Ltd.</span>
          <Link href="/privacy">{t('auth.privacy')}</Link>
        </footer>
      </div>

      <aside className="auth-aside">
        <div className="auth-aside-inner">
          <p className="auth-quote">{t('auth.quote')}</p>
          <ul className="auth-points">
            {t.list('auth.points').map(point => <li key={point}><Icon name="check" size={16} strokeWidth={2.25} /><span>{point}</span></li>)}
          </ul>
          <div className="auth-stage" aria-hidden="true">
            <Sheet doc={sampleFor('modern')} className="auth-sheet" />
            <div className="auth-sync"><span className="save-dot" />{t('top.synced')}</div>
          </div>
        </div>
      </aside>
    </div>
  );
}
