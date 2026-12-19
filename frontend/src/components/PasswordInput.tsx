import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { cn } from '../utils/cn';
import { useTheme } from '../context/ThemeContext';

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  error?: string;
  showIcon?: boolean;
}

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  required = false,
  error,
  showIcon = true,
}: PasswordInputProps) {
  const { isDark } = useTheme();
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className={cn(
          'mb-1.5 block text-xs font-medium',
          isDark ? 'text-[#C6D3EA]' : 'text-slate-700',
        )}
      >
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      <div className="relative">
        {showIcon && (
          <Lock
            className={cn(
              'pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2',
              isDark ? 'text-[#94A6C8]' : 'text-slate-400',
            )}
          />
        )}
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn(
            'w-full rounded-2xl border py-2.5 pr-10 text-sm outline-none transition',
            showIcon ? 'pl-10' : 'pl-3.5',
            error
              ? 'border-rose-400/70'
              : isDark
                ? 'border-white/15 focus:border-[#38BDF8]/70 focus:ring-2 focus:ring-[#38BDF8]/20'
                : 'border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/15',
            isDark
              ? 'bg-[#080F1F]/75 text-[#F4F7FC] placeholder-[#7E92B8]'
              : 'bg-white text-slate-900 placeholder-slate-400',
          )}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className={cn(
            'absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 transition',
            isDark ? 'text-[#94A6C8] hover:bg-white/10 hover:text-white' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700',
          )}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="mt-1 text-[11px] text-rose-500">{error}</p>}
    </div>
  );
}
