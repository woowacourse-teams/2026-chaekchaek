import { useDialogForward } from '@/hooks/useDialogForward';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import { Layout } from '@/frames';
import { Header } from '@/frames';
import { Main } from '@/frames';
import { Container } from '@/frames/Container';
import { ScrollToTopButton } from '@/frames/ScrollToTopButton';

import { Button, Split } from '@chaekchaek/design-system';

import { track } from '@/analytics/track';

import { useMobile } from '@/hooks/useMobile';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import { getBooksIsbn } from '@/services/apis/booksIsbn/repository';
import { getBooksBookIdReviews } from '@/services/apis/booksBookIdReviews/repository';
import { useInfiniteLoadData } from '@/services/core/useInfiniteLoadData';
import { useLoadData } from '@/services/core/useLoadData';

import { LoginDialog } from '@/pages/LoginPage/dialog/LoginDialog';

import { RegisterBookToLibraryDialog } from '@/shared/RegisterBookToLibrary';

import styles from './BookDetailPage.module.css';
import { BookOverview } from './components/BookOverview';
import { MobileBookSummary } from './components/MobileBookSummary';
import { BookInfo } from './components/BookInfo';
import { BookReviews } from './components/BookReviews';
import type { FeedType, SortType } from './components/BookReviews/BookReviews.types';
import { BookQuestion } from './components/BookQuestion';

