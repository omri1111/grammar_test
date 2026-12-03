'use client';

import Link from 'next/link';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from './theme-provider';

interface SiteHeaderProps {
  activePage?: 'home' | 'test';
}

export function SiteHeader({ activePage = 'home' }: SiteHeaderProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1120]/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-50"
        >
          GrammaLab
        </Link>

        {/* Zone 2: Clean single-line text navigation */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Link
            href="/#generator"
            className="transition-colors hover:text-slate-950 whitespace-nowrap shrink-0 dark:hover:text-white"
          >
            Generator
          </Link>
          <Link
            href="/#saved-tests"
            className="transition-colors hover:text-slate-950 whitespace-nowrap shrink-0 dark:hover:text-white"
          >
            Saved Tests
          </Link>
          <Link
            href="/#how-it-works"
            className="transition-colors hover:text-slate-950 whitespace-nowrap shrink-0 dark:hover:text-white"
          >
            How It Works
          </Link>
        </nav>

        {/* Zone 3: Theme Toggle / Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>

          {activePage === 'test' && (
            <Link
              href="/#generator"
              className="inline-flex h-10 items-center rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              Create Test
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
