import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import { useLocation, useNavigationType } from 'react-router-dom';

import { Layout } from '@/frames';
import { Header } from '@/frames';
import { Main } from '@/frames';
import { Container } from '@/frames/Container';
import { ScrollToTopButton } from '@/frames/ScrollToTopButton';

import { Title, ContentArea } from '@chaekchaek/design-system';

import { useInfiniteLoadData } from '@/services/core/useInfiniteLoadData';
import { getFeedReviews } from '@/services/apis/feedReviews/repository';

import { BookFeed } from './components/BookFeed';

type Position = { target: string; top: number; scroll: number; pages: number };
const positions = new Map<string, Position>();

export const BookFeedPage = () => {
  const getFeedReviewsLoadData = useCallback(async ({ pageParam }: { pageParam: number }) => {
    return await getFeedReviews({ page: pageParam });
  }, []);

  const {
    refetch,
    status: { data: reviewsDataAll, status },
    fetchNextPage,
  } = useInfiniteLoadData({
    queryFn: getFeedReviewsLoadData,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      return lastPage?.nextPage ?? 0;
    },
  });

  const { key } = useLocation();
  const navigation = useNavigationType();
  const restoring = useRef(navigation === 'POP' ? positions.get(key) : undefined);
  const pending = useRef(false);
  const pages = reviewsDataAll?.pages ?? [];
  const next = pages[pages.length - 1]?.nextPage;
  const hasMore = !!next && !reviewsDataAll?.pageParams.includes(next);
  const feedReviews = Array.from(
    new Map(
      pages.flatMap((page) => page.reviews).map((review) => [review.reviewId, review]),
    ).values(),
  );

  const savePosition = (link: HTMLAnchorElement) => {
    positions.set(key, {
      target: link.id,
      top: link.getBoundingClientRect().top,
      scroll: window.scrollY,
      pages: pages.length,
    });
    if (positions.size > 20) positions.delete(positions.keys().next().value!);
  };

  const loadNext = useCallback(async () => {
    if (pending.current || status !== 'success' || !hasMore) return;
    pending.current = true;
    try {
      await fetchNextPage();
    } finally {
      pending.current = false;
    }
  }, [fetchNextPage, hasMore, status]);

  useLayoutEffect(() => {
    const saved = restoring.current;
    if (!saved || status === 'loading' || status === 'idle') return;
    const link = document.getElementById(saved.target);
    if (!link && status === 'success' && hasMore && pages.length < Math.min(saved.pages, 5)) {
      void loadNext();
      return;
    }
    restoring.current = undefined;
    positions.delete(key);
    link?.focus({ preventScroll: true });
    window.scrollTo(
      0,
      link ? window.scrollY + link.getBoundingClientRect().top - saved.top : saved.scroll,
    );
  }, [hasMore, key, loadNext, pages.length, status]);

  useEffect(() => {
    const cancel = () => {
      restoring.current = undefined;
      positions.delete(key);
    };
    const handleScroll = () => {
      if (restoring.current) return;
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
      if (clientHeight + scrollTop >= scrollHeight - 1) void loadNext();
    };
    window.addEventListener('scroll', handleScroll);
    window.addEventListener('wheel', cancel);
    window.addEventListener('touchstart', cancel);
    window.addEventListener('keydown', cancel);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
      window.removeEventListener('keydown', cancel);
    };
  }, [key, loadNext]);

  return (
    <Layout floating={<ScrollToTopButton />}>
      <Header />
      <Main>
        <Container>
          <ContentArea spacing="large">
            <Title level="main" description="독자들이 남긴 따끈따끈한 문장들" sx={{ mb: 4 }}>
              전체 감상 피드
            </Title>

            {feedReviews.map((review) => {
              return (
                <BookFeed
                  key={review.reviewId}
                  review={review}
                  onFeedRefresh={refetch}
                  onOpen={savePosition}
                />
              );
            })}
          </ContentArea>
        </Container>
      </Main>
    </Layout>
  );
};
