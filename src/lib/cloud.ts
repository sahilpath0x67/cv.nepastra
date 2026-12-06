'use client';

import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, runTransaction, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { auth, db } from './firebase';
import { AppError } from './i18n/text';
import { normalizeDoc } from './resume/model';
import type { ResumeDoc } from './resume/types';

/**
 * Saved resumes live in the user's profile document (users/{uid}.cvs), the
 * same place the previous version of the app stored them, so existing saves
 * keep working. Photos are downscaled on upload to keep the document small.
 */

export interface SavedResume {
  id: string;
  label: string;
  updatedAt: number;
  doc: ResumeDoc;
  coverLetter: string;
}

const MAX_SAVED = 25;

function fromStored(entry: Record<string, unknown>): SavedResume | null {
  if (!entry || typeof entry !== 'object') return null;
  const id = typeof entry.id === 'string' ? entry.id : '';
  if (!id) return null;
  const docValue = entry.doc ? normalizeDoc(entry.doc) : normalizeDoc(entry); // legacy entries hold { resume, formData }
  const label = typeof entry.name === 'string' ? entry.name.replace(/^⟳\s*/, '') : docValue.label;
  return {
    id,
    label: label || 'Untitled resume',
    updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : 0,
    doc: { ...docValue, id, label: label || docValue.label },
    coverLetter: typeof entry.coverLetter === 'string' ? entry.coverLetter : '',
  };
}

export async function listSaved(uid: string): Promise<SavedResume[]> {
  const snap = await getDoc(doc(db, 'users', uid));
  const cvs = (snap.data()?.cvs ?? []) as Record<string, unknown>[];
  return cvs.map(fromStored).filter((x): x is SavedResume => !!x).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function upsertSaved(user: User, resume: ResumeDoc, coverLetter: string): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  const entry = { id: resume.id, name: resume.label, updatedAt: Date.now(), doc: { ...resume, updatedAt: Date.now() }, coverLetter, v: 2 };
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, { uid: user.uid, ...contact(user), createdAt: Date.now(), cvs: [entry] });
      return;
    }
    const cvs = ((snap.data().cvs ?? []) as { id?: string }[]).filter(c => c.id !== resume.id);
    if (cvs.length >= MAX_SAVED) throw new AppError('toast.syncLimit', `You can keep up to ${MAX_SAVED} saved resumes. Delete one first.`, { n: MAX_SAVED });
    tx.update(ref, { cvs: [...cvs, entry] });
  });
}

export async function deleteSaved(uid: string, id: string): Promise<void> {
  const ref = doc(db, 'users', uid);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    tx.update(ref, { cvs: ((snap.data().cvs ?? []) as { id?: string }[]).filter(c => c.id !== id) });
  });
}

/** Contact fields kept on the profile. Phone and guest accounts have no email; guests have none of them. */
function contact(user: User) {
  return { email: user.email ?? '', displayName: user.displayName ?? '', phoneNumber: user.phoneNumber ?? '', guest: user.isAnonymous };
}

export async function ensureProfile(user: User): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  const info = contact(user);
  if (!snap.exists()) {
    await setDoc(ref, { uid: user.uid, ...info, createdAt: Date.now(), cvs: [] });
    return;
  }
  // A guest who added Google, phone or email keeps the same profile: bring its contact fields up to date.
  const data = snap.data();
  const changed = Object.fromEntries(Object.entries(info).filter(([k, v]) => (v || k === 'guest') && data[k] !== v));
  if (Object.keys(changed).length) await setDoc(ref, changed, { merge: true });
}

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(
    () =>
      onAuthStateChanged(auth, u => {
        setUser(u);
        setReady(true);
      }),
    [],
  );
  return { user, ready };
}
