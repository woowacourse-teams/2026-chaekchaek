import type { RequestContext } from '@/services/context/requestContext';

export interface DeleteRepliesReplyIdParams {
  replyId: number;
}

export type DeleteRepliesReplyId = (
  params: DeleteRepliesReplyIdParams,
  context?: RequestContext,
) => Promise<undefined>;
export interface PatchRepliesReplyIdParams {
  replyId: number;
  content: string;
}

export type PatchRepliesReplyId = (
  params: PatchRepliesReplyIdParams,
  context?: RequestContext,
) => Promise<{
  createdAt: string;
  likedByMe: boolean;
  author: {
    mine: boolean;
    actorType: string;
    displayName: string;
    profileStatus: string;
    anonymous: boolean;
    profileImageUrl: string;
    memberId: number;
  };
  replyId: number;
  likeCount: number;
  content: string;
}>;
