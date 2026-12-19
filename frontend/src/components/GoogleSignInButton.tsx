import { Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';
import { useTheme } from '../context/ThemeContext';

interface GoogleSignInButtonProps {
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}

export function GoogleSignInButton({
  onClick,
  loading = false,
  disabled = false,
  label = 'Continue with Google',
}: GoogleSignInButtonProps) {
  const { isDark } = useTheme();

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        'flex w-full items-center justify-center gap-2.5 rounded-full border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60',
        isDark
          ? 'border-white/18 bg-white/[0.06] text-[#F4F7FC] hover:border-white/30 hover:bg-white/[0.12]'
          : 'border-slate-300 bg-white text-slate-800 shadow-xs hover:bg-slate-50',
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
          />
          <path
            fill="#4285F4"
            d="M21.6 14.3c0-.5-.1-.9-.1-1.3H12v3.9h5.5c-.3 1.4-1.2 2.5-2.4 3.2l3.4 2.6c2-1.8 3.1-4.6 3.1-8.4z"
          />
          <path
            fill="#FBBC05"
            d="M6 14.1A5.9 5.9 0 0 1 5.7 12c0-.7.1-1.4.3-2.1L2.5 7.2A9.6 9.6 0 0 0 2.4 12c0 1.6.4 3.1 1.1 4.4l2.5-2.3z"
          />
          <path
            fill="#34A853"
            d="M12 21.6c2.6 0 4.8-.9 6.5-2.4l-3.4-2.6c-.9.6-2 1-3.1 1-2.4 0-4.4-1.6-5.1-3.8L3.5 16.4C5.1 19.5 8.3 21.6 12 21.6z"
          />
        </svg>
      )}
      <span>{loading ? 'Connecting to Google...' : label}</span>
    </button>
  );
}
