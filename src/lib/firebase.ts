import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, getFirestore, type Firestore } from 'firebase/firestore';

// Firebase web config is public by design (security comes from Firestore rules,
// see firestore.rules). Env vars override the defaults for other projects.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyA-D_sAaDbljQ6ux1GTrlkTI2LKq6sDazs',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'resume-ananta.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'resume-ananta',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'resume-ananta.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '1031384287425',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:1031384287425:web:475f4d801e55289d65ec40',
};

const firstInit = !getApps().length;
const app = firstInit ? initializeApp(config) : getApp();

export const auth = getAuth(app);
export const db: Firestore = firstInit ? initializeFirestore(app, { ignoreUndefinedProperties: true }) : getFirestore(app);
