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
  if (path) sessionStorage.setItem(key, path);
}

export function takeReturnPath() {
  const path = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  return validPath(path) ?? ROUTES.INTRO;
}
