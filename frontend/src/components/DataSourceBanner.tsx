import { RefreshCw, WifiOff } from 'lucide-react';
import { useDataSource } from '../context/DataSourceContext';
import { API_BASE_URL } from '../services/config';

export function DataSourceBanner() {
  const { checkingHealth, backendOnline, refreshHealth } = useDataSource();

  if (checkingHealth || backendOnline) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FF5B6E]/40 bg-[#FF5B6E]/10 px-4 py-2.5 text-xs text-[#FFD1D7] backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        <WifiOff className="h-4 w-4 shrink-0 text-[#FF5B6E]" />
        <span>
          <strong className="font-mono tracking-wide text-[#FF8C9A]">BACKEND OFFLINE:</strong>{' '}
          Unable to reach <code>{API_BASE_URL}</code>. Start the FastAPI server for live database & NVIDIA NIM agent execution.
        </span>
      </div>
      <button
        type="button"
        onClick={() => void refreshHealth()}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#FF5B6E]/45 bg-[#080F1F]/60 px-3 py-1 font-medium text-[#FFD1D7] transition hover:bg-[#FF5B6E]/25"
      >
        <RefreshCw className="h-3 w-3" />
        Retry Connection
      </button>
    </div>
  );
}
