import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { takeReturnPath } from '@/auth/returnPath';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { ROUTES } from '@/constants/routes';

export const OauthPage = () => {
  const { isAuthenticated, isCheckingAuth } = useAuthContext();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) navigate(takeReturnPath(), { replace: true });
  }, [isAuthenticated, navigate]);

  if (isCheckingAuth || isAuthenticated) return <p role="status">로그인 상태를 확인하고 있어요.</p>;

  return (
    <main>
      <p role="alert">로그인을 완료하지 못했어요.</p>
      <Link to={ROUTES.LOGIN} replace>
        다시 로그인하기
      </Link>
    </main>
  );
};
