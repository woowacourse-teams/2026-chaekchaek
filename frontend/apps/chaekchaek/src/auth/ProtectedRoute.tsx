import type { ReactNode } from 'react';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { LoginPage } from '@/pages/LoginPage';

export const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isCheckingAuth, authFailed } = useAuthContext();

  if (isCheckingAuth) return <p role="status">로그인 상태를 확인하고 있어요.</p>;
  if (authFailed) {
    return <button onClick={() => window.location.reload()}>로그인 상태 다시 확인하기</button>;
  }
  return isAuthenticated ? children : <LoginPage />;
};
