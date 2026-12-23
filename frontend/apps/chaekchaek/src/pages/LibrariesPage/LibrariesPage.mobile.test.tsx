import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { defaultLoggedAuthContextValue, renderProvider } from '@/test/utils/render';

import { LibrariesPage } from './LibrariesPage';
import { librariesResponse, libraryToKeep } from './LibrariesPage.fixtures';

const api = ENV.APP_API_URL + '/api';

describe('모바일 내 서재', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 767px)' }));
    server.use(http.get(api + '/v2/libraries', () => HttpResponse.json(librariesResponse)));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('가득 찬 책장의 책등 30개, 상세 링크, 순서 변경 버튼과 익명 설정을 제공한다', async () => {
    const user = userEvent.setup();
    const updateAccount = vi.fn();
    const fullLibrary = {
      ...libraryToKeep,
      maxSize: 30,
      totalCount: 30,
      items: Array.from({ length: 30 }, (_, i) => ({
        bookId: i + 1,
        title: `책 ${i + 1}`,
        spineImageUrl: `https://static.example.com/books/${i + 1}/spine.webp`,
      })),
    };
    server.use(
      http.get(api + '/v2/libraries', () =>
        HttpResponse.json({ ...librariesResponse, libraries: [fullLibrary] }),
      ),
      http.patch(api + '/v1/members/me/anonymity', async ({ request }) =>
        HttpResponse.json({
          ...defaultLoggedAuthContextValue.user,
          ...((await request.json()) as object),
        }),
      ),
    );
    renderProvider(<LibrariesPage />, {
      auth: { ...defaultLoggedAuthContextValue, updateAccount },
    });

    expect(screen.getByRole('heading', { name: '나의 책장' })).toBeVisible();
    const shelf = await screen.findByRole('region', { name: `${fullLibrary.name} 책등` });
    expect(shelf.querySelectorAll('img')).toHaveLength(30);
    for (const name of [fullLibrary.name, '30권']) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/libraries/1');
    }
    expect(
      screen.getByRole('button', { name: `${fullLibrary.name} 책장 순서 변경` }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '책장 관리' })).toBeVisible();
    expect(screen.getByText('책장과 책을 드래그해 순서를 바꿀 수 있어요.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '익명으로 감상 공개', pressed: false }));
    await waitFor(() =>
      expect(updateAccount).toHaveBeenCalledWith(
        expect.objectContaining({ displayAnonymous: true }),
      ),
    );
  });

  it('이름 길이를 검증하고 뒤로 가면 만들기 시트만 닫고 추가 버튼으로 돌아간다', async () => {
    const user = userEvent.setup();
    renderProvider(<LibrariesPage />, { auth: defaultLoggedAuthContextValue });
    const add = screen.getByRole('button', { name: '책장 추가' });
    await user.click(add);
    const sheet = within(screen.getByRole('dialog', { name: '새 책장 만들기' }));
    const input = sheet.getByRole('textbox', { name: '책장 이름' });
    const submit = sheet.getByRole('button', { name: '만들기' });
    expect(sheet.getByRole('button', { name: '대화상자 닫기' })).toBeVisible();
    expect(input).toHaveAttribute('placeholder', '책장 이름 (1-10자)');
    expect(input).not.toBeInvalid();
    expect(submit).toBeDisabled();
    await user.type(input, '1234567890');
    expect(submit).toBeEnabled();
    await user.type(input, '1');
    expect(input).toBeInvalid();
    expect(submit).toBeDisabled();
    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(add).toHaveFocus();
  });

  it('만들기에 실패하면 입력한 이름을 보존하고 다시 제출할 수 있다', async () => {
    const user = userEvent.setup();
    server.use(http.post(api + '/v1/libraries', () => new HttpResponse(null, { status: 409 })));
    renderProvider(<LibrariesPage />, { auth: defaultLoggedAuthContextValue });
    await user.click(screen.getByRole('button', { name: '책장 추가' }));
    const input = screen.getByRole('textbox', { name: '책장 이름' });
    await user.type(input, '여름{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('책장을 만들지 못했어요');
    expect(input).toHaveValue('여름');
    expect(screen.getByRole('button', { name: '만들기' })).toBeEnabled();
  });
});

it('공백뿐인 책장 이름을 거부하고 중복된 이름은 수정해서 다시 제출한다', async () => {
  const user = userEvent.setup();
  let requests = 0;
  server.use(
    http.get(api + '/v2/libraries', () => HttpResponse.json(librariesResponse)),
    http.post(api + '/v1/libraries', () => {
      if (++requests === 1)
        return HttpResponse.json({ code: 'LIBRARY_NAME_ALREADY_EXISTS' }, { status: 409 });
      return new HttpResponse(null, { status: 201 });
    }),
  );
  renderProvider(<LibrariesPage />, { auth: defaultLoggedAuthContextValue });
  await user.click(screen.getByRole('button', { name: '책장 추가' }));
  const input = screen.getByRole('textbox', { name: '책장 이름' });
  const submit = screen.getByRole('button', { name: '만들기' });
  await user.type(input, '   {Enter}');
  expect(submit).toBeDisabled();
  expect(requests).toBe(0);
  await user.clear(input);
  await user.type(input, '여름{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('같은 이름');
  await user.type(input, '날');
  expect(screen.queryByRole('alert')).toBeNull();
  await user.dblClick(submit);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(requests).toBe(2);
});
