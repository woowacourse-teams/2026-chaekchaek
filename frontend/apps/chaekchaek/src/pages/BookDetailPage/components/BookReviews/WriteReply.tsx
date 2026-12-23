import { useState, type ChangeEvent, type KeyboardEvent } from 'react';

import { Avatar, Button, Field, Shell, Surface, Textarea } from '@chaekchaek/design-system';

import { track } from '@/analytics/track';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { useExecute } from '@/services/core/useExecute';
import { patchRepliesReplyId } from '@/services/apis/repliesReplyId/repository';
import { postReviewsReviewIdReplies } from '@/services/apis/reviewsReviewIdReplies/repository';

import { useReviewActor } from './useReviewActor';
import type { WriteReplyProps } from './WriteReply.types';
import styles from './BookReview.module.css';

const REPLY_LIMIT = 200;

export const WriteReply = (props: WriteReplyProps) => {
  const { user } = useAuthContext();
  const { actor, context } = useReviewActor();
  const initialContent = props.reply?.content ?? '';
  const [content, setContent] = useState(initialContent);
  const changed = content !== initialContent;

  const { mutate, status } = useExecute({
    executeFn: async () => {
      if (props.reply) {
        const saved = await patchRepliesReplyId({ replyId: props.reply.replyId, content }, context);
        return saved.content;
      }
      await postReviewsReviewIdReplies({ reviewId: props.reviewId, content }, context);
      return content;
    },
    onSuccess: (saved) => {
      props.onSaved(saved);
      if (actor) {
        track(props.reply ? 'reply_update' : 'reply_submit', {
          actor_type: actor.actorType,
          actor_id: actor.actorId,
          isbn: props.isbn,
        });
      }
    },
  });
  const saving = status.status === 'loading';
  const canSubmit = !saving && changed && Boolean(content.trim()) && content.length <= REPLY_LIMIT;

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.nativeEvent.isComposing ||
      event.keyCode === 229
    )
      return;
    event.preventDefault();
    if (canSubmit && !event.repeat) void mutate();
  };

  const handleClose = () => {
    if (changed && !window.confirm('작성 중인 답글이 사라져요. 취소할까요?')) return;
    props.onClose();
  };

  return (
    <Surface>
      <Shell>
        <Shell.Leading>
          <Avatar img={user?.profileImageUrl || ''} size="small" />
        </Shell.Leading>
        <Shell.Content
          content={
            <Field className={styles.replyEditor}>
              <Textarea
                aria-label={props.reply ? '답글 수정' : '답글 작성'}
                value={content}
                maxLength={REPLY_LIMIT}
                disabled={saving}
                onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
                  setContent(event.target.value)
                }
                onKeyDown={handleKeyDown}
                placeholder="답글을 입력해 주세요."
                height="100px"
              />
              <div className={styles.replyActions}>
                <span>
                  {content.length} / {REPLY_LIMIT}
                </span>
                <Button type="button" variant="ghost" disabled={saving} onClick={handleClose}>
                  취소
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={!canSubmit}
                  onClick={() => mutate()}
                >
                  {saving ? '저장 중…' : props.reply ? '수정 완료' : '답글 남기기'}
                </Button>
              </div>
              {status.status === 'error' && (
                <p className={styles.error} role="alert">
                  답글을 저장하지 못했어요. 다시 시도해 주세요.
                </p>
              )}
            </Field>
          }
        />
      </Shell>
    </Surface>
  );
};
