import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, useNavigate } from 'react-router-dom';
import { expect, it, vi } from 'vitest';

import { AppRoutes } from './AppRoutes';

vi.mock('./routes', () => ({
  standaloneRoutes: [{ path: '*', element: null }],
  mainAppRoutes: [],
}));

function Controls() {
  const navigate = useNavigate();
  return (
    <>
      <Link to="/libraries/12">책장 열기</Link>
      <Link to="/libraries/12?mode=edit">같은 경로</Link>
      <Link to="/books#results">검색 결과</Link>
      <button onClick={() => navigate(-1)}>뒤로</button>
    </>
  );
}

it('새 페이지는 위로 이동하고 뒤로 가기, 주소의 쿼리와 앵커 이동은 가로채지 않는다', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.stubGlobal('scrollY', 507);
  const user = userEvent.setup();
  try {
    render(
      <MemoryRouter initialEntries={['/libraries']}>
        <Controls />
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(scroll).not.toHaveBeenCalled();
    await user.click(screen.getByText('책장 열기'));
    expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
    await user.click(screen.getByText('같은 경로'));
    await user.click(screen.getByText('검색 결과'));
    await user.click(screen.getByText('뒤로'));
    expect(scroll).toHaveBeenCalledTimes(1);
  } finally {
    scroll.mockRestore();
    vi.unstubAllGlobals();
  }
});
