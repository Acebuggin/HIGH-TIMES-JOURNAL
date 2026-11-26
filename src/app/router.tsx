import * as React from 'react';

export interface Route {
  page: string;
  params: string[];
  path: string;
}

function parseHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  const page = parts[0] || 'command';
  return { page, params: parts.slice(1), path: raw };
}

interface RouterContextValue {
  route: Route;
  navigate: (path: string) => void;
}

const RouterContext = React.createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = React.useState<Route>(() => parseHash());

  React.useEffect(() => {
    const onChange = () => {
      setRoute(parseHash());
      document.getElementById('page-scroll')?.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    if (!window.location.hash) window.location.hash = '#/command';
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = React.useCallback((path: string) => {
    const next = path.replace(/^#?\/?/, '');
    if (parseHash().path === next) return;
    window.location.hash = `#/${next}`;
  }, []);

  return <RouterContext.Provider value={{ route, navigate }}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterContextValue {
  const context = React.useContext(RouterContext);
  if (!context) throw new Error('useRouter must be used inside RouterProvider');
  return context;
}

export const NAV_ITEMS = [
  { key: 'command', label: 'Command Center', icon: 'dashboard' },
  { key: 'calendar', label: 'Trading Calendar', icon: 'calendar' },
  { key: 'ledger', label: 'Trade Ledger', icon: 'list' },
  { key: 'performance', label: 'Performance Lab', icon: 'chart' },
  { key: 'accounts', label: 'Firms & Accounts', icon: 'wallet' },
  { key: 'playbook', label: 'Playbook', icon: 'book' },
  { key: 'review', label: 'Review Room', icon: 'eye' },
  { key: 'vault', label: 'Trade Vault', icon: 'image' },
  { key: 'import', label: 'Import Center', icon: 'upload' },
  { key: 'settings', label: 'Control Panel', icon: 'settings' },
] as const;
