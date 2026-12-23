import type { ResponseDto } from '@/services/apis/api.types';
import type { RequestHeaders } from '@/services/context/requestHeaders';

export interface GetReviewsReviewIdRepliesRequestDto {
  headers?: RequestHeaders;
  pathParams: [{ name: 'reviewId'; value: number }];
  query: { page: number };
}

export type GetReviewsReviewIdRepliesResponseDto = ResponseDto<{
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
export interface PostReviewsReviewIdRepliesRequestDto {
  headers?: RequestHeaders;
  pathParams: [{ name: 'reviewId'; value: number }];
  data: { content: string };
}

export type PostReviewsReviewIdRepliesResponseDto = ResponseDto<undefined>;
