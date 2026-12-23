import { createContext } from 'react';

import type { GuestData, UserData } from './AuthContext.types';

export type ContextValue = {
  isCheckingAuth?: boolean;
  authFailed?: boolean;
  retryAuth?: () => void;
  isAuthenticated: boolean;
  user: UserData | null;
  updateAccount: (user: UserData) => void;
  guest: GuestData | null;
  updateGuestAccount: (guest: GuestData) => void;
};

export const authContext = createContext<ContextValue | undefined>(undefined);
