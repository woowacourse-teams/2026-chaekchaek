import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

import { server } from '@/mocks/msw/server';
import { http, HttpResponse } from 'msw';

import { ENV } from '@/configs/env';

import { renderProvider } from '@/test/utils/render';

import { SearchPanel } from './SearchPanel';

describe('SearchPanel', () => {
  const scrollToDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');

  // jsdom에 없는 스크롤 API만 대체하고 테스트가 끝나면 원래 상태로 복구한다.
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    if (scrollToDescriptor) {
      Object.defineProperty(HTMLElement.prototype, 'scrollTo', scrollToDescriptor);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
    }
  });

  it('입력을 멈추고 300ms가 지나면 마지막 검색어로 한 번만 검색한다', async () => {
    const searchedQueries: (string | null)[] = [];
    server.use(
      http.get(`${ENV.APP_API_URL}/api/v1/books`, ({ request }) => {
        searchedQueries.push(new URL(request.url).searchParams.get('query'));
        return HttpResponse.json({ totalCount: 0, nextPage: null, items: [] });
      }),
      http.get(`${ENV.APP_API_URL}/api/v1/libraries/1`, () =>
        HttpResponse.json({ libraryId: 1, name: '책장', maxSize: 30, items: [] }),
      ),
    );

    renderProvider(<SearchPanel libraryId={1} onSubmit={vi.fn()} />);
    const input = screen.getByPlaceholderText('책 제목이나 작가를 검색하세요');
    // 패널이 열릴 때 보내는 요청을 제외하고 입력으로 생긴 요청만 확인한다.
    await waitFor(() => expect(searchedQueries).toHaveLength(1));
    searchedQueries.length = 0;

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fireEvent.change(input, { target: { value: '해' } });
    act(() => {
      vi.advanceTimersByTime(299);
    });
    fireEvent.change(input, { target: { value: '해리' } });
    expect(input).toHaveValue('해리');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    vi.useRealTimers();

    await waitFor(() => expect(searchedQueries).toEqual(['해리']));
  });
});
