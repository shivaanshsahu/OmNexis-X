import { useCallback, useEffect, useState } from 'react';
import type { GrievanceDetailResponse } from '../types/contract';
import { useDataSource } from '../context/DataSourceContext';
import { fetchGrievanceDetail } from '../services/civicService';

export function useGrievanceDetail(id: string | undefined) {
  const { dataVersion } = useDataSource();
  const [detail, setDetail] = useState<GrievanceDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGrievanceDetail(id);
      setDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load grievance details.');
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void reload();
  }, [reload, dataVersion]);

  return { detail, setDetail, loading, error, isDemoData: false, reload };
}
