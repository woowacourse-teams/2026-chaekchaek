import * as fetcher from './fetcher';
import { createRepositoryRequestHeaders } from '@/services/context/requestHeaders';
import {
  mapDeleteRepliesReplyIdModelToRequestDTO,
  mapDeleteRepliesReplyIdResponseDTOToModel,
} from './mapper';

import type { DeleteRepliesReplyId } from './repository.types';

export const deleteRepliesReplyId: DeleteRepliesReplyId = async (model, context) => {
  const { replyId } = mapDeleteRepliesReplyIdModelToRequestDTO(model);

  const responseDTO = await fetcher.deleteRepliesReplyId({
    headers: createRepositoryRequestHeaders(context),
    pathParams: [{ name: 'replyId', value: replyId }],
  });

  return mapDeleteRepliesReplyIdResponseDTOToModel(responseDTO);
};
import {
  mapPatchRepliesReplyIdModelToRequestDTO,
  mapPatchRepliesReplyIdResponseDTOToModel,
} from './mapper';

import type { PatchRepliesReplyId } from './repository.types';

export const patchRepliesReplyId: PatchRepliesReplyId = async (model, context) => {
  const { replyId, content } = mapPatchRepliesReplyIdModelToRequestDTO(model);

  const responseDTO = await fetcher.patchRepliesReplyId({
    headers: createRepositoryRequestHeaders(context),
    pathParams: [{ name: 'replyId', value: replyId }],
    data: { content },
  });

  return mapPatchRepliesReplyIdResponseDTOToModel(responseDTO);
};
