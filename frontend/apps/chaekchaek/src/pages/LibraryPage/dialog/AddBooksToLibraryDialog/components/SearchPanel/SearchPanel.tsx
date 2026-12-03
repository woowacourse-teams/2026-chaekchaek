import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';

import {
  Button,
  Checkbox,
  Icon,
  ImgBox,
  InfoMessage,
  Input,
  List,
  ScrollArea,
} from '@chaekchaek/design-system';

import { getBooks } from '@/services/apis/books/repository';
import { useInfiniteLoadData } from '@/services/core/useInfiniteLoadData';

import { getLibrariesLibraryId } from '@/services/apis/librariesLibraryId/repository';
import { useLoadData } from '@/services/core/useLoadData';

import { getInfoMessage, getLibraryStatus } from '../../AddBooksToLibraryDialog';
import type { SearchPanelProps } from './SearchPanel.types';

const SEARCH_DEBOUNCE_MS = 300;

export const SearchPanel = ({ libraryId, onSubmit }: SearchPanelProps) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const searchTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(searchTimerRef.current), []);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setQuery(value);

    clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => setDebouncedQuery(value), SEARCH_DEBOUNCE_MS);
  };

  const getBooksLoadData = useCallback(
    async ({ pageParam }: { pageParam: number }) => {
      return await getBooks({ page: pageParam, query: debouncedQuery });
    },
    [debouncedQuery],
  );

  const {
    status: { data: booksDataAll },
    fetchNextPage,
  } = useInfiniteLoadData({
    queryFn: getBooksLoadData,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      return lastPage?.nextPage || 1;
    },
  });

  const booksData = (booksDataAll?.pages ?? []).flatMap((page) => page?.items).filter(Boolean);

  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scrollAreaRef.current) return;
    const handleScroll = async () => {
      if (!scrollAreaRef.current) return;
      const { scrollTop, clientHeight, scrollHeight } = scrollAreaRef.current;

      const isBottom = scrollTop + clientHeight >= scrollHeight;

      if (isBottom) {
        if (booksDataAll?.pages?.[booksDataAll?.pages.length - 1]?.nextPage === null) {
          return;
        }
        await fetchNextPage();
      }
    };
    scrollAreaRef.current.addEventListener('scroll', handleScroll);

    return () => {
      scrollAreaRef.current?.removeEventListener('scroll', handleScroll);
    };
  }, [booksDataAll]);

  useEffect(() => {
    scrollAreaRef.current?.scrollTo({ top: 0 });
  }, [debouncedQuery]);

  const getLibrariesLibraryIdLoadData = useCallback(async () => {
    return await getLibrariesLibraryId({
      libraryId,
    });
  }, [libraryId]);

  const {
    status: { data: currentLibraryBooks },
  } = useLoadData({
    queryFn: getLibrariesLibraryIdLoadData,
  });

  const [selection, setSelection] = useState<string[]>([]);
  const handleChangeSelection = (e: ChangeEvent<HTMLInputElement>) => {
    const isbn = e.target.value;

    setSelection((prev) => {
      const isIncluded = selection.includes(isbn);
      return isIncluded ? prev.filter((item) => item === isbn) : [...prev, isbn];
    });
  };

  const handleSubmit = async () => {
    onSubmit(selection);
  };

  const maxSize = currentLibraryBooks?.maxSize;
  const totalBookCount = (currentLibraryBooks?.items.length ?? 0) + selection.length;
  const libraryStatus = getLibraryStatus(totalBookCount, maxSize);
  const isLimitReached = libraryStatus.status === 'full';
  const infoMessage = getInfoMessage(libraryStatus);

  return (
    <>
      <Input
        sx={{ mt: 2, mb: 1 }}
        size="small"
        leading={<Icon.SearchIcon />}
        placeholder="책 제목이나 작가를 검색하세요"
        value={query}
        onChange={handleChange}
      />

      <InfoMessage title={infoMessage} />

      <ScrollArea ref={scrollAreaRef} height="310px">
        <List>
          {booksData?.map((item) => {
            const isIncluded = selection.includes(item.isbn13);

            const isRegisteredInCurrentLibrary = !!currentLibraryBooks?.items.find(
              (currentLibraryBook) => currentLibraryBook.isbn13 === item.isbn13,
            );

            const isSelectionDisabled = !isIncluded && isLimitReached; // 최대 권수를 채운 경우 더 추가하지 못하게

            const isCheckDisabled = isRegisteredInCurrentLibrary || isSelectionDisabled;

            return (
              <List.Item key={item.isbn13}>
                <List.Item.Leading>
                  <Checkbox
                    sx={{ mr: 2 }}
                    size="large"
                    value={item.isbn13}
                    checked={isIncluded}
                    disabled={isCheckDisabled}
                    onChange={handleChangeSelection}
                  />
                  <ImgBox img={item.coverImageUrl} size="x-small" />
                </List.Item.Leading>
                <List.Item.Content
                  ellipsis
                  title={<>{item.title}</>}
                  content={item.authors.join(' · ')}
                />
                {isRegisteredInCurrentLibrary && <List.Item.Trailing>담긴 책</List.Item.Trailing>}
              </List.Item>
            );
          })}
        </List>
      </ScrollArea>
      <Button block variant="primary" disabled={!selection.length} onClick={handleSubmit}>
        담기
      </Button>
    </>
  );
};
