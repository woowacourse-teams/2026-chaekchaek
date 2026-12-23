import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { renderProvider } from '@/test/utils/render';
import { Header } from '@/frames/Header';
import { detectWebView } from './webview';

afterEach(() => {
  sessionStorage.clear();
});

it('일반 모바일 브라우저와 호스트가 표시된 웹뷰를 구분한다', () => {
  expect(detectWebView('iPhone AppleWebKit Safari', '')).toBe(false);
  expect(detectWebView('Android Chrome Mobile Safari', '')).toBe(false);
  expect(detectWebView('iPhone AppleWebKit ChaekchaekWebView/1', '')).toBe(true);
  expect(detectWebView('Linux; Android 14; wv) Chrome', '')).toBe(true);
});

it('웹뷰 쿼리로 들어오면 같은 탭에서 새로고침해도 유지한다', () => {
  expect(detectWebView('Safari', '?webview=1')).toBe(true);
  expect(detectWebView('Safari', '')).toBe(true);
});

it('스토리지 사용이 차단돼도 최초 진입이 가능하다', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error('unavailable');
  });
  expect(detectWebView('Safari', '?webview=1')).toBe(true);
});

it.each([
  { initialEntries: ['/books/123'], expected: '발견 목록' },
  { initialEntries: ['/feed', '/books/123'], expected: '피드 목록' },
])('책 상세에서 이전 화면으로 이동한다 $expected', async ({ initialEntries, expected }) => {
  const user = userEvent.setup();
  renderProvider(
    <Routes>
      <Route path="/books/:isbn" element={<Header />} />
      <Route path="/books" element={<p>발견 목록</p>} />
      <Route path="/feed" element={<p>피드 목록</p>} />
    </Routes>,
    { initialEntries },
  );
  await user.click(screen.getByRole('button', { name: '이전 화면' }));
  expect(screen.getByText(expected)).toBeVisible();
});
