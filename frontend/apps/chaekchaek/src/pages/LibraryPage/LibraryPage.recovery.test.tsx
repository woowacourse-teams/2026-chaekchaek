import type { ReactNode } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { defaultLoggedAuthContextValue, renderProvider } from '@/test/utils/render';
import { LibrariesPage } from '@/pages/LibrariesPage';
import { librariesAfterCreateResponse } from '@/pages/LibrariesPage/LibrariesPage.fixtures';

import { LibraryPage } from './LibraryPage';
import { libraryResponse, searchedBook, libraryAfterAddResponse } from './LibraryPage.fixtures';

const api = ENV.APP_API_URL + '/api';

// jsdom에서는 드래그 좌표를 계산할 수 없어 드롭 결과만 전달한다.
vi.mock('@dnd-kit/react/sortable', () => ({
  isSortable: () => true,
  useSortable: () => ({}),
}));
vi.mock('@dnd-kit/react', () => ({
  DragDropProvider: ({
    children,
    onDragEnd,
  }: {
    children: ReactNode;
    onDragEnd: (event: unknown) => void;
  }) => {
    const move = (canceled: boolean) =>
      onDragEnd({
        canceled,
        operation: { source: { initialIndex: 0, index: 1 } },
      });
    return (
      <>
        <button onClick={() => move(false)}>순서 교환</button>
        <button onClick={() => move(true)}>이동 취소</button>
        {children}
      </>
    );
  },
}));

const renderLibrary = () =>
  renderProvider(
    <Routes>
      <Route path="/libraries/:libraryId" element={<LibraryPage />} />
    </Routes>,
    { auth: defaultLoggedAuthContextValue, initialEntries: ['/libraries/1'] },
  );

it('일부만 담겼을 때 저장 중에는 중복 요청을 막고 실패한 책만 다시 담는다', async () => {
  const user = userEvent.setup();
  const other = { ...searchedBook, bookId: 45, isbn13: '9780000000001', title: '달' };
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const writes: string[] = [];
  const added: (typeof searchedBook)[] = [];
  const target = () => ({
    ...libraryResponse,
    maxSize: 30,
    items: added,
    totalCount: added.length,
  });
  server.use(
    http.get(api + '/v2/libraries/1', () => HttpResponse.json(target())),
    http.get(api + '/v2/libraries', () =>
      HttpResponse.json({
        memberId: 3,
        libraries: [target(), { ...libraryResponse, libraryId: 2, items: [searchedBook, other] }],
      }),
    ),
    http.post(api + '/v1/libraries/1', async ({ request }) => {
      const { isbn13 } = (await request.json()) as { isbn13: string };
      writes.push(isbn13);
      if (isbn13 === other.isbn13 && writes.filter((id) => id === isbn13).length === 1) {
        return new HttpResponse(null, { status: 500 });
      }
      await pending;
      added.push(isbn13 === other.isbn13 ? other : searchedBook);
      return new HttpResponse(null, { status: 201 });
    }),
  );
  renderLibrary();
  await screen.findByText(libraryResponse.name);
  await user.click(screen.getByRole('button', { name: '책 담기' }));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(await dialog.findByText(searchedBook.title));
  expect(dialog.getByRole('checkbox', { name: searchedBook.title })).toBeChecked();
  await user.click(dialog.getByRole('checkbox', { name: other.title }));
  const save = dialog.getByRole('button', { name: '담기' });
  await user.dblClick(save);
  expect(save).toBeDisabled();
  await user.click(dialog.getByText('책 검색'));
  expect(dialog.getByText(other.title)).toBeVisible();
  finish();
  expect(await dialog.findByRole('alert')).toHaveTextContent('담지 못한 책');
  expect(writes).toEqual([searchedBook.isbn13, other.isbn13]);
  await waitFor(() => expect(save).toBeEnabled());
  expect(dialog.getByRole('checkbox', { name: searchedBook.title })).toBeDisabled();
  expect(dialog.getByRole('checkbox', { name: other.title })).toBeChecked();
  await user.click(save);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(writes).toEqual([searchedBook.isbn13, other.isbn13, other.isbn13]);
  expect(await screen.findByText(other.title)).toBeVisible();
});

