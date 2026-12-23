import type { GetBooksIsbn } from '@/services/apis/booksIsbn/repository.types';

export type MobileBookSummaryProps = {
  book: Awaited<ReturnType<GetBooksIsbn>>;
  onRegisterBookToLibrary: () => void;
};
