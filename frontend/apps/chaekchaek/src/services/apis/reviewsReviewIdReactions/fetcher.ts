import { instance } from '@/services/core/http';

import type {
  PostReviewsReviewIdReactionsRequestDto,
  PostReviewsReviewIdReactionsResponseDto,
} from './dto';

export const postReviewsReviewIdReactions = async ({
  headers = {},
  pathParams: [{ value: reviewId }],
}: PostReviewsReviewIdReactionsRequestDto): Promise<PostReviewsReviewIdReactionsResponseDto> => {
  const response = await instance(`/api/v1/reviews/${reviewId}/reactions`, {
    method: 'post',
    headers,
  });

  return response.data;
};

import type {
  DeleteReviewsReviewIdReactionsRequestDto,
  DeleteReviewsReviewIdReactionsResponseDto,
} from './dto';

export const deleteReviewsReviewIdReactions = async ({
  headers = {},
  pathParams: [{ value: reviewId }],
}: DeleteReviewsReviewIdReactionsRequestDto): Promise<DeleteReviewsReviewIdReactionsResponseDto> => {
  const response = await instance(`/api/v1/reviews/${reviewId}/reactions`, {
    method: 'delete',
    headers,
  });

  return response.data;
};
