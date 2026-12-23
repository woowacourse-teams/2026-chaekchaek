import { Link } from 'react-router-dom';
import { Button } from '@chaekchaek/design-system';

import { ROUTES } from '@/constants/routes';
import { getHomeLatestReviews } from '@/services/apis/homeLatestReviews/repository';
import { getHomePopularBooks } from '@/services/apis/homePopularBooks/repository';
import { useLoadData } from '@/services/core/useLoadData';

import type { DiscoveryProps } from './Discovery.types';
import styles from './Discovery.module.css';

const loadBooks = () => getHomePopularBooks({});
const loadReviews = () => getHomeLatestReviews({});

export const Discovery = ({ onOpenBook }: DiscoveryProps) => {
  const { status: popular, refetch: retryBooks } = useLoadData({ queryFn: loadBooks });
  const { status: latest, refetch: retryReviews } = useLoadData({ queryFn: loadReviews });
  const reviews = latest.data?.reviews.filter(
    (review) => !('isSpoiler' in review && review.isSpoiler),
  );

  return (
    <div className={styles.discovery}>
      <section aria-labelledby="popular-books">
        <h2 id="popular-books">감상이 많은 책</h2>
        {popular.status === 'error' ? (
          <Button variant="secondary" onClick={() => void retryBooks()}>
            인기 도서 다시 불러오기
          </Button>
        ) : !popular.data ? (
          <p role="status">인기 도서를 불러오고 있어요.</p>
        ) : !popular.data.books.length ? (
          <p>아직 감상이 있는 책이 없어요.</p>
        ) : (
          <ol className={styles.books}>
            {popular.data.books.map((book, index) => (
              <li key={book.isbn13}>
                <Link to={ROUTES.BOOK_DETAIL + '/' + book.isbn13} onClick={onOpenBook}>
                  <div className={styles.cover}>
                    <img src={book.coverImageUrl} loading={index < 3 ? 'eager' : 'lazy'} alt="" />
                    <span aria-label={index + 1 + '위'}>{index + 1}</span>
                  </div>
                  <strong>{book.title}</strong>
                  <span className={styles.counts}>
                    <span>감상 {book.reviewCount}</span>
                    <span>댓글 {book.replyCount}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section aria-labelledby="latest-reviews">
        <h2 id="latest-reviews">방금 기록된 감상</h2>
        {latest.status === 'error' ? (
          <Button variant="secondary" onClick={() => void retryReviews()}>
            최근 감상 다시 불러오기
          </Button>
        ) : !reviews ? (
          <p role="status">최근 감상을 불러오고 있어요.</p>
        ) : !reviews.length ? (
          <p>아직 등록된 감상이 없어요.</p>
        ) : (
          <ul className={styles.reviews}>
            {reviews.map((review, index) => (
              <li key={review.bookId + '-' + index}>
                <Link to={ROUTES.BOOK_DETAIL + '/' + review.isbn13} onClick={onOpenBook}>
                  <img src={review.bookCoverImageUrl} alt="" loading="lazy" />
                  <div>
                    <strong>{review.bookTitle}</strong>
                    <p>{review.content}</p>
                    <span>{review.author.displayName || '익명'}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
