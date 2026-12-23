import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import { AuthProvider } from '@/contexts/AuthContext/AuthProvider';
import { defaultLoggedAuthContextValue } from '@/test/utils/render';
import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { OauthPage } from '@/pages/OauthPage/OauthPage';
import { ProtectedRoute } from './ProtectedRoute';
import { rememberPage, takeReturnPath } from './returnPath';

afterEach(() => {
  window.history.replaceState(null, '', '/');
  sessionStorage.clear();
});

it('회원 조회가 끝나면 검색 주소로 한 번만 돌아온다', async () => {
  history.replaceState(null, '', '/books?query=test&page=2#result');
  rememberPage();
  history.replaceState(null, '', '/oauth/callback');
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  server.use(http.get(ENV.APP_API_URL + '/api/v1/members/me', () => pending));
  function Location() {
    const { pathname, search, hash } = useLocation();
    return <p>{pathname + search + hash}</p>;
  }
  render(
    <MemoryRouter initialEntries={['/oauth/callback']}>
      <AuthProvider>
        <Routes>
          <Route path="/oauth/callback" element={<OauthPage />} />
          <Route path="*" element={<Location />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole('status')).toHaveTextContent('확인');
  finish(HttpResponse.json(defaultLoggedAuthContextValue.user));
  expect(await screen.findByText('/books?query=test&page=2#result')).toBeVisible();
  expect(takeReturnPath()).toBe('/intro');
});

it.each(['https://example.com/', '//example.com/', '/login', '/oauth/callback'])(
  '외부 주소와 인증 경로는 복귀 대상에서 제외한다 (%s)',
  (path) => {
    sessionStorage.setItem('chaekchaek.loginReturn', path);
    expect(takeReturnPath()).toBe('/intro');
  },
);

it('인증이 만료된 방문자가 서재를 열면 빈 화면 대신 로그인 방법을 보여준다', async () => {
  server.use(
    http.get(ENV.APP_API_URL + '/api/v1/members/me', () => new HttpResponse(null, { status: 401 })),
    http.post(
      ENV.APP_API_URL + '/api/v1/auth/reissue',
      () => new HttpResponse(null, { status: 401 }),
    ),
    http.post(ENV.APP_API_URL + '/api/v1/auth/guest-token', () =>
      HttpResponse.json({ guestToken: 'mock' }),
    ),
  );
  render(
    <MemoryRouter initialEntries={['/libraries']}>
      <AuthProvider>
        <ProtectedRoute>회원 서재</ProtectedRoute>
      </AuthProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole('status')).toBeVisible();
  expect(await screen.findByText('Google 계정으로 로그인')).toBeVisible();
  expect(screen.queryByText('회원 서재')).toBeNull();
});

it('세션 저장소가 차단되어도 로그인 시도와 기본 홈 복귀를 허용한다', () => {
  history.replaceState(null, '', '/feed');
  const blocked = () => {
    throw new DOMException('blocked', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(blocked);
  vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(blocked);
  expect(rememberPage).not.toThrow();
  expect(takeReturnPath()).toBe('/intro');
});

it('회원 조회가 실패해도 서재에서 다른 탭으로 이동할 수 있다', async () => {
  server.use(
    http.get(ENV.APP_API_URL + '/api/v1/members/me', () => new HttpResponse(null, { status: 503 })),
  );
  render(
    <MemoryRouter initialEntries={['/libraries']}>
      <AuthProvider>
        <ProtectedRoute>회원 서재</ProtectedRoute>
      </AuthProvider>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('로그인 상태');
  expect(screen.getByRole('link', { name: '발견' })).toHaveAttribute('href', '/books');
  expect(screen.getByRole('button', { name: '다시 확인하기' })).toBeEnabled();
  expect(screen.queryByText('회원 서재')).toBeNull();
});