export const BookDetailPage = () => {
  const isMobile = useMobile();
  const { isbn = '' } = useParams<{ isbn: string }>();

  const getBooksIsbnLoadData = useCallback(async () => {
    return await getBooksIsbn({ isbn });
  }, [isbn]);

  const {
    refetch: refetchGetBooksIsbnLoadData,
    status: { data, status: bookStatus },
  } = useLoadData({
    queryFn: getBooksIsbnLoadData,
  });

  const { isAuthenticated, guest } = useAuthContext();

  const [openLoginDialog, setOpenLoginDialog] = useState(false);
  const handleOpenLoginDialog = () => {
    if (!isAuthenticated) setOpenLoginDialog(true);
  };
  const handleCloseLoginDialog = () => {
    setOpenLoginDialog(false);
  };

  const handleRegisterBookToLibrary = () => {
    if (!isAuthenticated) return handleOpenLoginDialog();

    track('library_add_open', {
      source: 'detail_info',
    });

    handleOpenDialog('RegisterBookToLibraryDialog');
  };

  const [replyCountDelta, setReplyCountDelta] = useState(0);
  const handleReplyCountChange = (delta: number) => setReplyCountDelta((value) => value + delta);
  useEffect(() => {
    setReplyCountDelta(0);
  }, [data]);

  const [feed, setFeed] = useState<FeedType>('ALL');
  const [selectedSort, setSelectedSort] = useState<SortType>();
  const sort = selectedSort ?? (isMobile ? 'POPULAR' : 'LATEST');

  const getBooksBookIdReviewsLoadData = useCallback(
    async ({ pageParam }: { pageParam: number }) => {
      if (!data?.bookId) return;
      return await getBooksBookIdReviews(
        {
          page: pageParam,
          feed,
          sort,
          bookId: data?.bookId,
        },
        !isAuthenticated && guest?.guestToken
          ? {
              guestToken: guest.guestToken,
            }
          : undefined,
      );
    },
    [data, guest?.guestToken, isAuthenticated, feed, sort],
  );

  const {
    status: { data: reviewsDataAll, status: reviewStatus },
    refetch: refetchReviews,
    fetchNextPage,
  } = useInfiniteLoadData({
    queryFn: getBooksBookIdReviewsLoadData,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage?.nextPage ?? 0,
  });

  const reviewsData = (reviewsDataAll?.pages ?? []).flatMap((page) => page?.items ?? []);
  const totalCount = reviewsDataAll?.pages?.[0]?.totalCount || 0;

  useEffect(() => {
    if (
      reviewStatus !== 'success' ||
      !reviewsDataAll?.pages[reviewsDataAll.pages.length - 1]?.nextPage
    )
      return;
    const handleScroll = async () => {
      const scrollTop = document.documentElement.scrollTop;
      const scrollHeight = document.documentElement.scrollHeight;
      const clientHeight = document.documentElement.clientHeight;

      if (clientHeight >= scrollHeight - scrollTop) {
        await fetchNextPage();
      }
    };
    window.addEventListener('scroll', handleScroll);

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [reviewsDataAll, reviewStatus, fetchNextPage]);

  const handleBookRegistered = async ({ added, removed }: { added: boolean; removed: boolean }) => {
    await refetchGetBooksIsbnLoadData();

    if (added) {
      track('library_add', {
        source: 'detail_info',
      });
    }

    if (removed) {
      track('library_remove', {
        source: 'detail_info',
      });
    }
  };

  const [dialog, setDialog] = useState<'RegisterBookToLibraryDialog' | null>(null);
  const handleOpenDialog = (dialog: 'RegisterBookToLibraryDialog') => {
    if (!isAuthenticated) return handleOpenLoginDialog();
    setDialog(dialog);
  };
  useDialogForward('select-shelf', (selected) => {
    if (isAuthenticated && selected === isbn) setDialog('RegisterBookToLibraryDialog');
  });
  const handleCloseDialog = () => {
    setDialog(null);
  };

  const renderDialog = (dialog: 'RegisterBookToLibraryDialog' | null) => {
    switch (dialog) {
      case 'RegisterBookToLibraryDialog':
        return (
          <RegisterBookToLibraryDialog
            book={{ isbn, bookId: data?.bookId }}
            onBookRegistered={handleBookRegistered}
            onClose={handleCloseDialog}
          />
        );
      default:
        return null;
    }
  };

  const dialogElement = renderDialog(dialog);

  if (bookStatus === 'error') {
    return (
      <Layout>
        <Header />
        <Main>
          <div className={styles.notice} role="alert">
            책 정보를 불러오지 못했어요.
            <Button variant="secondary" onClick={refetchGetBooksIsbnLoadData}>
              다시 시도
            </Button>
          </div>
        </Main>
      </Layout>
    );
  }

  return (
    <Layout floating={<ScrollToTopButton />}>
      <Header />
      <Main>
        <Container>
          <Split className={styles.detail}>
            <Split.Top>
              {isMobile ? (
                data && (
                  <MobileBookSummary
                    book={{ ...data, replyCount: data.replyCount + replyCountDelta }}
                    onRegisterBookToLibrary={handleRegisterBookToLibrary}
                  />
                )
              ) : (
                <BookOverview
                  myRating={data?.myRecord?.myRating}
                  category={data?.category}
                  publishedDate={data?.publishedDate}
                  title={data?.title}
                  authors={data?.authors}
                  publisher={data?.publisher}
                  description={data?.description}
                  averageRating={data?.averageRating}
                  ratingCount={data?.ratingCount}
                  reviewCount={data?.reviewCount}
                  replyCount={data ? data.replyCount + replyCountDelta : undefined}
                  coverImageUrl={data?.coverImageUrl}
                />
              )}
            </Split.Top>
            {!isMobile && (
              <Split.Side className={styles.info}>
                <BookInfo
                  category={data?.category}
                  publishedDate={data?.publishedDate}
                  isbn13={data?.isbn13}
                  authors={data?.authors}
                  translators={data?.translators}
                  isRegisteredInMyLibrary={data?.isRegisteredInMyLibrary}
                  onRegisterBookToLibrary={handleRegisterBookToLibrary}
                  purchaseUrl={data?.purchaseUrl}
                />
              </Split.Side>
            )}
            <Split.Content>
              {!isMobile && data?.bookQuestion && <BookQuestion {...data?.bookQuestion} />}

              <BookReviews
                isMobile={isMobile}
                isBookLoaded={!!data}
                isEmpty={
                  !!data &&
                  reviewStatus === 'success' &&
                  (!data.bookId || reviewsDataAll?.pages[0]?.totalCount === 0)
                }
                isbn={isbn}
                {...(data?.bookId && { bookId: data?.bookId })}
                sort={sort}
                feed={feed}
                count={totalCount}
                myRating={data?.myRecord?.myRating}
                reviews={reviewsData}
                onSortChange={setSelectedSort}
                onFeedChange={setFeed}
                onReviewsRefresh={refetchGetBooksIsbnLoadData}
                onReplyCountChange={handleReplyCountChange}
              />
              {reviewStatus === 'error' && (
                <div className={styles.notice} role="alert">
                  감상을 불러오지 못했어요.
                  <Button
                    variant="secondary"
                    onClick={reviewsDataAll ? fetchNextPage : refetchReviews}
                  >
                    다시 시도
                  </Button>
                </div>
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
