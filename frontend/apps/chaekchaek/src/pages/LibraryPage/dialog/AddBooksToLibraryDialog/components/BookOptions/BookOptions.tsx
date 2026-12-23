import { Checkbox, ImgBox, List, Text } from '@chaekchaek/design-system';

import type { BookOptionsProps } from './BookOptions.types';
import styles from './BookOptions.module.css';

export const BookOptions = ({
  books,
  registered,
  selected,
  full,
  saving,
  toggle,
}: BookOptionsProps) => {
  const unique = new Map(books.map((book) => [book.isbn13, book]));
  return (
    <List>
      {Array.from(unique.values(), (book) => {
        const included = selected.includes(book.isbn13);
        const added = registered.has(book.isbn13);
        return (
          <List.Item key={book.isbn13} className={styles.row}>
            <Checkbox
              className={styles.option}
              size="large"
              aria-label={book.title}
              value={book.isbn13}
              disabled={saving || added || (full && !included)}
              checked={included}
              onChange={() => toggle(book.isbn13)}
            >
              <span className={styles.details}>
                <ImgBox as="span" img={book.coverImageUrl} size="x-small" />
                <span className={styles.description}>
                  <span>{book.title}</span>
                  <Text as="span" size="x-small" color="muted">
                    {book.authors?.join(', ')}
                  </Text>
                </span>
                {added && (
                  <Text as="span" size="x-small">
                    담긴 책
                  </Text>
                )}
              </span>
            </Checkbox>
          </List.Item>
        );
      })}
    </List>
  );
};
