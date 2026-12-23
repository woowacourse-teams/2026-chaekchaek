import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';

import { Button, Icon, Input, ScrollArea } from '@chaekchaek/design-system';

import { getBooks } from '@/services/apis/books/repository';
import { useInfiniteLoadData } from '@/services/core/useInfiniteLoadData';

import { BookOptions } from '../BookOptions';
import type { SearchPanelProps } from './SearchPanel.types';

export const SearchPanel = (options: SearchPanelProps) => {
  const [query, setQuery] = useState('');
  const getBooksLoadData = useCallback(
    async ({ pageParam }: { pageParam: number }) => {
      if (!query.trim()) return { items: [], nextPage: null, totalCount: 0 };
      return getBooks({ page: pageParam, query: query.trim() });
    },
    [query],
  );

  const { status, fetchNextPage, refetch } = useInfiniteLoadData({
    queryFn: getBooksLoadData,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage?.nextPage || 1,
  });

  const books = status.data?.pages.flatMap((page) => page.items) ?? [];
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollAreaRef.current?.scrollTo?.({ top: 0 });
  }, [query]);

  const handleScroll = () => {
    if (!scrollAreaRef.current || status.status !== 'success') return;
    const { scrollTop, clientHeight, scrollHeight } = scrollAreaRef.current;
    if (scrollTop + clientHeight >= scrollHeight - 1) void fetchNextPage();
  };

  return (
    <>
      <Input
        sx={{ mt: 2, mb: 1 }}
        size="small"
        leading={<Icon.SearchIcon />}
        aria-label="책 검색"
        placeholder="책 제목이나 작가를 검색하세요"
        value={query}
        disabled={options.saving}
        onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)}
      />
      <ScrollArea ref={scrollAreaRef} onScroll={handleScroll} height="min(310px, 40dvh)">
        <BookOptions books={books} {...options} />
        {status.status === 'loading' && <p role="status">책을 검색하고 있어요.</p>}
        {status.status === 'error' && (
          <Button onClick={() => void (books.length ? fetchNextPage() : refetch())}>
            다시 검색하기
          </Button>
        )}
        {status.status === 'success' && query.trim() && !books.length && (
          <p role="status">검색 결과가 없어요.</p>
        )}
      </ScrollArea>
    </>
  );
};
