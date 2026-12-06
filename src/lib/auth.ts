'use client';

import { FirebaseError } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  PhoneAuthProvider,
  createUserWithEmailAndPassword,
  getRedirectResult,
  linkWithCredential,
  linkWithPhoneNumber,
  linkWithPopup,
  linkWithRedirect,
  signInAnonymously,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
  type ApplicationVerifier,
  type AuthCredential,
  type ConfirmationResult,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { ensureProfile, listSaved, upsertSaved, type SavedResume } from './cloud';
import { auth } from './firebase';

/** Where to go after a redirect sign-in, kept across the round trip to Google. */
const NEXT_KEY = 'nepastra-cv:auth-next';

function googleProvider() {
  const provider = new GoogleAuthProvider();
  // Let people with several Google accounts pick one instead of silently reusing the last.
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

const codeOf = (err: unknown) => (err instanceof FirebaseError ? err.code : '');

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

/* ── Guests ────────────────────────────────────────────────────────────────
   A guest is a Firebase anonymous account: saved resumes work, with no email
   or phone. Signing in from a guest session either upgrades the guest (the
   new Google, phone or email login is linked to it, so the uid and data stay)
   or, when that login already belongs to an account, moves the guest's saved
   resumes into that account. */

/** The signed-in guest account, if a guest is who is signed in. */
export function currentGuest(): User | null {
  const user = auth.currentUser;
  return user?.isAnonymous ? user : null;
}

export async function continueAsGuest(): Promise<void> {
  const cred = await signInAnonymously(auth);
  await afterSignIn(cred.user);
}

/** Copies a guest's saved resumes into an account, skipping any the account has a newer copy of. */
async function carryOver(user: User, items: SavedResume[]) {
  const existing = new Map((await listSaved(user.uid).catch(() => [] as SavedResume[])).map(s => [s.id, s.updatedAt]));
  // Oldest first, so the most recent guest resume ends up the most recent in the account.
  for (const item of [...items].reverse()) {
    if ((existing.get(item.id) ?? 0) >= item.updatedAt) continue;
    try {
      await upsertSaved(user, item.doc, item.coverLetter);
    } catch (err) {
      console.warn('A guest resume could not be moved to the account:', err);
      break; // most likely the account's saved-resume limit
    }
  }
}

/**
 * Signs in to an existing account. From a guest session the guest's saved
 * resumes are read first (Firestore rules let each account read only its own)
 * and written to the account once signed in.
 */
async function signInLeavingGuest(signIn: () => Promise<UserCredential>): Promise<UserCredential> {
  const guest = currentGuest();
  const items = guest ? await listSaved(guest.uid).catch(() => [] as SavedResume[]) : [];
  const cred = await signIn();
  await afterSignIn(cred.user);
  if (guest && items.length && cred.user.uid !== guest.uid) await carryOver(cred.user, items);
  return cred;
}

/** A guest tried to link a login that already has its own account: sign in to that account instead. */
async function linkConflict(err: unknown, credentialFromError: (e: FirebaseError) => AuthCredential | null): Promise<boolean> {
  if (codeOf(err) !== 'auth/credential-already-in-use') return false;
  const credential = credentialFromError(err as FirebaseError);
  if (!credential) return false;
  await signInLeavingGuest(() => signInWithCredential(auth, credential));
  return true;
}

/* ── Google ───────────────────────────────────────────────────────────────── */

/**
 * Google sign-in. Uses a popup; if the browser blocks popups or can't open
 * one, falls back to a full-page redirect (the page then reloads signed in and
 * `finishRedirectSignIn` completes it).
 */
export async function signInWithGoogle(next: string): Promise<'done' | 'redirecting'> {
  const guest = currentGuest();
  try {
    const cred = guest ? await linkWithPopup(guest, googleProvider()) : await signInWithPopup(auth, googleProvider());
    await afterSignIn(cred.user);
    return 'done';
  } catch (err) {
    if (guest && await linkConflict(err, GoogleAuthProvider.credentialFromError)) return 'done';
    const code = codeOf(err);
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try { sessionStorage.setItem(NEXT_KEY, next); } catch { /* ignore */ }
      if (guest) await linkWithRedirect(guest, googleProvider());
      else await signInWithRedirect(auth, googleProvider());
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
  try {
    const cred = await getRedirectResult(auth);
    if (!cred) return null;
    await afterSignIn(cred.user);
  } catch (err) {
    // A guest's redirect link hit an existing Google account.
    if (!(await linkConflict(err, GoogleAuthProvider.credentialFromError))) throw err;
  }
  let next: string | null = null;
  try {
    next = sessionStorage.getItem(NEXT_KEY);
    sessionStorage.removeItem(NEXT_KEY);
  } catch { /* ignore */ }
  return next;
}

/* ── Email ────────────────────────────────────────────────────────────────── */

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await signInLeavingGuest(() => signInWithEmailAndPassword(auth, email, password));
}

export async function signUpWithEmail(email: string, password: string, name: string): Promise<void> {
  const guest = currentGuest();
  const cred = guest
    ? await linkWithCredential(guest, EmailAuthProvider.credential(email, password))
    : await createUserWithEmailAndPassword(auth, email, password);
  if (name) await updateProfile(cred.user, { displayName: name }).catch(() => {});
  await afterSignIn(cred.user);
}

/* ── Phone ────────────────────────────────────────────────────────────────── */

/** Texts a code to `phone` (E.164, e.g. +9779812345678). A new number gets an account on confirm. */
export function sendPhoneCode(phone: string, verifier: ApplicationVerifier): Promise<ConfirmationResult> {
  const guest = currentGuest();
  return guest ? linkWithPhoneNumber(guest, phone, verifier) : signInWithPhoneNumber(auth, phone, verifier);
}

export async function confirmPhoneCode(confirmation: ConfirmationResult, code: string): Promise<void> {
  try {
    const cred = await confirmation.confirm(code);
    await afterSignIn(cred.user);
  } catch (err) {
    if (!(await linkConflict(err, PhoneAuthProvider.credentialFromError))) throw err;
  }
}

/** Only same-site paths, so ?next= can't send people to another site. */
export function safeNext(value: string | null | undefined, fallback = '/builder'): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : fallback;
}
