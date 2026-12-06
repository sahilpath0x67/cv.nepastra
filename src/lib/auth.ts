'use client';

import { FirebaseError } from 'firebase/app';
import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  type User,
} from 'firebase/auth';
import { ensureProfile } from './cloud';
import { auth } from './firebase';

/** Where to go after a redirect sign-in, kept across the round trip to Google. */
const NEXT_KEY = 'nepastra-cv:auth-next';

function googleProvider() {
  const provider = new GoogleAuthProvider();
  // Let people with several Google accounts pick one instead of silently reusing the last.
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

/**
 * In-app browsers (Facebook, Instagram, LinkedIn, TikTok, Android WebViews...)
 * where Google refuses OAuth with "disallowed_useragent". Returns the app name,
 * or null in a normal browser.
 */
export function embeddedBrowser(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  if (/FBAN|FBAV|FB_IAB|FBIOS|MessengerForiOS/i.test(ua)) return 'Facebook';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/LinkedInApp/i.test(ua)) return 'LinkedIn';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'TikTok';
  if (/Snapchat/i.test(ua)) return 'Snapchat';
  if (/\bLine\//i.test(ua)) return 'LINE';
  if (/Viber/i.test(ua)) return 'Viber';
  if (/Twitter/i.test(ua)) return 'X';
  // Android System WebView marks itself with "; wv)".
  if (/Android.*;\s?wv\)/i.test(ua)) return 'app';
  return null;
}

/**
 * The account's Firestore profile. Failing here must not look like a failed
 * sign-in: the user is signed in either way, and the first save creates the
 * document if it is still missing.
 */
async function afterSignIn(user: User) {
  try {
    await ensureProfile(user);
  } catch (err) {
    console.warn('Signed in, but the account profile could not be created yet:', err);
  }
}

/**
 * Google sign-in. Uses a popup; if the browser blocks popups or can't open
 * one, falls back to a full-page redirect (the page then reloads signed in and
 * `finishRedirectSignIn` completes it).
 */
export async function signInWithGoogle(next: string): Promise<'done' | 'redirecting'> {
  try {
    const cred = await signInWithPopup(auth, googleProvider());
    await afterSignIn(cred.user);
    return 'done';
  } catch (err) {
    const code = err instanceof FirebaseError ? err.code : '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try { sessionStorage.setItem(NEXT_KEY, next); } catch { /* ignore */ }
      await signInWithRedirect(auth, googleProvider());
      return 'redirecting';
    }
    if (code === 'auth/unauthorized-domain') {
      console.error(
        `Google sign-in is blocked for ${location.hostname}. Add it in Firebase Console → Authentication → Settings → Authorized domains.`,
      );
    }
    throw err;
  }
}

/** Completes a redirect sign-in on return. Returns where to go next, or null if there was none. */
export async function finishRedirectSignIn(): Promise<string | null> {
  const cred = await getRedirectResult(auth);
  if (!cred) return null;
  await afterSignIn(cred.user);
  let next: string | null = null;
  try {
    next = sessionStorage.getItem(NEXT_KEY);
    sessionStorage.removeItem(NEXT_KEY);
  } catch { /* ignore */ }
  return next;
}

/** Only same-site paths, so ?next= can't send people to another site. */
export function safeNext(value: string | null | undefined, fallback = '/builder'): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : fallback;
}
