import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '../utils/cn';
import { useTheme } from '../context/ThemeContext';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
}

interface SearchableSelectProps {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  helperText?: string;
  emptyText?: string;
  onChange: (value: string, option?: SelectOption) => void;
}

export function SearchableSelect({
  id,
  label,
  value,
  options,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  disabled = false,
  required = false,
  error,
  helperText,
  emptyText = 'No matching options found.',
  onChange,
}: SearchableSelectProps) {
  const { isDark } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q)),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 20);
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleSelect = (opt: SelectOption) => {
    onChange(opt.value, opt);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className={cn(
          'mb-1.5 block text-xs font-medium',
          isDark ? 'text-[#C6D3EA]' : 'text-slate-700',
        )}
      >
        {label} {required && <span className="text-rose-500">*</span>}
      </label>

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm transition outline-none',
          disabled && 'cursor-not-allowed opacity-55',
          error
            ? 'border-rose-400/70'
            : open
              ? isDark
                ? 'border-[#38BDF8]/70 ring-2 ring-[#38BDF8]/20'
                : 'border-blue-600 ring-2 ring-blue-500/15'
              : isDark
                ? 'border-white/15 hover:border-white/25'
                : 'border-slate-300 hover:border-slate-400',
          isDark ? 'bg-[#080F1F]/75 text-[#F4F7FC]' : 'bg-white text-slate-900',
        )}
      >
        <span className={cn('min-w-0 flex-1 truncate', !selected && (isDark ? 'text-[#7E92B8]' : 'text-slate-400'))}>
          {selected ? (
            <span className="flex items-center gap-2 truncate">
              <span className="truncate">{selected.label}</span>
              {selected.badge && (
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium',
                    isDark ? 'bg-white/10 text-[#C6D3EA]' : 'bg-slate-100 text-slate-600',
                  )}
                >
                  {selected.badge}
                </span>
              )}
            </span>
          ) : (
            placeholder
          )}
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {value && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label={`Clear ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange('', undefined);
                setQuery('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange('', undefined);
                }
              }}
              className={cn(
                'rounded-full p-0.5 transition',
                isDark ? 'text-[#94A6C8] hover:bg-white/10 hover:text-white' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700',
              )}
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 transition-transform',
              open && 'rotate-180',
              isDark ? 'text-[#94A6C8]' : 'text-slate-500',
            )}
          />
        </span>
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          className={cn(
            'absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border shadow-2xl',
            isDark
              ? 'border-white/15 bg-[#0D182E] shadow-black/60'
              : 'border-slate-200 bg-white shadow-slate-900/15',
          )}
        >
          <div
            className={cn(
              'flex items-center gap-2 border-b px-3 py-2',
              isDark ? 'border-white/10 bg-[#080F1F]/70' : 'border-slate-100 bg-slate-50',
            )}
          >
            <Search className={cn('h-3.5 w-3.5 shrink-0', isDark ? 'text-[#94A6C8]' : 'text-slate-400')} />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className={cn(
                'w-full bg-transparent text-xs outline-none',
                isDark ? 'text-[#F4F7FC] placeholder-[#7E92B8]' : 'text-slate-900 placeholder-slate-400',
              )}
            />
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <p className={cn('px-3 py-4 text-center text-xs', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
                {emptyText}
              </p>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt)}
                    className={cn(
                      'flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition',
                      isSelected
                        ? isDark
                          ? 'bg-[#3B82F6]/25 text-white'
                          : 'bg-blue-50 text-blue-900'
                        : isDark
                          ? 'text-[#E2EBFA] hover:bg-white/8'
                          : 'text-slate-700 hover:bg-slate-100',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">{opt.label}</span>
                        {opt.badge && (
                          <span
                            className={cn(
                              'shrink-0 rounded-full px-1.5 py-0.5 text-[10px]',
                              isDark ? 'bg-white/10 text-[#C6D3EA]' : 'bg-slate-100 text-slate-600',
                            )}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.sublabel && (
                        <p className={cn('mt-0.5 truncate text-[11px]', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
                          {opt.sublabel}
                        </p>
                      )}
                    </div>
                    {isSelected && <Check className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', isDark ? 'text-[#38BDF8]' : 'text-blue-600')} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {error ? (
        <p className="mt-1 text-[11px] text-rose-500">{error}</p>
      ) : helperText ? (
        <p className={cn('mt-1 text-[11px]', isDark ? 'text-[#94A6C8]' : 'text-slate-500')}>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
