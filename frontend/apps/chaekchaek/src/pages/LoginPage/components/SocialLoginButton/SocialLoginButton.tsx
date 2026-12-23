import { Button } from '@chaekchaek/design-system';

import { isWebView } from '@/configs/webview';
import { ROUTES } from '@/constants/routes';
import { rememberPage } from '@/auth/returnPath';
import { getOauthLoginUrl } from '@/auth/oauth';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import { postAuthOauth2GuestContext } from '@/services/apis/authOauth2GuestContext/repository';
import { useExecute } from '@/services/core/useExecute';

import appleIcon from './assets/apple.svg';
import googleIcon from './assets/google.svg';
import kakaoIcon from './assets/kakao.svg';
import type { SocialLoginButtonProps } from './SocialLoginButton.types';
import styles from './SocialLoginButton.module.css';

const providerDetails = {
  kakao: { label: '카카오로 시작하기', icon: kakaoIcon, link: `#` },
  apple: {
    label: 'Apple로 로그인',
    icon: appleIcon,
    link: `#`,
  },
  google: {
    label: 'Google 계정으로 로그인',
    icon: googleIcon,
    link: getOauthLoginUrl('google'),
  },
} as const;

export const SocialLoginButton = ({ provider, reverse }: SocialLoginButtonProps) => {
  const { label, icon, link } = providerDetails[provider];

  const { guest } = useAuthContext();

  const { mutate: postAuthOauth2GuestContextMutate, status } = useExecute({
    executeFn: postAuthOauth2GuestContext,
    onSuccess: () => {
      window.location.href = link;
    },
  });

  if (isWebView && provider === 'google') {
    return (
      <div className={styles.external}>
        <p>Google 로그인 후에는 브라우저에서 책췍을 계속 이용해 주세요.</p>
        <Button
          as="a"
          href={ROUTES.LOGIN + '?external=1'}
          target="_blank"
          rel="noopener noreferrer"
          size="large"
          block
          className={[styles.root, styles.google, reverse && styles.reverse]
            .filter(Boolean)
            .join(' ')}
        >
          브라우저에서 계속하기
        </Button>
      </div>
    );
  }

  const handleClick = async () => {
    if (status.status === 'loading' || status.status === 'success') return;
    rememberPage();
    if (!guest) {
      window.location.href = link;
      return;
    }

    await postAuthOauth2GuestContextMutate(
      {},
      {
        guestToken: guest.guestToken,
      },
    );
  };

  const pending = status.status === 'loading' || status.status === 'success';
  return (
    <>
      <Button
        type="button"
        onClick={handleClick}
        disabled={pending}
        aria-busy={pending}
        block
        size="large"
        className={`${styles.root} ${styles[provider]} ${reverse ? styles.reverse : ''}`}
        leading={<img className={styles.icon} src={icon} alt="" />}
      >
        {pending ? '로그인 준비 중…' : label}
      </Button>
      {status.status === 'error' && (
        <p role="alert" className={styles.error}>
          비회원 기록을 연결하지 못했어요. 잠시 후 다시 시도해 주세요.
        </p>
      )}
    </>
  );
};
