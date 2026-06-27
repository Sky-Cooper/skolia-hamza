import { useEffect, useState } from 'react';
import { ApiError } from './api';

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

interface Options {
  forbiddenMessage?: string;
  errorMessage?: string;
}

/**
 * Reusable paginated-list hook for DRF list endpoints.
 * Refetches on page change; resets to page 1 when `deps` change.
 */
export function usePaginatedList<T>(
  fetcher: (page: number) => Promise<Page<T>>,
  deps: unknown[],
  opts: Options = {},
) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<T[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setPage(1); }, deps);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetcher(page)
      .then((res) => {
        if (!active) return;
        setData(res.results);
        setCount(res.count);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError && err.status === 403
            ? opts.forbiddenMessage ?? 'Accès réservé.'
            : opts.errorMessage ?? 'Impossible de charger les données.',
        );
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, ...deps]);

  return { data, count, page, setPage, loading, error };
}
