import { instance } from '@/services/core/http';

import type {
  PostRepliesReplyIdReactionsRequestDto,
  PostRepliesReplyIdReactionsResponseDto,
} from './dto';

export const postRepliesReplyIdReactions = async ({
  headers = {},
  pathParams: [{ value: replyId }],
}: PostRepliesReplyIdReactionsRequestDto): Promise<PostRepliesReplyIdReactionsResponseDto> => {
  const response = await instance(`/api/v1/replies/${replyId}/reactions`, {
    method: 'post',
    headers,
  });

  return response.data;
};

import type {
  DeleteRepliesReplyIdReactionsRequestDto,
  DeleteRepliesReplyIdReactionsResponseDto,
} from './dto';

export const deleteRepliesReplyIdReactions = async ({
  headers = {},
  pathParams: [{ value: replyId }],
}: DeleteRepliesReplyIdReactionsRequestDto): Promise<DeleteRepliesReplyIdReactionsResponseDto> => {
  const response = await instance(`/api/v1/replies/${replyId}/reactions`, {
    method: 'delete',
    headers,
  });

  return response.data;
};
