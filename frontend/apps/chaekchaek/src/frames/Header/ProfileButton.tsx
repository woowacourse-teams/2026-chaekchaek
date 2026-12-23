import { Link } from 'react-router-dom';

import { ROUTES } from '@/constants/routes';
import { rememberPage } from '@/auth/returnPath';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import profileIcon from './imgs/header-action.svg';
import styles from './Header.module.css';

export const ProfileButton = () => {
  const { isAuthenticated, isCheckingAuth } = useAuthContext();
  if (isCheckingAuth) return null;

  return (
    <Link
      className={styles['frame-Header-ProfileButton']}
      to={isAuthenticated ? ROUTES.LIBRARIES : ROUTES.LOGIN}
      onClick={isAuthenticated ? undefined : rememberPage}
      aria-label={isAuthenticated ? '내 책장으로 이동' : '로그인'}
    >
      <img src={profileIcon} alt="" />
    </Link>
  );
};
