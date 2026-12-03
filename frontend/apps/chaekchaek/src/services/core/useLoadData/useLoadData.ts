import { useState, useEffect, useCallback, useRef } from 'react';

import type { Options, Status, Result } from './useLoadData.types';
import { RequestAjaxError } from '../http/requestAjaxError';

export const useLoadData = <TData = unknown>({ queryFn }: Options<TData>): Result<TData> => {
  const [status, setStatus] = useState<Status<TData>>({
    status: 'idle',
    data: null,
    error: null,
  });

  const latestRequestIdRef = useRef(0);

  const fetchData = useCallback(async (): Promise<TData | void> => {
    latestRequestIdRef.current += 1;
    const requestId = latestRequestIdRef.current;

    setStatus((prev) => ({
      ...prev,
      status: 'loading',
    }));

    try {
      const data = (await queryFn()) as TData;
      // 나중에 보낸 요청이 있으면 늦게 도착한 이전 응답으로 덮어쓰지 않는다.
      if (requestId !== latestRequestIdRef.current) return data;

      setStatus({
        status: 'success',
        data: data,
        error: null,
      });
      return data;
    } catch (error) {
      if (requestId !== latestRequestIdRef.current) return undefined;

      setStatus({
        status: 'error',
        data: null,
        error: error instanceof RequestAjaxError ? error?.data : error,
      });
    }
  }, [queryFn]);

  const refetch = useCallback(() => {
    return fetchData();
  }, [fetchData]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { status, refetch };
};
