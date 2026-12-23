import type { ElementType } from 'react';

import { useLocation, useMatch, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

import { View } from '@chaekchaek/design-system';
import { createClassName } from '@chaekchaek/design-system';

import styles from './Header.module.css';

import { Logo } from './Logo';
import { Nav } from './Nav';
import { ProfileButton } from './ProfileButton';
import { SearchBar } from './SearchBar';

import type { Props } from './';

const classnameDefault = 'frame-Header';

export const Header = <T extends ElementType>(props: Props<T>) => {
  const { as = 'header', className, reverse = false, ...restProps } = props;

  const book = useMatch(ROUTES.BOOK_DETAIL + '/:isbn');
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = () => {
    if (location.key === 'default') navigate(ROUTES.BOOK_SEARCH, { replace: true });
    else navigate(-1);
  };

  const modifiers = {
    reverse: reverse && styles[`is-reverse`],
  };

  const classname = createClassName({
    styles,
    baseName: classnameDefault,
    modifiers,
    className,
  });

  return (
    <View as={as} className={classname} {...restProps}>
      <div className={styles.wrap}>
        <div className={styles.brand}>
          {book && (
            <button type="button" className={styles.back} aria-label="이전 화면" onClick={goBack}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none">
                <path
                  d="m15 5-7 7 7 7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
          <Logo />
        </div>
        <Nav />
        <div className={styles.actions}>
          <SearchBar />
          <ProfileButton />
        </div>
      </div>
    </View>
  );
};
