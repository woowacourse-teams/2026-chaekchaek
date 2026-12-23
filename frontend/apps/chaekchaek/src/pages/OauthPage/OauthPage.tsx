import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@chaekchaek/design-system';
import { takeReturnPath } from '@/auth/returnPath';
import { ENV } from '@/configs/env';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { ROUTES } from '@/constants/routes';
import { Logo } from '@/frames/Header/Logo';
import styles from './OauthPage.module.css';

export const OauthPage = () => {
  const { isAuthenticated, isCheckingAuth, authFailed, retryAuth } = useAuthContext();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) navigate(takeReturnPath(), { replace: true });
  }, [isAuthenticated, navigate]);

  const checking = isCheckingAuth || isAuthenticated;
  const isPreview = ENV.APP_OAUTH_CLIENT === 'preview';

  return (
    <main className={styles.page}>
      <Logo as="div" />
      {checking ? (
        <p role="status">로그인 상태를 확인하고 있어요.</p>
      ) : (
        <>
          <div role="alert">
            <h1>{authFailed ? '로그인 상태를 확인하지 못했어요' : '로그인이 유지되지 않았어요'}</h1>
            <p>
              {authFailed
                ? '잠시 후 다시 확인해 주세요. Google 계정을 다시 선택할 필요는 없어요.'
                : isPreview
                  ? '미리보기에서는 브라우저의 쿠키 제한으로 로그인이 유지되지 않을 수 있어요. 로그인 없이도 책과 감상을 둘러볼 수 있어요.'
                  : '다시 로그인하거나 홈에서 책과 감상을 둘러보세요.'}
            </p>
          </div>
          {authFailed ? (
            <Button variant="primary" block onClick={retryAuth}>
              다시 확인하기
            </Button>
          ) : (
            <Button as={Link} variant="primary" block to={ROUTES.LOGIN} replace>
              다시 로그인하기
            </Button>
          )}
          <Link className={styles.home} to={ROUTES.INTRO} replace>
            홈으로 돌아가기
          </Link>
        </>
      )}
    </main>
  );
};
