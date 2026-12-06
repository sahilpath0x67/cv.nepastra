'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Icon } from './ui/Icon';

type Theme = 'light' | 'dark';
const KEY = 'nepastra-theme';

/** Runs before paint (see layout.tsx) so there is no flash of the wrong theme. */
export const themeScript = `(function(){try{var t=localStorage.getItem('${KEY}');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})();`;

const read = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/** The <html data-theme> attribute is the single source of truth; every toggle on the page follows it. */
function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => mo.disconnect();
}

export function useTheme() {
  const theme = useSyncExternalStore<Theme>(subscribe, read, () => 'light');

  useEffect(() => {
    // Follow the OS setting until the user picks one explicitly.
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      try { if (localStorage.getItem(KEY)) return; } catch { /* ignore */ }
      document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = read() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
  }, []);

  return { theme, toggle };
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
    <button type="button" className={`${className} theme-btn`} onClick={toggle} aria-label={withLabel ? undefined : label} title={label} aria-pressed={theme === 'dark'}>
      <Icon name="moon" className="theme-icon-moon" />
      <Icon name="sun" className="theme-icon-sun" />
      {withLabel && <span>{label}</span>}
    </button>
  );
}
