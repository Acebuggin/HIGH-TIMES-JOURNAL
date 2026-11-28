import * as React from 'react';
import { CalendarRange, ChevronDown, Plus, Search, Upload } from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { useRouter } from '@/app/router';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { RangePreset } from '@/shared/types';

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'mtd', label: 'Month to date' },
  { value: 'ytd', label: 'Year to date' },
  { value: 'all', label: 'All time' },
];

export function Topbar() {
  const {
    accounts,
    filters,
    setAccount,
    setRangePreset,
    setCustomRange,
    openTradeForm,
    setCommandOpen,
  } = useJournal();
  const { navigate } = useRouter();
  const [rangeOpen, setRangeOpen] = React.useState(false);
  const [from, setFrom] = React.useState(filters.range.from ?? '');
  const [to, setTo] = React.useState(filters.range.to ?? '');

  React.useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setCommandOpen]);

  const rangeLabel =
    filters.range.preset === 'custom'
      ? `${filters.range.from ?? '…'} → ${filters.range.to ?? '…'}`
      : PRESETS.find((preset) => preset.value === filters.range.preset)?.label ?? 'Last 90 days';

  return (
    <header className="relative z-10 flex h-[60px] shrink-0 items-center gap-2 border-b border-line-soft bg-canvas/80 px-3 backdrop-blur-2xl sm:px-5 xl:px-7">
      <div className="flex items-center gap-2">
        <Select
          compact
          aria-label="Account filter"
          className="w-[180px] md:w-[220px] xl:w-[240px]"
          value={filters.accountId}
          onValueChange={setAccount}
          options={[
            { value: 'all', label: 'All accounts' },
            ...accounts.map((account) => ({
              value: account.id,
              label: `${account.firm ? `${account.firm} · ` : ''}${account.name}`,
            })),
          ]}
        />

        <Popover open={rangeOpen} onOpenChange={setRangeOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Date range: ${rangeLabel}`}
              className="flex h-8 shrink-0 items-center gap-2 rounded-[8px] border border-line bg-transparent px-2.5 text-[12px] text-ink transition-colors hover:border-[#3A414E] hover:bg-[#171C27]"
            >
              <CalendarRange className="h-3.5 w-3.5 text-faint" />
              <span className="hidden max-w-[190px] truncate md:inline">{rangeLabel}</span>
              <ChevronDown className="h-3 w-3 text-faint" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[300px] p-2">
            <div className="space-y-0.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => {
                    setRangePreset(preset.value);
                    setRangeOpen(false);
                  }}
                  className={cn(
                    'flex h-8 w-full items-center justify-between rounded-[7px] px-2.5 text-left text-[12px] transition-colors hover:bg-[#171C27]',
                    filters.range.preset === preset.value ? 'bg-[#171C27] text-ink' : 'text-muted'
                  )}
                >
                  {preset.label}
                  {filters.range.preset === preset.value ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  ) : null}
                </button>
              ))}
            </div>
            <div className="mt-2 border-t border-line pt-2">
              <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.07em] text-faint">
                Custom range
              </p>
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  className="h-8 px-2 text-[11.5px]"
                  aria-label="From date"
                />
                <span className="text-[10px] text-faint">→</span>
                <Input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  className="h-8 px-2 text-[11.5px]"
                  aria-label="To date"
                />
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="mt-2 w-full"
                disabled={!from || !to}
                onClick={() => {
                  setCustomRange(from, to);
                  setRangeOpen(false);
                }}
              >
                Apply range
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex-1" />

      <button
        type="button"
        onClick={() => setCommandOpen(true)}
        className="group hidden h-8 w-[240px] shrink-0 items-center gap-2 rounded-[8px] border border-line bg-[#0B0E14] px-2.5 text-left transition-colors hover:border-[#3A414E] xl:flex"
      >
        <Search className="h-3.5 w-3.5 text-faint" />
        <span className="text-[11.5px] text-faint group-hover:text-muted">Search trades…</span>
        <span className="kbd ml-auto">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</span>
      </button>

      <button
        type="button"
        onClick={() => setCommandOpen(true)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-line text-muted lg:hidden"
        aria-label="Search"
      >
        <Search className="h-3.5 w-3.5" />
      </button>

      <Button variant="secondary" size="md" className="h-8 shrink-0 px-2.5" onClick={() => navigate('import')}>
        <Upload className="h-3.5 w-3.5" />
        <span className="hidden xl:inline">Import CSV</span>
      </Button>

      <Button variant="primary" size="md" className="h-8 shrink-0" onClick={() => openTradeForm(null)}>
        <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
        <span className="hidden sm:inline">Log a Trade</span>
        <span className="sm:hidden">Log</span>
      </Button>
    </header>
  );
}
