'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { GripHorizontal, LayoutGrid, PanelTop, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

type WorkspaceMode = 'standard' | 'windows';
type WindowId = 'equity' | 'session' | 'trades';

interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
}

type LayoutMap = Record<WindowId, WindowRect>;

const STORAGE_MODE_KEY = 'htt.dashboard.workspaceMode';
const STORAGE_LAYOUT_KEY = 'htt.dashboard.windowLayout';

const DEFAULT_LAYOUT: LayoutMap = {
  equity: { x: 16, y: 16, width: 640, height: 420, z: 1 },
  session: { x: 676, y: 16, width: 380, height: 420, z: 2 },
  trades: { x: 16, y: 456, width: 1040, height: 340, z: 3 },
};

const WINDOW_META: { id: WindowId; title: string; subtitle: string }[] = [
  { id: 'equity', title: 'Equity Pulse', subtitle: 'Realised P&L curve & range extremes' },
  { id: 'session', title: "Today's Session", subtitle: 'Daily P&L, review & process health' },
  { id: 'trades', title: 'Recent Trades', subtitle: 'Last 8 closed positions' },
];

export function WorkspaceWindows({
  standardView,
  equityPulse,
  todaysSession,
  recentTrades,
}: {
  standardView: ReactNode;
  equityPulse: ReactNode;
  todaysSession: ReactNode;
  recentTrades: ReactNode;
}) {
  const [mode, setMode] = useState<WorkspaceMode>('standard');
  const [layout, setLayout] = useState<LayoutMap>(DEFAULT_LAYOUT);
  const topZRef = useRef(4);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem(STORAGE_MODE_KEY);
      if (savedMode === 'windows' || savedMode === 'standard') {
        setMode(savedMode);
      }
      const savedLayout = window.localStorage.getItem(STORAGE_LAYOUT_KEY);
      if (savedLayout) {
        const parsed = JSON.parse(savedLayout) as Partial<LayoutMap>;
        if (parsed.equity && parsed.session && parsed.trades) {
          setLayout({
            equity: parsed.equity,
            session: parsed.session,
            trades: parsed.trades,
          });
          topZRef.current = Math.max(parsed.equity.z, parsed.session.z, parsed.trades.z, 3) + 1;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function changeMode(next: WorkspaceMode) {
    setMode(next);
    try {
      window.localStorage.setItem(STORAGE_MODE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  function persistLayout(next: LayoutMap) {
    setLayout(next);
    try {
      window.localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function focusWindow(id: WindowId) {
    const nextZ = topZRef.current++;
    setLayout((prev) => {
      if (prev[id].z === nextZ - 1 && Object.values(prev).every((w) => w.z <= prev[id].z)) {
        return prev;
      }
      const next = { ...prev, [id]: { ...prev[id], z: nextZ } };
      try {
        window.localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function resetLayout() {
    topZRef.current = 4;
    persistLayout(DEFAULT_LAYOUT);
  }

  function startDrag(id: WindowId, event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    focusWindow(id);

    const startX = event.clientX;
    const startY = event.clientY;
    const origin = layout[id];
    const canvasWidth = canvasRef.current?.clientWidth ?? 1200;

    function onMove(moveEvent: PointerEvent) {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const maxX = Math.max(0, canvasWidth - origin.width - 8);
      const nextX = Math.min(Math.max(8, origin.x + dx), Math.max(8, maxX));
      const nextY = Math.max(8, origin.y + dy);

      setLayout((prev) => ({
        ...prev,
        [id]: { ...prev[id], x: nextX, y: nextY },
      }));
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLayout((prev) => {
        try {
          window.localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(prev));
        } catch {
          // Ignore storage errors
        }
        return prev;
      });
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function startResize(id: WindowId, event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    focusWindow(id);

    const startX = event.clientX;
    const startY = event.clientY;
    const origin = layout[id];

    function onMove(moveEvent: PointerEvent) {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const nextWidth = Math.max(320, origin.width + dx);
      const nextHeight = Math.max(220, origin.height + dy);

      setLayout((prev) => ({
        ...prev,
        [id]: { ...prev[id], width: nextWidth, height: nextHeight },
      }));
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLayout((prev) => {
        try {
          window.localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(prev));
        } catch {
          // Ignore storage errors
        }
        return prev;
      });
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  const contentMap: Record<WindowId, ReactNode> = {
    equity: equityPulse,
    session: todaysSession,
    trades: recentTrades,
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-0.5 text-[11.5px]">
          <button
            type="button"
            onClick={() => changeMode('standard')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors',
              mode === 'standard'
                ? 'bg-[color:var(--color-blue-500)] text-white'
                : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
            )}
          >
            <LayoutGrid size={12} />
            Standard
          </button>
          <button
            type="button"
            onClick={() => changeMode('windows')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors',
              mode === 'windows'
                ? 'bg-[color:var(--color-blue-500)] text-white'
                : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
            )}
          >
            <PanelTop size={12} />
            Glass Windows
          </button>
        </div>

        {mode === 'windows' ? (
          <button
            type="button"
            onClick={resetLayout}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5 text-[11.5px] font-medium text-[color:var(--color-muted)] transition-colors hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
          >
            <RotateCcw size={12} />
            Reset layout
          </button>
        ) : null}
      </div>

      {mode === 'standard' ? (
        standardView
      ) : (
        <div
          ref={canvasRef}
          className="relative min-h-[820px] w-full overflow-x-auto overflow-y-hidden rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-rail)] p-4 backdrop-blur-md"
        >
          {WINDOW_META.map((win) => {
            const rect = layout[win.id];
            return (
              <section
                key={win.id}
                onPointerDown={() => focusWindow(win.id)}
                style={{
                  left: rect.x,
                  top: rect.y,
                  width: rect.width,
                  maxWidth: 'calc(100% - 24px)',
                  height: rect.height,
                  zIndex: rect.z,
                }}
                className="surface absolute flex flex-col overflow-hidden"
              >
                <header
                  onPointerDown={(e) => startDrag(win.id, e)}
                  className="flex cursor-grab items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] bg-[color:var(--color-line-soft)] px-3.5 py-2.5 select-none active:cursor-grabbing"
                >
                  <div className="min-w-0">
                    <h2 className="truncate text-[13px] font-semibold text-[color:var(--color-ink)]">{win.title}</h2>
                    <p className="truncate text-[10.5px] text-[color:var(--color-muted)]">{win.subtitle}</p>
                  </div>
                  <GripHorizontal size={14} className="shrink-0 text-[color:var(--color-muted-dim)]" />
                </header>

                <div className="min-h-0 flex-1 overflow-auto p-3.5">{contentMap[win.id]}</div>

                <div
                  role="separator"
                  aria-label={`Resize ${win.title}`}
                  onPointerDown={(e) => startResize(win.id, e)}
                  className="absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize"
                >
                  <span className="pointer-events-none absolute right-1 bottom-1 block h-2 w-2 border-r-2 border-b-2 border-[color:var(--color-line-strong)]" />
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
