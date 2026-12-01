'use client';

import { useEffect, useRef } from 'react';

/*
 * Lets the phone's Back button (Android's system back, the browser's back
 * button, or a back swipe) close the top-most layer — a dialog, a menu, or
 * the preview on phones — instead of leaving the app.
 *
 * Each open layer adds one history entry. Back pops the newest layer only.
 * When a layer closes some other way (its close button, Escape), its entry is
 * removed again so Back keeps working as expected afterwards.
 */

interface Layer { id: number; close: () => void }
const stack: Layer[] = [];
/** History moves we started ourselves, which must not close anything. */
let ignore = 0;
let nextId = 1;
let listening = false;

function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('popstate', () => {
    if (ignore > 0) { ignore--; return; }
    stack.pop()?.close();
  });
}

export function useBackClose(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    listen();
    const layer: Layer = { id: nextId++, close: () => close.current() };
    stack.push(layer);
    // Keep the router's own state (Next.js stores its tree in history.state) so this entry is the same page.
    window.history.pushState(window.history.state, '');
    return () => {
      const i = stack.indexOf(layer);
      if (i === -1) return; // closed by Back: its entry is already gone
      stack.splice(i, 1);
      ignore++;
      window.history.back();
    };
  }, [open]);
}
