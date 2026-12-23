import type { ResponseDto } from '@/services/apis/api.types';
import type { RequestHeaders } from '@/services/context/requestHeaders';

export interface PostRepliesReplyIdReactionsRequestDto {
  headers?: RequestHeaders;
  pathParams: [{ name: 'replyId'; value: number }];
}

export type PostRepliesReplyIdReactionsResponseDto = ResponseDto<{
  likeCount: number;
  likedByMe: boolean;
}>;
export interface DeleteRepliesReplyIdReactionsRequestDto {
  headers?: RequestHeaders;
  pathParams: [{ name: 'replyId'; value: number }];
}

export type DeleteRepliesReplyIdReactionsResponseDto = ResponseDto<undefined>;
