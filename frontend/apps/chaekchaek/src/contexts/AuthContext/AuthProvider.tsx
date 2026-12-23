import { useState, useMemo, useCallback, useEffect } from 'react';

import { getMembersMe } from '@/services/apis/membersMe/repository';
import { useLoadData } from '@/services/core/useLoadData';
import { postAuthGuestToken, getAuthGuestToken } from '@/services/apis/authGuestToken/repository';
import { postAuthGuestTokenRefresh } from '@/services/apis/authGuestTokenRefresh/repository';
import { useExecute } from '@/services/core/useExecute';
import { RequestAjaxError } from '@/services/core/http/requestAjaxError';

import { authContext } from './AuthContext';
import type { Props, UserData, GuestData } from './AuthContext.types';

const RENEWABLE_BEFORE_MS = 14 * 24 * 60 * 60 * 1000;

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
  const { status: membersMeStatus } = useLoadData({
    queryFn: getMembersMeLoadData,
  });

  const updateGuestAccount = useCallback((guestData: GuestData) => {
    setIsAuthenticated(false);
    setGuest(guestData);
    persistGuest(guestData);
  }, []);

  const { mutate: postAuthGuestTokenMutate } = useExecute({
    executeFn: postAuthGuestToken,
    onSuccess: updateGuestAccount,
  });

  const { mutate: postAuthGuestTokenRefreshMutate } = useExecute({
    executeFn: postAuthGuestTokenRefresh,
    onSuccess: updateGuestAccount,
  });

  const logoutGuest = () => {
    setGuest(null);
    persistGuest(null);
  };

  useEffect(() => {
    const initializeAuth = async () => {
      if (membersMeStatus.data) {
        updateAccount(membersMeStatus.data);
        logoutGuest();
        return;
      }

      if (membersMeStatus.status === 'success' && !membersMeStatus.data) {
        if (guest === null) {
          return postAuthGuestTokenMutate({});
        }

        try {
          const latestGuest = await getAuthGuestToken({}, { guestToken: guest.guestToken });

          const newGuestData = { ...latestGuest, guestToken: guest.guestToken };

          updateGuestAccount(newGuestData);

          if (canRenew(latestGuest.expiresAt)) {
            postAuthGuestTokenRefreshMutate({}, { guestToken: guest.guestToken });
          }
        } catch {
          postAuthGuestTokenMutate({});
        }
      }
    };

    initializeAuth();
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
      isAuthenticated,
      user,
      updateAccount,
      guest,
      updateGuestAccount,
    }),
    [isCheckingAuth, authFailed, isAuthenticated, user, updateAccount, guest, updateGuestAccount],
  );

  return <authContext.Provider value={value}>{children}</authContext.Provider>;
};
