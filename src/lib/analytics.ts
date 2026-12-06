/**
 * Sends a GA4 event when analytics is loaded (see components/Analytics.tsx);
 * a no-op otherwise. Only names and small enums: never resume content.
 */
export function track(event: string, params: Record<string, string | number | boolean> = {}) {
  if (typeof window === 'undefined') return;
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  try { gtag?.('event', event, params); } catch { /* analytics must never break the app */ }
}
