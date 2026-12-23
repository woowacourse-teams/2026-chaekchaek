import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { ROUTES } from '@/constants/routes';

type Props = {
  children: ReactNode;
};

const GuestRoute = ({ children }: Props) => {
  const navigate = useNavigate();

  const { isAuthenticated, isCheckingAuth } = useAuthContext();

  useEffect(() => {
    if (isAuthenticated) {
      navigate(ROUTES.INTRO, {
        replace: true,
      });
    }
  }, [navigate, isAuthenticated]);

  if (isCheckingAuth) return <p role="status">로그인 상태를 확인하고 있어요.</p>;
  if (isAuthenticated) return null;

  return children;
};

export { GuestRoute };
