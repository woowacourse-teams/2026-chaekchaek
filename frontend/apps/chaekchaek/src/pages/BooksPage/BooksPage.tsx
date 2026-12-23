import { useDialogForward } from '@/hooks/useDialogForward';
import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { useSearchParams, Link } from 'react-router-dom';

import { Header, Layout, Main } from '@/frames';
import { useMobile } from '@/hooks/useMobile';
import { Container } from '@/frames/Container';
import { ScrollToTopButton } from '@/frames/ScrollToTopButton';

import {
  Button,
  Chip,
  Icon,
  IconButton,
  ImgBox,
  Input,
  List,
  Notice,
  Pagination,
  Split,
  Title,
  VisuallyHidden,
} from '@chaekchaek/design-system';
import { Discovery } from './components/Discovery';
import { MobileBookSearch } from './components/MobileBookSearch';

import styles from './BooksPage.module.css';
import { track } from '@/analytics/track';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import { getBooks } from '@/services/apis/books/repository';
import { useLoadData } from '@/services/core/useLoadData';

import { LoginDialog } from '@/pages/LoginPage/dialog/LoginDialog';

import { RegisterBookToLibraryDialog } from '@/shared/RegisterBookToLibrary';

export const BooksPage = () => {
  const { isAuthenticated } = useAuthContext();
  const mobile = useMobile();

  const [openLoginDialog, setOpenLoginDialog] = useState(false);
  const handleOpenLoginDialog = () => {
    if (!isAuthenticated) setOpenLoginDialog(true);
  };
  const handleCloseLoginDialog = () => {
    setOpenLoginDialog(false);
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const keywordQuery = searchParams.get('query')?.trim() ?? '';
  const page = Number(searchParams.get('page'));
  const defaultPage = Number.isSafeInteger(page) && page > 0 ? page : 1;

  const [query, setQuery] = useState(keywordQuery);
  useEffect(() => setQuery(keywordQuery), [keywordQuery]);

  const handleChangeQuery = (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setQuery(value);
  };

  const handleSearch = (value: string) => {
    const keyword = value.trim();
    setQuery(keyword);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (keyword) {
          next.set('page', '1');
          next.set('query', keyword);
        } else {
          next.delete('page');
          next.delete('query');
        }
        return next;
      },
      { replace: true },
    );

    if (keyword) track('search', { query: keyword });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      handleSearch(query);
    }
  };

  const handleChangeDefaultPage = (defaultPage: number) => {
    track('search_more', {
      page: defaultPage,
      query: keywordQuery,
    });

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('page', String(defaultPage));
        return next;
      },
      { replace: true },
    );
  };

  const getBooksLoadData = useCallback(async () => {
    if (!keywordQuery.length) {
      return null;
    }
    const data = await getBooks({ page: defaultPage, query: keywordQuery });

    return data;
  }, [keywordQuery, defaultPage]);

  const {
    status: { data, status },
    refetch: refetchBooks,
  } = useLoadData({
    queryFn: getBooksLoadData,
  });

  const searchAnnouncement = !keywordQuery
    ? ''
    : status === 'loading'
      ? '검색 중입니다.'
      : status === 'error'
        ? '검색 결과를 불러오지 못했어요.'
        : data?.items.length
          ? "'" + keywordQuery + "' 검색 결과가 표시되었습니다."
          : data
            ? "'" + keywordQuery + "' 검색 결과가 없습니다."
            : '';

  const totalPages = data ? Math.ceil(data.totalCount / 10) : 1;

  const trackBookClick = () => {
    track('navigate', {
      destination: 'book_detail',
      source: 'search',
    });
  };

  const [selectedBook, setSelectedBook] = useState<{
    isbn: string;
    bookId?: number | undefined;
  } | null>(null);
  const handleRegisterLibrary = async (book: { isbn: string; bookId?: number | undefined }) => {
    if (!isAuthenticated) return handleOpenLoginDialog();

    setSelectedBook(book);
    handleOpenDialog('RegisterBookToLibraryDialog');

    track('library_add_open', {
      source: 'search',
    });
  };

  const handleBookRegistered = async ({ added, removed }: { added: boolean; removed: boolean }) => {
    await refetchBooks();

    if (added) {
      track('library_add', {
        source: 'search',
        status: 'reading',
      });
    }

    if (removed) {
      track('library_remove', {
        source: 'search',
      });
    }
  };

  const [dialog, setDialog] = useState<'RegisterBookToLibraryDialog' | null>(null);
  const handleOpenDialog = (dialog: 'RegisterBookToLibraryDialog') => {
    if (!isAuthenticated) return handleOpenLoginDialog();
    setDialog(dialog);
  };
  useDialogForward('select-shelf', (isbn) => {
    if (!isbn || !isAuthenticated) return;
    setSelectedBook({ isbn });
    setDialog('RegisterBookToLibraryDialog');
  });
  const handleCloseDialog = () => {
    setDialog(null);
  };

  const renderDialog = (dialog: 'RegisterBookToLibraryDialog' | null) => {
    switch (dialog) {
      case 'RegisterBookToLibraryDialog':
        return (
          selectedBook && (
            <RegisterBookToLibraryDialog
              book={selectedBook}
              onBookRegistered={handleBookRegistered}
              onClose={handleCloseDialog}
            />
          )
        );
      default:
        return null;
    }
  };

  const dialogElement = renderDialog(dialog);

  return (
    <Layout floating={<ScrollToTopButton />}>
      <Header />
      <Main>
        <Container>
          <Split>
            <Split.Side>
              {mobile ? (
                <MobileBookSearch
                  query={query}
                  onChange={(value) => {
                    if (!value.trim() && keywordQuery) handleSearch('');
                    else setQuery(value);
                  }}
                  onSearch={handleSearch}
                />
              ) : (
                <Title
                  level="page"
                  orientation="vertical"
                  trailing={
                    <Input
                      aria-label="책 검색"
                      block
                      trailing={
                        <IconButton
                          onClick={() => handleSearch(query)}
                          edge="end"
                          aria-label="검색"
                        >
                          <Icon.SearchIcon size="large" />
                        </IconButton>
                      }
                      autoFocus={!keywordQuery}
                      enterKeyHint="search"
                      placeholder="책 제목이나 작가를 검색해요"
                      value={query}
                      onChange={handleChangeQuery}
                      onKeyDown={handleKeyDown}
                    />
                  }
                >
                  검색
                </Title>
              )}
              <VisuallyHidden role="status">{searchAnnouncement}</VisuallyHidden>
            </Split.Side>
            <Split.Content>
              {mobile ? (
                keywordQuery ? (
                  <h2 className={styles.resultsHeading}>
                    {data
                      ? `검색 결과 ${data.totalCount.toLocaleString('ko-KR')}건`
                      : searchAnnouncement}
                  </h2>
                ) : (
                  <Discovery onOpenBook={trackBookClick} />
                )
              ) : (
                <Title level="main" trailing={<></>} sx={{ mb: 5 }}>
                  {keywordQuery.length
                    ? `'${keywordQuery}' 검색 결과`
                    : '책 제목이나 작가를 입력해 주세요.'}
                </Title>
              )}
              {status === 'error' && (
                <Button onClick={() => void refetchBooks()}>검색 다시 시도</Button>
              )}
              {data && !data?.items?.length && (
                <Notice height={mobile ? 180 : 500}>검색 결과가 없어요.</Notice>
              )}
              <List>
                {!!data?.items.length &&
                  data.items.map((item) => {
                    const added = item.isRegisteredInMyLibrary;
                    const authors = item.authors.join(', ');
                    const translators = item.translators?.join(', ');
                    return (
                      <List.Item className={styles.result} key={item.isbn13 || item.coverImageUrl}>
                        <List.Item.Leading>
                          <Link to={`/books/${item.isbn13}`} onClick={trackBookClick}>
                            <ImgBox
                              img={item.coverImageUrl}
                              size="small"
                              alt={`${item.title} 책 표지`}
                            />
                          </Link>
                        </List.Item.Leading>
                        <List.Item.Content
                          as={Link}
                          to={`/books/${item.isbn13}`}
                          onClick={trackBookClick}
                          title={item.title}
                          className={styles.meta}
                          content={
                            mobile && translators ? `${authors} 지음, ${translators} 옮김` : authors
                          }
                          description={
                            mobile
                              ? [item.publisher, item.publishedDate?.slice(0, 4)]
                                  .filter(Boolean)
                                  .join(', ')
                              : `${item.publisher}, ${item.publishedDate}`
                          }
                        />
                        <List.Item.Trailing>
                          {!mobile && !!(item.reviewCount || item.replyCount) && (
                            <Chip variant="ghost" sx={{ mr: 4 }}>
                              감상 {item.reviewCount || 0}, 답글 {item.replyCount || 0}
                            </Chip>
                          )}

                          <Button
                            size="x-small"
                            block
                            className={added ? styles.added : styles.add}
                            variant={added ? 'accent' : 'primary'}
                            leading={
                              added ? (
                                <Icon.CheckIcon
                                  color={mobile ? 'secondary' : 'default'}
                                  aria-hidden
                                />
                              ) : mobile ? (
                                <Icon.PlusIcon aria-hidden />
                              ) : null
                            }
                            onClick={() =>
                              void handleRegisterLibrary({
                                isbn: item.isbn13,
                                bookId: item.bookId,
                              })
                            }
                          >
                            {added ? '담았어요' : mobile ? '책 담기' : '내 서재에 담기'}
                          </Button>
                        </List.Item.Trailing>
                      </List.Item>
                    );
                  })}
              </List>
              {!!data?.items.length && (
                <Pagination
                  sx={{ mt: 5 }}
                  defaultPage={defaultPage}
                  totalPages={totalPages}
                  onChange={handleChangeDefaultPage}
                />
              )}
            </Split.Content>
          </Split>
        </Container>

        {dialogElement}
        {openLoginDialog && <LoginDialog onClose={handleCloseLoginDialog} />}
      </Main>
    </Layout>
  );
};
