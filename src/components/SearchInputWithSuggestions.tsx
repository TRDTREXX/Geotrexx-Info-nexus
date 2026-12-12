'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Suggestion {
  _id: string;
  title: string;
  slug: string;
  category: string;
}

interface Props {
  initialQuery?: string;
  compact?: boolean;
  autoFocus?: boolean;
  onSelect?: () => void;
}

export default function SearchInputWithSuggestions({
  initialQuery = '',
  compact = false,
  autoFocus = false,
  onSelect,
}: Props) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search/suggestions?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
          setOpen(true);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setSuggestions([]);
        }
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setOpen(false);
    if (onSelect) onSelect();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
  };

  return (
    <div ref={wrapperRef} className="relative w-full">
      <form
        onSubmit={handleSubmit}
        className={
          compact
            ? 'w-full py-2.5 border-t border-geotrexx-black flex items-center gap-2 bg-white'
            : 'flex flex-col sm:flex-row gap-3'
        }
      >
        <input
          type="text"
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder="Search stories, topics, people, or authors..."
          autoFocus={autoFocus}
          autoComplete="off"
          className={
            compact
              ? 'flex-1 px-3 py-1.5 text-xs md:text-sm font-mono border border-geotrexx-black bg-white text-geotrexx-black focus:outline-none focus:border-geotrexx-crimson'
              : 'flex-1 px-4 py-3 text-sm md:text-base font-mono border-2 border-geotrexx-black bg-white text-geotrexx-black focus:outline-none focus:border-geotrexx-crimson'
          }
        />
        <button
          type="submit"
          className={
            compact
              ? 'px-4 py-1.5 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase tracking-widest border border-geotrexx-crimson hover:bg-geotrexx-black cursor-pointer transition-colors'
              : 'px-8 py-3 bg-geotrexx-crimson text-white text-xs md:text-sm font-mono font-black uppercase tracking-widest border-2 border-geotrexx-black hover:bg-geotrexx-black transition-colors cursor-pointer'
          }
        >
          Search
        </button>
      </form>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border-2 border-geotrexx-black shadow-xl z-50">
          {loading && suggestions.length === 0 ? (
            <div className="px-4 py-3 text-xs font-mono uppercase text-gray-500">
              Searching...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-4 py-3 text-xs font-mono text-gray-600">
              No quick matches. Press Enter to search all stories.
            </div>
          ) : (
            <ul className="divide-y divide-gray-200 list-none m-0 p-0">
              {suggestions.map((item) => (
                <li key={item._id}>
                  <Link
                    href={`/news/${item.slug}`}
                    onClick={() => {
                      setOpen(false);
                      if (onSelect) onSelect();
                    }}
                    className="block px-4 py-2.5 hover:bg-neutral-100 no-underline transition-colors group"
                  >
                    <span className="block text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson">
                      {String(item.category).toUpperCase()}
                    </span>
                    <span className="block text-sm font-bold text-geotrexx-black group-hover:text-geotrexx-crimson leading-snug">
                      {item.title}
                    </span>
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="w-full text-left px-4 py-2.5 bg-neutral-50 hover:bg-geotrexx-black hover:text-white text-xs font-mono font-bold uppercase tracking-wider text-geotrexx-black cursor-pointer transition-colors"
                >
                  View all results for &ldquo;{query.trim()}&rdquo; &rarr;
                </button>
              </li>
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
