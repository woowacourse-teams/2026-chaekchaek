export type WriteReviewDialogProps = {
  bookId?: number | null;
  isbn: string;
  myRating: number | undefined;
  onReviewWritten: () => void;
  onClose: () => void;
};
