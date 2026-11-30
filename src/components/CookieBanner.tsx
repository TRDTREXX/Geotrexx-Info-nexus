'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('geotrexx_cookie_consent');
    if (!consent) {
      setVisible(true);
    }
  }, []);

  const handleChoice = (choice: 'accepted' | 'essential') => {
    localStorage.setItem('geotrexx_cookie_consent', choice);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      aria-label="Cookie Consent"
      className="fixed bottom-0 left-0 right-0 z-50 bg-geotrexx-black text-white border-t-2 border-geotrexx-crimson p-4 shadow-2xl"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono">
        <p className="leading-relaxed text-gray-200">
          We use cookies and analytics to improve site performance, measure readership, and support relevant advertising.{' '}
          <Link href="/privacy-policy" className="text-geotrexx-crimson underline font-bold">
            Privacy Policy
          </Link>
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleChoice('essential')}
            className="px-4 py-2 border border-white/40 hover:bg-white hover:text-geotrexx-black text-white font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => handleChoice('accepted')}
            className="px-5 py-2 bg-geotrexx-crimson hover:bg-white hover:text-geotrexx-black text-white font-bold uppercase tracking-widest transition-colors cursor-pointer"
          >
            Accept All
          </button>
        </div>
      </div>
    </aside>
  );
}