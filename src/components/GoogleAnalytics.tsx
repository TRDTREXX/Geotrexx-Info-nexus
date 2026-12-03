'use client';

import { useEffect } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';

const GA_ID = 'G-DR60BNWQE5';
const EXCLUDED_PREFIXES = ['/studio', '/consortium', '/writer-portal', '/login', '/newscard'];

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    [key: string]: unknown;
  }
}

export default function GoogleAnalytics() {
  const pathname = usePathname() || '';
  const isInternal = EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  useEffect(() => {
    const isAdminBrowser =
      typeof window !== 'undefined' && localStorage.getItem('geotrexx_block_ga') === '1';

    if (isInternal || isAdminBrowser) {
      window[`ga-disable-${GA_ID}`] = true;
      return;
    }

    window[`ga-disable-${GA_ID}`] = false;
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: pathname,
        page_title: document.title,
      });
    }
  }, [pathname, isInternal]);

  if (isInternal) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${GA_ID}', { send_page_view: false });
        `}
      </Script>
    </>
  );
}
