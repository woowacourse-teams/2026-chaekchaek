import { useDialogForward } from '@/hooks/useDialogForward';
import { useState } from 'react';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import { Button, Choice, Text, Title } from '@chaekchaek/design-system';

import { track } from '@/analytics/track';

import { BookReview } from './BookReview';
import styles from './BookReview.module.css';
import type { BookReviewsProps, SortType } from './BookReviews.types';

import { WriteReviewDialog } from '../../dialog/WriteReviewDialog';

export const BookReviews = ({
  isMobile,
  isBookLoaded,
  isEmpty,
  bookId,
  isbn,
  sort,
  feed,
  count,
  myRating,
  reviews,
  onReviewsRefresh,
  onReplyCountChange,
  onSortChange,
  onFeedChange,
}: BookReviewsProps) => {
  const { user, guest } = useAuthContext();

  const [dialog, setDialog] = useState<'WriteReviewDialog' | null>(null);
  useDialogForward('write-review', () => setDialog('WriteReviewDialog'));
  const handleOpenDialog = (dialog: 'WriteReviewDialog') => {
    setDialog(dialog);

    if (user) {
      track('review_write_open', { actor_type: user.actorType, actor_id: user.actorId, isbn });
    }
    if (guest) {
      track('review_write_open', { actor_type: guest.actorType, actor_id: guest.actorId, isbn });
    }
  };
  const handleCloseDialog = () => {
    setDialog(null);
  };

  const renderDialog = (dialog: 'WriteReviewDialog' | null) => {
    switch (dialog) {
      case 'WriteReviewDialog':
        return (
          isBookLoaded && (
            <WriteReviewDialog
              {...(bookId && { bookId })}
              isbn={isbn}
              myRating={myRating}
              onReviewWritten={onReviewsRefresh}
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
    <>
      <Title
        level="main"
        trailing={
          <select
            aria-label="감상 정렬"
            className={styles.sort}
            value={sort}
            onChange={(event) => onSortChange(event.target.value as SortType)}
          >
            <option value="LATEST">최신순</option>
            <option value="OLDEST">오래된순</option>
            <option value="POPULAR">인기순</option>
          </select>
        }
      >
        {isMobile ? (
          <h2 className={styles.heading}>
            감상 <span>{count}</span>
          </h2>
        ) : (
          <>이 책에 남긴 감상 {count}</>
        )}
      </Title>
      <Choice
        distribution="content"
        className={styles.feed}
        sx={isMobile ? {} : { mt: 4, mb: 4 }}
        value={feed}
        options={[
          { value: 'ALL', text: isMobile ? '전체' : '전체 감상' },
          { value: 'MINE', text: '내 감상' },
        ]}
        onChange={onFeedChange}
      />

      <div className={styles.writeBar}>
        <Button
          variant="primary"
          block
          align={isMobile ? 'center' : 'left'}
          sx={isMobile ? {} : { mb: 4 }}
          leading={isMobile ? undefined : '✎'}
          disabled={!isBookLoaded}
          onClick={() => handleOpenDialog('WriteReviewDialog')}
        >
          {isMobile ? '이 순간의 감상 남기기' : '감상 남기기'}
          <Text color="accent" sx={{ ml: 2 }}>
            ↗
          </Text>
        </Button>
      </div>

      {isMobile && isEmpty && (
        <p className={styles.empty}>
          {feed === 'MINE' ? '아직 내가 남긴 감상이 없어요.' : '아직 이 책에 남긴 감상이 없어요.'}
        </p>
      )}

      {reviews?.map((review) => {
        return (
          <BookReview
            key={review.reviewId}
            isbn={isbn}
            myRating={myRating}
            review={review}
            onReviewsRefresh={onReviewsRefresh}
            onReplyCountChange={onReplyCountChange}
          />
        );
      })}

      {dialogElement}
    </>
  );
};
