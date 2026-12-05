'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ThemeMode = 'glacier' | 'midnight';

const STORAGE_KEY = 'htt.theme';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'glacier',
  setTheme: () => {},
  toggleTheme: () => {},
});

function applyTheme(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme === 'glacier' ? 'light' : 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('glacier');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'glacier' || saved === 'midnight') {
        setThemeState(saved);
        applyTheme(saved);
        return;
      }
    } catch {
      // ignore storage access issues
    }
    const current = document.documentElement.getAttribute('data-theme');
    if (current === 'midnight' || current === 'glacier') {
      setThemeState(current);
    } else {
      applyTheme('glacier');
    }
  }, []);

  function setTheme(next: ThemeMode) {
    setThemeState(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  function toggleTheme() {
    setTheme(theme === 'glacier' ? 'midnight' : 'glacier');
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeToggle({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isGlacier = theme === 'glacier';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isGlacier ? 'MIDNIGHT dark glass' : 'GLACIER light glass'} theme`}
      title={`Theme: ${isGlacier ? 'GLACIER' : 'MIDNIGHT'} (click to switch)`}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5 text-[11.5px] font-medium text-[color:var(--color-ink)] backdrop-blur-md transition-colors hover:bg-[color:var(--color-panel-hover)] focus-ring',
        className
      )}
    >
      {isGlacier ? <Sun className="h-3.5 w-3.5 text-amber-500" /> : <Moon className="h-3.5 w-3.5 text-[color:var(--color-blue-400)]" />}
      {!compact ? <span>{isGlacier ? 'Glacier' : 'Midnight'}</span> : null}
    </button>
  );
}
