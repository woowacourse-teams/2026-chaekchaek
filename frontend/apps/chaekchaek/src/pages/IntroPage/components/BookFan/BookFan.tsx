import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { BookFanProps } from './BookFan.types';
import styles from './BookFan.module.css';

export const BookFan = ({ books, onOpen }: BookFanProps) => {
  const [index, setIndex] = useState(0);
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const count = books.length;
  if (!count) return <p className={styles.empty}>아직 인기 도서가 없어요.</p>;
  const active = index % count;
  const current = books[active];
  if (!current) return null;
  const move = (delta: number) => setIndex((previous) => (previous + delta + count) % count);

  return (
    <section
      aria-label="인기 도서"
      className={styles.fan}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          move(event.key === 'ArrowRight' ? 1 : -1);
        }
      }}
    >
      <Link
        to={'/books/' + current.isbn13}
        aria-label={current.title + ' 표지'}
        className={styles.stage}
        draggable={false}
        onClick={(event) => {
          if (swiped.current && event.detail > 0) event.preventDefault();
          else onOpen();
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary) return;
          swiped.current = false;
          start.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
        onPointerUp={(event) => {
          if (start.current === null || !event.isPrimary) return;
          const delta = event.clientX - start.current;
          start.current = null;
          swiped.current = Math.abs(delta) > 40;
          if (swiped.current) move(delta < 0 ? 1 : -1);
        }}
      >
        <div className={styles.covers} aria-hidden="true">
          {[0, 1, -1, 2, -2, 3].slice(0, count).map((offset) => {
            const book = books[(active + offset + count) % count] ?? current;
            return <img key={offset} draggable={false} src={book.coverImageUrl} alt="" />;
          })}
        </div>
      </Link>
      {count > 1 && (
        <div className={styles.controls}>
          <button type="button" aria-label="이전 책" onClick={() => move(-1)}>
            ‹
          </button>
          <span className={styles.dots} aria-hidden="true">
            {books.map((book, i) => (
              <span key={book.isbn13} className={active === i ? styles.active : undefined} />
            ))}
          </span>
          <button type="button" aria-label="다음 책" onClick={() => move(1)}>
            ›
          </button>
        </div>
      )}
      <div aria-live="polite" aria-atomic="true" className={styles.info}>
        <Link to={'/books/' + current.isbn13} onClick={onOpen}>
          {current.title} <span aria-hidden="true">↗</span>
        </Link>
        <div>
          감상 {current.reviewCount ?? 0} <span>댓글 {current.replyCount ?? 0}</span>
        </div>
      </div>
    </section>
  );
};
