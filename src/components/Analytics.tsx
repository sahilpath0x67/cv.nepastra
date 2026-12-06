import Script from 'next/script';
import { SITE } from '@/lib/site';

/**
 * Google Analytics 4, only when a measurement ID is configured (SITE.gaId).
 * Loaded after the page is interactive so it never slows the first paint.
 * Ad features are off: no Google signals, no ad personalisation.
 * Page views in the app router are tracked by GA4's enhanced measurement
 * ("page changes based on browser history events"), which is on by default.
 */
export function Analytics() {
  if (!SITE.gaId) return null;
  const id = JSON.stringify(SITE.gaId);
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(SITE.gaId)}`} strategy="afterInteractive" />
      <Script id="ga-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
gtag('config',${id},{allow_google_signals:false,allow_ad_personalization_signals:false});`}
      </Script>
    </>
  );
}

