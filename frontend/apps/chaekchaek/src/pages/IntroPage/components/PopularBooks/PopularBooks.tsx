import { useCallback, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';

import { track } from '@/analytics/track';
import { useLoadData } from '@/services/core/useLoadData';
import { getHomePopularBooks } from '@/services/apis/homePopularBooks/repository';
import { BookFan } from '../BookFan';
import { HomeSectionStatus } from '../HomeSectionStatus';

import './PopularBooks.css';
import './IntroInteraction.css';

const compact = window.matchMedia?.('(max-width: 980px)');
function subscribe(update: () => void) {
  compact?.addEventListener('change', update);
  return () => compact?.removeEventListener('change', update);
}

export const PopularBooks = () => {
  const isCompact = useSyncExternalStore(subscribe, () => compact?.matches ?? false);
  const queryFn = useCallback(() => getHomePopularBooks({}), []);
  const {
    status: { data, status },
    refetch,
  } = useLoadData({ queryFn });
  const handleClick = () =>
    track('navigate', { destination: 'book_detail', source: 'intro_popular' });

  if (!data)
    return <HomeSectionStatus section="인기 도서" failed={status === 'error'} onRetry={refetch} />;
  if (isCompact) return <BookFan books={data.books} onOpen={handleClick} />;

  return (
    <div className="scene">
      <div className="popular-books-title">지금 책췍에서 인기 있는 책</div>
      <div className="popular-books">
        {data.books.map((book, index) => (
          <div className="book" key={book.isbn13}>
            <div className="book-entry">
              <Link className="book-float" to={'/books/' + book.isbn13} onClick={handleClick}>
                <img
                  src={book.coverImageUrl}
                  alt={book.title}
                  fetchPriority={[1, 3, 8].includes(index) ? 'high' : undefined}
                />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
