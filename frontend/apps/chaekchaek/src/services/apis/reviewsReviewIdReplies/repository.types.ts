import type { RequestContext } from '@/services/context/requestContext';

export interface GetReviewsReviewIdRepliesParams {
  reviewId: number;
  page: number;
}

export type GetReviewsReviewIdReplies = (
  params: GetReviewsReviewIdRepliesParams,
  context?: RequestContext,
) => Promise<{
  nextPage: number | null;
  totalCount: number;
  items: {
    createdAt: string;
    likedByMe: boolean;
    author: {
      mine: boolean;
      displayName: string;
      anonymous: boolean;
      profileImageUrl: string;
      actorType: 'MEMBER' | 'GUEST';
      profileStatus: 'AVAILABLE' | 'UNAVAILABLE' | 'WITHDRAWN';
      memberId: number | null;
    };
    replyId: number;
    likeCount: number;
    content: string;
  }[];
}>;
export interface PostReviewsReviewIdRepliesCommand {
  reviewId: number;
  content: string;
}

export type PostReviewsReviewIdReplies = (
  command: PostReviewsReviewIdRepliesCommand,
  context?: RequestContext,
) => Promise<undefined>;
