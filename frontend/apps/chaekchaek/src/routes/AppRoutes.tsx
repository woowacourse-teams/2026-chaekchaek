import { Route, Routes, useLocation, useNavigationType } from 'react-router-dom';

import { standaloneRoutes, mainAppRoutes } from './routes';
import { Suspense, useLayoutEffect, useRef } from 'react';
import { MainApp } from '@/mainApp';

function AppRoutes() {
  const { pathname, hash } = useLocation();
  const navigation = useNavigationType();
  const previousPath = useRef(pathname);

  useLayoutEffect(() => {
    const changed = previousPath.current !== pathname;
    previousPath.current = pathname;
    // 뒤로 가기와 같은 화면의 검색, 시트 전환은 기존 위치를 유지한다.
    if (changed && navigation !== 'POP' && !hash && (window.scrollY || window.scrollX)) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [pathname, hash, navigation]);

  return (
    <Suspense fallback={null}>
      <Routes>
        {standaloneRoutes.map((route) => (
          <Route path={route.path} element={route.element} />
        ))}

        <Route element={<MainApp />}>
          {mainAppRoutes.map((route) => (
            <Route path={route.path} element={route.element} />
          ))}
        </Route>
      </Routes>
    </Suspense>
  );
}

export { AppRoutes };
