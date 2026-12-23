import { afterEach, expect, it, vi } from 'vitest';

import { requestAjax } from './requestAjax';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('로그인 전 게스트 정보 저장에 성공하면 빈 응답을 JSON으로 파싱하지 않는다', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

  const result = await requestAjax('/api/v1/auth/oauth2/guest-context', { method: 'post' });

  expect(result.status).toBe(204);
  expect(error).not.toHaveBeenCalled();
});

it('본문이 있는 회원 조회 응답은 JSON으로 변환한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"id":1}')));

  const result = await requestAjax('/api/v1/members/me');

  expect(result.data).toEqual({ id: 1 });
});
