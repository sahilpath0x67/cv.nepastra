import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, getFirestore, type Firestore } from 'firebase/firestore';

/**
 * Where Google sign-in's handler page is served from.
 *
 * Default: the Firebase project's own domain. To serve it from this site
 * instead (the Google screen then says "continue to cv.nepastra.com", and
 * redirect sign-in survives third-party storage blocking), set
 * NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=cv.nepastra.com at build time AFTER adding
 *   https://cv.nepastra.com/__/auth/handler
 * to the OAuth client's "Authorized redirect URIs" in Google Cloud Console →
 * APIs & Services → Credentials. next.config.mjs already proxies /__/auth/*.
 */
const AUTH_DOMAIN = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'resume-ananta.firebaseapp.com';

// Firebase web config is public by design (security comes from Firestore rules,
// see firestore.rules). Env vars override the defaults for other projects.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyA-D_sAaDbljQ6ux1GTrlkTI2LKq6sDazs',
  authDomain: AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'resume-ananta',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'resume-ananta.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '1031384287425',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:1031384287425:web:475f4d801e55289d65ec40',
};

const firstInit = !getApps().length;
const app = firstInit ? initializeApp(config) : getApp();

export const auth = getAuth(app);
export const db: Firestore = firstInit ? initializeFirestore(app, { ignoreUndefinedProperties: true }) : getFirestore(app);
