import type { BookReview } from '../../components/BookReviews';

export type WriteReviewDialogProps = {
  bookId?: number | null;
  isbn: string;
  review?: BookReview;
  myRating: number | undefined;
  onReviewWritten: () => void;
  onClose: () => void;
};
