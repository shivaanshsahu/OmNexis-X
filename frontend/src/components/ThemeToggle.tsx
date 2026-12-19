import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../utils/cn';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      className={cn(
        'm3-glass-pill inline-flex h-9 w-9 shrink-0 items-center justify-center text-[#C6D3EA] hover:text-[#00D5FF]',
        className,
      )}
    >
      {isLight ? <Moon className="h-4 w-4 text-[#3478F6]" /> : <Sun className="h-4 w-4 text-[#FFB547]" />}
    </button>
  );
}
