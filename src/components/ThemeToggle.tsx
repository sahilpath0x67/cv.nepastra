'use client';

import { useCallback, useSyncExternalStore, type MouseEvent } from 'react';
import { Icon } from './ui/Icon';

type Theme = 'light' | 'dark';
const KEY = 'nepastra-theme';
/** Browser UI colour (address bar, PWA title bar) per theme; matches the page background. */
const BAR = { light: '#ffffff', dark: '#0e1117' } as const;

/**
 * Runs before paint (see layout.tsx) so there is no flash of the wrong theme.
 * It also points the browser's theme-color at the chosen theme, not the OS one.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem('${KEY}');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t;document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.content=t==='dark'?'${BAR.dark}':'${BAR.light}'})})}catch(e){}})();`;

const read = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

function paintBrowserBar(theme: Theme) {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(m => { m.content = BAR[theme]; });
}

type Origin = { x: number; y: number };

/**
 * Switches theme with a transition instead of a hard cut:
 * - View Transitions (Chrome, Edge, Safari 18+): the new theme grows out of the
 *   toggle as a circle, or crossfades when there is no click point.
 * - Elsewhere: colours ease over a short transition.
 * - Reduced motion: switches at once.
 */
function applyTheme(next: Theme, origin?: Origin) {
  const root = document.documentElement;
  if (root.dataset.theme === next) return;
  const set = () => {
    root.dataset.theme = next;
    paintBrowserBar(next);
  };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return set();

  if (typeof document.startViewTransition === 'function') {
    root.classList.add('theme-vt');
    if (origin) root.classList.add('theme-vt-reveal');
    const vt = document.startViewTransition(set);
    if (origin) {
      vt.ready.then(() => {
        const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
        root.animate(
          { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
          { duration: 520, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
        );
      }).catch(() => { /* transition skipped: the theme is already set */ });
    }
    vt.finished.finally(() => root.classList.remove('theme-vt', 'theme-vt-reveal'));
    return;
  }

  root.classList.add('theme-fade');
  set();
  window.setTimeout(() => root.classList.remove('theme-fade'), 320);
}

/*
 * The <html data-theme> attribute is the single source of truth; every toggle
 * on the page follows it. One set of listeners per page, however many toggles.
 */
let listeners = 0;
let detach: (() => void) | null = null;

function attachGlobal() {
  // Follow the OS setting until the user picks one explicitly.
  const mq = matchMedia('(prefers-color-scheme: dark)');
  const onScheme = (e: MediaQueryListEvent) => {
    try { if (localStorage.getItem(KEY)) return; } catch { /* ignore */ }
    applyTheme(e.matches ? 'dark' : 'light');
  };
  // A theme picked in another tab applies here too.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark')) applyTheme(e.newValue);
  };
  mq.addEventListener('change', onScheme);
  window.addEventListener('storage', onStorage);
  return () => {
    mq.removeEventListener('change', onScheme);
    window.removeEventListener('storage', onStorage);
  };
}

function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (listeners++ === 0) detach = attachGlobal();
  return () => {
    mo.disconnect();
    if (--listeners === 0) { detach?.(); detach = null; }
  };
}

export function useTheme() {
  const theme = useSyncExternalStore<Theme>(subscribe, read, () => 'light');

  const toggle = useCallback((origin?: Origin) => {
    const next: Theme = read() === 'dark' ? 'light' : 'dark';
    applyTheme(next, origin);
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
  }, []);

  return { theme, toggle };
}

/** Centre of the clicked control, so keyboard activation (no pointer position) also reveals from the button. */
function originOf(e: MouseEvent<HTMLElement>): Origin {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Light/dark switch. The icon is picked by CSS from <html data-theme>, which is
 * set before first paint, so server and client render the same markup.
 */
export function ThemeButton({ label, className = 'btn btn-ghost btn-icon', withLabel = false }: {
  /** "Dark theme": a toggle keeps one label; aria-pressed says whether it's on. */
  label: string;
  className?: string;
  withLabel?: boolean;
}) {
  const { theme, toggle } = useTheme();
  return (
    <button type="button" className={`${className} theme-btn`} onClick={e => toggle(originOf(e))} aria-label={withLabel ? undefined : label} title={label} aria-pressed={theme === 'dark'}>
      <span className="theme-icons" aria-hidden="true">
        <Icon name="moon" className="theme-icon-moon" />
        <Icon name="sun" className="theme-icon-sun" />
      </span>
      {withLabel && <span>{label}</span>}
    </button>
  );
}
