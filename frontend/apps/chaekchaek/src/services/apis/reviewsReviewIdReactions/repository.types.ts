import type { RequestContext } from '@/services/context/requestContext';

export interface PostReviewsReviewIdReactionsCommand {
  reviewId: number;
}

export type PostReviewsReviewIdReactions = (
  command: PostReviewsReviewIdReactionsCommand,
  context?: RequestContext,
) => Promise<{ likeCount: number; likedByMe: boolean }>;
export interface DeleteReviewsReviewIdReactionsParams {
  reviewId: number;
}

export type DeleteReviewsReviewIdReactions = (
  params: DeleteReviewsReviewIdReactionsParams,
  context?: RequestContext,
) => Promise<undefined>;
