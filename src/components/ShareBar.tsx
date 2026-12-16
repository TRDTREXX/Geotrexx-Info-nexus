'use client';

import { useState } from 'react';
import Link from 'next/link';

interface ShareBarProps {
  title: string;
  slug: string;
  authorName?: string;
  authorSlug?: string;
  authorAvatar?: string;
  publishedAt?: string;
  variant?: 'top' | 'bottom';
}

export function ShareBar({
  title,
  slug,
  authorName,
  authorSlug,
  publishedAt,
  variant = 'top',
}: ShareBarProps) {
  const [copied, setCopied] = useState(false);

  const articleUrl = `https://www.geotrexx.com/news/${slug}`;
  const encodedUrl = encodeURIComponent(articleUrl);
  const encodedTitle = encodeURIComponent(title);

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedTitle}%20${encodedUrl}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`;
  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;

  const resolvedAuthorSlug =
    authorSlug ||
    (authorName
      ? authorName
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
      : '');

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

  const iconBtnClass =
    'w-9 h-9 rounded-full bg-[#f3f4f6] hover:bg-gray-200 text-black flex items-center justify-center transition-colors shrink-0 no-underline cursor-pointer border-0';

  return (
    <div className="border-y border-gray-200 py-3.5 my-6 flex flex-wrap items-center justify-between gap-4">
      {variant === 'top' ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:text-base font-sans">
          {authorName && (
            <span className="text-gray-500">
              By{' '}
              {resolvedAuthorSlug ? (
                <Link
                  href={`/author/${resolvedAuthorSlug}`}
                  className="font-bold text-black hover:text-[#C8102E] no-underline transition-colors"
                >
                  {authorName}
                </Link>
              ) : (
                <strong className="font-bold text-black">{authorName}</strong>
              )}
            </span>
          )}
          {publishedAt && (
            <time className="text-gray-500 font-normal">{publishedAt}</time>
          )}
        </div>
      ) : (
        <span className="text-sm font-sans text-gray-500">Share this story</span>
      )}

      <div className="flex items-center gap-2">
        {/* WhatsApp */}
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on WhatsApp"
          title="Share on WhatsApp"
          className={iconBtnClass}
        >
          <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor">
            <path d="M12.031 2C6.502 2 2 6.502 2 12.031c0 1.766.462 3.49 1.339 5.01L2 22l5.093-1.335a9.99 9.99 0 0 0 4.938 1.298h.004C17.562 21.963 22 17.46 22 11.934 22 6.405 17.562 2 12.031 2zm0 18.273h-.003a8.29 8.29 0 0 1-4.228-1.158l-.303-.18-3.022.792.807-2.946-.198-.314a8.268 8.268 0 0 1-1.269-4.436c0-4.566 3.715-8.28 8.285-8.28 2.212 0 4.29.862 5.853 2.426a8.23 8.23 0 0 1 2.424 5.858c-.002 4.567-3.718 8.238-8.346 8.238zm4.544-6.197c-.249-.125-1.473-.727-1.701-.81-.228-.083-.395-.125-.561.125s-.644.81-.79.976c-.145.166-.291.187-.54.062-.249-.124-1.052-.388-2.004-1.237-.741-.661-1.241-1.478-1.387-1.727-.145-.249-.015-.384.11-.508.112-.111.249-.291.374-.436.124-.146.166-.25.249-.416.083-.166.041-.312-.021-.436-.062-.125-.561-1.351-.769-1.85-.202-.486-.408-.42-.561-.428-.145-.007-.311-.009-.478-.009s-.436.062-.665.312c-.228.249-.872.852-.872 2.078s.893 2.411 1.018 2.577c.125.166 1.757 2.683 4.257 3.762.595.257 1.059.41 1.421.525.597.19 1.141.163 1.571.099.479-.071 1.473-.602 1.681-1.184.208-.582.208-1.08.145-1.184-.062-.104-.228-.166-.477-.291z" />
          </svg>
        </a>

        {/* Facebook */}
        <a
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on Facebook"
          title="Share on Facebook"
          className={iconBtnClass}
        >
          <svg viewBox="0 0 24 24" className="w-[17px] h-[17px]" fill="currentColor">
            <path d="M13.5 21v-8.2h2.75l.41-3.2H13.5V7.56c0-.93.26-1.56 1.59-1.56h1.7V3.14c-.3-.04-1.31-.14-2.49-.14-2.46 0-4.15 1.5-4.15 4.27V9.6H7.36v3.2h2.79V21h3.35z" />
          </svg>
        </a>

        {/* X */}
        <a
          href={xUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on X"
          title="Share on X"
          className={iconBtnClass}
        >
          <svg viewBox="0 0 24 24" className="w-[16px] h-[16px]" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </a>

        {/* LinkedIn */}
        <a
          href={linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on LinkedIn"
          title="Share on LinkedIn"
          className={iconBtnClass}
        >
          <svg viewBox="0 0 24 24" className="w-[16px] h-[16px]" fill="currentColor">
            <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z" />
          </svg>
        </a>

        {/* Copy Link */}
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Link copied' : 'Copy link'}
          title={copied ? 'Link copied!' : 'Copy link'}
          className={iconBtnClass}
        >
          {copied ? (
            <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] text-green-700" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

export default ShareBar;
