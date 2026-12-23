import type { BookReview } from './BookReviews.types';

export type BookReviewProps = {
  isbn: string;
  myRating: number | undefined;
  review: BookReview;
  onReviewsRefresh: () => void;
  onReplyCountChange: (delta: number) => void;
};
