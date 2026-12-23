import { useCallback, useState } from 'react';

import { useDialogForward } from '@/hooks/useDialogForward';

import {
  Button,
  Dialog,
  DropdownMenu,
  Entry,
  Icon,
  IconButton,
  Note,
  Shell,
} from '@chaekchaek/design-system';

import { AuthorAvatar } from '@/shared/AuthorAvatar';

import { track } from '@/analytics/track';

import { getReviewsReviewIdReplies } from '@/services/apis/reviewsReviewIdReplies/repository';
import { useInfiniteLoadData } from '@/services/core/useInfiniteLoadData';

import { deleteReviewsReviewId } from '@/services/apis/reviewsReviewId/repository';
import { useExecute } from '@/services/core/useExecute';

import { useReaction } from './useReaction';
import { useReviewActor } from './useReviewActor';

import type { BookReviewProps } from './BookReview.types';
import { WriteReply } from './WriteReply';

import { UpdateReviewDialog } from '../../dialog/UpdateReviewDialog';

import styles from './BookReview.module.css';
import { BookReply } from './BookReply';

export const BookReview = ({
  isbn,
  myRating,
  review,
  onReviewsRefresh,
  onReplyCountChange,
}: BookReviewProps) => {
  const { actor, context } = useReviewActor();
  const reaction = useReaction({ reviewId: review.reviewId }, review);
  const [replyCount, setReplyCount] = useState(review.replyCount);
  const getReplies = useCallback(
    async ({ pageParam }: { pageParam: number }) => {
      if (!replyCount) return;
      return getReviewsReviewIdReplies({ reviewId: review.reviewId, page: pageParam }, context);
    },
    [review.reviewId, replyCount, context],
  );

  const {
    status: { data: replies, status: repliesStatus },
    refetch: refetchReplies,
    fetchNextPage,
  } = useInfiniteLoadData({
    queryFn: getReplies,
    initialPageParam: 1,
    getNextPageParam: (page) => page?.nextPage ?? 0,
  });
  const repliesData = replies?.pages.flatMap((page) => page?.items ?? []) ?? [];
  const nextPage = replies?.pages[replies.pages.length - 1]?.nextPage;
  const handleReplyCountChange = (delta: number) => {
    setReplyCount((count) => count + delta);
    onReplyCountChange(delta);
  };

  const { mutate: deleteReview, status: deletion } = useExecute({
    executeFn: deleteReviewsReviewId,
    onSuccess: () => {
      onReviewsRefresh();
      if (actor)
        track('review_delete', { actor_type: actor.actorType, actor_id: actor.actorId, isbn });
    },
  });
  const deleting = deletion.status === 'loading';
  const handleDelete = () => {
    if (deleting || !window.confirm('이 감상을 삭제할까요? 삭제하면 되돌릴 수 없어요.')) return;
    void deleteReview({ reviewId: review.reviewId }, context);
  };

  const [replyEditor, setReplyEditor] = useState<'open' | 'collapsed' | null>(null);
  const openWriteReply = replyEditor === 'open';
  const handleClickToggleWriteReply = () => {
    setReplyEditor(openWriteReply ? 'collapsed' : 'open');
    if (!openWriteReply && actor) {
      track('reply_write_open', { actor_type: actor.actorType, actor_id: actor.actorId, isbn });
    }
  };

  const handleClickAvatar = (unavailable: boolean) => {
    if (unavailable) {
      handleOpenDialog('AlertDialog');
      return;
    }
    track('navigate', {
      destination: 'members_library',
      source: 'book_reviews',
    });
  };

  const [dialog, setDialog] = useState<'UpdateReviewDialog' | 'AlertDialog' | null>(null);
  useDialogForward('edit-review', (selected) => {
    if (review.author.mine && selected === String(review.reviewId)) setDialog('UpdateReviewDialog');
  });
  const handleOpenDialog = (dialog: 'UpdateReviewDialog' | 'AlertDialog') => {
    setDialog(dialog);
    if (actor && dialog === 'UpdateReviewDialog') {
      track('review_update_open', { actor_type: actor.actorType, actor_id: actor.actorId, isbn });
    }
  };
  const handleCloseDialog = () => {
    setDialog(null);
  };

  const renderDialog = (dialog: 'UpdateReviewDialog' | 'AlertDialog' | null) => {
    switch (dialog) {
      case 'UpdateReviewDialog':
        return (
          <UpdateReviewDialog
            isbn={isbn}
            myRating={myRating}
            review={review}
            onReviewUpdated={onReviewsRefresh}
            onClose={handleCloseDialog}
          />
        );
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

  const [isSpoilerVisible, setIsSpoilerVisible] = useState(false);
  const handleClickShowSpoiler = () => {
    if (!review.isSpoiler) return;

    setIsSpoilerVisible(true);
  };

  const showSpoilerVisible = isSpoilerVisible || !review.isSpoiler;

  return (
    <Entry line="bottom">
      <Entry.Main>
        <Entry.Header>
          <Shell>
            <Shell.Leading>
              <AuthorAvatar author={review.author} onActivate={handleClickAvatar} />
            </Shell.Leading>
            <Shell.Content
              className={styles.author}
              title={review.author.displayName}
              content={new Date(review.createdAt).toLocaleDateString('ko-KR')}
            />
            {review.author.mine && (
              <Shell.Trailing>
                <DropdownMenu
                  trigger={
                    <IconButton
                      type="button"
                      size="large"
                      aria-label="감상 메뉴"
                      disabled={deleting}
                    >
                      <Icon.EllipsisIcon />
                    </IconButton>
                  }
                  items={[
                    {
                      text: '수정',
                      onClick: () => {
                        handleOpenDialog('UpdateReviewDialog');
                      },
                    },
                    {
                      text: '삭제',
                      onClick: handleDelete,
                    },
                  ]}
                />
              </Shell.Trailing>
            )}
          </Shell>
        </Entry.Header>
        <Entry.Body>
          {showSpoilerVisible ? (
            <>
              {review.content}
              {review.quote && <Note>{review.quote}</Note>}
            </>
          ) : (
            <button type="button" className={styles.clickable} onClick={handleClickShowSpoiler}>
              <Icon.EyeOffIcon />
              <span>스포일러가 포함된 감상이에요</span>
              <span>감상과 인용 보기</span>
            </button>
          )}
        </Entry.Body>
        <Entry.Footer>
          <Button
            shape="link"
            variant="ghost"
            leading={
              reaction.likedByMe ? (
                <Icon.HeartOnIcon color="secondary" />
              ) : (
                <Icon.HeartOffIcon color="secondary" />
              )
            }
            aria-label={'감상 좋아요 ' + reaction.likeCount}
            aria-pressed={reaction.likedByMe}
            disabled={deleting || reaction.disabled}
            onClick={() => reaction.toggle()}
          >
            좋아요 {reaction.likeCount}
          </Button>
          <Button
            shape="link"
            variant="ghost"
            leading={<Icon.CommentIcon color="secondary" />}
            aria-expanded={openWriteReply}
            onClick={handleClickToggleWriteReply}
          >
            답글 {replyCount}
          </Button>
        </Entry.Footer>
        {deletion.status === 'error' && (
          <p className={styles.error} role="alert">
            감상을 삭제하지 못했어요. 다시 시도해 주세요.
          </p>
        )}
        {reaction.failed && (
          <p className={styles.error} role="alert">
            좋아요를 변경하지 못했어요. 다시 시도해 주세요.
          </p>
        )}
      </Entry.Main>
      {(replyCount > 0 || replyEditor) && (
        <Entry.Extension>
          {replyEditor && (
            <div hidden={!openWriteReply}>
              <WriteReply
                isbn={isbn}
                reviewId={review.reviewId}
                onSaved={() => {
                  setReplyEditor(null);
                  handleReplyCountChange(1);
                }}
                onClose={() => setReplyEditor(null)}
              />
            </div>
          )}
          {repliesData.map((reply) => (
            <BookReply
              key={reply.replyId}
              isbn={isbn}
              reply={reply}
              showSpoilerVisible={showSpoilerVisible}
              onShowSpoiler={handleClickShowSpoiler}
              onDeleted={() => handleReplyCountChange(-1)}
              onClickAvatar={handleClickAvatar}
            />
          ))}
          {repliesStatus === 'error' ? (
            <div className={styles.error} role="alert">
              답글을 불러오지 못했어요.
              <Button variant="secondary" onClick={replies ? fetchNextPage : refetchReplies}>
                다시 시도
              </Button>
            </div>
          ) : nextPage ? (
            <Button variant="ghost" disabled={repliesStatus === 'loading'} onClick={fetchNextPage}>
              답글 더 보기
            </Button>
          ) : null}
        </Entry.Extension>
      )}
      {dialogElement}
    </Entry>
  );
};
