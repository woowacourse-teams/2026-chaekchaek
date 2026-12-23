import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([
  ['production', 'sub', 'sub'],
  ['production', 'preview', 'preview'],
  ['production', 'dev', 'dev'],
  ['production', '', 'prod'],
  ['development', '', 'dev'],
  ['local', '', 'local'],
  ['test', '', 'local'],
  ['production', 'sub&client=prod', 'sub%26client%3Dprod'],
])('%s 환경에서 클라이언트 설정 "%s"로 %s 로그인을 시작한다', async (env, override, client) => {
  vi.resetModules();
  vi.stubEnv('APP_API_URL', 'https://api.chaekchaek.com');
  vi.stubEnv('APP_ENV', env);
  vi.stubEnv('APP_OAUTH_CLIENT', override);

  const { getOauthLoginUrl } = await import('./oauth');

  expect(getOauthLoginUrl('google')).toBe(
    `https://api.chaekchaek.com/api/v1/auth/oauth2/google?client=${client}`,
  );
});
