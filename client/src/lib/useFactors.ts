import { useCallback, useMemo, useState } from 'react';
import { api } from './api';
import { useResource } from './useResource';
import type { Factor } from '../types';

export function useFactors() {
  const resource = useResource(() => api.get<{ factors: Factor[] }>('/factors'), []);
  const [extra, setExtra] = useState<Factor[]>([]);

  const factors = useMemo(() => {
    const base = resource.data?.factors ?? [];
    const known = new Set(base.map((f) => f.id));
    return [...base, ...extra.filter((f) => !known.has(f.id))];
  }, [resource.data, extra]);

  const addCustom = useCallback(async (label: string) => {
    const result = await api.post<{ factor: Factor }>('/factors', { label });
    setExtra((prev) => [...prev, result.factor]);
    return result.factor;
  }, []);

  return {
    factors,
    loading: resource.loading,
    error: resource.error,
    reload: resource.reload,
    addCustom,
  };
}
