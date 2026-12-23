import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import {
  defaultLoggedAuthContextValue,
  defaultNonLoggedAuthContextValue,
  renderProvider,
} from '@/test/utils/render';
import type { AuthContextValue } from '@/contexts/AuthContext';

import { BookDetailPage } from './BookDetailPage';
import {
  bookNotInLibraryResponse as book,
  emptyBookReviewsResponse,
} from './BookDetailPage.fixtures';

vi.mock('@/analytics/track', () => ({ track: vi.fn() }));

const guest = {
  ...defaultNonLoggedAuthContextValue,
  guest: {
    guestToken: 'guest-token',
    actorId: 4,
    actorType: 'GUEST' as const,
    nickname: '참새',
    expiresAt: '',
  },
};
const author = { displayName: '내 닉네임', mine: true, profileImageUrl: '' };
const item = { author, createdAt: '2026-01-01', likeCount: 2, likedByMe: false };
const review = {
  ...item,
  reviewId: 19,
  content: '나의 첫 감상',
  quote: '인용문',
  replyCount: 1,
  isSpoiler: false,
};
const reply = { ...item, replyId: 23, content: '내 답글' };
const api = ENV.APP_API_URL + '/api/v1';
const reviewUrl = api + '/reviews/19';
const repliesUrl = reviewUrl + '/replies';
const replyUrl = api + '/replies/23';
const ratingUrl = api + '/books/by-isbn/' + book.isbn13 + '/rating';
const button = (name: string) => screen.getByRole('button', { name });
const menu = (name: string) => screen.getByRole('menuitem', { name });
const renderPage = async (auth: AuthContextValue = defaultLoggedAuthContextValue) => {
  renderProvider(
    <Routes>
      <Route path="/books/:isbn" element={<BookDetailPage />} />
    </Routes>,
    { auth, initialEntries: [`/books/${book.isbn13}`] },
  );
  await screen.findByText(reply.content);
  return userEvent.setup();
};

