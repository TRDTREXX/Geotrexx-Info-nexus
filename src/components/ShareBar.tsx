'use client';

import { useState } from 'react';

interface ShareBarProps {
  title: string;
  slug: string;
  authorName?: string;
  authorSlug?: string;
  authorAvatar?: string;
  publishedAt?: string;
}

export function ShareBar({ title, slug, publishedAt }: ShareBarProps) {
  const [copied, setCopied] = useState(false);

  const articleUrl = `https://www.geotrexx.com/news/${slug}`;
  const encodedUrl = encodeURIComponent(articleUrl);
  const encodedTitle = encodeURIComponent(title);

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedTitle}%20${encodedUrl}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(articleUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = articleUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="border-y border-geotrexx-black py-3.5 my-6 flex flex-wrap items-center justify-between gap-4">
      {publishedAt ? (
        <time className="text-xs sm:text-sm font-mono text-gray-700">
          {publishedAt}
        </time>
      ) : (
        <span />
      )}

      <div className="flex flex-wrap items-center gap-3 text-xs font-mono font-bold uppercase tracking-widest text-geotrexx-black">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[#C8102E] transition-colors no-underline"
        >
          WhatsApp
        </a>
        <span className="text-gray-300 select-none" aria-hidden="true">|</span>
        <a
          href={xUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[#C8102E] transition-colors no-underline"
        >
          X
        </a>
        <span className="text-gray-300 select-none" aria-hidden="true">|</span>
        <a
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[#C8102E] transition-colors no-underline"
        >
          Facebook
        </a>
        <span className="text-gray-300 select-none" aria-hidden="true">|</span>
        <button
          type="button"
          onClick={handleCopy}
          className="hover:text-[#C8102E] transition-colors uppercase tracking-widest cursor-pointer bg-transparent border-0 p-0 font-mono font-bold text-xs text-geotrexx-black"
        >
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>
    </div>
  );
}

export default ShareBar;
