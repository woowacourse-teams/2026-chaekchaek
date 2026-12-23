import { NavLink } from 'react-router-dom';

import { ROUTES } from '@/constants/routes';
import { track } from '@/analytics/track';

import styles from './Header.module.css';

const tabs = [
  { to: ROUTES.INTRO, text: '홈', path: 'M3 11 12 3l9 8v10h-6v-7H9v7H3z' },
  { to: ROUTES.FEED, text: '피드', destination: 'feed', path: 'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5' },
  {
    to: ROUTES.BOOK_SEARCH,
    text: '발견',
    destination: 'search',
    path: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 8l-3 5-5 3 3-5z',
  },
  {
    to: ROUTES.LIBRARIES,
    text: '내 서재',
    destination: 'libraries',
    path: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  },
] as const;

export const Nav = () => (
  <nav data-main-nav="" className={styles['frame-Header-Nav']} aria-label="주요 메뉴">
    {tabs.map((tab) => (
      <NavLink
        key={tab.to}
        to={tab.to}
        data-mobile-only={tab.to === ROUTES.INTRO || tab.to === ROUTES.BOOK_SEARCH || undefined}
        className={({ isActive }) => (isActive ? styles['is-active'] : undefined)}
        onClick={() => {
          if ('destination' in tab)
            track('navigate', { source: 'header', destination: tab.destination });
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="23"
          height="23"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={tab.path} />
        </svg>
        {tab.text}
      </NavLink>
    ))}
  </nav>
);
