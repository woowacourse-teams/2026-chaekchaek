import { Link } from 'react-router-dom';
import { Icon } from '@chaekchaek/design-system';

import { track } from '@/analytics/track';
import { ROUTES } from '@/constants/routes';

import styles from './Header.module.css';

export const SearchBar = () => (
  <Link
    className={styles['frame-Header-SearchBar']}
    to={ROUTES.BOOK_SEARCH}
    onClick={() => track('navigate', { source: 'header', destination: 'search' })}
  >
    책 제목이나 작가 검색
    <Icon.SearchIcon color="secondary" />
  </Link>
);
