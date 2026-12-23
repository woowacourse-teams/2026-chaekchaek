import { Button } from '@chaekchaek/design-system';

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

  const { mutate: postAuthOauth2GuestContextMutate } = useExecute({
    executeFn: postAuthOauth2GuestContext,
    onSuccess: () => {
      window.location.href = link;
    },
  });

  const handleClick = async () => {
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

  return (
    <Button
      type="button"
      onClick={handleClick}
      block
      size="large"
      className={`${styles.root} ${styles[provider]} ${reverse ? styles.reverse : ''}`}
      leading={<img className={styles.icon} src={icon} alt="" />}
    >
      {label}
    </Button>
  );
};
