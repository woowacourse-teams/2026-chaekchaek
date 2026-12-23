import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  Entry,
  Shell,
  ImgBox,
  Icon,
  Dialog,
  Partition,
  scrollbar,
  Media,
} from '@chaekchaek/design-system';

import { useLoadData } from '@/services/core/useLoadData';
import { getHomeLatestReviews } from '@/services/apis/homeLatestReviews/repository';

import { ROUTES } from '@/constants/routes';
import { useReviewShelf } from '@/shared/ReviewShelf';
import { AuthorAvatar } from '@/shared/AuthorAvatar';

import { track } from '@/analytics/track';
import { HomeSectionStatus } from '../HomeSectionStatus';

import styles from './LatestReviews.module.css';

export const LatestReviews = () => {
  const shelf = useReviewShelf();
  const getHomeLatestReviewsLoadData = useCallback(async () => {
    return await getHomeLatestReviews({});
  }, []);
  const {
    status: { data, status },
    refetch,
  } = useLoadData({
    queryFn: getHomeLatestReviewsLoadData,
  });

  const handleClickReview = () => {
    track('navigate', {
      destination: 'book_detail',
      source: 'intro_latest_reviews',
    });
  };

  const handleClickAvatar = (unavailable: boolean) => {
    if (unavailable) {
      handleOpenDialog('AlertDialog');
      return;
    }
    track('navigate', {
      destination: 'members_library',
      source: 'intro_latest_reviews',
    });
  };

  const handleClickGoToFeed = () => {
    track('navigate', {
      destination: 'feed',
      source: 'intro_latest_reviews',
    });
  };

  const [dialog, setDialog] = useState<'AlertDialog' | null>(null);
  const handleOpenDialog = (dialog: 'AlertDialog') => {
    setDialog(dialog);
  };
  const handleCloseDialog = () => {
    setDialog(null);
  };

  const renderDialog = (dialog: 'AlertDialog' | null) => {
    switch (dialog) {
      case 'AlertDialog':
        return (
          <Dialog onClose={handleCloseDialog}>
            <Dialog.Container>
              <Dialog.Body>접근이 불가능한 프로필입니다</Dialog.Body>
            </Dialog.Container>
          </Dialog>
        );

      default:
        return null;
    }
  };

  const dialogElement = renderDialog(dialog);

  return (
    <div className={`${styles['scene-latest-reviews']} ${scrollbar.dark}`}>
      <div className={styles['latest-reviews-title']}>
        <h2>최근 감상들</h2>
        <Link to={ROUTES.FEED} onClick={handleClickGoToFeed}>
          감상 더보기
        </Link>
      </div>

      {!data && (
        <HomeSectionStatus section="최근 감상" failed={status === 'error'} onRetry={refetch} />
      )}
      <div className={styles.cards}>
        {data?.reviews.map((review, index) => {
          if ('isSpoiler' in review && review.isSpoiler) return null;
          return (
            <Partition key={review.bookId + '-' + index} className={styles.card}>
              <Partition.Item>
                <Link to={`/books/${review.isbn13}`} onClick={handleClickReview}>
                  <Media
                    media={
                      <ImgBox
                        size="medium"
                        alt={review.bookTitle + ' 책 표지'}
                        img={review.bookCoverImageUrl}
                      />
                    }
                    className={styles.cover}
                  />
                </Link>
              </Partition.Item>
              <Partition.Item>
                <Entry spacing="large" className={styles.review}>
                  <Entry.Main>
                    <Entry.Header>
                      <Shell>
                        <Shell.Content
                          title={
                            <>
                              <Link to={`/books/${review.isbn13}`} onClick={handleClickReview}>
                                {review.bookTitle}
                              </Link>
                              {shelf.button(review.isbn13)}
                            </>
                          }
                          content={
                            <>
                              <AuthorAvatar
                                author={review.author}
                                size="small"
                                onActivate={handleClickAvatar}
                              />
                              {review.author.displayName ?? review.author.anonymous}
                              {' · '}
                              {new Date(review.createdAt).toLocaleDateString('ko-KR')}
                            </>
                          }
                        />
                      </Shell>
                    </Entry.Header>
                    <Entry.Body>
                      <Link to={`/books/${review.isbn13}`} onClick={handleClickReview}>
                        {review.content}
                      </Link>
                    </Entry.Body>
                    <Entry.Footer>
                      <Link
                        className={styles.replies}
                        to={`/books/${review.isbn13}`}
                        onClick={handleClickReview}
                      >
                        <Icon.CommentIcon /> 답글 {review.replyCount}
                        <span aria-hidden="true">↗</span>
                      </Link>
                    </Entry.Footer>
                  </Entry.Main>
                </Entry>
              </Partition.Item>
            </Partition>
          );
        })}
      </div>
      {shelf.dialog}
      {dialogElement}
    </div>
  );
};
