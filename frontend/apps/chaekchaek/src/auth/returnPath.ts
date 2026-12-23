import { ROUTES } from '@/constants/routes';

const key = 'chaekchaek.loginReturn';

function validPath(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\'))
    return null;
  const url = new URL(value, location.origin);
  if (
    url.origin !== location.origin ||
    !/^\/(intro|feed|books|libraries|library|members)(\/|$)/.test(url.pathname)
  ) {
    return null;
  }
  return url.pathname + url.search + url.hash;
}

export function rememberPage() {
  const path = validPath(location.pathname + location.search + location.hash);
  try {
    if (path) sessionStorage.setItem(key, path);
  } catch {
    // 복귀 주소를 저장하지 못해도 로그인은 계속한다.
  }
}

export function takeReturnPath() {
  try {
    const path = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return validPath(path) ?? ROUTES.INTRO;
  } catch {
    return ROUTES.INTRO;
  }
}
