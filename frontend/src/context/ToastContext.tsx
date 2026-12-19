import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastRecord {
  id: string;
  title: string;
  message?: string;
  type: ToastType;
}

interface ToastContextValue {
  notify: (opts: Omit<ToastRecord, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (opts: Omit<ToastRecord, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...opts, id }]);
      window.setTimeout(() => dismiss(id), 4600);
    },
    [dismiss],
  );

  const iconMap = {
    success: <CheckCircle2 className="h-5 w-5 text-[#22C98B]" />,
    error: <AlertCircle className="h-5 w-5 text-[#FF5B6E]" />,
    warning: <TriangleAlert className="h-5 w-5 text-[#FFB547]" />,
    info: <Info className="h-5 w-5 text-[#00D5FF]" />,
  };

  const borderMap = {
    success: 'border-[#22C98B]/40',
    error: 'border-[#FF5B6E]/45',
    warning: 'border-[#FFB547]/40',
    info: 'border-[#00D5FF]/40',
  };

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[90] flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.95 }}
              transition={{ duration: 0.24 }}
              className={`pointer-events-auto glass-panel-strong flex items-start gap-3 rounded-xl border p-3.5 shadow-2xl ${borderMap[t.type]}`}
            >
              <div className="mt-0.5 shrink-0">{iconMap[t.type]}</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#F4F7FC]">{t.title}</p>
                {t.message && <p className="mt-0.5 text-xs leading-relaxed text-[#94A6C8]">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="rounded-lg p-1 text-[#94A6C8] transition hover:bg-white/10 hover:text-[#F4F7FC]"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
