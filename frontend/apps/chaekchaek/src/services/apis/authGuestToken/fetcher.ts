import { requestAjax } from '@/services/core/http';

import type { GetAuthGuestTokenRequestDto, GetAuthGuestTokenResponseDto } from './dto';

export const getAuthGuestToken = async ({
  headers: { 'X-Guest-Token': guestToken },
}: GetAuthGuestTokenRequestDto): Promise<GetAuthGuestTokenResponseDto> => {
  // 게스트 토큰 오류는 회원 세션 재발급으로 복구되지 않는다.
  const response = await requestAjax('/api/v1/auth/guest-token', {
    method: 'get',
    headers: {
      'X-Guest-Token': guestToken,
    },
  });

  return response.data;
};

import type { PostAuthGuestTokenRequestDto, PostAuthGuestTokenResponseDto } from './dto';

export const postAuthGuestToken =
  async ({}: PostAuthGuestTokenRequestDto): Promise<PostAuthGuestTokenResponseDto> => {
    const response = await requestAjax('/api/v1/auth/guest-token', {
      method: 'post',
    });

    return response.data;
  };
