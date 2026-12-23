import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';

import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Rating } from '@chaekchaek/design-system';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

import { server } from '@/mocks/msw/server';
import { http, HttpResponse } from 'msw';

import { ENV } from '@/configs/env';

import { defaultLoggedAuthContextValue, renderProvider } from '@/test/utils/render';

import { BookDetailPage } from './BookDetailPage';
import {
  bookInLibraryResponse,
  bookNotInLibraryResponse,
  emptyBookReviewsResponse,
} from './BookDetailPage.fixtures';

describe('BookDetailPage', () => {
  it.each([
    { ratingCount: 0, averageRating: 0, label: '별점 없음' },
    { ratingCount: 2, averageRating: 4, label: '★ 0 / 4' },
    { ratingCount: 2, averageRating: 0, label: '★ 0 / 0' },
    { ratingCount: null, averageRating: 0, label: '★ 0 / 0' },
  ])(
    '별점 수 $ratingCount, 평균 $averageRating일 때 $label을 표시한다',
    async ({ ratingCount, averageRating, label }) => {
      server.use(
        http.get(`${ENV.APP_API_URL}/api/v2/books/by-isbn/${bookNotInLibraryResponse.isbn13}`, () =>
          HttpResponse.json({ ...bookNotInLibraryResponse, ratingCount, averageRating }),
        ),
        http.get(`${ENV.APP_API_URL}/api/v1/books/${bookNotInLibraryResponse.bookId}/reviews`, () =>
          HttpResponse.json(structuredClone(emptyBookReviewsResponse)),
        ),
      );
      renderProvider(
        <Routes>
          <Route path="/books/:isbn" element={<BookDetailPage />} />
        </Routes>,
        { initialEntries: [`/books/${bookNotInLibraryResponse.isbn13}`] },
      );

      await screen.findByText(bookNotInLibraryResponse.title);
      expect(screen.getByText(label)).toBeVisible();
      if (ratingCount !== 0) {
        expect(screen.queryByText('별점 없음')).not.toBeInTheDocument();
      }
    },
  );

  it('책이 책장에 담겨 있지 않은 경우 내 서재에 담기 버튼이 보인다', async () => {
    server.use(
      http.get(`${ENV.APP_API_URL}/api/v2/books/by-isbn/${bookNotInLibraryResponse.isbn13}`, () =>
        HttpResponse.json(structuredClone(bookNotInLibraryResponse)),
      ),
      http.get(`${ENV.APP_API_URL}/api/v1/books/${bookNotInLibraryResponse.bookId}/reviews`, () =>
        HttpResponse.json(structuredClone(emptyBookReviewsResponse)),
      ),
    );

    // 책장에 담지 않은 책의 상세 페이지에 방문한다.
    renderProvider(
      <Routes>
        <Route path="/books/:isbn" element={<BookDetailPage />} />
      </Routes>,
      {
        auth: defaultLoggedAuthContextValue,
        initialEntries: [`/books/${bookNotInLibraryResponse.isbn13}`],
      },
    );

    // 책 상세 정보와 내 서재에 담기 버튼이 표시되는지 확인한다.
    expect(await screen.findByText(bookNotInLibraryResponse.title)).toBeVisible();
    expect(await screen.findByRole('button', { name: '내 서재에 담기' })).toBeVisible();
  });

  it('책이 책장에 담겨 있는 경우 담았어요 버튼이 보인다', async () => {
    server.use(
      http.get(`${ENV.APP_API_URL}/api/v2/books/by-isbn/${bookInLibraryResponse.isbn13}`, () =>
        HttpResponse.json(structuredClone(bookInLibraryResponse)),
      ),
      http.get(`${ENV.APP_API_URL}/api/v1/books/${bookInLibraryResponse.bookId}/reviews`, () =>
        HttpResponse.json(structuredClone(emptyBookReviewsResponse)),
      ),
    );

    // 책장에 담은 책의 상세 페이지에 방문한다.
    renderProvider(
      <Routes>
        <Route path="/books/:isbn" element={<BookDetailPage />} />
      </Routes>,
      {
        auth: defaultLoggedAuthContextValue,
        initialEntries: [`/books/${bookInLibraryResponse.isbn13}`],
      },
    );

    // 책 상세 정보와 담았어요 버튼이 표시되는지 확인한다.
    expect(await screen.findByText(bookInLibraryResponse.title)).toBeVisible();
    expect(await screen.findByRole('button', { name: '담았어요' })).toBeVisible();
  });
});

it('별점 입력은 키보드로 선택하고 읽기 전용 별점은 탭으로 건너뛴다', async () => {
  function Ratings() {
    const [value, setValue] = useState(0);
    return (
      <>
        <Rating value={3} />
        <Rating value={value} onChange={setValue} />
      </>
    );
  }
  renderProvider(<Ratings />);
  const user = userEvent.setup();
  await user.tab();
  expect(screen.getByRole('radio', { name: '1점' })).toHaveFocus();
  await user.keyboard(' {ArrowRight}');
  expect(screen.getByRole('radio', { name: '2점' })).toBeChecked();
  expect(screen.getAllByRole('radio')).toHaveLength(5);
});

