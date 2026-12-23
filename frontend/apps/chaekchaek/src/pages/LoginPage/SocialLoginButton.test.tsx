import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { defaultNonLoggedAuthContextValue, renderProvider } from '@/test/utils/render';
import { SocialLoginButton } from './components/SocialLoginButton';

it('비회원 기록 연결 중에는 중복 로그인 요청을 막고 실패 후 재시도를 허용한다', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const connect = vi.fn(async () => {
    await pending;
    return new HttpResponse(null, { status: 503 });
  });
  server.use(http.post(ENV.APP_API_URL + '/api/v1/auth/oauth2/guest-context', connect));
  const user = userEvent.setup();
  renderProvider(<SocialLoginButton provider="google" />, {
    auth: {
      ...defaultNonLoggedAuthContextValue,
      guest: {
        guestToken: 'test',
        nickname: '게스트',
        expiresAt: '2030-01-01',
        actorId: 1,
        actorType: 'GUEST',
      },
    },
  });
  const button = screen.getByRole('button', { name: 'Google 계정으로 로그인' });
  await user.dblClick(button);
  expect(button).toBeDisabled();
  finish();
  expect(await screen.findByRole('alert')).toHaveTextContent('비회원 기록을 연결하지 못했어요');
  expect(connect).toHaveBeenCalledTimes(1);
  expect(button).toBeEnabled();
});
