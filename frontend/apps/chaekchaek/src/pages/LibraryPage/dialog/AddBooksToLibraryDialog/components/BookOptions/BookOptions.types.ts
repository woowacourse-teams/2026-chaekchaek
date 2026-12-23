export type BookOption = {
  isbn13: string;
  title: string;
  authors: string[];
  coverImageUrl: string;
};

export type BookOptionsProps = {
  books: BookOption[];
  registered: Set<string>;
  selected: string[];
  full: boolean;
  saving: boolean;
  toggle: (isbn: string) => void;
};
