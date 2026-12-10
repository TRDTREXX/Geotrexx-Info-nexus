'use client';

import { useEffect, useState } from 'react';

const COOKIE_KEY = 'geotrexx_cookie_consent';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(COOKIE_KEY);
      if (!saved) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  const choose = (choice: 'accepted' | 'essential') => {
    try {
      localStorage.setItem(COOKIE_KEY, choice);
      document.cookie = `${COOKIE_KEY}=${choice}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-[9999] bg-black text-white border-2 border-red-600 p-4 shadow-2xl">
      <p className="text-xs font-mono uppercase tracking-wider text-red-500 font-bold mb-1">
        GEOTREXX COOKIES
      </p>
      <p className="text-sm text-neutral-200 leading-snug mb-3">
        We use essential cookies to keep the dashboard running smoothly and basic analytics to improve coverage.
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => choose('accepted')}
          className="flex-1 bg-red-600 hover:bg-red-700 text-white text-xs font-bold uppercase tracking-wider py-2 px-3 cursor-pointer"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={() => choose('essential')}
          className="flex-1 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold uppercase tracking-wider py-2 px-3 border border-neutral-600 cursor-pointer"
        >
          Essential Only
        </button>
      </div>
    </div>
  );
}
