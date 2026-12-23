export type WriteReplyProps = {
  isbn: string;
  onClose: () => void;
} & (
  | { reviewId: number; reply?: never; onSaved: () => void }
  | { reply: { replyId: number; content: string }; onSaved: (content: string) => void }
);
