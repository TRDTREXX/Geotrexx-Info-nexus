'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

const EXCLUDED_PREFIXES = ['/studio', '/consortium', '/writer-portal', '/login'];

export default function GoogleAnalytics() {
  const pathname = usePathname() || '';
  const isInternal = EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (isInternal) return null;

  return (
    <>
      <Script
        src="https://www.googletagmanager.com/gtag/js?id=G-DR60BNWQE5"
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-DR60BNWQE5');
        `}
      </Script>
    </>
  );
}
