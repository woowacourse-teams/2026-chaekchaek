import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { renderProvider } from '@/test/utils/render';

import { BooksPage } from './BooksPage';
import { harrySearchPage1, harrySearchPage2 } from './BooksPage.fixtures';

const api = ENV.APP_API_URL + '/api/v1';
const firstReview = {
  bookId: 47,
  isbn13: '9788925588650',
  bookTitle: '마션',
  bookCoverImageUrl: 'https://example.com/cover.jpg',
  author: { displayName: '독자' },
  content: '다시 읽고 싶은 책',
};

describe('모바일 발견', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 767px)' }));
    server.use(
      http.get(api + '/home/popular-books', () => HttpResponse.json({ books: [] })),
      http.get(api + '/home/latest-reviews', () => HttpResponse.json({ reviews: [] })),
      http.get(api + '/books', () => HttpResponse.json(harrySearchPage1)),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem('chaekchaek.recentSearches');
  });

  it('발견에서 입력만 하면 인기 책과 스포일러 없는 감상을 유지하고 추가 요청을 보내지 않는다', async () => {
    const popular = vi.fn(() => HttpResponse.json({ books: harrySearchPage1.items.slice(0, 3) }));
    const latest = vi.fn(() =>
      HttpResponse.json({
        reviews: [firstReview, { ...firstReview, isSpoiler: true, content: '숨길 결말' }],
      }),
    );
    const search = vi.fn(() => HttpResponse.json(harrySearchPage1));
    server.use(
      http.get(api + '/home/popular-books', popular),
      http.get(api + '/home/latest-reviews', latest),
      http.get(api + '/books', search),
    );
    renderProvider(<BooksPage />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox', { name: '책 검색' });
    expect(input).not.toHaveFocus();
    await user.type(input, '해리');
    expect(await screen.findByText(firstReview.content)).toBeVisible();
    expect(screen.queryByText('숨길 결말')).not.toBeInTheDocument();
    const books = within(screen.getByRole('region', { name: '감상이 많은 책' }));
    expect(books.getAllByRole('link')).toHaveLength(3);
    expect(books.getByText('감상 1').closest('a')).toHaveAttribute('href', '/books/9791193790403');
    expect(latest).toHaveBeenCalledTimes(1);
    expect(popular).toHaveBeenCalledTimes(1);
    expect(search).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '검색' }));
    expect(await screen.findByText('검색 결과 11건')).toBeVisible();
    expect(screen.queryByText(firstReview.content)).not.toBeInTheDocument();
    expect(screen.getByText('해리 G. 프랭크퍼트 지음, 이윤 옮김')).toBeVisible();
    expect(screen.getByText('필로소픽, 2026')).toBeVisible();
    expect(screen.getAllByRole('button', { name: '책 담기' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: '담았어요' }).length).toBeGreaterThan(0);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('키보드로 마지막 글자를 지우면 검색 결과를 비우고 발견으로 돌아간다', async () => {
    const user = userEvent.setup();
    renderProvider(<BooksPage />);
    const input = screen.getByRole('textbox', { name: '책 검색' });
    await user.type(input, '책{Enter}');
    await screen.findByText('검색 결과 11건');
    await user.type(input, '{Backspace}');
    expect(input).toHaveValue('');
    expect(await screen.findByText('방금 기록된 감상')).toBeVisible();
    expect(screen.queryByText('검색 결과 11건')).not.toBeInTheDocument();
  });

  it('검색어를 지워도 최근 검색이 남고, 재검색과 개별 삭제, 전체 삭제를 지원한다', async () => {
    const user = userEvent.setup();
    const view = renderProvider(<BooksPage />);
    const input = screen.getByRole('textbox', { name: '책 검색' });
    await user.type(input, '  해리 {Enter}');
    await screen.findByText('검색 결과 11건');
    await user.click(screen.getByRole('button', { name: '검색어 지우기' }));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.getByText('방금 기록된 감상')).toBeVisible();
    await user.type(input, '마션{Enter}');
    await screen.findByText('검색 결과 11건');
    view.unmount();

    renderProvider(<BooksPage />);
    const history = within(screen.getByRole('region', { name: '최근 검색' }));
    await user.click(history.getByRole('button', { name: '해리' }));
    await screen.findByText('검색 결과 11건');
    expect(screen.getByRole('textbox', { name: '책 검색' })).toHaveValue('해리');
    expect(history.getAllByRole('listitem')).toHaveLength(2);
    await user.click(history.getByRole('button', { name: '해리 검색 기록 삭제' }));
    expect(history.queryByRole('button', { name: '해리' })).toBeNull();
    await user.click(history.getByRole('button', { name: '전체 삭제' }));
    expect(screen.queryByRole('region', { name: '최근 검색' })).toBeNull();
    expect(localStorage.getItem('chaekchaek.recentSearches')).toBeNull();
    expect(screen.getByText('검색 결과 11건')).toBeVisible();
  });

  it('검색 결과로 바로 들어가거나 상세에서 복귀할 때 발견용 API를 호출하지 않는다', async () => {
    const popular = vi.fn(() => HttpResponse.json({ books: [] }));
    const latest = vi.fn(() => HttpResponse.json({ reviews: [] }));
    server.use(
      http.get(api + '/home/popular-books', popular),
      http.get(api + '/home/latest-reviews', latest),
      http.get(api + '/books', () => HttpResponse.json(harrySearchPage2)),
    );
    function Detail() {
      const navigate = useNavigate();
      return <button onClick={() => navigate(-1)}>뒤로</button>;
    }
    renderProvider(
      <Routes>
        <Route path="/books" element={<BooksPage />} />
        <Route path="/books/:isbn" element={<Detail />} />
      </Routes>,
      { initialEntries: ['/books?query=해리&page=2'] },
    );
    const user = userEvent.setup();
    await user.click(await screen.findByText('해리 포터 5~7부 세트'));
    await user.click(screen.getByText('뒤로'));
    await screen.findByText('해리 포터 5~7부 세트');
    expect(screen.getByRole('textbox', { name: '책 검색' })).toHaveValue('해리');
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
    expect(popular).not.toHaveBeenCalled();
    expect(latest).not.toHaveBeenCalled();
  });
});
