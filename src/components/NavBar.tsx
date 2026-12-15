'use client';

import React, { useState } from 'react';
import SearchInputWithSuggestions from './SearchInputWithSuggestions';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

export interface SubItem {
  name: string;
  slug: string;
}

interface NavBarProps {
  dynamicSubsections?: Record<string, SubItem[]>;
}

const BASE_TABS = [
  { name: 'Top News', href: '/', sectionSlug: '' },
  { name: 'Ghana', href: '/category/ghana', sectionSlug: 'ghana' },
  { name: 'Politics', href: '/category/politics', sectionSlug: 'politics' },
  { name: 'World', href: '/category/world', sectionSlug: 'world' },
  { name: 'Business & Tech', href: '/category/business', sectionSlug: 'business' },
  { name: 'TREXXfield', href: '/category/sports', sectionSlug: 'sports' },
];

export default function NavBar({ dynamicSubsections = {} }: NavBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      setSearchOpen(false);
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/search');
    }
  };

  return (
    <div className="w-full lg:w-auto flex flex-col">
      <div className="flex items-center justify-between gap-2 w-full">
        <nav className="flex-1 overflow-x-auto lg:overflow-visible no-scrollbar py-0">
          <ul className="flex items-center space-x-4 sm:space-x-6 md:space-x-7 text-[11px] sm:text-xs md:text-sm font-extrabold uppercase tracking-wider text-geotrexx-black list-none m-0 p-0 min-w-max">
            {BASE_TABS.map((tab) => {
              const isActive =
                tab.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(tab.href) ||
                    (tab.sectionSlug === 'sports' && pathname.includes('/trexxfield'));

              const subs = tab.sectionSlug ? dynamicSubsections[tab.sectionSlug] || [] : [];

              return (
                <li key={tab.name} className="relative group shrink-0">
                  <Link
                    href={tab.href}
                    className={`block py-2.5 lg:py-3.5 border-b-[3px] transition-colors whitespace-nowrap no-underline ${
                      isActive
                        ? 'border-geotrexx-crimson text-geotrexx-crimson font-black'
                        : 'border-transparent text-geotrexx-black hover:border-geotrexx-crimson hover:text-geotrexx-crimson'
                    }`}
                  >
                    {tab.name}
                  </Link>

                  {subs.length > 0 && (
                    <div className="hidden lg:group-hover:block absolute left-0 top-full w-56 bg-white border-2 border-geotrexx-black border-t-[3px] border-t-geotrexx-crimson z-50 shadow-lg">
                      <ul className="divide-y divide-gray-200 list-none m-0 p-0">
                        {subs.map((sub) => (
                          <li key={sub.slug}>
                            <Link
                              href={`/category/${tab.sectionSlug}/${sub.slug}`}
                              className="block px-3.5 py-2.5 text-xs font-mono font-bold uppercase text-geotrexx-black hover:bg-geotrexx-crimson hover:text-white no-underline transition-colors"
                            >
                              {sub.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2 shrink-0 pl-2">
          <button
            type="button"
            onClick={() => { setSearchOpen((prev) => !prev); setMobileMenuOpen(false); }}
            aria-label="Search GEOTREXX"
            className="flex items-center gap-1.5 px-2.5 py-1.5 border border-geotrexx-black bg-white text-geotrexx-black hover:bg-geotrexx-crimson hover:text-white hover:border-geotrexx-crimson text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span className="hidden sm:inline">Search</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
              setSearchOpen(false);
            }}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden flex items-center gap-1.5 px-2.5 py-1.5 border border-geotrexx-black bg-white text-geotrexx-black hover:bg-geotrexx-crimson hover:text-white hover:border-geotrexx-crimson text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors"
          >
            {mobileMenuOpen ? (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
            <span>{mobileMenuOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>
      </div>

      {searchOpen && (
        <SearchInputWithSuggestions compact autoFocus onSelect={() => setSearchOpen(false)} />
      )}

      {mobileMenuOpen && (
        <div className="lg:hidden w-full bg-white border-t-2 border-geotrexx-black max-h-[80vh] overflow-y-auto">
          <ul className="divide-y divide-gray-200 list-none m-0 p-0">
            <li>
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-4 py-3 text-xs font-mono font-black uppercase tracking-wider text-geotrexx-black hover:bg-geotrexx-crimson hover:text-white no-underline"
              >
                Home
              </Link>
            </li>
            {BASE_TABS.map((tab) => {
              const subs = tab.sectionSlug ? dynamicSubsections[tab.sectionSlug] || [] : [];
              return (
                <li key={tab.sectionSlug} className="py-1">
                  <Link
                    href={tab.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-4 py-2.5 text-xs font-mono font-black uppercase tracking-wider text-geotrexx-black hover:text-geotrexx-crimson no-underline"
                  >
                    {tab.name}
                  </Link>
                  {subs && subs.length > 0 && (
                    <div className="pl-6 pr-4 pb-2 flex flex-wrap gap-1.5">
                      {subs.map((sub) => (
                        <Link
                          key={sub.slug}
                          href={`/category/${tab.sectionSlug}/${sub.slug}`}
                          onClick={() => setMobileMenuOpen(false)}
                          className="px-2.5 py-1 text-[11px] font-mono font-bold uppercase border border-gray-300 text-gray-800 hover:border-geotrexx-crimson hover:bg-geotrexx-crimson hover:text-white no-underline transition-colors"
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="border-t-2 border-geotrexx-black bg-neutral-50 px-4 py-3 grid grid-cols-2 gap-2 text-[11px] font-mono font-bold uppercase">
            <Link
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 text-geotrexx-black hover:text-geotrexx-crimson no-underline"
            >
              About Us
            </Link>
            <Link
              href="/about#contact"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 text-geotrexx-black hover:text-geotrexx-crimson no-underline"
            >
              Contact Us
            </Link>
            <Link
              href="/privacy"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 text-geotrexx-black hover:text-geotrexx-crimson no-underline"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1 text-geotrexx-black hover:text-geotrexx-crimson no-underline"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}