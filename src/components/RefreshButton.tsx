import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { cn } from '../utils/cn';
import { useTheme } from '../context/ThemeContext';

interface RefreshButtonProps {
  onRefresh: () => void | Promise<unknown>;
  label?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function RefreshButton({
  onRefresh,
  label = 'Refresh',
  className,
  size = 'md',
}: RefreshButtonProps) {
  const { isDark } = useTheme();
  const [spinning, setSpinning] = useState(false);

  const handleClick = async () => {
    if (spinning) return;
    setSpinning(true);
    const start = Date.now();
    try {
      await Promise.resolve(onRefresh());
    } finally {
      const elapsed = Date.now() - start;
      const wait = Math.max(0, 620 - elapsed);
      window.setTimeout(() => setSpinning(false), wait);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      aria-busy={spinning}
      className={cn(
        'group relative inline-flex items-center gap-1.5 overflow-hidden rounded-full border font-medium transition-all active:scale-95',
        size === 'sm' ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2 text-xs',
        spinning
          ? isDark
            ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#7BE9FF] shadow-[0_0_20px_-6px_rgba(56,189,248,0.65)]'
            : 'border-blue-400 bg-blue-50 text-blue-700 shadow-[0_0_18px_-6px_rgba(29,78,216,0.45)]'
          : isDark
            ? 'border-white/15 bg-[#080F1F]/70 text-[#C6D3EA] hover:border-[#38BDF8]/45 hover:text-white'
            : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-700',
        className,
      )}
    >
      {spinning && (
        <span
          aria-hidden="true"
          className="refresh-sweep pointer-events-none absolute inset-0"
        />
      )}
      <RefreshCw
        className={cn(
          size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5',
          'relative z-10 transition-transform',
          spinning ? 'animate-civix-spin' : 'group-hover:rotate-45',
        )}
      />
      <span className="relative z-10">{spinning ? 'Syncing...' : label}</span>
    </button>
  );
}
