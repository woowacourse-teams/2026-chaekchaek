import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { defaultLoggedAuthContextValue, renderProvider } from '@/test/utils/render';

import { BookFeedPage } from './BookFeedPage';
import { feedReviewsPage1, feedReviewsPage2 } from './BookFeedPage.fixtures';

const feed = ENV.APP_API_URL + '/api/v1/feed/reviews';
const review = feedReviewsPage1.reviews[0]!;

describe('모바일 피드', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 767px)' }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('피드 제목 없이 책, 작성자, 답글과 상세 링크를 보여주고 직접 누르기 전까지 스포일러와 인용을 가린다', async () => {
    server.use(
      http.get(feed, () =>
        HttpResponse.json({
          nextPage: null,
          reviews: [{ ...review, isSpoiler: true, quote: '결말 인용' }],
        }),
      ),
    );
    renderProvider(<BookFeedPage />);
    const bookPath = '/books/' + review.isbn13;
    expect((await screen.findByText(review.bookTitle)).closest('a')).toHaveAttribute(
      'href',
      bookPath,
    );
    expect(screen.queryByText('전체 감상 피드')).toBeNull();
    expect(screen.getByRole('button', { name: '책 담기' })).toBeEnabled();
    expect(screen.getByRole('link', { name: '독자 서재' })).toHaveAttribute(
      'href',
      '/members/1/library',
    );
    expect(screen.getByRole('link', { name: '답글 3' })).toHaveAttribute('href', bookPath);
    expect(screen.getByRole('link', { name: '도서 제목 상세 보기' })).toHaveAttribute(
      'href',
      bookPath,
    );
    expect(screen.getByRole('button', { name: '좋아요 0' })).toBeDisabled();
    expect(screen.queryByText(review.content)).toBeNull();
    expect(screen.queryByText('결말 인용')).toBeNull();
    await userEvent.setup().click(screen.getByText('감상과 인용 보기'));
    expect(screen.getByText(review.content).closest('a')).toHaveAttribute('href', bookPath);
    expect(screen.getByText('결말 인용')).toBeVisible();
  });

  it('첫 조회 실패 후 재시도하면 비어 있는 피드를 안내한다', async () => {
    server.use(
      http.get(feed, () => new HttpResponse(null, { status: 500 }), { once: true }),
      http.get(feed, () => HttpResponse.json({ reviews: [], nextPage: null })),
    );
    renderProvider(<BookFeedPage />);
    expect(screen.getByText('감상을 불러오고 있어요.')).toBeVisible();
    expect(await screen.findByRole('alert')).toHaveTextContent('감상을 불러오지 못했어요.');
    await userEvent.setup().click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('아직 독자들이 남긴 감상이 없어요.')).toBeVisible();
  });

  it('다음 페이지 오류가 나도 이미 읽은 감상은 남기고 실패한 페이지부터 다시 요청한다', async () => {
    const pages: string[] = [];
    server.use(
      http.get(feed, ({ request }) => {
        const page = new URL(request.url).searchParams.get('page')!;
        pages.push(page);
        if (page === '1') return HttpResponse.json(feedReviewsPage1);
        return pages.length === 2
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json(feedReviewsPage2);
      }),
    );
    renderProvider(<BookFeedPage />);
    await screen.findByText(review.content);
    fireEvent.scroll(window);
    expect(await screen.findByRole('alert')).toHaveTextContent('다음 감상을 불러오지 못했어요.');
    expect(screen.getByText(review.content)).toBeVisible();
    await userEvent.setup().click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText(feedReviewsPage2.reviews[0]!.content)).toBeVisible();
    expect(screen.getByText(review.content)).toBeVisible();
    expect(pages).toEqual(['1', '2', '2']);
  });

  it('로그인하면 담은 책을 표시하고 피드를 다시 조회하지 않고 좋아요를 반영한다', async () => {
    const load = vi.fn(() => HttpResponse.json(feedReviewsPage1));
    const reactions = ENV.APP_API_URL + '/api/v1/reviews/' + review.reviewId + '/reactions';
    server.use(
      http.get(feed, load),
      http.get(ENV.APP_API_URL + '/api/v2/libraries', () =>
        HttpResponse.json({
          libraries: [{ items: [{ isbn13: review.isbn13 }] }],
        }),
      ),
      http.post(reactions, () => new HttpResponse(null, { status: 204 })),
      http.delete(reactions, () => new HttpResponse(null, { status: 204 })),
    );
    renderProvider(<BookFeedPage />, { auth: defaultLoggedAuthContextValue });
    const user = userEvent.setup();
    expect(await screen.findByRole('button', { name: '담았어요' })).toBeVisible();
    expect(screen.getByRole('button', { name: '책 담기' })).toBeVisible();
    const like = screen.getAllByRole('button', { name: '좋아요 0' })[0]!;
    await user.click(like);
    expect(await screen.findByRole('button', { name: '좋아요 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(like);
    await waitFor(() => expect(like).toHaveAttribute('aria-pressed', 'false'));
    expect(screen.getAllByRole('button', { name: '좋아요 0' })).toHaveLength(2);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