describe('도서 상세에서 감상과 답글 관리', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    server.use(
      http.get(ENV.APP_API_URL + '/api/v2/books/by-isbn/' + book.isbn13, () =>
        HttpResponse.json({ ...book, replyCount: 1 }),
      ),
      http.get(api + '/books/' + book.bookId + '/reviews', () =>
        HttpResponse.json({ totalCount: 1, nextPage: null, items: [review] }),
      ),
      http.get(repliesUrl, () =>
        HttpResponse.json({ totalCount: 1, nextPage: null, items: [reply] }),
      ),
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it('회원의 감상 등록 실패 후 다시 저장하면 같은 도서의 감상 목록이 갱신된다', async () => {
    const writes: unknown[] = [];
    const created = { ...review, reviewId: 20, content: '새로운 감상', replyCount: 0 };
    const reviewsUrl = api + '/books/' + book.bookId + '/reviews';
    server.use(
      http.post(reviewsUrl, async ({ request }) => {
        writes.push([request.headers.get('X-Guest-Token'), await request.json()]);
        return writes.length === 1
          ? HttpResponse.error()
          : HttpResponse.json(created, { status: 201 });
      }),
      http.get(reviewsUrl, () => {
        const items = writes.length === 2 ? [created, review] : [review];
        return HttpResponse.json({ totalCount: items.length, nextPage: null, items });
      }),
    );
    const user = await renderPage({ ...defaultLoggedAuthContextValue, guest: guest.guest });
    await user.click(screen.getByRole('button', { name: /이 순간의 감상 남기기/ }));
    const content = screen.getByRole('textbox', { name: /감상/ });
    await user.type(content, created.content);
    await user.click(button('감상 남기기'));
    expect(await screen.findByText(/감상을 저장하지 못했어요/)).toBeVisible();
    expect(content).toHaveValue(created.content);
    await user.click(button('감상 남기기'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText(created.content)).toBeVisible();
    expect(screen.getByRole('heading', { name: '감상 2' })).toBeVisible();
    const expected = [null, { content: created.content, isSpoiler: false }];
    expect(writes).toEqual([expected, expected]);
  });

  it('수정 실패 시 초안을 유지하고 인용을 지운 뒤 별점만 실패하면 별점만 재시도한다', async () => {
    const edits: unknown[] = [];
    const ratings: unknown[] = [];
    server.use(
      http.patch(reviewUrl, async ({ request }) => {
        edits.push(await request.json());
        return edits.length === 1 ? HttpResponse.error() : HttpResponse.json(review);
      }),
      http.put(ratingUrl, async ({ request }) => {
        ratings.push(await request.json());
        return ratings.length === 1 ? HttpResponse.error() : HttpResponse.json({});
      }),
    );
    const user = await renderPage();
    await user.click(button('감상 메뉴'));
    await user.click(menu('수정'));
    const content = screen.getByRole('textbox', { name: /감상/ });
    expect(content).toHaveValue(review.content);
    await user.type(content, ' 수정');
    await user.clear(screen.getByRole('textbox', { name: /인상 깊은 문구/ }));
    await user.click(screen.getByRole('radio', { name: '4점' }));
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(button('대화상자 닫기'));
    expect(confirm).toHaveBeenCalledOnce();
    await user.click(button('수정 완료'));
    expect(await screen.findByText(/감상을 저장하지 못했어요/)).toBeVisible();
    expect(content).toHaveValue('나의 첫 감상 수정');
    expect(ratings).toHaveLength(0);
    expect(edits).toEqual([{ content: '나의 첫 감상 수정', isSpoiler: false, quote: null }]);
    await user.click(button('수정 완료'));
    await user.click(await screen.findByRole('button', { name: '별점 다시 저장' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(edits).toHaveLength(2);
    expect(ratings).toEqual([{ rating: 4 }, { rating: 4 }]);
  });

  it('답글을 쓰는 동안 공백, 한글 조합, 중복 제출을 막고 저장 실패 후 재시도하면 답글 수를 갱신한다', async () => {
    const writes: unknown[] = [];
    let reject!: () => void;
    const pending = new Promise<Response>((resolve) => {
      reject = () => resolve(HttpResponse.error());
    });
    const added = { ...reply, replyId: 24, content: '새 답글' };
    server.use(
      http.post(repliesUrl, async ({ request }) => {
        writes.push(await request.json());
        return writes.length === 1 ? pending : HttpResponse.json(added, { status: 201 });
      }),
      http.get(repliesUrl, () => {
        const items = writes.length === 2 ? [reply, added] : [reply];
        return HttpResponse.json({ totalCount: items.length, nextPage: null, items });
      }),
    );
    const user = await renderPage();
    await user.click(button('답글 1'));
    const input = screen.getByRole('textbox', { name: '답글 작성' });
    await user.type(input, ' ');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(button('답글 남기기')).toBeDisabled();
    await user.clear(input);
    await user.paste('가'.repeat(201));
    expect(input).toHaveValue('가'.repeat(200));
    await user.clear(input);
    await user.type(input, added.content);
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(writes).toHaveLength(0);
    await user.dblClick(button('답글 남기기'));
    expect(input).toBeDisabled();
    expect(writes).toHaveLength(1);
    reject();
    expect(await screen.findByText(/답글을 저장하지 못했어요/)).toBeVisible();
    expect(input).toHaveValue(added.content);
    await user.click(button('답글 남기기'));
    expect(await screen.findByText(added.content)).toBeVisible();
    expect(button('답글 2')).toBeVisible();
    await user.click(screen.getByText('책 정보'));
    expect(screen.getByText('답글 2', { selector: 'p' })).toBeVisible();
    await user.click(button('답글 2'));
    expect(screen.getByRole('textbox', { name: '답글 작성' })).toHaveValue('');
    expect(writes).toEqual([{ content: added.content }, { content: added.content }]);
  });

  it('답글 입력창을 접거나 취소를 거절하면 초안을 유지하고 폐기를 확인한 경우에만 지운다', async () => {
    const user = await renderPage();
    await user.click(button('답글 1'));
    const input = screen.getByRole('textbox', { name: '답글 작성' });
    await user.type(input, '임시 답글');
    await user.click(button('답글 1'));
    expect(input).not.toBeVisible();
    await user.click(button('답글 1'));
    expect(input).toHaveValue('임시 답글');
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    await user.click(button('취소'));
    expect(input).toHaveValue('임시 답글');
    await user.click(button('취소'));
    await user.click(button('답글 1'));
    expect(screen.getByRole('textbox', { name: '답글 작성' })).toHaveValue('');
  });

  it('게스트의 답글 조회, 수정, 삭제에 토큰을 보내고 실패하면 작성 내용을 유지한다', async () => {
    const tokens: (string | null)[] = [];
    let current = reply;
    let removed = false;
    const patch = vi.fn();
    const remove = vi.fn();
    server.use(
      http.get(repliesUrl, ({ request }) => {
        tokens.push(request.headers.get('X-Guest-Token'));
        return HttpResponse.json(
          removed ? emptyBookReviewsResponse : { totalCount: 1, nextPage: null, items: [current] },
        );
      }),
      http.patch(replyUrl, async ({ request }) => {
        tokens.push(request.headers.get('X-Guest-Token'));
        patch(await request.json());
        if (patch.mock.calls.length === 1) return HttpResponse.error();
        current = { ...reply, content: '수정한 답글' };
        return HttpResponse.json(current);
      }),
      http.delete(replyUrl, ({ request }) => {
        tokens.push(request.headers.get('X-Guest-Token'));
        remove();
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = await renderPage(guest);
    expect(tokens).toEqual(['guest-token']);
    await user.click(button('답글 메뉴'));
    await user.click(menu('수정'));
    const input = screen.getByRole('textbox', { name: '답글 수정' });
    await user.clear(input);
    await user.type(input, '수정한 답글');
    await user.click(button('수정 완료'));
    expect(await screen.findByText(/답글을 저장하지 못했어요/)).toBeVisible();
    expect(input).toHaveValue('수정한 답글');
    await user.click(button('수정 완료'));
    expect(await screen.findByText('수정한 답글')).toBeVisible();
    expect(patch).toHaveBeenLastCalledWith({ content: '수정한 답글' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    await user.click(button('답글 메뉴'));
    await user.click(menu('삭제'));
    expect(remove).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledOnce();
    await user.click(button('답글 메뉴'));
    await user.click(menu('삭제'));
    await waitFor(() => expect(screen.queryByText('수정한 답글')).not.toBeInTheDocument());
    expect(button('답글 0')).toBeVisible();
    expect(remove).toHaveBeenCalledOnce();
    expect(tokens.every((token) => token === 'guest-token')).toBe(true);
  });

  it.each([
    ['감상', reviewUrl],
    ['답글', replyUrl],
  ])(
    '게스트가 %s 좋아요를 변경할 때 실패한 요청은 반영하지 않고 작성 중인 답글을 유지한다',
    async (kind, url) => {
      const calls: string[] = [];
      server.use(
        http.post(url + '/reactions', ({ request }) => {
          calls.push(request.method + ' ' + request.headers.get('X-Guest-Token'));
          return calls.length === 1
            ? HttpResponse.error()
            : HttpResponse.json({ likeCount: 3, likedByMe: true }, { status: 201 });
        }),
        http.delete(url + '/reactions', ({ request }) => {
          calls.push(request.method + ' ' + request.headers.get('X-Guest-Token'));
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const user = await renderPage(guest);
      await user.click(button('답글 1'));
      const input = screen.getByRole('textbox', { name: '답글 작성' });
      await user.type(input, '작성 중');
      const like = button(kind + ' 좋아요 2');
      await user.click(like);
      expect(await screen.findByText(/좋아요를 변경하지 못했어요/)).toBeVisible();
      expect(like).toHaveAttribute('aria-pressed', 'false');
      await user.click(like);
      await waitFor(() => expect(like).toHaveAttribute('aria-pressed', 'true'));
      expect(like).toHaveAccessibleName(kind + ' 좋아요 3');
      await user.click(like);
      await waitFor(() => expect(like).toHaveAttribute('aria-pressed', 'false'));
      expect(like).toHaveAccessibleName(kind + ' 좋아요 2');
      expect(input).toHaveValue('작성 중');
      expect(calls).toEqual(['POST guest-token', 'POST guest-token', 'DELETE guest-token']);
    },
  );

  it('게스트가 자기 감상을 삭제하면 목록과 개수를 다시 불러온다', async () => {
    let deleted = false;
    let token: string | null = null;
    server.use(
      http.delete(reviewUrl, ({ request }) => {
        token = request.headers.get('X-Guest-Token');
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.get(api + '/books/' + book.bookId + '/reviews', () =>
        HttpResponse.json(
          deleted ? emptyBookReviewsResponse : { totalCount: 1, nextPage: null, items: [review] },
        ),
      ),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = await renderPage(guest);
    await user.click(button('감상 메뉴'));
    await user.click(menu('삭제'));
    expect(await screen.findByText('아직 이 책에 남긴 감상이 없어요.')).toBeVisible();
    expect(screen.queryByText(review.content)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '감상 0' })).toBeVisible();
    expect(token).toBe('guest-token');
  });

  it('감상 삭제를 취소하면 요청하지 않고 거절된 삭제는 안내한다', async () => {
    const remove = vi.fn();
    server.use(
      http.delete(reviewUrl, () => {
        remove();
        return HttpResponse.json({}, { status: 403 });
      }),
    );
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    const user = await renderPage();
    await user.click(button('감상 메뉴'));
    await user.click(menu('삭제'));
    expect(remove).not.toHaveBeenCalled();
    await user.click(button('감상 메뉴'));
    await user.click(menu('삭제'));
    expect(await screen.findByText(/감상을 삭제하지 못했어요/)).toBeVisible();
    expect(screen.getByText(review.content)).toBeVisible();
    expect(remove).toHaveBeenCalledOnce();
  });
});
