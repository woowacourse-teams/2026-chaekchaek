import { useState } from 'react';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import { Button, Choice, Text, Title } from '@chaekchaek/design-system';

import { track } from '@/analytics/track';

import { BookReview } from './BookReview';
import styles from './BookReview.module.css';
import type { BookReviewsProps, SortType } from './BookReviews.types';

import { WriteReviewDialog } from '../../dialog/WriteReviewDialog';

export const BookReviews = ({
  bookId,
  isbn,
  sort,
  feed,
  count,
  myRating,
  reviews,
  onReviewsRefresh,
  onSortChange,
  onFeedChange,
}: BookReviewsProps) => {
  const { user, guest } = useAuthContext();

  const [dialog, setDialog] = useState<'WriteReviewDialog' | null>(null);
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
          bookId && (
            <WriteReviewDialog
              bookId={bookId}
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
        이 책에 남긴 감상 {count}
      </Title>
      <Choice
        distribution="content"
        sx={{ mt: 4, mb: 4 }}
        value={feed}
        options={[
          { value: 'ALL', text: '전체 감상' },
          { value: 'MINE', text: '내 감상' },
        ]}
        onChange={onFeedChange}
      />

      <Button
        variant="primary"
        block
        align="left"
        sx={{ mb: 4 }}
        leading="✎"
        onClick={() => {
          handleOpenDialog('WriteReviewDialog');
        }}
      >
        감상 남기기{' '}
        <Text color="accent" sx={{ ml: 2 }}>
          ↗
        </Text>
      </Button>

      {reviews?.map((review) => {
        return (
          <BookReview
            key={review.reviewId}
            bookId={bookId}
            isbn={isbn}
            myRating={myRating}
            review={review}
            onReviewsRefresh={onReviewsRefresh}
          />
        );
      })}

      {dialogElement}
    </>
  );
};
