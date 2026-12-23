import { WriteReviewDialog } from '../WriteReviewDialog';
import type { UpdateReviewDialogProps } from './UpdateReviewDialog.types';

export const UpdateReviewDialog = ({
  review,
  isbn,
  myRating,
  onReviewUpdated,
  onClose,
}: UpdateReviewDialogProps) => (
  <WriteReviewDialog
    review={review}
    isbn={isbn}
    myRating={myRating}
    onReviewWritten={onReviewUpdated}
    onClose={onClose}
  />
);
