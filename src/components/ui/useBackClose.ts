'use client';

import { useEffect, useRef } from 'react';

/*
 * Lets the phone's Back button (Android's system back, the browser's back
 * button, or a back swipe) close the top-most layer — a dialog, or the
 * preview on phones — instead of leaving the app.
 *
 * Each open layer adds one history entry, marked with the layer's id. Back
 * pops the newest layer only. When a layer closes some other way (its close
 * button, Escape), its entry is removed again, but only if that entry is
 * still the current one: if the page navigated away from inside the layer
 * (a link), stepping back would undo that navigation.
 */

interface Layer { id: number; close: () => void }
const stack: Layer[] = [];
/** History moves we started ourselves, which must not close anything. */
let ignore = 0;
let nextId = 1;
let listening = false;
const KEY = '__nepastraLayer';

function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('popstate', () => {
    if (ignore > 0) { ignore--; return; }
    stack.pop()?.close();
  });
}

const currentLayer = (): unknown => (window.history.state as Record<string, unknown> | null)?.[KEY];

export function useBackClose(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    listen();
    const layer: Layer = { id: nextId++, close: () => close.current() };
    let pushed = false;
    // Push after the current task. React's development mode mounts, unmounts and remounts every effect
    // synchronously; pushing and going back immediately would queue a history move that lands one entry
    // too far (it sent the template gallery's Done button to the home page).
    const timer = window.setTimeout(() => {
      pushed = true;
      stack.push(layer);
      // Keep the router's own state (Next.js stores its tree in history.state) so this entry is the same page.
      window.history.pushState({ ...((window.history.state as object | null) ?? {}), [KEY]: layer.id }, '');
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (!pushed) return;
      const i = stack.indexOf(layer);
      if (i === -1) return; // closed by Back: its entry is already gone
      stack.splice(i, 1);
      if (currentLayer() !== layer.id) return; // navigated away, or another entry is on top
      ignore++;
      window.history.back();
    };
  }, [open]);
}
