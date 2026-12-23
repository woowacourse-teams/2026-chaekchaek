import { useRef, useState, type SubmitEvent } from 'react';

import { Button, Dialog, Field, Rating, Textarea } from '@chaekchaek/design-system';

import { track } from '@/analytics/track';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { useFormValues } from '@/hooks/useFormValues';
import { patchReviewsReviewId } from '@/services/apis/reviewsReviewId/repository';
import { postBooksBookIdReviews } from '@/services/apis/booksBookIdReviews/repository';
import { postBooksByIsbnIsbn13Reviews } from '@/services/apis/booksByIsbnIsbn13Reviews/repository';
import { putBooksByIsbnIsbn13Rating } from '@/services/apis/booksByIsbnIsbn13Rating/repository';

import { CONTENT_LIMIT, QUOTE_LIMIT, validateReview } from './validator';
import type { ReviewFormValues } from './validator';
import styles from './WriteReviewDialog.module.css';
import type { WriteReviewDialogProps } from './WriteReviewDialog.types';

const ratingMessages: Record<number, string> = {
  0: '선택 안 함',
  0.5: '아쉬웠어요',
  1: '별로였어요',
  1.5: '조금 아쉬웠어요',
  2: '아쉬운 점이 많았어요',
  2.5: '그저 그랬어요',
  3: '괜찮았어요',
  3.5: '꽤 좋았어요',
  4: '좋았어요',
  4.5: '정말 좋았어요',
  5: '최고였어요',
};

type SubmitStatus = 'idle' | 'saving' | 'reviewFailed' | 'ratingFailed';

