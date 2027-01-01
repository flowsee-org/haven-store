'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, Search, X } from '@/components/ui/hugeicons';
import { KeyChord } from '@/components/vibe/key-chord';
import { formatToman } from '@/lib/iranian/currency';

const DEBOUNCE_MS = 220;
const MAX_RESULTS = 6;

interface SearchResult {
  slug: string;
  name: string;
  category: string;
  price: number;
  image: string;
}

/** VibeKit-style live search field used by the storefront header. */
export function VibeSearchBox({
  placeholder = 'نام محصول، رنگ یا طرح را جستجو کن…',
  autoFocus = false,
  id,
  showShortcut = false,
}: {
  placeholder?: string;
  autoFocus?: boolean;
  id?: string;
  showShortcut?: boolean;
}) {
  const router = useRouter();
  const autoId = useId();
  const listId = `${id ?? autoId}-results`;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [searchNotice, setSearchNotice] = useState('');
  const [highlighted, setHighlighted] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const closeResults = useCallback(() => {
    setResults([]);
    setHighlighted(-1);
    setOpen(false);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    abortRef.current?.abort();

    const term = query.trim();
    if (!term) {
      setSearchNotice('');
      closeResults();
      return;
    }
    setSearchNotice('');

    const controller = new AbortController();
    abortRef.current = controller;
    debounceRef.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        const body = await response.json().catch(() => ({ results: [] }));
        if (controller.signal.aborted) return;
        const next: SearchResult[] = Array.isArray(body.results) ? body.results.slice(0, MAX_RESULTS) : [];
        setResults(next);
        setOpen(next.length > 0);
        setSearchNotice(next.length === 0 ? `نتیجه‌ای برای «${term}» پیدا نشد؛ جستجو را ادامه بده تا همه نتایج را ببینی.` : '');
        setHighlighted(-1);
      } catch {
        if (controller.signal.aborted) return;
        setResults([]);
        setOpen(false);
        setSearchNotice('جستجوی زنده در دسترس نیست؛ با زدن دکمه جستجو، صفحه نتایج را باز کن.');
      }
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      controller.abort();
    };
  }, [query, closeResults]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, []);

  const goToProduct = useCallback(
    (slug: string) => {
      closeResults();
      setQuery('');
      router.push(`/products/${slug}`);
    },
    [closeResults, router],
  );

  const submit = useCallback(() => {
    const term = query.trim();
    if (!term) return;
    closeResults();
    setQuery('');
    router.push(`/products?q=${encodeURIComponent(term)}`);
  }, [query, closeResults, router]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlighted((index) => (index + 1) % Math.max(results.length, 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlighted((index) => (index - 1 + results.length) % Math.max(results.length, 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const picked = results[highlighted];
      if (picked) goToProduct(picked.slug);
      else submit();
    } else if (event.key === 'Escape') {
      setOpen(false);
      setHighlighted(-1);
    }
  };

  return (
    <div className="vk-search" ref={rootRef}>
      <form
        className="vk-search-box"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Search size={17} className="vk-search-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          className="vk-search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="جستجوی محصولات"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
        />
        {showShortcut ? (
          <KeyChord
            className="vk-search-shortcut"
            onChord={() => inputRef.current?.focus()}
            pillLabel="جستجو"
            labels={{
              idle: '⌘ یا Ctrl + K برای جستجو',
              pressK: 'حالا K را بزن',
              pressMod: 'حالا ⌘ یا Ctrl را بزن',
              mod: 'کلید فرمان یا Control',
              k: 'کلید K',
            }}
          />
        ) : null}
        {query.trim() ? (
          <button
            type="button"
            className="vk-search-clear"
            aria-label="پاک کردن جستجو"
            onClick={() => {
              setQuery('');
              closeResults();
              inputRef.current?.focus();
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
        <button type="submit" className="vk-search-submit">
          جستجو
        </button>
      </form>

      {open && results.length > 0 ? (
        <div className="vk-search-menu" id={listId} role="listbox" aria-label="نتایج جستجو">
          {results.map((result, index) => (
            <button
              key={result.slug}
              type="button"
              role="option"
              aria-selected={highlighted === index}
              className={`vk-search-result${highlighted === index ? ' is-active' : ''}`}
              onMouseEnter={() => setHighlighted(index)}
              onMouseLeave={() => setHighlighted(-1)}
              onClick={() => goToProduct(result.slug)}
            >
              {result.image ? (
                <Image
                  src={result.image}
                  alt=""
                  width={46}
                  height={58}
                  className="vk-search-result-img"
                  sizes="46px"
                />
              ) : (
                <span className="vk-search-result-img" aria-hidden="true" />
              )}
              <span className="vk-search-result-copy">
                <strong>{result.name}</strong>
                <small>
                  {result.category}
                  {result.price ? ` · ${formatToman(result.price)}` : ''}
                </small>
              </span>
              <ArrowLeft size={14} aria-hidden="true" />
            </button>
          ))}
          <Link
            className="vk-search-all"
            href={`/products?q=${encodeURIComponent(query.trim())}`}
            onClick={closeResults}
          >
            دیدن همه نتایج «{query.trim()}»
            <ArrowLeft size={14} aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {searchNotice ? (
        <p className="vk-search-notice" role="status">{searchNotice}</p>
      ) : null}
    </div>
  );
}
