import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { HealthResponse } from '../types/contract';
import { apiClient } from '../services/api';

interface DataSourceContextValue {
  backendOnline: boolean;
  checkingHealth: boolean;
  health: HealthResponse | null;
  lastError: string | null;
  dataVersion: number;
  bumpDataVersion: () => void;
  refreshHealth: () => Promise<void>;
}

const DataSourceContext = createContext<DataSourceContextValue | null>(null);

export function DataSourceProvider({ children }: { children: ReactNode }) {
  const [backendOnline, setBackendOnline] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(true);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  const refreshHealth = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const res = await apiClient.health();
      setHealth(res);
      setBackendOnline(res.status === 'ok');
      setLastError(null);
    } catch (err) {
      setHealth(null);
      setBackendOnline(false);
      setLastError(err instanceof Error ? err.message : 'Backend unreachable');
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  return (
    <DataSourceContext.Provider
      value={{
        backendOnline,
        checkingHealth,
        health,
        lastError,
        dataVersion,
        bumpDataVersion,
        refreshHealth,
      }}
    >
      {children}
    </DataSourceContext.Provider>
  );
}

export function useDataSource(): DataSourceContextValue {
  const ctx = useContext(DataSourceContext);
  if (!ctx) throw new Error('useDataSource must be used within DataSourceProvider');
  return ctx;
}
