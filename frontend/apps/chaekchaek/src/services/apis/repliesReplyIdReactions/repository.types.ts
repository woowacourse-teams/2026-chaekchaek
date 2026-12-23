import type { RequestContext } from '@/services/context/requestContext';

export interface PostRepliesReplyIdReactionsCommand {
  replyId: number;
}

export type PostRepliesReplyIdReactions = (
  command: PostRepliesReplyIdReactionsCommand,
  context?: RequestContext,
) => Promise<{ likeCount: number; likedByMe: boolean }>;
export interface DeleteRepliesReplyIdReactionsParams {
  replyId: number;
}

export type DeleteRepliesReplyIdReactions = (
  params: DeleteRepliesReplyIdReactionsParams,
  context?: RequestContext,
) => Promise<undefined>;
