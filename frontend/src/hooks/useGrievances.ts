import { useCallback, useEffect, useState } from 'react';
import type { Grievance, GrievanceFilters } from '../types/contract';
import { useDataSource } from '../context/DataSourceContext';
import { fetchGrievances } from '../services/civicService';

export function useGrievances(filters?: GrievanceFilters) {
  const { dataVersion } = useDataSource();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filtersKey = JSON.stringify(filters ?? {});

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const parsedFilters = JSON.parse(filtersKey) as GrievanceFilters;
      const data = await fetchGrievances(parsedFilters);
      setGrievances(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load grievances from backend.');
    } finally {
      setLoading(false);
    }
  }, [filtersKey]);

  useEffect(() => {
    void reload();
  }, [reload, dataVersion]);

  return { grievances, loading, error, isDemoData: false, reload };
}
