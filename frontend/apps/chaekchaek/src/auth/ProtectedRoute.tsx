import type { ReactNode } from 'react';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { Button } from '@chaekchaek/design-system';
import { Header, Layout, Main } from '@/frames';
import { LoginPage } from '@/pages/LoginPage';
import styles from './ProtectedRoute.module.css';

export const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isCheckingAuth, authFailed } = useAuthContext();

  if (isCheckingAuth || authFailed) {
    return (
      <Layout>
        <Header />
        <Main>
          <div className={styles.message}>
            {isCheckingAuth ? (
              <p role="status">로그인 상태를 확인하고 있어요.</p>
            ) : (
              <>
                <p role="alert">로그인 상태를 확인하지 못했어요.</p>
                <Button variant="primary" onClick={() => window.location.reload()}>
                  다시 확인하기
                </Button>
              </>
            )}
          </div>
        </Main>
      </Layout>
    );
  }
  return isAuthenticated ? children : <LoginPage />;
};
