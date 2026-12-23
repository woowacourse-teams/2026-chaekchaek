import type { GetHomePopularBooksResponseDto } from '@/services/apis/homePopularBooks/dto';

export type BookFanProps = {
  books: GetHomePopularBooksResponseDto['books'];
  onOpen: () => void;
};
