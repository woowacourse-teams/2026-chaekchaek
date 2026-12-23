import { useDialogForward } from '@/hooks/useDialogForward';
import { useState, type ElementType } from 'react';

import { Link, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

import { Dialog, View } from '@chaekchaek/design-system';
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
  const [showMenu, setShowMenu] = useState(false);
  useDialogForward('book-menu', () => {
    if (book) setShowMenu(true);
  });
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
      <div className={styles.wrap} data-book={book ? '' : undefined}>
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
          <Logo as={book ? 'div' : 'h1'} />
        </div>
        {book && (
          <button
            type="button"
            className={styles.more}
            aria-label="더보기"
            aria-haspopup="dialog"
            onClick={() => setShowMenu(true)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </button>
        )}
        {book && showMenu && (
          <Dialog
            dialogKey="book-menu"
            aria-label="다른 화면으로 이동"
            onClose={() => setShowMenu(false)}
          >
            <Dialog.Container>
              <Dialog.Header>더보기</Dialog.Header>
              <Dialog.Body>
                <nav aria-label="화면 이동" className={styles.links}>
                  <Link replace to={ROUTES.INTRO}>
                    홈
                  </Link>
                  <Link replace to={ROUTES.FEED}>
                    피드
                  </Link>
                  <Link replace to={ROUTES.BOOK_SEARCH}>
                    발견
                  </Link>
                  <Link replace to={ROUTES.LIBRARIES}>
                    내 서재
                  </Link>
                </nav>
              </Dialog.Body>
            </Dialog.Container>
          </Dialog>
        )}
        <Nav />
        <div className={styles.actions}>
          <SearchBar />
          <ProfileButton />
        </div>
      </div>
    </View>
  );
};
