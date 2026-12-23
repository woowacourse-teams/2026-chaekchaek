import { ENV } from '@/configs/env';

type OauthProvider = 'google';

// local: 프론트 로컬 개발 환경
// dev: 프론트 개발 서버
// prod: 프론트 운영 서버
const clientEnvs = {
  local: 'local',
  development: 'dev',
  production: 'prod',
  test: 'local',
} as const satisfies Record<typeof ENV.APP_ENV, string>;

export const getOauthLoginUrl = (provider: OauthProvider) => {
  const client = ENV.APP_OAUTH_CLIENT || clientEnvs[ENV.APP_ENV];

  return `${ENV.APP_API_URL}/api/v1/auth/oauth2/${provider}?client=${encodeURIComponent(client)}`;
};
