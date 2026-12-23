import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { it, expect, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { defaultLoggedAuthContextValue, renderProvider } from '@/test/utils/render';
import {
  bookToRegister,
  bookToRemove,
  registeredBookResponse,
  librariesBeforeBookRegistrationResponse,
  librariesBeforeBookRemovalResponse,
  selectedLibraryResponse,
  unselectedLibraryResponse,
  unchangedBookSelectionLibrariesResponse,
  unselectedLibraryForUnchangedSelectionResponse,
} from './RegisterBookToLibraryDialog.fixtures';
import { RegisterBookToLibraryDialog } from './RegisterBookToLibraryDialog';

it('선택하지 않았던 책장을 선택하고 완료하면 해당 책장에 책이 등록된다', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const addBook = vi.fn();
  const removeBook = vi.fn();
  server.use(
    http.get(`${ENV.APP_API_URL}/api/v2/libraries`, () =>
      HttpResponse.json(structuredClone(librariesBeforeBookRegistrationResponse)),
    ),
    http.post(`${ENV.APP_API_URL}/api/v1/libraries/:libraryId`, async ({ params, request }) => {
      addBook(Number(params.libraryId), await request.json());
      return HttpResponse.json(structuredClone(registeredBookResponse), { status: 201 });
    }),
    http.delete(`${ENV.APP_API_URL}/api/v1/libraries/:libraryId/books/:bookId`, ({ params }) => {
      removeBook(Number(params.libraryId), Number(params.bookId));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderProvider(
    <RegisterBookToLibraryDialog
      book={{ isbn: bookToRegister.isbn13, bookId: bookToRegister.bookId }}
      onClose={onClose}
    />,
    { auth: defaultLoggedAuthContextValue },
  );

  // 책장 선택 팝업에서 아직 선택하지 않은 책장을 확인한다.
  const libraryName = await screen.findByText(unselectedLibraryResponse.name);
  const libraryItem = libraryName.closest('li');
  if (!libraryItem) throw new Error('선택할 책장의 목록 항목을 찾을 수 없습니다.');
  const checkbox = within(libraryItem).getByRole('checkbox');
  expect(checkbox).not.toBeChecked();

  // 책장을 선택하고 선택 상태가 표시되는지 확인한다.
  await user.click(checkbox);
  expect(checkbox).toBeChecked();

  expect(onClose).not.toHaveBeenCalled();
  expect(addBook).not.toHaveBeenCalled();
  expect(removeBook).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: '이 책장에 담기' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledExactlyOnceWith());
  expect(addBook).toHaveBeenCalledExactlyOnceWith(unselectedLibraryResponse.libraryId, {
    isbn13: bookToRegister.isbn13,
  });
  expect(removeBook).not.toHaveBeenCalled();
});

it('선택되어 있던 책장을 해제하고 완료하면 해당 책장에서 책이 제거된다', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const addBook = vi.fn();
  const removeBook = vi.fn();
  server.use(
    http.get(`${ENV.APP_API_URL}/api/v2/libraries`, () =>
      HttpResponse.json(structuredClone(librariesBeforeBookRemovalResponse)),
    ),
    http.post(`${ENV.APP_API_URL}/api/v1/libraries/:libraryId`, async ({ params, request }) => {
      addBook(Number(params.libraryId), await request.json());
      return HttpResponse.json(structuredClone(registeredBookResponse), { status: 201 });
    }),
    http.delete(`${ENV.APP_API_URL}/api/v1/libraries/:libraryId/books/:bookId`, ({ params }) => {
      removeBook(Number(params.libraryId), Number(params.bookId));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderProvider(
    <RegisterBookToLibraryDialog
      book={{ isbn: bookToRemove.isbn13, bookId: bookToRemove.bookId }}
      onClose={onClose}
    />,
    { auth: defaultLoggedAuthContextValue },
  );

  // 책이 등록된 책장이 선택되어 있는지 확인한다.
  const libraryName = await screen.findByText(selectedLibraryResponse.name);
  const libraryItem = libraryName.closest('li');
  if (!libraryItem) throw new Error('선택을 해제할 책장의 목록 항목을 찾을 수 없습니다.');
  const checkbox = within(libraryItem).getByRole('checkbox');
  await waitFor(() => expect(checkbox).toBeChecked());

  // 선택되어 있던 책장을 눌러 선택을 해제한다.
  await user.click(checkbox);
  expect(checkbox).not.toBeChecked();

  expect(onClose).not.toHaveBeenCalled();
  expect(addBook).not.toHaveBeenCalled();
  expect(removeBook).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: '변경사항 저장' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledExactlyOnceWith());
  expect(removeBook).toHaveBeenCalledExactlyOnceWith(
    selectedLibraryResponse.libraryId,
    bookToRemove.bookId,
  );
  expect(addBook).not.toHaveBeenCalled();
});

it('가득 찬 기존 책장도 재선택할 수 있고 변경하지 않으면 저장할 수 없다', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const addBook = vi.fn();
  const removeBook = vi.fn();
  server.use(
    http.get(`${ENV.APP_API_URL}/api/v2/libraries`, () =>
      HttpResponse.json(structuredClone(unchangedBookSelectionLibrariesResponse)),
    ),
    http.post(`${ENV.APP_API_URL}/api/v1/libraries/:libraryId`, async ({ params, request }) => {
      addBook(Number(params.libraryId), await request.json());
      return HttpResponse.json(structuredClone(registeredBookResponse), { status: 201 });
    }),
    http.delete(`${ENV.APP_API_URL}/api/v1/libraries/:libraryId/books/:bookId`, ({ params }) => {
      removeBook(Number(params.libraryId), Number(params.bookId));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderProvider(
    <RegisterBookToLibraryDialog
      book={{ isbn: registeredBookResponse.isbn13, bookId: registeredBookResponse.bookId }}
      onClose={onClose}
    />,
    { auth: defaultLoggedAuthContextValue },
  );

  // 책이 등록된 책장은 선택되어 있고, 등록되지 않은 책장은 선택되어 있지 않은지 확인한다.
  const selectedLibraryName = await screen.findByText(selectedLibraryResponse.name);
  const selectedLibraryItem = selectedLibraryName.closest('li');
  if (!selectedLibraryItem) throw new Error('선택된 책장의 목록 항목을 찾을 수 없습니다.');
  await waitFor(() => expect(within(selectedLibraryItem).getByRole('checkbox')).toBeChecked());
  const unselectedLibraryName = await screen.findByText(
    unselectedLibraryForUnchangedSelectionResponse.name,
  );
  const unselectedLibraryItem = unselectedLibraryName.closest('li');
  if (!unselectedLibraryItem) throw new Error('선택되지 않은 책장의 목록 항목을 찾을 수 없습니다.');
  expect(within(unselectedLibraryItem).getByRole('checkbox')).not.toBeChecked();

  expect(onClose).not.toHaveBeenCalled();
  expect(addBook).not.toHaveBeenCalled();
  expect(removeBook).not.toHaveBeenCalled();
  const submit = screen.getByRole('button', { name: '변경사항 저장' });
  const checkbox = within(selectedLibraryItem).getByRole('checkbox');
  expect(submit).toBeDisabled();
  await user.click(checkbox);
  expect(submit).toBeEnabled();
  await user.click(checkbox);
  expect(submit).toBeDisabled();
  expect(onClose).not.toHaveBeenCalled();
  expect(addBook).not.toHaveBeenCalled();
  expect(removeBook).not.toHaveBeenCalled();
  expect(within(selectedLibraryItem).getByRole('checkbox')).toBeChecked();
  expect(within(unselectedLibraryItem).getByRole('checkbox')).not.toBeChecked();
});

it('저장 중 하나가 실패해도 나머지 요청이 끝난 뒤 재조회하고 실패한 책장만 재시도한다', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const reads = vi.fn();
  const writes = vi.fn();
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const a = unselectedLibraryResponse;
  const b = unselectedLibraryForUnchangedSelectionResponse;
  let stored = false;
  let fail = true;
  server.use(
    http.get(ENV.APP_API_URL + '/api/v2/libraries', () => {
      reads();
      return HttpResponse.json({
        memberId: 3,
        libraries: [a, stored ? { ...b, items: [bookToRegister] } : b],
      });
    }),
    http.post(ENV.APP_API_URL + '/api/v1/libraries/:id', async ({ params }) => {
      const id = Number(params.id);
      writes(id);
      if (id === a.libraryId && fail) return new HttpResponse(null, { status: 500 });
      if (id === b.libraryId) {
        await wait;
        stored = true;
      }
      return new HttpResponse(null, { status: 201 });
    }),
  );
  renderProvider(
    <RegisterBookToLibraryDialog book={{ isbn: bookToRegister.isbn13 }} onClose={onClose} />,
    { auth: defaultLoggedAuthContextValue },
  );
  await user.click(await screen.findByRole('checkbox', { name: a.name }));
  await user.click(screen.getByRole('checkbox', { name: b.name }));
  await user.click(screen.getByRole('button', { name: '이 책장에 담기' }));
  await waitFor(() => expect(writes).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('button', { name: '저장 중' })).toBeDisabled();
  expect(reads).toHaveBeenCalledTimes(1);
  finish();
  await screen.findByRole('alert');
  expect(reads).toHaveBeenCalledTimes(2);
  expect(onClose).not.toHaveBeenCalled();
  fail = false;
  await user.click(await screen.findByRole('button', { name: '변경사항 저장' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(writes.mock.calls.map(([id]) => id)).toEqual([a.libraryId, b.libraryId, a.libraryId]);
});

it('이동할 책장이 가득 차서 추가가 실패하면 재시도해도 기존 책만 삭제되지 않는다', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const remove = vi.fn();
  let full = false;
  const source = selectedLibraryResponse;
  const target = unselectedLibraryForUnchangedSelectionResponse;
  server.use(
    http.get(ENV.APP_API_URL + '/api/v2/libraries', () =>
      HttpResponse.json({
        memberId: 3,
        libraries: [
          source,
          full ? { ...target, items: [{ ...bookToRemove, isbn13: '9788951234567' }] } : target,
        ],
      }),
    ),
    http.post(ENV.APP_API_URL + '/api/v1/libraries/:id', () => {
      full = true;
      return new HttpResponse(null, { status: 409 });
    }),
    http.delete(ENV.APP_API_URL + '/api/v1/libraries/:id/books/:bookId', () => {
      remove();
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderProvider(
    <RegisterBookToLibraryDialog book={{ isbn: bookToRemove.isbn13 }} onClose={onClose} />,
    { auth: defaultLoggedAuthContextValue },
  );
  await user.click(await screen.findByRole('checkbox', { name: source.name }));
  await user.click(screen.getByRole('checkbox', { name: target.name }));
  await user.click(screen.getByRole('button', { name: '변경사항 저장' }));
  await screen.findByRole('alert');
  expect(screen.getByRole('checkbox', { name: target.name })).toBeDisabled();
  expect(screen.getByRole('button', { name: '변경사항 저장' })).toBeDisabled();
  expect(onClose).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it('저장 실패 후 재조회에서 새로 확인된 책장은 재시도 시 임의로 해제하지 않는다', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const remove = vi.fn();
  let writes = 0;
  const target = unselectedLibraryResponse;
  const extra = unselectedLibraryForUnchangedSelectionResponse;
  server.use(
    http.get(ENV.APP_API_URL + '/api/v2/libraries', () =>
      HttpResponse.json({
        memberId: 3,
        libraries: [target, writes ? { ...extra, items: [bookToRegister] } : extra],
      }),
    ),
    http.post(
      ENV.APP_API_URL + '/api/v1/libraries/:id',
      () => new HttpResponse(null, { status: ++writes === 1 ? 500 : 201 }),
    ),
    http.delete(ENV.APP_API_URL + '/api/v1/libraries/:id/books/:bookId', () => {
      remove();
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderProvider(
    <RegisterBookToLibraryDialog book={{ isbn: bookToRegister.isbn13 }} onClose={onClose} />,
    { auth: defaultLoggedAuthContextValue },
  );
  await user.click(await screen.findByText(target.name));
  await user.click(screen.getByRole('button', { name: '이 책장에 담기' }));
  await screen.findByRole('alert');
  expect(screen.getByRole('checkbox', { name: extra.name })).toBeChecked();
  await user.click(screen.getByRole('button', { name: '변경사항 저장' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(writes).toBe(2);
  expect(remove).not.toHaveBeenCalled();
});
