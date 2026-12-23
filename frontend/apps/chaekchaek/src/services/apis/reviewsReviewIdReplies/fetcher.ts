import { instance } from '@/services/core/http';

import type {
  GetReviewsReviewIdRepliesRequestDto,
  GetReviewsReviewIdRepliesResponseDto,
} from './dto';

export const getReviewsReviewIdReplies = async ({
  headers = {},
  pathParams: [{ value: reviewId }],
  query: { page },
}: GetReviewsReviewIdRepliesRequestDto): Promise<GetReviewsReviewIdRepliesResponseDto> => {
  const response = await instance(`/api/v1/reviews/${reviewId}/replies`, {
    method: 'get',
    headers,
    query: { page },
  });

  return response.data;
};

import type {
  PostReviewsReviewIdRepliesRequestDto,
  PostReviewsReviewIdRepliesResponseDto,
} from './dto';

export const postReviewsReviewIdReplies = async ({
  headers = {},
  pathParams: [{ value: reviewId }],
  data: { content },
}: PostReviewsReviewIdRepliesRequestDto): Promise<PostReviewsReviewIdRepliesResponseDto> => {
  const response = await instance(`/api/v1/reviews/${reviewId}/replies`, {
    method: 'post',
    headers,
    data: { content },
  });

  return response.data;
};
