'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

const KEY = 'nepastra-cv:dismissed';
/** Per resume. Old ids are dropped first once the list is full. */
const MAX = 300;

function readAll(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(KEY);
    const value: unknown = raw ? JSON.parse(raw) : {};
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

/**
 * Review findings the user dismissed, kept per resume in this browser only.
 * Stored beside the resume rather than in it, so exports, backups and cloud
 * copies are unchanged. A finding's id changes when its text changes, so an
 * edited problem shows up again.
 */
export function useDismissed(docId: string) {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    const saved = readAll()[docId];
    setIds(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : []);
  }, [docId]);

  const update = useCallback((change: (prev: string[]) => string[]) => {
    setIds(prev => {
      const next = change(prev).slice(-MAX);
      try {
        const all = readAll();
        if (next.length) all[docId] = next;
        else delete all[docId];
        localStorage.setItem(KEY, JSON.stringify(all));
      } catch { /* storage full or blocked: keep it for this session only */ }
      return next;
    });
  }, [docId]);

  const dismissed = useMemo(() => new Set(ids), [ids]);
  const dismiss = useCallback((id: string) => update(prev => [...prev.filter(x => x !== id), id]), [update]);
  const restore = useCallback((id: string) => update(prev => prev.filter(x => x !== id)), [update]);
  const restoreAll = useCallback((only: string[]) => update(prev => prev.filter(x => !only.includes(x))), [update]);

  return { dismissed, dismiss, restore, restoreAll };
}