it('서재에서 연속으로 옮긴 책장 순서는 화면의 현재 순서를 기준으로 저장한다', async () => {
  const user = userEvent.setup();
  const writes = vi.fn();
  server.use(
    http.get(api + '/v2/libraries', () => HttpResponse.json(librariesAfterCreateResponse)),
    http.patch(api + '/v1/libraries/order', async ({ request }) => {
      writes(await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderProvider(<LibrariesPage />, { auth: defaultLoggedAuthContextValue });
  await screen.findByRole('link', { name: '올해 읽을 책' });
  const move = screen.getAllByText('순서 교환')[0]!;
  await user.click(move);
  await waitFor(() => expect(writes).toHaveBeenCalledWith({ libraryIds: [2, 1, 3] }));
  await user.click(move);
  await waitFor(() => expect(writes).toHaveBeenLastCalledWith({ libraryIds: [1, 2, 3] }));
});

it('상세에서 이동 취소는 전송하지 않고 저장한 순서로 다시 옮기며 충돌하면 재조회한다', async () => {
  const user = userEvent.setup();
  const writes = vi.fn();
  const reads = vi.fn();
  server.use(
    http.get(api + '/v2/libraries/1', () => {
      reads();
      return HttpResponse.json(libraryAfterAddResponse);
    }),
    http.patch(api + '/v1/libraries/1/books/order', async ({ request }) => {
      writes(await request.json());
      if (writes.mock.calls.length === 2)
        return HttpResponse.json({ code: 'ORDER_CONFLICT' }, { status: 409 });
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderLibrary();
  await screen.findByText(libraryResponse.name);
  await user.click(screen.getAllByText('이동 취소')[0]!);
  expect(writes).not.toHaveBeenCalled();
  await user.click(screen.getAllByText('순서 교환')[0]!);
  await waitFor(() => expect(writes).toHaveBeenCalledWith({ bookIds: [43, 42, 44] }));
  await user.click(screen.getAllByText('순서 교환')[1]!);
  expect(await screen.findByRole('alert')).toHaveTextContent('순서');
  expect(writes).toHaveBeenLastCalledWith({ bookIds: [42, 43, 44] });
  await waitFor(() => expect(reads).toHaveBeenCalledTimes(2));
  expect(await screen.findByText(libraryResponse.name)).toBeVisible();
});

it('책장 조회 실패를 빈 목록으로 표시하지 않고 다시 불러올 수 있다', async () => {
  const user = userEvent.setup();
  let fail = true;
  server.use(
    http.get(api + '/v2/libraries/1', () => {
      if (fail) return new HttpResponse(null, { status: 503 });
      return HttpResponse.json(libraryResponse);
    }),
  );
  renderLibrary();
  expect(await screen.findByRole('alert')).toHaveTextContent('불러오지 못했어요');
  expect(screen.queryByText('이 책장에 등록된 책이 없습니다.')).toBeNull();
  fail = false;
  await user.click(screen.getByRole('button', { name: '다시 불러오기' }));
  expect(await screen.findByText(libraryResponse.name)).toBeVisible();
});

it('검색에서 담기에 실패하면 검색어와 체크 상태를 유지하고 재시도한다', async () => {
  const user = userEvent.setup();
  let attempts = 0;
  const target = { ...libraryResponse, maxSize: 30 };
  server.use(
    http.get(api + '/v2/libraries/1', () =>
      HttpResponse.json(attempts > 1 ? libraryAfterAddResponse : target),
    ),
    http.get(api + '/v2/libraries', async () => {
      if (attempts) await delay(80);
      return HttpResponse.json({ memberId: 3, libraries: [target] });
    }),
    http.get(api + '/v1/books', () =>
      HttpResponse.json({ items: [searchedBook], nextPage: null, totalCount: 1 }),
    ),
    http.post(
      api + '/v1/libraries/1',
      () => new HttpResponse(null, { status: ++attempts === 1 ? 500 : 201 }),
    ),
  );
  renderLibrary();
  await user.click(await screen.findByRole('button', { name: '책 담기' }));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(await dialog.findByText('책 검색'));
  await user.type(dialog.getByRole('textbox'), searchedBook.title);
  await user.click(await dialog.findByText(searchedBook.title));
  await user.click(dialog.getByRole('button', { name: '담기' }));
  await dialog.findByRole('alert');
  expect(dialog.getByRole('textbox')).toHaveValue(searchedBook.title);
  expect(dialog.getByRole('checkbox', { name: searchedBook.title })).toBeChecked();
  await user.click(dialog.getByRole('button', { name: '담기' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(attempts).toBe(2);
  expect(await screen.findByText(searchedBook.title)).toBeVisible();
});

it('책 빼기 실패 후 목록을 유지하고 편집 중 재시도할 수 있다', async () => {
  const user = userEvent.setup();
  let attempts = 0;
  server.use(
    http.get(api + '/v2/libraries/1', () =>
      HttpResponse.json(
        attempts > 1
          ? { ...libraryResponse, items: libraryResponse.items.slice(1), totalCount: 1 }
          : libraryResponse,
      ),
    ),
    http.delete(
      api + '/v1/libraries/1/books/42',
      () => new HttpResponse(null, { status: ++attempts === 1 ? 503 : 204 }),
    ),
  );
  renderLibrary();
  await user.click(await screen.findByRole('button', { name: '편집' }));
  await user.click(screen.getAllByRole('button', { name: '빼기' })[0]!);
  expect(await screen.findByRole('alert')).toHaveTextContent('책을 빼지 못했어요');
  expect(screen.getByText('데미안')).toBeVisible();
  await user.click(screen.getAllByRole('button', { name: '빼기' })[0]!);
  await waitFor(() => expect(screen.queryByText('데미안')).toBeNull());
  expect(await screen.findByText('어린 왕자')).toBeVisible();
  expect(attempts).toBe(2);
});
