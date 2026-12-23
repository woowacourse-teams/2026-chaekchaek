import * as fetcher from './fetcher';
import { createRepositoryRequestHeaders } from '@/services/context/requestHeaders';
import {
  mapPostRepliesReplyIdReactionsModelToRequestDTO,
  mapPostRepliesReplyIdReactionsResponseDTOToModel,
} from './mapper';

import type { PostRepliesReplyIdReactions } from './repository.types';

export const postRepliesReplyIdReactions: PostRepliesReplyIdReactions = async (model, context) => {
  const { replyId } = mapPostRepliesReplyIdReactionsModelToRequestDTO(model);

  const responseDTO = await fetcher.postRepliesReplyIdReactions({
    headers: createRepositoryRequestHeaders(context),
    pathParams: [{ name: 'replyId', value: replyId }],
  });

  return mapPostRepliesReplyIdReactionsResponseDTOToModel(responseDTO);
};
import {
  mapDeleteRepliesReplyIdReactionsModelToRequestDTO,
  mapDeleteRepliesReplyIdReactionsResponseDTOToModel,
} from './mapper';

import type { DeleteRepliesReplyIdReactions } from './repository.types';

export const deleteRepliesReplyIdReactions: DeleteRepliesReplyIdReactions = async (
  model,
  context,
) => {
  const { replyId } = mapDeleteRepliesReplyIdReactionsModelToRequestDTO(model);

  const responseDTO = await fetcher.deleteRepliesReplyIdReactions({
    headers: createRepositoryRequestHeaders(context),
    pathParams: [{ name: 'replyId', value: replyId }],
  });

  return mapDeleteRepliesReplyIdReactionsResponseDTOToModel(responseDTO);
};
