import * as React from 'react';
import {
  CornerDownLeft,
  FilePlus2,
  LayoutDashboard,
  Search,
  Upload,
} from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { useRouter, NAV_ITEMS } from '@/app/router';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn, formatDate, signedMoney } from '@/lib/utils';

export function CommandPalette() {
  const { commandOpen, setCommandOpen, trades, openTradeDetail, openTradeForm, settings, strategies } = useJournal();
  const { navigate } = useRouter();
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(0);

  React.useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setActive(0);
    }
  }, [commandOpen]);

  const normalized = query.trim().toLowerCase();
  const pages = NAV_ITEMS.filter((item) =>
    normalized ? item.label.toLowerCase().includes(normalized) : true
  );
  const actions = [
    { key: 'new-trade', label: 'Add trade', hint: 'Manual entry', icon: FilePlus2 },
    { key: 'import', label: 'Import CSV', hint: 'Import Center', icon: Upload },
  ].filter((action) => (normalized ? action.label.toLowerCase().includes(normalized) : true));

  const matchedTrades = React.useMemo(() => {
    if (!normalized) return trades.slice(0, 4);
    return trades
      .filter((trade) => {
        const haystack = [
          trade.symbol,
          trade.notes,
          trade.lessons,
          trade.tags.join(' '),
          strategies.find((strategy) => strategy.id === trade.strategyId)?.name ?? '',
          formatDate(trade.exitTime, settings.timezone, 'MMM d yyyy'),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalized);
      })
      .slice(0, 6);
  }, [normalized, trades, strategies, settings.timezone]);

  type Item =
    | { kind: 'page'; key: string; label: string; hint: string }
    | { kind: 'action'; key: string; label: string; hint: string }
    | { kind: 'trade'; key: string; label: string; hint: string; id: string };

  const items: Item[] = [
    ...actions.map<Item>((action) => ({ kind: 'action', key: action.key, label: action.label, hint: action.hint })),
    ...pages.map<Item>((page) => ({ kind: 'page', key: page.key, label: page.label, hint: 'Workspace' })),
    ...matchedTrades.map<Item>((trade) => ({
      kind: 'trade',
      key: trade.id,
      label: `${trade.symbol} · ${trade.direction === 'long' ? 'Long' : 'Short'} · ${signedMoney(trade.pnlOverride ?? trade.netPnl, settings.currency)}`,
      hint: `${formatDate(trade.exitTime, settings.timezone, 'MMM d, yyyy')} · ${trade.quantity} contract${
        trade.quantity === 1 ? '' : 's'
      }`,
      id: trade.id,
    })),
  ];

  React.useEffect(() => {
    setActive(0);
  }, [query]);

  const run = (item: Item) => {
    setCommandOpen(false);
    if (item.kind === 'page') navigate(item.key);
    else if (item.kind === 'action') {
      if (item.key === 'new-trade') openTradeForm(null);
      else navigate('import');
    } else openTradeDetail(item.id);
  };

  return (
    <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogContent
        hideClose
        className="max-w-[560px] gap-0 overflow-hidden p-0"
        style={{ top: '15%', transform: 'translate(-50%, 0)' }}
      >
        <DialogTitle className="sr-only">Search and commands</DialogTitle>
        <DialogDescription className="sr-only">
          Search pages, trades and strategies, or run a journal action.
        </DialogDescription>
        <div className="flex items-center gap-2.5 border-b border-line-soft px-4">
          <Search className="h-4 w-4 text-[#71717A]" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActive((current) => Math.min(items.length - 1, current + 1));
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActive((current) => Math.max(0, current - 1));
              }
              if (event.key === 'Enter' && items[active]) {
                event.preventDefault();
                run(items[active]);
              }
              if (event.key === 'Escape') setCommandOpen(false);
            }}
            placeholder="Search pages, trades, strategies…"
            className="h-12 flex-1 bg-transparent text-[13px] text-ink placeholder:text-[#5a6e87] focus:outline-none"
            aria-label="Global search"
          />
          <span className="kbd">Esc</span>
        </div>

        <div className="scroll-thin max-h-[380px] overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-[12px] text-[#71717A]">No matches for “{query}”.</p>
          ) : (
            items.map((item, index) => {
              const PageIcon =
                item.kind === 'page'
                  ? NAV_ITEMS.find((entry) => entry.key === item.key)?.key === 'command'
                    ? LayoutDashboard
                    : Search
                  : item.kind === 'action'
                    ? item.key === 'new-trade'
                      ? FilePlus2
                      : Upload
                    : null;
              return (
                <button
                  key={`${item.kind}-${item.key}`}
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => run(item)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-left transition-colors',
                    active === index ? 'bg-[#1A2130]' : 'hover:bg-[#111e32]'
                  )}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#2A3140] bg-[#0c1728] text-[#7f97b3]">
                    {PageIcon ? <PageIcon className="h-3.5 w-3.5" /> : <span className="font-mono text-[9px]">{item.label.slice(0, 2)}</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] text-[#F8FAFC]">{item.label}</span>
                    <span className="block truncate text-[9.5px] text-[#71717A]">{item.hint}</span>
                  </span>
                  {active === index ? <CornerDownLeft className="h-3 w-3 text-[#71717A]" /> : null}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-line-soft px-4 py-2 text-[9.5px] text-[#71717A]">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span className="ml-auto">{items.length} results</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
