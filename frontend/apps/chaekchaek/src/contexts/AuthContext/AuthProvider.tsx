import { useState, useMemo, useCallback, useEffect } from 'react';

import { getMembersMe } from '@/services/apis/membersMe/repository';
import { useLoadData } from '@/services/core/useLoadData';
import { postAuthGuestToken, getAuthGuestToken } from '@/services/apis/authGuestToken/repository';
import { postAuthGuestTokenRefresh } from '@/services/apis/authGuestTokenRefresh/repository';
import { RequestAjaxError } from '@/services/core/http/requestAjaxError';

import { authContext } from './AuthContext';
import type { Props, UserData, GuestData } from './AuthContext.types';

const RENEWABLE_BEFORE_MS = 14 * 24 * 60 * 60 * 1000;

function isInvalidGuestToken(error: unknown) {
  if (!(error instanceof RequestAjaxError) || error.status !== 401) return false;
  const { data } = error;
  return (
    typeof data === 'object' &&
    data !== null &&
    'code' in data &&
    (data.code === 'INVALID_GUEST_TOKEN' || data.code === 'UNUSABLE_GUEST_TOKEN')
  );
}

const canRenew = (expiresAt: string) => {
  const remaining = new Date(expiresAt).getTime() - Date.now();

  return remaining <= RENEWABLE_BEFORE_MS;
};

function readGuest(): GuestData | null {
  try {
    const value = localStorage.getItem('guest');
    const guest = value ? JSON.parse(value) : null;
    return typeof guest?.guestToken === 'string' && guest.guestToken ? guest : null;
  } catch {
    return null;
  }
}

function persistGuest(guest: GuestData | null) {
  try {
    if (guest) localStorage.setItem('guest', JSON.stringify(guest));
    else localStorage.removeItem('guest');
  } catch {
    // 저장소가 제한된 WebView에서는 현재 화면의 상태만 유지한다.
  }
}

export const AuthProvider = ({ children }: Props) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<UserData | null>(null);

  const [guest, setGuest] = useState<GuestData | null>(readGuest);

  const updateAccount = useCallback((userData: UserData) => {
    setIsAuthenticated(true);
    setUser(userData);
  }, []);

  const getMembersMeLoadData = useCallback(async () => {
    try {
      return await getMembersMe({});
    } catch (error) {
      if (error instanceof RequestAjaxError && error.status === 401) return null;
      throw error;
    }
  }, []);
  const { status: membersMeStatus, refetch: retryAuth } = useLoadData({
    queryFn: getMembersMeLoadData,
  });

  const updateGuestAccount = useCallback((guestData: GuestData) => {
    setIsAuthenticated(false);
    setGuest(guestData);
    persistGuest(guestData);
  }, []);

  const logoutGuest = () => {
    setGuest(null);
    persistGuest(null);
  };

  useEffect(() => {
    if (membersMeStatus.status !== 'success') return;
    if (membersMeStatus.data) {
      updateAccount(membersMeStatus.data);
      logoutGuest();
      return;
    }

    let cancelled = false;
    const initializeGuest = async () => {
      if (!guest) return postAuthGuestToken({});
      const context = { guestToken: guest.guestToken };
      let latestGuest;
      try {
        latestGuest = await getAuthGuestToken({}, context);
      } catch (error) {
        if (!cancelled && isInvalidGuestToken(error)) return postAuthGuestToken({});
        return;
      }
      if (cancelled) return;
      updateGuestAccount({ ...latestGuest, ...context });
      if (canRenew(latestGuest.expiresAt)) return postAuthGuestTokenRefresh({}, context);
      return undefined;
    };

    void initializeGuest()
      .then((nextGuest) => {
        if (!cancelled && nextGuest) updateGuestAccount(nextGuest);
      })
      .catch(() => {
        // 발급 또는 갱신 실패 시 기존 기록에 접근할 수 있도록 저장된 토큰을 보존한다.
      });
    return () => {
      cancelled = true;
    };
  }, [membersMeStatus]);

  const isCheckingAuth =
    membersMeStatus.status === 'idle' ||
    membersMeStatus.status === 'loading' ||
    (!!membersMeStatus.data && !isAuthenticated);
  const authFailed = membersMeStatus.status === 'error';

  const value = useMemo(
    () => ({
      isCheckingAuth,
      authFailed,
      retryAuth,
      isAuthenticated,
      user,
      updateAccount,
      guest,
      updateGuestAccount,
    }),
    [
      isCheckingAuth,
      authFailed,
      retryAuth,
      isAuthenticated,
      user,
      updateAccount,
      guest,
      updateGuestAccount,
    ],
  );

  return <authContext.Provider value={value}>{children}</authContext.Provider>;
};
