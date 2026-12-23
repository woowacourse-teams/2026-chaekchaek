import { useState } from 'react';

import { Button, DropdownMenu, Icon, IconButton, Shell, Surface } from '@chaekchaek/design-system';

import { track } from '@/analytics/track';
import { AuthorAvatar } from '@/shared/AuthorAvatar';
import { useExecute } from '@/services/core/useExecute';
import { deleteRepliesReplyId } from '@/services/apis/repliesReplyId/repository';

import { WriteReply } from './WriteReply';
import { useReaction } from './useReaction';
import { useReviewActor } from './useReviewActor';
import type { BookReplyProps } from './BookReply.types';
import styles from './BookReview.module.css';

export const BookReply = ({
  isbn,
  reply,
  showSpoilerVisible,
  onShowSpoiler,
  onDeleted,
  onClickAvatar,
}: BookReplyProps) => {
  const { actor, context } = useReviewActor();
  const reaction = useReaction({ replyId: reply.replyId }, reply);
  const [isEditing, setIsEditing] = useState(false);
  const [content, setContent] = useState(reply.content);

  const handleStartEdit = () => {
    setIsEditing(true);
    if (actor)
      track('reply_update_open', { actor_type: actor.actorType, actor_id: actor.actorId, isbn });
  };

  const { mutate: deleteReply, status } = useExecute({
    executeFn: deleteRepliesReplyId,
    onSuccess: () => {
      onDeleted();
      if (actor)
        track('reply_delete', { actor_type: actor.actorType, actor_id: actor.actorId, isbn });
    },
  });
  const deleting = status.status === 'loading';

  const handleDelete = () => {
    if (deleting || !window.confirm('이 답글을 삭제할까요? 삭제하면 되돌릴 수 없어요.')) return;
    void deleteReply({ replyId: reply.replyId }, context);
  };

  if (isEditing)
    return (
      <WriteReply
        isbn={isbn}
        reply={{ replyId: reply.replyId, content }}
        onClose={() => setIsEditing(false)}
        onSaved={(saved) => {
          setContent(saved);
          setIsEditing(false);
        }}
      />
    );

  return (
    <Surface align="left">
      <Shell>
        <Shell.Leading>
          <AuthorAvatar author={reply.author} size="small" onActivate={onClickAvatar} />
        </Shell.Leading>
        <Shell.Content className={styles.author} title={reply.author.displayName} />
        <Shell.Trailing>
          {reply.author.mine && (
            <DropdownMenu
              trigger={
                <IconButton type="button" size="large" aria-label="답글 메뉴" disabled={deleting}>
                  <Icon.EllipsisIcon />
                </IconButton>
              }
              items={[
                { text: '수정', onClick: handleStartEdit },
                { text: '삭제', onClick: handleDelete },
              ]}
            />
          )}
          <Button
            className={styles.replyLike}
            aria-label={'답글 좋아요 ' + reaction.likeCount}
            aria-pressed={reaction.likedByMe}
            leading={reaction.likedByMe ? <Icon.HeartOnIcon /> : <Icon.HeartOffIcon />}
            shape="link"
            variant="ghost"
            disabled={deleting || reaction.disabled}
            onClick={() => reaction.toggle()}
          >
            {reaction.likeCount}
          </Button>
        </Shell.Trailing>
      </Shell>
      {showSpoilerVisible ? (
        <p className={styles.replyContent}>{content}</p>
      ) : (
        <Button variant="ghost" shape="link" onClick={onShowSpoiler}>
          스포일러 답글 보기
        </Button>
      )}
      {status.status === 'error' && (
        <p className={styles.error} role="alert">
          답글을 삭제하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      {reaction.failed && (
        <p className={styles.error} role="alert">
          좋아요를 변경하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
    </Surface>
  );
};
