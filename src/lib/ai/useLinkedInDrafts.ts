'use client';

import { useCallback, useEffect, useState } from 'react';
import { LINKEDIN_ANGLES, type LinkedInAngle, type LinkedInPart } from './contract';

export interface DraftState {
  part: LinkedInPart;
  angle: LinkedInAngle;
  /** What the user sees and copies, including their edits. */
  text: string;
  /** As the AI wrote it, for "Undo my edits" and for telling AI claims from the user's own. */
  original: string;
}

export interface LinkedInState {
  note: string;
  drafts: DraftState[];
}

const KEY = 'nepastra-cv:linkedin';
const EMPTY: LinkedInState = { note: '', drafts: [] };

const order = (d: { part: LinkedInPart; angle: LinkedInAngle }) =>
  (d.part === 'headline' ? 0 : 10) + LINKEDIN_ANGLES[d.part].findIndex(a => a.id === d.angle);

function isDraft(v: unknown): v is DraftState {
  const d = v as DraftState;
  return !!d && (d.part === 'headline' || d.part === 'about')
    && LINKEDIN_ANGLES[d.part].some(a => a.id === d.angle)
    && typeof d.text === 'string' && typeof d.original === 'string';
}

function readAll(): Record<string, LinkedInState> {
  try {
    const raw = localStorage.getItem(KEY);
    const value: unknown = raw ? JSON.parse(raw) : {};
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, LinkedInState>) : {};
  } catch {
    return {};
  }
}

/** Replaces drafts with the same part and angle, adds new ones, and keeps a stable order. */
export function mergeDrafts(prev: DraftState[], incoming: { part: LinkedInPart; angle: LinkedInAngle; text: string; original?: string }[]): DraftState[] {
  const next = new Map(prev.map(d => [`${d.part}:${d.angle}`, d]));
  for (const d of incoming) next.set(`${d.part}:${d.angle}`, { part: d.part, angle: d.angle, text: d.text, original: d.original ?? d.text });
  return [...next.values()].sort((a, b) => order(a) - order(b));
}

/**
 * LinkedIn drafts and the steering note, kept per resume in this browser so
 * they survive switching tabs and reloading. Stored beside the resume, never
 * in it: the resume, its exports and cloud copies are unchanged.
 */
export function useLinkedInDrafts(docId: string) {
  const [state, setState] = useState<LinkedInState>(EMPTY);

  useEffect(() => {
    const saved = readAll()[docId];
    setState(saved && typeof saved === 'object'
      ? { note: typeof saved.note === 'string' ? saved.note : '', drafts: Array.isArray(saved.drafts) ? saved.drafts.filter(isDraft) : [] }
      : EMPTY);
  }, [docId]);

  const update = useCallback((change: (prev: LinkedInState) => LinkedInState) => {
    setState(prev => {
      const next = change(prev);
      try {
        const all = readAll();
        if (next.note || next.drafts.length) all[docId] = next;
        else delete all[docId];
        localStorage.setItem(KEY, JSON.stringify(all));
      } catch { /* storage full or blocked: keep the drafts for this session */ }
      return next;
    });
  }, [docId]);

  return { state, update };
}
