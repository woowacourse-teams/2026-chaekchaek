import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';

import { Layout } from '@/frames';
import { Header } from '@/frames';
import { Main } from '@/frames';
import { Container } from '@/frames/Container';
import { ScrollToTopButton } from '@/frames/ScrollToTopButton';

import { Chip, Icon, IconButton, Notice, Split, VisuallyHidden } from '@chaekchaek/design-system';
import { Title } from '@chaekchaek/design-system';
import { List } from '@chaekchaek/design-system';
import { ImgBox } from '@chaekchaek/design-system';
// import DummyImgImgBox from '../../ImgBox/imgs/dummy.png';
import { Button } from '@chaekchaek/design-system';
import { Input } from '@chaekchaek/design-system';
import { Pagination } from '@chaekchaek/design-system';

import { track } from '@/analytics/track';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import { getBooks } from '@/services/apis/books/repository';
import { useLoadData } from '@/services/core/useLoadData';

import { LoginDialog } from '@/pages/LoginPage/dialog/LoginDialog';

import { RegisterBookToLibraryDialog } from '@/shared/RegisterBookToLibrary';

const SEARCH_DEBOUNCE_MS = 300;

export const BooksPage = () => {
  const { isAuthenticated } = useAuthContext();

  const [openLoginDialog, setOpenLoginDialog] = useState(false);
  const handleOpenLoginDialog = () => {
    if (!isAuthenticated) setOpenLoginDialog(true);
  };
  const handleCloseLoginDialog = () => {
    setOpenLoginDialog(false);
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const keywordQuery = searchParams.get('query') ?? '';
  const defaultPage = searchParams.get('page') ? Number(searchParams.get('page')) : 1;

  const [query, setQuery] = useState(() => keywordQuery ?? '');
  const [page, setPage] = useState(() => Number(defaultPage) ?? 1);

  const searchTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(searchTimerRef.current), []);

  const search = (value: string) => {
    const nextQuery = value.trim();

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('page', '1');
        next.set('query', nextQuery);
        return next;
      },
      { replace: true },
    );

    // 자동 검색 직후 Enter를 눌러도 같은 검색을 두 번 집계하지 않는다.
    if (nextQuery && nextQuery !== keywordQuery) {
      track('search', {
        query: nextQuery,
      });
    }
  };

  const handleChangeQuery = (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setQuery(value);
    setPage(1);

    clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      if (value.trim() !== keywordQuery) search(value);
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleSearch = () => {
    clearTimeout(searchTimerRef.current);
    search(query);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const handleChangeDefaultPage = (defaultPage: number) => {
    track('search_more', {
      page: defaultPage,
      query: keywordQuery,
    });

    setPage(defaultPage);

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
    refetch: refetchGEtBooksLoadData,
  } = useLoadData({
    queryFn: getBooksLoadData,
  });

  const searchAnnouncement = keywordQuery.length
    ? `입력한 키워드가 없습니다`
    : data
      ? data.items.length
        ? `'${keywordQuery}' 검색 결과가 표시되었습니다.`
        : `'${keywordQuery}' 검색 결과가 없습니다.`
      : '';

  const totalPages = data ? Math.ceil(data.totalCount / 10) : 1;

  const navigation = useNavigate();
  const handleMove = (isbn: string) => {
    track('navigate', {
      destination: 'book_detail',
      source: 'search',
    });

    navigation(`/books/${isbn}`);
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
    await refetchGEtBooksLoadData();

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
              <Title
                level="page"
                orientation="vertical"
                trailing={
                  <>
                    <Input
                      aria-label="책 검색"
                      block
                      trailing={
                        <IconButton onClick={handleSearch} edge="end" aria-label="검색">
                          <Icon.SearchIcon size="large" />
                        </IconButton>
                      }
                      autoFocus
                      value={query}
                      onChange={handleChangeQuery}
                      onKeyDown={handleKeyDown}
                    />
                    <VisuallyHidden role="status">{searchAnnouncement}</VisuallyHidden>
                  </>
                }
              >
                검색
              </Title>
            </Split.Side>
            <Split.Content>
              <Title level="main" trailing={<></>} sx={{ mb: 5 }}>
                {keywordQuery.length
                  ? `'${keywordQuery}' 검색 결과`
                  : '책 제목이나 작가를 입력해 주세요.'}
              </Title>
              {status === 'success' && data && !data.items.length && (
                <Notice height={500}>검색 결과가 없어요.</Notice>
              )}
              <List>
                {!!data?.items.length &&
                  data?.items.map((item) => {
                    return (
                      <List.Item>
                        <List.Item.Leading>
                          <Link
                            to={`/books/${item.isbn13}`}
                            onClick={() => {
                              handleMove(item.isbn13);
                            }}
                          >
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
                          onClick={() => {
                            handleMove(item.isbn13);
                          }}
                          title={item.title}
                          content={item.authors.join(' · ')}
                          description={`${item.publisher} · ${item.publishedDate}`}
                        />
                        <List.Item.Trailing>
                          {!!(item.reviewCount || item.replyCount) && (
                            <Chip variant="ghost" sx={{ mr: 4 }}>
                              감상 {item.reviewCount || 0} · 답글 {item.replyCount || 0}
                            </Chip>
                          )}

                          {item.isRegisteredInMyLibrary ? (
                            <Button
                              size="x-small"
                              block
                              variant="accent"
                              leading={<Icon.CheckIcon />}
                              onClick={() => {
                                handleRegisterLibrary({
                                  isbn: item.isbn13,
                                  bookId: item.bookId,
                                });
                              }}
                            >
                              담았어요
                            </Button>
                          ) : (
                            <Button
                              size="x-small"
                              block
                              variant="primary"
                              onClick={() => {
                                handleRegisterLibrary({
                                  isbn: item.isbn13,
                                  bookId: item.bookId,
                                });
                              }}
                            >
                              내 서재에 담기
                            </Button>
                          )}
                        </List.Item.Trailing>
                      </List.Item>
                    );
                  })}
              </List>
              {data && (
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
