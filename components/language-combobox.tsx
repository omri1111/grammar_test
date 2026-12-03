'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { LANGUAGES } from '@/lib/languages';

interface LanguageComboboxProps {
  label: string;
  helperText?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function LanguageCombobox({
  label,
  helperText,
  value,
  onChange,
  placeholder = 'Search or type a language...',
}: LanguageComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();
  const labelId = useId();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (lang) =>
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase() === q
    );
  }, [query]);

  const exactMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return LANGUAGES.some((l) => l.name.toLowerCase() === q);
  }, [query]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const selectedOption = LANGUAGES.find(
    (l) => l.name.toLowerCase() === value.trim().toLowerCase()
  );

  const selectLanguage = (langName: string) => {
    onChange(langName);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const totalOptions = filtered.length + (!exactMatch && query.trim() ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (totalOptions > 0 ? (prev + 1) % totalOptions : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        totalOptions > 0 ? (prev - 1 + totalOptions) % totalOptions : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex < filtered.length) {
        selectLanguage(filtered[highlightedIndex].name);
      } else if (query.trim()) {
        selectLanguage(query.trim());
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label
          id={labelId}
          className="text-sm font-semibold text-slate-800 dark:text-slate-200"
        >
          {label}
        </label>
        {helperText && (
          <span className="text-xs text-slate-500 dark:text-slate-400">{helperText}</span>
        )}
      </div>

      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-labelledby={labelId}
        onClick={() => {
          setOpen((prev) => !prev);
          setHighlightedIndex(0);
          setTimeout(() => inputRef.current?.focus(), 10);
        }}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-left text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-500"
      >
        <span className="flex items-center gap-2 truncate">
          <span className="font-medium truncate">{value || placeholder}</span>
          {selectedOption && selectedOption.nativeName !== selectedOption.name && (
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {selectedOption.nativeName}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <ul
            id={listboxId}
            role="listbox"
            className="max-h-60 overflow-y-auto py-1"
          >
            {filtered.map((lang, idx) => {
              const isSelected = lang.name.toLowerCase() === value.trim().toLowerCase();
              const isHighlighted = idx === highlightedIndex;
              return (
                <li
                  key={lang.code}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => selectLanguage(lang.name)}
                  className={`flex cursor-pointer items-center justify-between px-3.5 py-2.5 text-sm transition-colors ${
                    isHighlighted
                      ? 'bg-sky-50 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className="font-medium">{lang.name}</span>
                    {lang.nativeName !== lang.name && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {lang.nativeName}
                      </span>
                    )}
                    {lang.isRtl && (
                      <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                        RTL
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
                      aria-hidden="true"
                    />
                  )}
                </li>
              );
            })}

            {!exactMatch && query.trim().length > 0 && (
              <li
                role="option"
                aria-selected={false}
                onClick={() => selectLanguage(query.trim())}
                className="flex cursor-pointer items-center justify-between border-t border-slate-100 px-3.5 py-2.5 text-sm text-sky-700 hover:bg-sky-50 dark:border-slate-800 dark:text-sky-300 dark:hover:bg-sky-950/50"
              >
                <span>Use custom language: &ldquo;{query.trim()}&rdquo;</span>
              </li>
            )}

            {filtered.length === 0 && !query.trim() && (
              <li className="px-3.5 py-3 text-sm text-slate-500 dark:text-slate-400">
                No languages found.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
