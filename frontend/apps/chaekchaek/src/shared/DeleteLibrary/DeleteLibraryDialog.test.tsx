import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { renderProvider } from '@/test/utils/render';

import { DeleteLibraryDialog } from './DeleteLibraryDialog';
import { libraryToDelete } from './DeleteLibraryDialog.fixtures';

describe('DeleteLibraryDialog', () => {
  it('삭제 버튼을 클릭하면 해당 책장이 삭제된다', async () => {
    const user = userEvent.setup();
    const deleteLibrary = vi.fn();
    const onLibraryDeleted = vi.fn(async () => {});
    const onClose = vi.fn();

    server.use(
      http.delete(`${ENV.APP_API_URL}/api/v1/libraries/:libraryId`, ({ params }) => {
        deleteLibrary(Number(params.libraryId));
        return new HttpResponse(null, { status: 204 });
      }),
    );

    // 책장 삭제 팝업을 연다.
    renderProvider(
      <DeleteLibraryDialog
        libraryId={libraryToDelete.libraryId}
        libraryName={libraryToDelete.name}
        onLibraryDeleted={onLibraryDeleted}
        onClose={onClose}
      />,
    );

    // 삭제하려는 책장 이름이 안내에 표시되는지 확인한다.
    expect(screen.getByText(`‘${libraryToDelete.name}’ 책장을 삭제합니다.`)).toBeVisible();

    // 책장 삭제 버튼을 클릭한다.
    await user.click(screen.getByRole('button', { name: '책장 삭제' }));

    // 해당 책장에 삭제 요청이 전달되고 삭제 완료 후 팝업이 닫히는지 확인한다.
    await waitFor(() => {
      expect(deleteLibrary).toHaveBeenCalledExactlyOnceWith(libraryToDelete.libraryId);
      expect(onLibraryDeleted).toHaveBeenCalledExactlyOnceWith();
      expect(onClose).toHaveBeenCalledExactlyOnceWith();
    });
  });
});

it('취소를 누르면 삭제 요청을 보내지 않고 닫힌다', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const onLibraryDeleted = vi.fn();
  const remove = vi.fn();
  server.use(
    http.delete(ENV.APP_API_URL + '/api/v1/libraries/:id', () => {
      remove();
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderProvider(
    <DeleteLibraryDialog
      libraryId={libraryToDelete.libraryId}
      libraryName={libraryToDelete.name}
      onLibraryDeleted={onLibraryDeleted}
      onClose={onClose}
    />,
  );
  await user.click(screen.getByRole('button', { name: '취소' }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(remove).not.toHaveBeenCalled();
  expect(onLibraryDeleted).not.toHaveBeenCalled();
});

it('삭제 중에는 다시 요청하거나 닫을 수 없고 실패 후에는 재시도할 수 있다', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const onLibraryDeleted = vi.fn();
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let calls = 0;
  server.use(
    http.delete(ENV.APP_API_URL + '/api/v1/libraries/:id', async () => {
      const first = ++calls === 1;
      await pending;
      return new HttpResponse(null, { status: first ? 500 : 204 });
    }),
  );
  renderProvider(
    <DeleteLibraryDialog
      libraryId={libraryToDelete.libraryId}
      libraryName={libraryToDelete.name}
      onLibraryDeleted={onLibraryDeleted}
      onClose={onClose}
    />,
  );
  const submit = screen.getByRole('button', { name: '책장 삭제' });
  await user.dblClick(submit);
  expect(submit).toBeDisabled();
  expect(screen.getByRole('button', { name: '취소' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: '대화상자 닫기' })).toBeNull();
  finish();
  expect(await screen.findByRole('alert')).toHaveTextContent('삭제');
  expect(calls).toBe(1);
  expect(onClose).not.toHaveBeenCalled();
  expect(onLibraryDeleted).not.toHaveBeenCalled();
  await user.click(submit);
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(onLibraryDeleted).toHaveBeenCalledTimes(1);
  expect(calls).toBe(2);
});
