'use client';

import { useEffect } from 'react';

/**
 * Marks <html data-past-hero> once the hero's buttons have scrolled out of
 * view. On phones the header's call to action waits for that, so the first
 * screen never shows the same button twice (see .site-header[data-follow]).
 */
export function PastHero({ target }: { target: string }) {
  useEffect(() => {
    const el = document.querySelector(target);
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const root = document.documentElement;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting || entry.boundingClientRect.top > 0) delete root.dataset.pastHero;
      else root.dataset.pastHero = '';
    });
    io.observe(el);
    return () => { io.disconnect(); delete root.dataset.pastHero; };
  }, [target]);
  return null;
}