export const WriteReviewDialog = ({
  bookId,
  isbn,
  review,
  myRating = 0,
  onReviewWritten,
  onClose,
}: WriteReviewDialogProps) => {
  const { isAuthenticated, guest, user } = useAuthContext();
  const initialValues = {
    content: review?.content ?? '',
    quote: review?.quote ?? '',
    isSpoiler: review?.isSpoiler ?? false,
  };
  const title = review ? '감상 수정' : '감상 남기기';
  const { values, errors, onChange, onBlur, blur, isValid } = useFormValues<ReviewFormValues>({
    initialValues,
    validate: validateReview,
  });
  const [rating, setRating] = useState(myRating);
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const hasTrackedRatingSelect = useRef(false);
  const saving = status === 'saving';
  const retryRating = status === 'ratingFailed';
  const ratingChanged = isAuthenticated && rating !== myRating;
  const reviewChanged =
    values.content !== initialValues.content ||
    values.quote !== initialValues.quote ||
    values.isSpoiler !== initialValues.isSpoiler;
  const hasDraft = reviewChanged || ratingChanged;
  const canSubmit = isValid && hasDraft && !saving;
  const contentError = blur.content && errors.content.find((rule) => !rule.valid)?.message;
  const anonymous = !isAuthenticated || user?.displayAnonymous;
  const nickname = isAuthenticated
    ? user?.displayAnonymous
      ? user.anonymousNickname
      : user?.nickname
    : guest?.nickname;
  const ratingMessage = ratingMessages[Math.round(rating * 2) / 2];

  const handleChangeRating = (score: number) => {
    setRating(score);
    if (!hasTrackedRatingSelect.current) {
      track('rating_select');
      hasTrackedRatingSelect.current = true;
    }
  };

  const finish = () => {
    onReviewWritten();
    onClose();
  };

  const handleClose = () => {
    if (saving) return;
    if (retryRating) {
      finish();
      return;
    }
    if (hasDraft && !window.confirm('작성 중인 내용이 사라져요. 닫을까요?')) return;
    onClose();
  };

  const writeReview = async () => {
    const data = {
      content: values.content,
      isSpoiler: values.isSpoiler,
      ...(values.quote.trim() && { quote: values.quote }),
    };
    const context =
      !isAuthenticated && guest?.guestToken ? { guestToken: guest.guestToken } : undefined;
    if (review) {
      await patchReviewsReviewId(
        {
          reviewId: review.reviewId,
          ...data,
          quote: values.quote.trim() ? values.quote : null,
        },
        context,
      );
    } else if (bookId) {
      await postBooksBookIdReviews({ bookId, ...data }, context);
    } else {
      await postBooksByIsbnIsbn13Reviews({ isbn13: isbn, ...data }, context);
    }
  };

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    setStatus('saving');

    if (!retryRating && reviewChanged) {
      try {
        await writeReview();
      } catch {
        setStatus('reviewFailed');
        return;
      }

      const actor = isAuthenticated ? user : guest;
      if (actor) {
        track(review ? 'review_update' : 'review_submit', {
          actor_type: actor.actorType,
          actor_id: actor.actorId,
          isbn,
        });
      }
    }

    if (ratingChanged) {
      try {
        await putBooksByIsbnIsbn13Rating({ isbn13: isbn, rating });
      } catch {
        setStatus('ratingFailed');
        return;
      }
      track('rating_submit');
    }
    finish();
  };

  return (
    <Dialog
      dialogKey={review ? 'edit-review:' + review.reviewId : 'write-review'}
      size="large"
      aria-label={title}
      onClose={handleClose}
      dismissible={saving}
    >
      <Dialog.Container>
        <form onSubmit={handleSubmit} aria-busy={saving}>
          <Dialog.Header>{title}</Dialog.Header>
          <Dialog.Body>
            <fieldset className={styles.fields} disabled={saving || retryRating}>
              <Field>
                <Field.Label as="label" htmlFor="content">
                  감상 <span className={styles.required}>(필수)</span>
                </Field.Label>
                <Textarea
                  className={styles.content}
                  id="content"
                  required
                  maxLength={CONTENT_LIMIT}
                  aria-describedby="content-count content-error"
                  aria-invalid={Boolean(contentError)}
                  placeholder="이 책을 읽으며 든 생각을 남겨보세요."
                  value={values.content}
                  onChange={onChange}
                  onBlur={onBlur}
                />
                <div className={styles.details}>
                  <label className={styles.spoiler}>
                    <input
                      type="checkbox"
                      id="isSpoiler"
                      checked={values.isSpoiler}
                      onChange={onChange}
                    />
                    스포일러 포함
                  </label>
                  <span id="content-count" className={styles.count}>
                    {values.content.length.toLocaleString('ko-KR')} /{' '}
                    {CONTENT_LIMIT.toLocaleString('ko-KR')}
                  </span>
                </div>
                <span className={styles.error} id="content-error" role="alert">
                  {contentError}
                </span>
              </Field>
              <Field>
                <Field.Label as="label" htmlFor="quote">
                  인상 깊은 문구 <span className={styles.optional}>(선택)</span>
                </Field.Label>
                <Textarea
                  className={styles.quote}
                  id="quote"
                  maxLength={QUOTE_LIMIT}
                  placeholder="기억하고 싶은 문장을 옮겨 적어보세요."
                  value={values.quote}
                  onChange={onChange}
                />
              </Field>
              <p className={styles.author}>
                {review ? (
                  <>작성자 {review.author.displayName}</>
                ) : (
                  <>
                    {anonymous && <strong>익명 공개</strong>}
                    {nickname ? `‘${nickname}’(으)로 표시돼요.` : '익명으로 표시돼요.'}
                  </>
                )}
              </p>
              {isAuthenticated && (
                <Field>
                  <Field.Label>
                    별점 <span className={styles.optional}>(선택)</span>
                  </Field.Label>
                  <Rating
                    value={rating}
                    onChange={handleChangeRating}
                    description={rating ? `${rating}점, ${ratingMessage}` : ratingMessage}
                    block
                  />
                </Field>
              )}
            </fieldset>
          </Dialog.Body>
          <Dialog.Footer>
            {status === 'reviewFailed' && (
              <p className={styles.error} role="alert">
                감상을 저장하지 못했어요. 다시 시도해 주세요.
              </p>
            )}
            {retryRating && (
              <p className={styles.error} role="alert">
                {review && !reviewChanged
                  ? '별점을 저장하지 못했어요.'
                  : '감상은 저장됐지만 별점은 저장하지 못했어요.'}
              </p>
            )}
            <Button type="submit" variant="primary" size="large" block disabled={!canSubmit}>
              {saving ? '저장 중…' : retryRating ? '별점 다시 저장' : review ? '수정 완료' : title}
            </Button>
          </Dialog.Footer>
        </form>
      </Dialog.Container>
    </Dialog>
  );
};
