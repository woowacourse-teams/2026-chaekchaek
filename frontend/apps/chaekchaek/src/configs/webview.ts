// 호스트가 모든 요청에 UA 표식을 붙이는 방식을 우선한다.
// 최초 진입 URL에만 표식을 넣을 수 있는 앱은 탭 단위로 유지한다.
const storageKey = 'chaekchaek.embedded';

export function detectWebView(userAgent: string, search: string) {
  if (/\bChaekchaekWebView\/1\b|\bAndroid\b.*\bwv\b/i.test(userAgent)) return true;

  const embedded = new URLSearchParams(search).get('webview') === '1';
  try {
    if (embedded) sessionStorage.setItem(storageKey, '1');
    return embedded || sessionStorage.getItem(storageKey) === '1';
  } catch {
    return embedded;
  }
}

export const isWebView = detectWebView(navigator.userAgent, window.location.search);
