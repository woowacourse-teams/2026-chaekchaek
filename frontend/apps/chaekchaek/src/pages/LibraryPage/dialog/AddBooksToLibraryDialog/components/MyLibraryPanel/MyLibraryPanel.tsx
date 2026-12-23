import { useState, type ChangeEvent } from 'react';
import { Icon, Input, ScrollArea } from '@chaekchaek/design-system';

import { BookOptions } from '../BookOptions';
import type { MyLibraryPanelProps } from './MyLibraryPanel.types';

export const MyLibraryPanel = ({ books, ...options }: MyLibraryPanelProps) => {
  const [query, setQuery] = useState('');
  const filtered = books.filter(
    (book) => book.title.includes(query) || book.authors?.some((author) => author.includes(query)),
  );
  return (
    <>
      <Input
        sx={{ mt: 2, mb: 1 }}
        size="small"
        leading={<Icon.SearchIcon />}
        aria-label="내 서재에서 검색"
        placeholder="책 제목이나 작가를 검색하세요"
        value={query}
        disabled={options.saving}
        onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)}
      />
      <ScrollArea height="min(310px, 40dvh)">
        {filtered.length ? (
          <BookOptions books={filtered} {...options} />
        ) : (
          <p role="status">{query ? '검색 결과가 없어요.' : '다른 책장에 담긴 책이 없어요.'}</p>
        )}
      </ScrollArea>
    </>
  );
};
