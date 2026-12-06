'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { emptyDoc, emptyEducation, emptyExperience, emptyProject, normalizeDoc } from './model';
import type { Design, EntryKind, ExperienceEntry, EducationEntry, ProjectEntry, Profile, ResumeDoc } from './types';

const KEY = 'nepastra-cv:v2';
const LEGACY_FORM = 'resume-form';
const LEGACY_OUTPUT = 'resume-output';
const MAX_UNDO = 30;

type EntryOf<K extends EntryKind> = K extends 'experience' ? ExperienceEntry : K extends 'education' ? EducationEntry : ProjectEntry;
type TextKey = 'skills' | 'languages' | 'certifications' | 'interests' | 'label';

function loadInitial(): { doc: ResumeDoc; letter: string; fresh: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw) as { doc?: unknown; letter?: unknown };
      return { doc: normalizeDoc(data.doc), letter: typeof data.letter === 'string' ? data.letter : '', fresh: false };
    }
    // One-time migration from the previous version of the app.
    const form = localStorage.getItem(LEGACY_FORM);
    const output = localStorage.getItem(LEGACY_OUTPUT);
    if (form || output) {
      const doc = normalizeDoc({ formData: form ? JSON.parse(form) : undefined, resume: output ? JSON.parse(output) : undefined });
      return { doc, letter: '', fresh: false };
    }
  } catch {
    /* corrupted storage: start clean */
  }
  return { doc: emptyDoc(), letter: '', fresh: true };
}

export type SaveState = 'saved' | 'pending' | 'error';

export function useWorkspace(onStorageError: (message: string) => void) {
  const [ready, setReady] = useState(false);
  const [doc, setDoc] = useState<ResumeDoc>(emptyDoc);
  const [letter, setLetter] = useState('');
  const [fresh, setFresh] = useState(false);
  const undoRef = useRef<ResumeDoc[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const [localState, setLocalState] = useState<SaveState>('saved');
  /*
   * Set only on a real change. Re-setting "pending" on every keystroke queued an
   * update per key; with very fast input (autofill, test robots) React 19 counts
   * those as a runaway chain and throws error #185, dropping that keystroke.
   */
  const localRef = useRef<SaveState>('saved');
  const setLocal = useCallback((next: SaveState) => {
    if (localRef.current === next) return;
    localRef.current = next;
    setLocalState(next);
  }, []);
  const docRef = useRef(doc);
  docRef.current = doc;

  useEffect(() => {
    const initial = loadInitial();
    setDoc(initial.doc);
    setLetter(initial.letter);
    setFresh(initial.fresh);
    setReady(true);
  }, []);

  // Persist (debounced). Photos can push past the storage quota, so report that clearly.
  useEffect(() => {
    if (!ready) return;
    setLocal('pending');
    const t = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify({ doc, letter }));
        setLocal('saved');
      } catch {
        setLocal('error');
        onStorageError('This browser ran out of storage for your resume. Remove the photo or download a backup.');
      }
    }, 350);
    return () => clearTimeout(t);
  }, [doc, letter, ready, onStorageError, setLocal]);

  const commit = useCallback((next: ResumeDoc) => setDoc({ ...next, updatedAt: Date.now() }), []);

  /** Snapshot the current doc so the next change can be undone with one click. */
  const checkpoint = useCallback(() => {
    undoRef.current = [...undoRef.current.slice(-(MAX_UNDO - 1)), docRef.current];
    setUndoCount(undoRef.current.length);
  }, []);

  const undo = useCallback(() => {
    const stack = undoRef.current;
    if (!stack.length) return;
    const previous = stack[stack.length - 1];
    undoRef.current = stack.slice(0, -1);
    setUndoCount(undoRef.current.length);
    setDoc(previous);
  }, []);

  const update = useCallback((fn: (d: ResumeDoc) => ResumeDoc) => {
    setDoc(d => ({ ...fn(d), updatedAt: Date.now() }));
  }, []);

  const setProfile = useCallback(<K extends keyof Profile>(key: K, value: Profile[K]) => {
    update(d => ({ ...d, profile: { ...d.profile, [key]: value } }));
  }, [update]);

  const setText = useCallback((key: TextKey, value: string) => update(d => ({ ...d, [key]: value })), [update]);

  const setDesign = useCallback((patch: Partial<Design>) => update(d => ({ ...d, design: { ...d.design, ...patch } })), [update]);

  const updateEntry = useCallback(<K extends EntryKind>(kind: K, id: string, patch: Partial<EntryOf<K>>) => {
    update(d => ({ ...d, [kind]: (d[kind] as EntryOf<K>[]).map(e => (e.id === id ? { ...e, ...patch } : e)) }));
  }, [update]);

  const addEntry = useCallback((kind: EntryKind): string => {
    const entry = kind === 'experience' ? emptyExperience() : kind === 'education' ? emptyEducation() : emptyProject();
    update(d => ({ ...d, [kind]: [...d[kind], entry] }));
    return entry.id;
  }, [update]);

  const removeEntry = useCallback((kind: EntryKind, id: string) => {
    checkpoint();
    update(d => ({ ...d, [kind]: (d[kind] as { id: string }[]).filter(e => e.id !== id) }));
  }, [checkpoint, update]);

  const moveEntry = useCallback((kind: EntryKind, id: string, dir: -1 | 1) => {
    update(d => {
      const list = [...(d[kind] as { id: string }[])];
      const i = list.findIndex(e => e.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return d;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...d, [kind]: list };
    });
  }, [update]);

  /** Replace the whole document (load, import, new). Undoable. */
  const replace = useCallback((next: ResumeDoc, nextLetter?: string) => {
    checkpoint();
    commit(next);
    if (nextLetter !== undefined) setLetter(nextLetter);
    setFresh(false);
  }, [checkpoint, commit]);

  return {
    ready, doc, letter, fresh, localState,
    canUndo: undoCount > 0,
    setLetter, setFresh, checkpoint, undo, update, replace,
    setProfile, setText, setDesign, updateEntry, addEntry, removeEntry, moveEntry,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
