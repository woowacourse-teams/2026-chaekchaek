import type { ResponseDto } from '@/services/apis/api.types';
import type { RequestHeaders } from '@/services/context/requestHeaders';

export interface PostReviewsReviewIdReactionsRequestDto {
  headers?: RequestHeaders;
  pathParams: [{ name: 'reviewId'; value: number }];
}

export type PostReviewsReviewIdReactionsResponseDto = ResponseDto<{
  likeCount: number;
  likedByMe: boolean;
}>;
export interface DeleteReviewsReviewIdReactionsRequestDto {
  headers?: RequestHeaders;
  pathParams: [{ name: 'reviewId'; value: number }];
}

export type DeleteReviewsReviewIdReactionsResponseDto = ResponseDto<undefined>;
