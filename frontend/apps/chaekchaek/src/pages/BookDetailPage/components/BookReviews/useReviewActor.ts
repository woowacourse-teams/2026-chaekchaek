import { useMemo } from 'react';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

export const useReviewActor = () => {
  const { isAuthenticated, user, guest } = useAuthContext();
  const guestToken = isAuthenticated ? undefined : guest?.guestToken;
  const context = useMemo(() => (guestToken ? { guestToken } : undefined), [guestToken]);

  return {
    actor: isAuthenticated ? user : guest,
    canReact: isAuthenticated || Boolean(guestToken),
    context,
  };
};
