import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiError } from './api';

export interface ResourceState<T> {
  data: T | null;
  loading: boolean;
  error: ApiError | null;
  reload: () => void;
  setData: (updater: T | ((prev: T | null) => T | null)) => void;
}

/**
 * Небольшой загрузчик данных с состояниями загрузка / ошибка / успех.
 * fn намеренно читается из ref, чтобы не пересоздавать эффект на каждый рендер.
 */
export function useResource<T>(fn: () => Promise<T>, deps: unknown[], options: { skip?: boolean } = {}): ResourceState<T> {
  const { skip = false } = options;
  const [data, setDataState] = useState<T | null>(null);
  const [loading, setLoading] = useState(!skip);
  const [error, setError] = useState<ApiError | null>(null);
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (skip) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    fnRef.current()
      .then((result) => {
        if (!alive) return;
        setDataState(result);
        setLoading(false);
      })
      .catch((err: ApiError) => {
        if (!alive) return;
        setError(err);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, skip]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((updater: T | ((prev: T | null) => T | null)) => {
    setDataState((prev) => (typeof updater === 'function' ? (updater as (p: T | null) => T | null)(prev) : updater));
  }, []);

  return { data, loading, error, reload, setData };
}
