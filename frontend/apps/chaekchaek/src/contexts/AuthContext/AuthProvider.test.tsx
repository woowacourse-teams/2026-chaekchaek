import { renderHook, waitFor } from '@testing-library/react';

import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

import { server } from '@/mocks/msw/server';
import { http, HttpResponse } from 'msw';

import { ENV } from '@/configs/env';

import { AuthProvider } from './AuthProvider';
import type { GuestData, UserData } from './AuthContext.types';
import { useAuthContext } from './useAuthContext';

describe('AuthProvider', () => {
  beforeEach(() => {
    localStorage.removeItem('guest');
  });

  afterEach(() => {
    localStorage.removeItem('guest');
  });

  it('사용자가 이미 로그인을 한 경우 인증된 상태로 사용자 정보를 제공한다', async () => {
    const user: UserData = {
      accountStatus: 'ACTIVE',
      nickname: '책책이',
      profileImageUrl: 'https://example.com/profile.png',
      displayAnonymous: false,
      anonymousNickname: '익명의 독서가',
      memberId: 1,
      actorId: 1,
      actorType: 'MEMBER',
    };

    server.use(
      http.get(`${ENV.APP_API_URL}/api/v1/members/me`, () => {
        return HttpResponse.json(user);
      }),
    );

    const { result } = renderHook(() => useAuthContext(), { wrapper: AuthProvider });

    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.user).toEqual(user);
      expect(result.current.guest).toBeNull();
    });
  });

  describe('회원 로그인이 되어 있지 않은 경우', () => {
    beforeEach(() => {
      server.use(
        http.get(`${ENV.APP_API_URL}/api/v1/members/me`, () => {
          return HttpResponse.json({ status: 401 }, { status: 401 });
        }),
        http.post(`${ENV.APP_API_URL}/api/v1/auth/reissue`, () => {
          return HttpResponse.json({ status: 401 }, { status: 401 });
        }),
      );
    });

    it.each(['저장소 차단', '손상된 JSON'])(
      '%s 상황에서도 게스트 조회를 이어간다',
      async (reason) => {
        const guest: GuestData = {
          guestToken: 'session-guest',
          nickname: '게스트',
          expiresAt: '2030-12-01T00:00:00Z',
          actorId: 10,
          actorType: 'GUEST',
        };
        if (reason === '저장소 차단') {
          const blocked = () => {
            throw new DOMException('blocked', 'SecurityError');
          };
          vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(blocked);
          vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(blocked);
        } else {
          localStorage.setItem('guest', '{');
        }
        server.use(
          http.post(ENV.APP_API_URL + '/api/v1/auth/guest-token', () => HttpResponse.json(guest)),
        );
        const { result } = renderHook(() => useAuthContext(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.guest).toEqual(guest));
        expect(result.current.isAuthenticated).toBe(false);
      },
    );

    const existingGuest: GuestData = {
      guestToken: 'original-guest',
      nickname: '기존 게스트',
      expiresAt: '2030-12-01T00:00:00Z',
      actorId: 1,
      actorType: 'GUEST',
    };
    const replacement = { ...existingGuest, actorId: 2, guestToken: 'new-guest' };
    const guestUrl = ENV.APP_API_URL + '/api/v1/auth/guest-token';

    it.each([
      ['네트워크 단절', () => HttpResponse.error()],
      ['서버 오류', () => HttpResponse.json({}, { status: 503 })],
      [
        '게스트 토큰과 무관한 401',
        () => HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 }),
      ],
    ] as const)('게스트 조회 중 %s 발생 시 기존 기록과 토큰을 보존한다', async (_, response) => {
      localStorage.setItem('guest', JSON.stringify(existingGuest));
      const checked = vi.fn();
      const issue = vi.fn();
      server.use(
        http.get(guestUrl, () => {
          checked();
          return response();
        }),
        http.post(guestUrl, () => {
          issue();
          return HttpResponse.json(replacement);
        }),
      );
      const { result } = renderHook(() => useAuthContext(), { wrapper: AuthProvider });
      await waitFor(() => expect(checked).toHaveBeenCalledOnce());
      expect(issue).not.toHaveBeenCalled();
      expect(result.current.guest).toEqual(existingGuest);
      expect(localStorage.getItem('guest')).toBe(JSON.stringify(existingGuest));
    });

    it.each(['INVALID_GUEST_TOKEN', 'UNUSABLE_GUEST_TOKEN'])(
      '%s 응답이면 회원 세션을 다시 요청하지 않고 새 게스트를 발급한다',
      async (code) => {
        localStorage.setItem('guest', JSON.stringify(existingGuest));
        const reissue = vi.fn();
        server.use(
          http.post(ENV.APP_API_URL + '/api/v1/auth/reissue', () => {
            reissue();
            return HttpResponse.json({}, { status: 401 });
          }),
          http.get(guestUrl, () => HttpResponse.json({ code }, { status: 401 })),
          http.post(guestUrl, () => HttpResponse.json(replacement)),
        );
        const { result } = renderHook(() => useAuthContext(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.guest).toEqual(replacement));
        expect(reissue).toHaveBeenCalledOnce();
        expect(localStorage.getItem('guest')).toBe(JSON.stringify(replacement));
      },
    );

    it('사용자가 guest 로그인을 한 경우 게스트로 인증된 상태로 게스트 정보를 제공한다', async () => {
      const guest: GuestData = {
        guestToken: 'existing-guest-token',
        nickname: '기존 게스트',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        actorId: 1,
        actorType: 'GUEST',
      };
      localStorage.setItem('guest', JSON.stringify(guest));

      const requestedGuestTokens: (string | null)[] = [];
      let issueRequestCount = 0;

      server.use(
        http.get(`${ENV.APP_API_URL}/api/v1/auth/guest-token`, ({ request }) => {
          requestedGuestTokens.push(request.headers.get('X-Guest-Token'));
          const { guestToken, ...guestInfo } = guest;
          return HttpResponse.json(guestInfo);
        }),
        http.post(`${ENV.APP_API_URL}/api/v1/auth/guest-token`, () => {
          issueRequestCount += 1;
          return HttpResponse.json(guest);
        }),
      );

      const { result } = renderHook(() => useAuthContext(), { wrapper: AuthProvider });
      const initialGuest = result.current.guest;

      expect(initialGuest).toEqual(guest);

      await waitFor(() => {
        expect(requestedGuestTokens).toEqual([guest.guestToken]);
        expect(result.current.guest).toEqual(guest);
        expect(result.current.guest).not.toBe(initialGuest);
      });

      expect(issueRequestCount).toBe(0);
      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
    });

    it('사용자가 guest 로그인을 안한 경우 게스트 로그인을 요청하고 게스트 정보를 제공한다', async () => {
      const guest: GuestData = {
        guestToken: 'new-guest-token',
        nickname: '새 게스트',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        actorId: 2,
        actorType: 'GUEST',
      };
      let issueRequestCount = 0;

      server.use(
        http.post(`${ENV.APP_API_URL}/api/v1/auth/guest-token`, () => {
          issueRequestCount += 1;
          return HttpResponse.json(guest);
        }),
      );

      expect(localStorage.getItem('guest')).toBeNull();

      const { result } = renderHook(() => useAuthContext(), { wrapper: AuthProvider });

      await waitFor(() => {
        expect(result.current.guest).toEqual(guest);
      });

      expect(issueRequestCount).toBe(1);
      expect(JSON.parse(localStorage.getItem('guest')!)).toEqual(guest);
      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
    });
  });
});
