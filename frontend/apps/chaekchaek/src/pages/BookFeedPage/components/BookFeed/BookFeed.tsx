import { memo, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';

import {
  Button,
  Dialog,
  Divider,
  Entry,
  Icon,
  ImgBox,
  InfoMessage,
  Media,
  Note,
  Partition,
  Shell,
  Surface,
  Text,
} from '@chaekchaek/design-system';

import { AuthorAvatar } from '@/shared/AuthorAvatar';

import { track } from '@/analytics/track';

import {
  deleteReviewsReviewIdReactions,
  postReviewsReviewIdReactions,
} from '@/services/apis/reviewsReviewIdReactions/repository';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import { useExecute } from '@/services/core/useExecute';

import styles from './BookFeed.module.css';

import type { BookFeedProps } from './BookFeed.types';

export const BookFeed = memo((props: BookFeedProps) => {
  const { review, renderShelfButton, onOpen } = props;
  const mobile = !!renderShelfButton;
  const bookPath = `/books/${review.isbn13}`;
  const date = new Date(review.createdAt).toLocaleDateString('ko-KR');

  const { isAuthenticated, user, guest } = useAuthContext();

  const [isSpoilerVisible, setIsSpoilerVisible] = useState(false);

  const showSpoilerVisible = isSpoilerVisible || !review.isSpoiler;

  const handleClickShowSpoiler = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!showSpoilerVisible) {
      e.preventDefault();

      setIsSpoilerVisible(true);
      return;
    }

    handleClickBook(e);
  };

  const handleClickBook = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) onOpen?.(e.currentTarget);
    track('navigate', {
      destination: 'book_detail',
      source: 'book_feed',
    });
  };

  const handleClickAvatar = (unavailable: boolean) => {
    if (unavailable) {
      handleOpenDialog('AlertDialog');
      return;
    }

    track('navigate', {
      destination: 'members_library',
      source: 'book_feed',
    });
  };

  const [liked, setLiked] = useState(review.likedByMe);
  const likeCount = review.likeCount + Number(liked) - Number(review.likedByMe);
  const {
    mutate: toggleLike,
    status: { status: likeStatus },
  } = useExecute({
    executeFn: liked ? deleteReviewsReviewIdReactions : postReviewsReviewIdReactions,
    onSuccess: () => {
      setLiked(!liked);
      const actor = user ?? guest;
      if (actor) {
        track('review_like', {
          value: !liked,
          actor_type: actor.actorType,
          actor_id: actor.actorId,
        });
      }
    },
  });

  const [dialog, setDialog] = useState<'AlertDialog' | null>(null);
  const handleOpenDialog = (dialog: 'AlertDialog') => {
    setDialog(dialog);
  };
  const handleCloseDialog = () => {
    setDialog(null);
  };

  const renderDialog = (dialog: 'AlertDialog' | null) => {
    switch (dialog) {
      case 'AlertDialog':
        return (
          <Dialog onClose={handleCloseDialog}>
            <Dialog.Container>
              <Dialog.Body>접근이 불가능한 프로필입니다</Dialog.Body>
            </Dialog.Container>
          </Dialog>
        );

      default:
        return null;
    }
  };

  const dialogElement = renderDialog(dialog);
  const replyProps = {
    shape: 'link',
    variant: 'ghost',
    size: 'small',
    leading: <Icon.CommentIcon size="small" color="secondary" />,
  } as const;

  return (
    <>
      {!mobile && <Divider />}
      <Partition className={styles.card}>
        {!mobile && (
          <Partition.Item className={styles.book}>
            <Link id={'feed-book-' + review.reviewId} to={bookPath} onClick={handleClickBook}>
              <Media
                media={<ImgBox size="large" img={review.bookCoverImageUrl} />}
                title={review.bookTitle}
                description={review.bookAuthors.join(', ')}
              />
            </Link>
          </Partition.Item>
        )}
        <Partition.Item className={styles.content}>
          <Entry className={styles.review}>
            <Entry.Main>
              <Entry.Header>
                {mobile ? (
                  <div className={styles.header}>
                    <Link
                      id={'feed-book-' + review.reviewId}
                      to={bookPath}
                      onClick={handleClickBook}
                      className={styles.bookLink}
                    >
                      <ImgBox size="medium" img={review.bookCoverImageUrl} />
                      <div className={styles.meta}>
                        <strong>{review.bookTitle}</strong>
                        <span>{review.bookAuthors.join(', ')}</span>
                      </div>
                    </Link>
                    {renderShelfButton(review.isbn13)}
                    <div className={styles.author}>
                      <AuthorAvatar author={review.author} onActivate={handleClickAvatar} />
                      <span>{review.author.displayName}</span>
                      <time dateTime={review.createdAt}>{date}</time>
                    </div>
                  </div>
                ) : (
                  <Shell>
                    <Shell.Leading>
                      <AuthorAvatar author={review.author} onActivate={handleClickAvatar} />
                    </Shell.Leading>
                    <Shell.Content title={review.author.displayName} content={date} />
                  </Shell>
                )}
              </Entry.Header>
              <Entry.Body>
                <Link
                  id={'feed-review-' + review.reviewId}
                  to={bookPath}
                  onClick={handleClickShowSpoiler}
                  className={showSpoilerVisible ? styles.excerpt : styles.mask}
                >
                  {showSpoilerVisible ? (
                    <>
                      {review.content}
                      {review.quote && <Note>{review.quote}</Note>}
                    </>
                  ) : (
                    <Surface variant="filled">
                      <InfoMessage
                        visual={<Icon.EyeOffIcon />}
                        title="스포일러가 포함된 감상이에요"
                        content={<Text underline>감상과 인용 보기</Text>}
                      />
                    </Surface>
                  )}
                </Link>
              </Entry.Body>
              <Entry.Footer>
                <Divider />
                <Button
                  shape="link"
                  variant="ghost"
                  size="small"
                  leading={
                    liked ? (
                      <Icon.HeartOnIcon size="small" color="secondary" />
                    ) : (
                      <Icon.HeartOffIcon size="small" color="secondary" />
                    )
                  }
                  disabled={!isAuthenticated || likeStatus === 'loading'}
                  aria-pressed={liked}
                  onClick={() => void toggleLike({ reviewId: review.reviewId })}
                >
                  좋아요 {likeCount}
                </Button>
                {mobile ? (
                  <Button
                    {...replyProps}
                    as={Link}
                    to={bookPath}
                    id={'feed-replies-' + review.reviewId}
                    onClick={handleClickBook}
                  >
                    답글 {review.replyCount}
                  </Button>
                ) : (
                  <Button {...replyProps} as="span">
                    답글 {review.replyCount}
                  </Button>
                )}
                {mobile && (
                  <Link
                    className={styles.details}
                    id={'feed-detail-' + review.reviewId}
                    to={bookPath}
                    aria-label={review.bookTitle + ' 상세 보기'}
                    onClick={handleClickBook}
                  >
                    <Icon.ArrowRightIcon size="large" />
                  </Link>
                )}
              </Entry.Footer>
              {likeStatus === 'error' && (
                <div className={styles.likeError} role="alert">
                  좋아요를 반영하지 못했어요. 다시 눌러 주세요.
                </div>
              )}
            </Entry.Main>
          </Entry>
        </Partition.Item>
      </Partition>
      {dialogElement}
    </>
  );
});
