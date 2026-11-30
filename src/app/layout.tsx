import type { Metadata } from 'next';
import { Inter, Playfair_Display, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Link from 'next/link';
import CookieBanner from '@/components/CookieBanner';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.geotrexx.com'),
  title: {
    default: 'GEOTREXX — Fearless and Factual News Desk',
    template: '%s | GEOTREXX',
  },
  description:
    'Independent multilingual digital news platform covering General News, Football, Politics, Entertainment, and STEM.',
  alternates: {
    canonical: './',
  },
  openGraph: {
    title: 'GEOTREXX — Fearless and Factual',
    description:
      'Independent digital news, electoral intelligence, and sports analysis from Accra, Ghana.',
    url: 'https://www.geotrexx.com',
    siteName: 'GEOTREXX',
    locale: 'en_GH',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@geotrexx',
    creator: '@geotrexx',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    name: 'GEOTREXX',
    url: 'https://www.geotrexx.com',
    logo: 'https://www.geotrexx.com/geotrexx-logo.png',
    sameAs: [
      'https://x.com/geotrexx',
      'https://facebook.com/GeotrexxInfo',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'contact@geotrexx.com',
      telephone: '+233535531860',
      contactType: 'Editorial News Desk',
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: 'https://www.geotrexx.com/search?q={search_term_string}',
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable} ${mono.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="bg-white text-geotrexx-black font-sans antialiased selection:bg-geotrexx-crimson selection:text-white">
        <header className="border-b-4 border-geotrexx-black bg-white sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <Link href="/" className="no-underline text-geotrexx-black flex items-center gap-2.5 shrink-0">
              <span className="font-black text-xl md:text-2xl tracking-tighter uppercase font-sans">
                GEOTREXX<span className="text-geotrexx-crimson">.</span>
              </span>
            </Link>

            <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6 text-xs font-mono uppercase font-bold tracking-wider">
              <Link href="/category/ghana" className="hover:text-geotrexx-crimson no-underline">Ghana</Link>
              <Link href="/category/politics" className="hover:text-geotrexx-crimson no-underline">Politics</Link>
              <Link href="/category/sports" className="hover:text-geotrexx-crimson no-underline">TREXXfield</Link>
              <Link href="/category/business" className="hover:text-geotrexx-crimson no-underline">Business & Tech</Link>
              <Link href="/category/world" className="hover:text-geotrexx-crimson no-underline">World</Link>
              <Link href="/consortium" className="text-geotrexx-crimson hover:underline no-underline">Consortium Studio</Link>
            </nav>

            <div className="flex items-center gap-3">
              <form
                role="search"
                action="/search"
                method="GET"
                className="flex items-center border border-geotrexx-black px-2 py-1 bg-gray-50"
              >
                <input
                  type="search"
                  name="q"
                  placeholder="Search news..."
                  aria-label="Search news"
                  className="bg-transparent text-xs font-mono focus:outline-none w-28 md:w-36"
                />
              </form>
            </div>
          </div>
        </header>

        {children}

        <footer className="border-t-4 border-geotrexx-black bg-geotrexx-black text-white mt-16 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs font-mono">
            <div>
              <h4 className="font-black text-sm uppercase tracking-widest text-geotrexx-crimson mb-3">
                GEOTREXX MEDIA
              </h4>
              <p className="font-serif text-gray-300 text-sm leading-relaxed mb-4">
                Fearless and factual digital journalism, electoral intelligence, and sports analysis.
              </p>
              <p className="text-[10px] uppercase text-gray-400">
                &copy; {new Date().getFullYear()} GEOTREXX Media Group. All rights reserved.
              </p>
            </div>

            <div>
              <h4 className="font-bold uppercase tracking-widest text-white mb-3">Desks</h4>
              <ul className="space-y-2 uppercase">
                <li><Link href="/category/ghana" className="hover:text-geotrexx-crimson no-underline">Ghana & National</Link></li>
                <li><Link href="/category/politics" className="hover:text-geotrexx-crimson no-underline">Politics & Policy</Link></li>
                <li><Link href="/category/sports" className="hover:text-geotrexx-crimson no-underline">TREXXfield Sports</Link></li>
                <li><Link href="/category/business" className="hover:text-geotrexx-crimson no-underline">Business & Tech</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold uppercase tracking-widest text-white mb-3">Governance</h4>
              <ul className="space-y-2 uppercase">
                <li><Link href="/about" className="hover:text-geotrexx-crimson no-underline">Meet the Founders</Link></li>
                <li><Link href="/editorial-standards" className="hover:text-geotrexx-crimson no-underline">Editorial Standards</Link></li>
                <li><Link href="/privacy-policy" className="hover:text-geotrexx-crimson no-underline">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-geotrexx-crimson no-underline">Terms of Service</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold uppercase tracking-widest text-white mb-3">Contact & Trust</h4>
              <ul className="space-y-2 uppercase">
                <li><Link href="/contact" className="hover:text-geotrexx-crimson no-underline">Contact News Desk</Link></li>
                <li><Link href="/disclaimer" className="hover:text-geotrexx-crimson no-underline">Editorial Disclaimer</Link></li>
                <li><Link href="/consortium" className="text-geotrexx-crimson hover:underline no-underline">Consortium Studio</Link></li>
                <li className="text-gray-400 text-[10px] pt-2">
                  <a href="mailto:contact@geotrexx.com" className="hover:text-white no-underline">
                    contact@geotrexx.com
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </footer>

        <CookieBanner />
      </body>
    </html>
  );
}