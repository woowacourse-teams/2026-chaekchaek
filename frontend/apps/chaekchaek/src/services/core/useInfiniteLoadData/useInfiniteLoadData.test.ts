import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { useInfiniteLoadData } from './useInfiniteLoadData';

it('정렬을 바꾼 후 늦게 도착한 이전 요청이 새 감상 목록을 덮지 않는다', async () => {
  let finish!: (value: string) => void;
  const pending = new Promise<string>((resolve) => {
    finish = resolve;
  });
  const oldQuery = () => pending;
  const newQuery = async () => '인기순';
  const { result, rerender } = renderHook(
    (queryFn) => useInfiniteLoadData({ queryFn, initialPageParam: 1, getNextPageParam: () => 2 }),
    { initialProps: oldQuery },
  );
  rerender(newQuery);
  await waitFor(() => expect(result.current.status.data?.pages).toEqual(['인기순']));
  await act(async () => finish('최신순'));
  expect(result.current.status.data?.pages).toEqual(['인기순']);
});

it('스크롤 이벤트가 겹치거나 이미 받은 페이지가 반환돼도 중복해서 요청하지 않는다', async () => {
  const queryFn = vi.fn(async ({ pageParam }: { pageParam: number }) => pageParam);
  const { result } = renderHook(() =>
    useInfiniteLoadData({
      queryFn,
      initialPageParam: 1,
      getNextPageParam: () => 2,
    }),
  );
  await waitFor(() => expect(result.current.status.data?.pages).toEqual([1]));
  await act(async () => {
    await Promise.all([result.current.fetchNextPage(), result.current.fetchNextPage()]);
    await result.current.fetchNextPage();
  });
  expect(queryFn).toHaveBeenCalledTimes(2);
  expect(result.current.status.data?.pages).toEqual([1, 2]);
});
