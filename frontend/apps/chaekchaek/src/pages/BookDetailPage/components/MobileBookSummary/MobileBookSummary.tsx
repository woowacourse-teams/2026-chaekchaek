import { Button, Icon } from '@chaekchaek/design-system';

import { BookInfo } from '../BookInfo';
import { BookQuestion } from '../BookQuestion';

import type { MobileBookSummaryProps } from './MobileBookSummary.types';
import styles from './MobileBookSummary.module.css';

export const MobileBookSummary = ({ book, onRegisterBookToLibrary }: MobileBookSummaryProps) => {
  const authors = book.authors?.join(', ');
  const translators = book.translators?.join(', ');
  const category = book.category?.split('>').pop()?.trim();
  const year = book.publishedDate?.match(/^\d{4}/)?.[0];
  const hasRating = book.ratingCount > 0 && Number.isFinite(book.averageRating);

  return (
    <>
      <div className={styles.summary}>
        {book.coverImageUrl && (
          <img className={styles.cover} src={book.coverImageUrl} alt="" width={103} height={150} />
        )}
        <div className={styles.metadata}>
          <h1>{book.title}</h1>
          {authors && <p>{authors} 지음</p>}
          {translators && <p>{translators} 옮김</p>}
          {book.publisher && <p>{book.publisher}</p>}
          {(category || year) && <p>{[category, year].filter(Boolean).join(', ')}</p>}
          <div className={styles.rating}>
            {hasRating ? (
              <>
                <strong>
                  <span aria-hidden="true">☆</span> {book.averageRating.toFixed(1)}
                </strong>
                평균 별점
              </>
            ) : (
              '별점 없음'
            )}
          </div>
          <Button
            variant="accent"
            className={styles.register}
            leading={book.isRegisteredInMyLibrary ? <Icon.CheckIcon /> : <Icon.PlusIcon />}
            onClick={onRegisterBookToLibrary}
          >
            {book.isRegisteredInMyLibrary ? '담았어요' : '책 담기'}
          </Button>
        </div>
      </div>
      <details className={styles.details}>
        <summary>
          책 정보 <Icon.ArrowDownIcon />
        </summary>
        <BookInfo
          title={book.title}
          publisher={book.publisher}
          category={book.category}
          publishedDate={book.publishedDate}
          isbn13={book.isbn13}
          authors={book.authors}
          translators={book.translators}
          purchaseUrl={book.purchaseUrl}
        />
        {book.myRecord?.myRating > 0 && <p>내 별점 {book.myRecord.myRating}</p>}
        {book.replyCount != null && <p>답글 {book.replyCount}</p>}
        {book.description && <p>{book.description}</p>}
        {book.bookQuestion && <BookQuestion {...book.bookQuestion} />}
      </details>
    </>
  );
};
