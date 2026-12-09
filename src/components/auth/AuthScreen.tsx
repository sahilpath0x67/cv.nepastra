'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { FirebaseError } from 'firebase/app';
import { RecaptchaVerifier, onAuthStateChanged, sendPasswordResetEmail, type ConfirmationResult } from 'firebase/auth';
import {
  confirmPhoneCode,
  continueAsGuest,
  embeddedBrowser,
  finishRedirectSignIn,
  safeNext,
  sendPhoneCode,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '@/lib/auth';
import { auth } from '@/lib/firebase';
import type { Translator } from '@/lib/i18n/core';
import { useT } from '@/lib/i18n/I18nProvider';
import { sampleFor } from '@/lib/site/samples';
import { Sheet } from '@/components/site/Sheet';
import { BrandMark, Icon } from '@/components/ui/Icon';
import { ThemeButton } from '@/components/ThemeToggle';

type Mode = 'signin' | 'signup' | 'reset' | 'phone';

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
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return t('auth.errors.badPhone');
    case 'auth/invalid-verification-code':
    case 'auth/missing-verification-code':
      return t('auth.errors.badCode');
    case 'auth/code-expired':
    case 'auth/invalid-verification-id':
      return t('auth.errors.codeExpired');
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
    case 'auth/missing-app-credential':
      return t('auth.errors.captcha');
    case 'auth/quota-exceeded':
      return t('auth.errors.smsQuota');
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
    case 'auth/admin-restricted-operation':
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

/** Country calling codes offered for phone sign-in: Nepal first, then the region and where Nepalis work abroad. */
const COUNTRIES: readonly (readonly [iso: string, dial: string])[] = [
  ['NP', '977'], ['IN', '91'], ['BD', '880'], ['BT', '975'], ['LK', '94'], ['PK', '92'],
  ['AE', '971'], ['QA', '974'], ['SA', '966'], ['KW', '965'], ['OM', '968'], ['BH', '973'],
  ['MY', '60'], ['SG', '65'], ['JP', '81'], ['KR', '82'], ['AU', '61'], ['GB', '44'], ['US', '1'], ['CA', '1'],
];
const RESEND_AFTER_MS = 30_000;

/**
 * E.164 (+9779812345678) from what was typed. A number typed with + or 00 is
 * taken as international; otherwise the chosen country code goes in front and
 * a leading trunk 0 is dropped.
 */
function toE164(dial: string, typed: string): string | null {
  const raw = typed.trim();
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) { /* already international */ }
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else digits = dial + digits.replace(/^0+/, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}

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

type FieldErrors = { email?: string; password?: string; phone?: string; code?: string };

function AuthForm() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : params.get('mode') === 'phone' ? 'phone' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'form' | 'google' | 'phone' | 'guest' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [done, setDone] = useState(false);
  const [embedded, setEmbedded] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** Signed in as a guest: signing in from here upgrades the guest and keeps its saved resumes. */
  const [guest, setGuest] = useState(false);

  // Phone sign-in
  const [country, setCountry] = useState(t.tag.startsWith('hi') ? 'IN' : 'NP');
  const [phone, setPhone] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(0);
  const captchaBox = useRef<HTMLDivElement>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const dial = COUNTRIES.find(([iso]) => iso === country)?.[1] ?? '977';

  const regionNames = useMemo(() => {
    try { return new Intl.DisplayNames([t.tag, 'en'], { type: 'region' }); } catch { return null; }
  }, [t.tag]);

  useEffect(() => setEmbedded(embeddedBrowser()), []);

  // reCAPTCHA and the SMS follow the interface language where Firebase supports it.
  useEffect(() => { auth.languageCode = t.tag.split('-')[0]; }, [t.tag]);

  const finish = useCallback((to?: string | null) => {
    setDone(true);
    router.replace(safeNext(to, next));
  }, [router, next]);

  // Already signed in with a real account, or returning from a redirect sign-in: go on.
  // Guests stay, since they came here to sign in. Each action below calls finish() itself.
  useEffect(() => {
    let alive = true;
    const stop = onAuthStateChanged(auth, u => setGuest(!!u?.isAnonymous));
    (async () => {
      let to: string | null = null;
      try {
        to = await finishRedirectSignIn();
      } catch (err) {
        if (alive) setError(message(t, err));
      }
      await auth.authStateReady();
      const u = auth.currentUser;
      if (alive && u && !u.isAnonymous) finish(to);
    })();
    return () => { alive = false; stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resend countdown.
  useEffect(() => {
    if (!confirmation || now >= resendAt) return;
    const id = window.setTimeout(() => setNow(Date.now()), 1000);
    return () => window.clearTimeout(id);
  }, [confirmation, now, resendAt]);
  const resendIn = Math.max(0, Math.ceil((resendAt - now) / 1000));

  /* An invisible reCAPTCHA. Its token is single use, so every send gets a fresh
     one in a fresh element (re-rendering into a used element throws). */
  const dropVerifier = useCallback(() => {
    try { verifier.current?.clear(); } catch { /* already gone */ }
    verifier.current = null;
  }, []);
  useEffect(() => dropVerifier, [dropVerifier]);
  const freshVerifier = () => {
    dropVerifier();
    const el = document.createElement('div');
    captchaBox.current?.replaceChildren(el);
    verifier.current = new RecaptchaVerifier(auth, el, { size: 'invisible' });
    return verifier.current;
  };

  const resetPhone = () => {
    setConfirmation(null);
    setCode('');
    setSentTo('');
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError('');
    setNotice('');
    setFieldErrors({});
    if (m !== 'phone') resetPhone();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const errs: FieldErrors = {};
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
        await signInWithEmail(email.trim(), password);
        finish();
      } else {
        await signUpWithEmail(email.trim(), password, name.trim());
        finish();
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
      finish();
    } catch (err) {
      setError(message(t, err));
    }
    setBusy(null);
  };

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setError('');
    setNotice('');
    const number = toE164(dial, phone);
    if (!number) { setFieldErrors({ phone: t('auth.errors.badPhone') }); return; }
    setFieldErrors({});
    setBusy('phone');
    try {
      const result = await sendPhoneCode(number, freshVerifier());
      setConfirmation(result);
      setSentTo(number);
      setCode('');
      const sentAt = Date.now();
      setNow(sentAt);
      setResendAt(sentAt + RESEND_AFTER_MS);
    } catch (err) {
      dropVerifier();
      setError(message(t, err));
    } finally {
      setBusy(null);
    }
  };

  const verify = async (value: string) => {
    if (!confirmation || busy) return;
    setError('');
    if (!/^\d{6}$/.test(value)) { setFieldErrors({ code: t('auth.errors.badCode') }); return; }
    setFieldErrors({});
    setBusy('form');
    try {
      await confirmPhoneCode(confirmation, value);
      finish();
    } catch (err) {
      setError(message(t, err));
      setBusy(null);
    }
  };

  const guestIn = async () => {
    setError('');
    setNotice('');
    setBusy('guest');
    try {
      await continueAsGuest();
      finish();
    } catch (err) {
      setError(message(t, err));
      setBusy(null);
    }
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

  const title = t(mode === 'signin' ? 'auth.titleSignIn' : mode === 'signup' ? 'auth.titleSignUp' : mode === 'phone' ? 'auth.titlePhone' : 'auth.reset');
  const lead = mode === 'phone'
    ? (confirmation ? t('auth.codeSent', { phone: sentTo }) : t('auth.leadPhone'))
    : t(mode === 'signin' ? 'auth.leadSignIn' : mode === 'signup' ? 'auth.leadSignUp' : 'auth.leadReset');
  const choosing = mode === 'signin' || mode === 'signup';

  return (
    <div className="auth-card">
      {/* Re-keyed per step so each one eases in rather than snapping. */}
      <div className="auth-step" key={mode + (confirmation ? '-code' : '')}>
        <h1 className="auth-title">{title}</h1>
        <p className="auth-lead">{lead}</p>

        {choosing && (
          <div className="segmented segmented-block auth-modes" role="group" aria-label={t('auth.modes')}>
            <button type="button" aria-pressed={mode === 'signin'} onClick={() => switchMode('signin')}>{t('auth.signIn')}</button>
            <button type="button" aria-pressed={mode === 'signup'} onClick={() => switchMode('signup')}>{t('auth.signUp')}</button>
          </div>
        )}

        {guest && mode !== 'reset' && (
          <p className="auth-note" role="note"><Icon name="info" size={16} />{t('auth.guestActive')}</p>
        )}
        {error && <p className="form-error" role="alert"><Icon name="alert" size={16} />{error}</p>}
        {notice && <p className="form-ok" role="status"><Icon name="check" size={16} />{notice}</p>}

        {choosing && (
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
            <div className="auth-providers">
              <button type="button" className="btn btn-lg btn-block btn-google" onClick={google} disabled={!!busy}>
                {busy === 'google' ? <span className="spinner" /> : <GoogleLogo />}
                {busy === 'google' ? t('auth.redirecting') : t('auth.google')}
              </button>
              <button type="button" className="btn btn-lg btn-block btn-google" onClick={() => switchMode('phone')} disabled={!!busy}>
                <Icon name="phone" size={18} />
                {t('auth.phone')}
              </button>
            </div>
            <div className="auth-divider"><span>{t('auth.or')}</span></div>
          </>
        )}

        {mode === 'phone' && !confirmation && (
          <form className="auth-form" onSubmit={sendCode} noValidate>
            <Field label={t('auth.phoneNumber')} error={fieldErrors.phone}>
              {(id, describedBy) => (
                <div className="phone-row">
                  <label className="phone-cc">
                    <span className="sr-only">{t('auth.country')}</span>
                    <span className="phone-cc-value" aria-hidden="true">
                      {country} +{dial}
                      <Icon name="chevronDown" size={14} />
                    </span>
                    <select value={country} onChange={e => setCountry(e.target.value)}>
                      {COUNTRIES.map(([iso, code]) => (
                        <option key={iso} value={iso}>{regionNames?.of(iso) ?? iso} (+{code})</option>
                      ))}
                    </select>
                  </label>
                  <input
                    id={id}
                    className="input input-lg"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder={country === 'NP' ? '98XXXXXXXX' : undefined}
                    value={phone}
                    onChange={e => { setPhone(e.target.value); if (fieldErrors.phone) setFieldErrors({}); }}
                    aria-invalid={!!fieldErrors.phone}
                    aria-describedby={describedBy}
                    autoFocus
                  />
                </div>
              )}
            </Field>
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!!busy}>
              {busy === 'phone' && <span className="spinner" />}
              {t('auth.sendCode')}
            </button>
          </form>
        )}

        {mode === 'phone' && confirmation && (
          <form className="auth-form" onSubmit={e => { e.preventDefault(); verify(code); }} noValidate>
            <Field
              label={t('auth.code')}
              error={fieldErrors.code}
              aside={<button type="button" className="link-btn" onClick={resetPhone}>{t('auth.changeNumber')}</button>}
            >
              {(id, describedBy) => (
                <input
                  id={id}
                  className="input input-lg input-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={e => {
                    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setCode(value);
                    if (fieldErrors.code) setFieldErrors({});
                    // Pasted or autofilled codes go straight through.
                    if (value.length === 6) verify(value);
                  }}
                  aria-invalid={!!fieldErrors.code}
                  aria-describedby={describedBy}
                  autoFocus
                />
              )}
            </Field>
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!!busy}>
              {busy === 'form' && <span className="spinner" />}
              {t('auth.verify')}
            </button>
            <button type="button" className="link-btn auth-resend" onClick={() => sendCode()} disabled={!!busy || resendIn > 0}>
              {busy === 'phone' && <span className="spinner" />}
              {resendIn > 0 ? t('auth.resendIn', { s: resendIn }) : t('auth.resend')}
            </button>
          </form>
        )}

        {mode !== 'phone' && (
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
        )}

        {choosing && !guest && (
          <div className="auth-guest">
            <button type="button" className="btn btn-ghost btn-block" onClick={guestIn} disabled={!!busy}>
              {busy === 'guest' ? <span className="spinner" /> : <Icon name="user" size={16} />}
              {t('auth.guest')}
            </button>
          </div>
        )}

        {mode === 'reset' || mode === 'phone' ? (
          <button type="button" className="btn btn-ghost auth-back" onClick={() => switchMode('signin')}>
            <Icon name="arrowLeft" size={16} />{t(mode === 'reset' ? 'auth.backToSignIn' : 'auth.backToOptions')}
          </button>
        ) : (
          <p className="auth-fine">
            {t('auth.privacyNote')} <Link href="/privacy">{t('auth.privacy')}</Link>.
          </p>
        )}
      </div>
      {/* Invisible reCAPTCHA for phone sign-in renders here. */}
      <div ref={captchaBox} />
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
            <Sheet doc={sampleFor('pastel')} className="auth-sheet auth-sheet-back" />
            <Sheet doc={sampleFor('aurora')} className="auth-sheet auth-sheet-front" />
            <div className="auth-sync"><span className="save-dot" />{t('top.synced')}</div>
          </div>
        </div>
      </aside>
    </div>
  );
}
