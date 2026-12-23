import { useState, useEffect, useCallback, useRef } from 'react';

import type { Options, Status, Result, InfiniteData } from './useInfiniteLoadData.types';
import { RequestAjaxError } from '../http/requestAjaxError';

export const useInfiniteLoadData = <TData = unknown>({
  queryFn,
  initialPageParam,
  getNextPageParam,
}: Options<TData>): Result<TData> => {
  const [status, setStatus] = useState<Status<TData>>({
    status: 'idle',
    data: null,
    error: null,
  });

  const pages = useRef<InfiniteData<TData> | null>(null);
  const requestId = useRef(0);
  const pending = useRef(false);

  const load = useCallback(
    async (pageParam: number, previous: InfiniteData<TData> | null) => {
      const id = ++requestId.current;
      pending.current = true;
      setStatus({ status: 'loading', data: previous, error: null });

      try {
        const page = await queryFn({ pageParam });
        if (id !== requestId.current) return;
        const data = {
          pages: [...(previous?.pages ?? []), page],
          pageParams: [...(previous?.pageParams ?? []), pageParam],
        };
        pages.current = data;
        setStatus({ status: 'success', data, error: null });
        return page;
      } catch (error) {
        if (id !== requestId.current) return;
        setStatus({
          status: 'error',
          data: previous,
          error: error instanceof RequestAjaxError ? error.data : error,
        });
        return undefined;
      } finally {
        if (id === requestId.current) pending.current = false;
      }
    },
    [queryFn],
  );

  const refetch = useCallback(() => {
    pages.current = null;
    return load(initialPageParam, null);
  }, [load, initialPageParam]);

  const fetchNextPage = useCallback(async () => {
    const previous = pages.current;
    if (pending.current || !previous) return;
    const next = getNextPageParam(previous.pages[previous.pages.length - 1] ?? null);
    if (!next || previous.pageParams.includes(next)) return;
    return load(next, previous);
  }, [load, getNextPageParam]);

  useEffect(() => {
    void refetch();
    return () => {
      requestId.current++;
    };
  }, [refetch]);

  return { status, refetch, fetchNextPage };
};
