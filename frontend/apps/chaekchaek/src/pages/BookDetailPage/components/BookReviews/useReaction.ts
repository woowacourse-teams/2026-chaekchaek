import { useState } from 'react';

import { track } from '@/analytics/track';
import {
  deleteRepliesReplyIdReactions,
  postRepliesReplyIdReactions,
} from '@/services/apis/repliesReplyIdReactions/repository';
import {
  deleteReviewsReviewIdReactions,
  postReviewsReviewIdReactions,
} from '@/services/apis/reviewsReviewIdReactions/repository';
import { useExecute } from '@/services/core/useExecute';

import { useReviewActor } from './useReviewActor';

type Reaction = { likeCount: number; likedByMe: boolean };

export const useReaction = (
  target: { reviewId: number } | { replyId: number },
  initial: Reaction,
) => {
  const { actor, canReact, context } = useReviewActor();
  const [{ likeCount, likedByMe }, setReaction] = useState<Reaction>({
    likeCount: initial.likeCount,
    likedByMe: initial.likedByMe,
  });
  const { mutate, status } = useExecute({
    executeFn: async () => {
      if ('reviewId' in target) {
        if (!likedByMe) return postReviewsReviewIdReactions(target, context);
        await deleteReviewsReviewIdReactions(target, context);
      } else {
        if (!likedByMe) return postRepliesReplyIdReactions(target, context);
        await deleteRepliesReplyIdReactions(target, context);
      }
      return { likedByMe: false, likeCount: Math.max(0, likeCount - 1) };
    },
    onSuccess: (reaction) => {
      setReaction(reaction);
      if (actor) {
        track('reviewId' in target ? 'review_like' : 'reply_like', {
          value: reaction.likedByMe,
          actor_type: actor.actorType,
          actor_id: actor.actorId,
        });
      }
    },
  });

  return {
    likedByMe,
    likeCount,
    toggle: mutate,
    disabled: !canReact || status.status === 'loading',
    failed: status.status === 'error',
  };
};
