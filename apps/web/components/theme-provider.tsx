'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DEFAULT_PERSONALIZATION,
  type SpatialPersonalization,
} from '@/components/design/spatial-customize-menu';

export type ThemeMode = 'glacier' | 'midnight';

const STORAGE_KEY = 'htt.theme';
const PERSONALIZATION_KEY = 'htt.personalization.v1';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  personalization: SpatialPersonalization;
  setPersonalization: (next: SpatialPersonalization) => void;
  resetPersonalization: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'glacier',
  setTheme: () => {},
  toggleTheme: () => {},
  personalization: DEFAULT_PERSONALIZATION,
  setPersonalization: () => {},
  resetPersonalization: () => {},
});

function applyTheme(theme: ThemeMode, p: SpatialPersonalization) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme === 'glacier' ? 'light' : 'dark';
  root.style.setProperty('--sl-user-blur', `${p.blurPx}px`);
  root.style.setProperty('--sl-user-glass-pct', `${p.glassOpacityPct}%`);
  root.style.setProperty('--sl-user-radius', `${p.cornerRadiusPx}px`);
  root.style.setProperty('--sl-accent', p.accentColor);
  root.style.setProperty('--htt-blue-500', p.accentColor);
  root.style.setProperty('--htt-focus', p.accentColor);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('glacier');
  const [personalization, setPersonalizationState] = useState<SpatialPersonalization>(
    DEFAULT_PERSONALIZATION,
  );

  useEffect(() => {
    let resolvedTheme: ThemeMode = 'glacier';
    let resolvedPers: SpatialPersonalization = DEFAULT_PERSONALIZATION;
    try {
      const savedPers = window.localStorage.getItem(PERSONALIZATION_KEY);
      if (savedPers) {
        const parsed = JSON.parse(savedPers) as Partial<SpatialPersonalization>;
        if (parsed && typeof parsed === 'object') {
          resolvedPers = { ...DEFAULT_PERSONALIZATION, ...parsed };
          resolvedTheme = resolvedPers.dark ? 'midnight' : 'glacier';
        }
      } else {
        const savedTheme = window.localStorage.getItem(STORAGE_KEY);
        if (savedTheme === 'glacier' || savedTheme === 'midnight') {
          resolvedTheme = savedTheme;
          resolvedPers = {
            ...DEFAULT_PERSONALIZATION,
            presetId: savedTheme === 'midnight' ? 'midnight-glass' : 'silver-glacier',
            dark: savedTheme === 'midnight',
          };
        }
      }
    } catch {
      // ignore storage access issues
    }
    setThemeState(resolvedTheme);
    setPersonalizationState(resolvedPers);
    applyTheme(resolvedTheme, resolvedPers);
  }, []);

  function setTheme(next: ThemeMode) {
    const nextPers: SpatialPersonalization = {
      ...personalization,
      presetId: 'custom',
      dark: next === 'midnight',
    };
    setThemeState(next);
    setPersonalizationState(nextPers);
    applyTheme(next, nextPers);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.localStorage.setItem(PERSONALIZATION_KEY, JSON.stringify(nextPers));
    } catch {
      // ignore storage errors
    }
  }

  function setPersonalization(next: SpatialPersonalization) {
    const nextTheme: ThemeMode = next.dark ? 'midnight' : 'glacier';
    setThemeState(nextTheme);
    setPersonalizationState(next);
    applyTheme(nextTheme, next);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
      window.localStorage.setItem(PERSONALIZATION_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  function resetPersonalization() {
    setThemeState('glacier');
    setPersonalizationState(DEFAULT_PERSONALIZATION);
    applyTheme('glacier', DEFAULT_PERSONALIZATION);
    try {
      window.localStorage.setItem(STORAGE_KEY, 'glacier');
      window.localStorage.removeItem(PERSONALIZATION_KEY);
    } catch {
      // ignore storage errors
    }
  }

  function toggleTheme() {
    setTheme(theme === 'glacier' ? 'midnight' : 'glacier');
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        personalization,
        setPersonalization,
        resetPersonalization,
      }}
    >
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
        className,
      )}
    >
      {isGlacier ? (
        <Sun className="h-3.5 w-3.5 text-amber-500" />
      ) : (
        <Moon className="h-3.5 w-3.5 text-[color:var(--color-blue-400)]" />
      )}
      {!compact ? <span>{isGlacier ? 'Glacier' : 'Midnight'}</span> : null}
    </button>
  );
}
