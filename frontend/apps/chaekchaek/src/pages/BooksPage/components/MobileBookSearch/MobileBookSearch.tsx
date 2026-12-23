import { useRef, useState } from 'react';
import { Icon } from '@chaekchaek/design-system';

import type { MobileBookSearchProps } from './MobileBookSearch.types';
import styles from './MobileBookSearch.module.css';

const historyKey = 'chaekchaek.recentSearches';
const historyLimit = 10;

function readHistory(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(historyKey) ?? '[]');
    if (Array.isArray(saved)) {
      return saved
        .filter((value) => typeof value === 'string' && value.trim())
        .slice(0, historyLimit);
    }
  } catch {
    // Storage may be unavailable in a private browser or WebView.
  }
  return [];
}

export const MobileBookSearch = ({ query, onChange, onSearch }: MobileBookSearchProps) => {
  const input = useRef<HTMLInputElement>(null);
  const [recent, setRecent] = useState(readHistory);

  function updateHistory(next: string[]) {
    setRecent(next);
    try {
      if (next.length) localStorage.setItem(historyKey, JSON.stringify(next));
      else localStorage.removeItem(historyKey);
    } catch {
      // Keep the in-memory list usable when storage is blocked.
    }
  }

  function search(value: string) {
    const keyword = value.trim();
    if (!keyword) return;
    updateHistory([keyword, ...recent.filter((term) => term !== keyword)].slice(0, historyLimit));
    input.current?.blur();
    onSearch(keyword);
  }

  return (
    <>
      <form
        role="search"
        className={styles.bar}
        onSubmit={(event) => {
          event.preventDefault();
          search(query);
        }}
      >
        <Icon.SearchIcon size="x-large" color="secondary" aria-hidden />
        <input
          ref={input}
          aria-label="책 검색"
          placeholder="책 제목이나 작가를 검색해요"
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
          }}
        />
        {query && (
          <button
            type="button"
            aria-label="검색어 지우기"
            onClick={() => {
              onSearch('');
              input.current?.focus();
            }}
          >
            <Icon.CloseIcon size="large" color="secondary" aria-hidden />
          </button>
        )}
        <button type="submit" aria-label="검색" disabled={!query.trim()}>
          <Icon.LongArrowRightIcon size="x-large" aria-hidden />
        </button>
      </form>
      {recent.length > 0 && (
        <section aria-label="최근 검색" className={styles.history}>
          <div>
            <h2>최근 검색</h2>
            <button type="button" onClick={() => updateHistory([])}>
              전체 삭제
            </button>
          </div>
          <ul>
            {recent.map((keyword) => (
              <li key={keyword}>
                <button type="button" onClick={() => search(keyword)}>
                  {keyword}
                </button>
                <button
                  type="button"
                  aria-label={keyword + ' 검색 기록 삭제'}
                  onClick={() => updateHistory(recent.filter((term) => term !== keyword))}
                >
                  <Icon.CloseIcon color="secondary" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};