describe('모바일 책 상세', () => {
  const book = bookNotInLibraryResponse;
  const renderDetail = () =>
    renderProvider(
      <Routes>
        <Route path="/books/:isbn" element={<BookDetailPage />} />
      </Routes>,
      { auth: defaultLoggedAuthContextValue, initialEntries: [`/books/${book.isbn13}`] },
    );

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 767px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('도서와 감상 조회가 각각 실패하면 해당 요청을 다시 시도할 수 있다', async () => {
    const user = userEvent.setup();
    const detailUrl = `${ENV.APP_API_URL}/api/v2/books/by-isbn/${book.isbn13}`;
    const reviewsUrl = `${ENV.APP_API_URL}/api/v1/books/${book.bookId}/reviews`;
    server.use(
      http.get(detailUrl, () => HttpResponse.error(), { once: true }),
      http.get(detailUrl, () => HttpResponse.json(book)),
      http.get(reviewsUrl, () => HttpResponse.error(), { once: true }),
      http.get(reviewsUrl, () => HttpResponse.json(emptyBookReviewsResponse)),
    );
    renderDetail();
    expect(await screen.findByText('책 정보를 불러오지 못했어요.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('감상을 불러오지 못했어요.')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1, name: book.title })).toBeVisible();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('아직 이 책에 남긴 감상이 없어요.')).toBeVisible();
  });

  it('책 정보를 접어 두고 인기순으로 감상을 불러온 뒤 정렬과 내 감상 선택을 반영한다', async () => {
    const user = userEvent.setup();
    const purchaseUrl = 'https://www.yes24.com/product/goods/101375809';
    server.use(
      http.get(`${ENV.APP_API_URL}/api/v2/books/by-isbn/${book.isbn13}`, () =>
        HttpResponse.json({ ...book, averageRating: 4, ratingCount: 2, purchaseUrl }),
      ),
      http.get(`${ENV.APP_API_URL}/api/v1/books/${book.bookId}/reviews`, ({ request }) => {
        const query = new URL(request.url).searchParams;
        if (query.get('feed') === 'MINE') return HttpResponse.json(emptyBookReviewsResponse);
        return HttpResponse.json({
          nextPage: null,
          totalCount: 1,
          items: [
            {
              reviewId: 19,
              author: { displayName: '독자', mine: false },
              createdAt: '2026-01-01',
              content: query.get('sort') === 'POPULAR' ? '많이 공감한 감상' : '최근 감상',
              likeCount: 1,
              replyCount: 0,
              isSpoiler: false,
            },
          ],
        });
      }),
      http.get(`${ENV.APP_API_URL}/api/v1/reviews/19/replies`, () =>
        HttpResponse.json(emptyBookReviewsResponse),
      ),
    );

    renderDetail();

    expect(await screen.findByText('많이 공감한 감상')).toBeVisible();
    expect(screen.getByRole('heading', { name: '감상 1' })).toBeVisible();
    expect(screen.getByRole('button', { name: '책 담기' })).toBeVisible();
    expect(screen.getByText('평균 별점')).toHaveTextContent('4.0');
    expect(screen.getByText(book.description)).not.toBeVisible();
    await user.click(screen.getByText('책 정보'));
    expect(screen.getByText(book.description)).toBeVisible();
    expect(screen.getByRole('link', { name: /yes24/ })).toHaveAttribute('href', purchaseUrl);
    const sort = screen.getByRole('combobox', { name: '감상 정렬' });
    expect(sort).toHaveValue('POPULAR');
    await user.selectOptions(sort, 'LATEST');
    expect(await screen.findByText('최근 감상')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '내 감상' }));
    expect(await screen.findByText('아직 내가 남긴 감상이 없어요.')).toBeVisible();
    expect(sort).toHaveValue('LATEST');
  });

  it('도서 ID나 별점이 없어도 ISBN으로 감상 작성을 열 수 있다', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${ENV.APP_API_URL}/api/v2/books/by-isbn/${book.isbn13}`, () =>
        HttpResponse.json({
          ...book,
          bookId: null,
          ratingCount: null,
          averageRating: null,
          publishedDate: null,
          coverImageUrl: null,
          translators: [],
          purchaseUrl: 'javascript:void(0)',
        }),
      ),
    );

    renderDetail();

    expect(await screen.findByText('별점 없음')).toBeVisible();
    await user.click(screen.getByText('책 정보'));
    expect(screen.queryByRole('link', { name: /yes24/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /이 순간의 감상 남기기/ }));
    expect(await screen.findByRole('dialog')).toBeVisible();
  });
});
