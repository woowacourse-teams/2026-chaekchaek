import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';

import { ENV } from '@/configs/env';
import { server } from '@/mocks/msw/server';
import { renderProvider } from '@/test/utils/render';

import { LatestReviews } from './components/LatestReviews';
import { PopularBooks } from './components/PopularBooks';

it('홈의 두 목록을 각각 다시 요청하고 성공한 목록은 유지한다', async () => {
  const api = ENV.APP_API_URL + '/api/v1/home';
  const books = vi.fn(() => HttpResponse.json({ books: [] }));
  const reviews = vi.fn(() => HttpResponse.json({ reviews: [] }));
  server.use(
    http.get(api + '/popular-books', () => HttpResponse.error(), { once: true }),
    http.get(api + '/latest-reviews', () => HttpResponse.error(), { once: true }),
    http.get(api + '/popular-books', books),
    http.get(api + '/latest-reviews', reviews),
  );
  renderProvider(
    <>
      <PopularBooks />
      <LatestReviews />
    </>,
  );
  const user = userEvent.setup();
  const retry = await screen.findByRole('button', { name: '인기 도서 다시 불러오기' });
  expect(await screen.findByText('최근 감상을 불러오지 못했어요.')).toBeVisible();
  await user.click(retry);
  await waitFor(() => expect(books).toHaveBeenCalledTimes(1));
  expect(reviews).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: '최근 감상 다시 불러오기' }));
  await waitFor(() => expect(reviews).toHaveBeenCalledTimes(1));
  expect(books).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByText(/불러오지 못했어요/)).not.toBeInTheDocument());
});
