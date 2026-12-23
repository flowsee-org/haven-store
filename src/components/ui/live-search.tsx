'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Search, X } from 'lucide-react';
import { formatToman } from '@/lib/iranian/currency';
import { Input } from '@/components/ui/input';
import { Button as VibeButton } from '@/components/ui/button';

const DEBOUNCE_MS = 220;
const MAX_DROPDOWN_RESULTS = 6;

interface SearchResult {
  slug: string;
  name: string;
  category: string;
  price: number;
  image: string;
  badge: string;
}

interface LiveSearchBoxProps {
  placeholder?: string;
  autoFocus?: boolean;
}

export function LiveSearchBox({ placeholder = 'نام محصول، رنگ یا طرح را جستجو کن…', autoFocus = false }: LiveSearchBoxProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearResults = useCallback(() => {
    setResults([]);
    setHighlighted(-1);
    setOpen(false);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      clearResults();
      return;
    }
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        const body = await res.json().catch(() => ({ results: [] }));
        const next = (body.results ?? []).slice(0, MAX_DROPDOWN_RESULTS);
        setResults(next);
        setOpen(next.length > 0);
        setHighlighted(-1);
      } catch {
        setResults([]);
        setOpen(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, clearResults]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!inputRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const submit = useCallback(() => {
    const term = query.trim();
    if (!term) return;
    clearResults();
    router.push(`/products?q=${encodeURIComponent(term)}`);
  }, [query, clearResults, router]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setHighlighted((prev) => (prev + 1) % Math.max(results.length, 1));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setHighlighted((prev) => (prev - 1 + results.length) % results.length);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const selected = results[highlighted];
        if (selected) {
          clearResults();
          router.push(`/products/${selected.slug}`);
        } else {
          submit();
        }
      } else if (event.key === 'Escape') {
        setOpen(false);
        setHighlighted(-1);
      }
    },
    [results, highlighted, clearResults, router, submit]
  );

  return (
    <div className="live-search">
      <div className="live-search-wrapper">
        <Search size={17} className="live-search-icon" aria-hidden="true" />
        <Input
          ref={inputRef}
          className="live-search-input"
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (results.length) setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="جستجوی محصولات"
        />
        {query.trim() ? (
          <VibeButton
            variant="ghost"
            size="icon"
            className="live-search-clear"
            aria-label="پاک کردن جستجو"
            onClick={() => {
              setQuery('');
              clearResults();
              inputRef.current?.focus();
            }}
          >
            <X size={14} />
          </VibeButton>
        ) : null}
        <VibeButton variant="default" size="sm" className="live-search-submit" onClick={submit}>
          جستجو کن
        </VibeButton>
      </div>

      {open && results.length > 0 && (
        <div ref={menuRef} className="live-search-menu" role="listbox" aria-label="نتایج جستجو">
          {results.map((result, index) => (
            <button
              key={result.slug}
              type="button"
              role="option"
              aria-selected={highlighted === index}
              className={`live-search-result ${highlighted === index ? 'is-active' : ''}`}
              onMouseEnter={() => setHighlighted(index)}
              onMouseLeave={() => setHighlighted(-1)}
              onClick={() => {
                clearResults();
                router.push(`/products/${result.slug}`);
              }}
            >
              {result.image ? <Image src={result.image} alt="" width={48} height={60} /> : <span className="search-result-placeholder" />}
              <span className="search-result-copy">
                <strong>{result.name}</strong>
                <small>{result.category}{result.price ? ` · قیمت پایه ${formatToman(result.price)}` : ''}</small>
              </span>
              <ArrowLeft size={14} />
            </button>
          ))}
          <Link className="live-search-all" href={`/products?q=${encodeURIComponent(query.trim())}`} onClick={clearResults}>
            دیدن همه نتایج «{query.trim()}»
            <ArrowLeft size={14} />
          </Link>
        </div>
      )}
    </div>
  );
}

export default LiveSearchBox;
