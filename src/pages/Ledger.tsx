import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import {
  ArrowUpDown,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  ImageIcon,
  Search,
  Trash2,
} from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { PageHeader, Panel, EmptyState } from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge, DirectionBadge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/menu';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/ui/toast';
import type { Trade } from '@/shared/types';
import { effectivePnl, formatDuration, durationMs } from '@/shared/calc';
import { cn, formatDate, formatTime, friendlyError, money, pct, signedMoney } from '@/lib/utils';

const RESULT_OPTIONS = [
  { value: 'all', label: 'All results' },
  { value: 'win', label: 'Winners' },
  { value: 'loss', label: 'Losers' },
  { value: 'breakeven', label: 'Scratches' },
];

export function Ledger() {
  const {
    api,
    filteredTrades,
    accounts,
    strategies,
    instruments,
    settings,
    filters,
    setFilters,
    openTradeDetail,
    setReviewed,
    deleteTrade,
    isDemo,
  } = useJournal();
  const { toast } = useToast();
  const [search, setSearch] = React.useState('');
  const [result, setResult] = React.useState('all');
  const [instrumentFilter, setInstrumentFilter] = React.useState('all');
  const [strategyFilter, setStrategyFilter] = React.useState('all');
  const [sessionFilter, setSessionFilter] = React.useState('all');
  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'exitTime', desc: true }]);
  const [rowSelection, setRowSelection] = React.useState<Record<string, boolean>>({});
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({
    tags: false,
    session: false,
    fees: false,
  });
  const [confirmBulkDelete, setConfirmBulkDelete] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);

  const accountMap = React.useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const strategyMap = React.useMemo(() => new Map(strategies.map((s) => [s.id, s.name])), [strategies]);
  const sessions = React.useMemo(
    () => Array.from(new Set(filteredTrades.map((trade) => trade.session).filter(Boolean))) as string[],
    [filteredTrades]
  );

  const rows = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return filteredTrades.filter((trade) => {
      if (result === 'win' && effectivePnl(trade) <= 0) return false;
      if (result === 'loss' && effectivePnl(trade) >= 0) return false;
      if (result === 'breakeven' && Math.abs(effectivePnl(trade)) > 0.004) return false;
      if (instrumentFilter !== 'all' && trade.symbol !== instrumentFilter) return false;
      if (strategyFilter !== 'all' && trade.strategyId !== strategyFilter) return false;
      if (sessionFilter !== 'all' && trade.session !== sessionFilter) return false;
      if (query) {
        const haystack = [
          trade.symbol,
          trade.notes,
          trade.lessons,
          trade.tags.join(' '),
          trade.mistakes.join(' '),
          accountMap.get(trade.accountId) ?? '',
          strategyMap.get(trade.strategyId ?? '') ?? '',
          trade.grade ?? '',
          trade.emotion ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [filteredTrades, search, result, instrumentFilter, strategyFilter, sessionFilter, accountMap, strategyMap]);

  const columns = React.useMemo<ColumnDef<Trade, unknown>[]>(
    () => [
      {
        id: 'select',
        enableSorting: false,
        size: 34,
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(Boolean(value))}
            aria-label="Select all rows on this page"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
            onClick={(event) => event.stopPropagation()}
            aria-label="Select trade"
          />
        ),
      },
      {
        id: 'exitTime',
        accessorKey: 'exitTime',
        header: 'Date',
        size: 116,
        cell: ({ row }) => (
          <div>
            <p className="text-[11.5px] text-[#d2dfee]">{formatDate(row.original.exitTime, settings.timezone, settings.dateFormat || 'MMM d, yyyy')}</p>
            <p className="num text-[9.5px] text-[#637a93]">{formatTime(row.original.exitTime, settings.timezone)}</p>
          </div>
        ),
      },
      {
        id: 'symbol',
        accessorKey: 'symbol',
        header: 'Instrument',
        size: 126,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11.5px] font-semibold text-[#e3edf8]">{row.original.symbol}</span>
            <span className="text-[9.5px] text-[#71717A]">{accountMap.get(row.original.accountId)?.split(' ')[0]}</span>
          </div>
        ),
      },
      {
        id: 'direction',
        accessorKey: 'direction',
        header: 'Side',
        size: 64,
        cell: ({ row }) => <DirectionBadge direction={row.original.direction} />,
      },
      {
        id: 'quantity',
        accessorKey: 'quantity',
        header: 'Qty',
        size: 48,
        cell: ({ row }) => <span className="num">{row.original.quantity}</span>,
      },
      {
        id: 'entryPrice',
        accessorKey: 'entryPrice',
        header: 'Entry',
        size: 72,
        cell: ({ row }) => <span className="num text-[#A1A1AA]">{row.original.entryPrice}</span>,
      },
      {
        id: 'exitPrice',
        accessorKey: 'exitPrice',
        header: 'Exit',
        size: 72,
        cell: ({ row }) => <span className="num text-[#A1A1AA]">{row.original.exitPrice}</span>,
      },
      {
        id: 'netPnl',
        accessorFn: (row) => effectivePnl(row),
        header: 'Net P&L',
        size: 96,
        cell: ({ row }) => {
          const value = effectivePnl(row.original);
          return (
            <span className={cn('num font-medium', value >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
              {signedMoney(value, settings.currency)}
            </span>
          );
        },
      },
      {
        id: 'rMultiple',
        accessorKey: 'rMultiple',
        header: 'R',
        size: 52,
        cell: ({ row }) => (
          <span className={cn('num text-[11px]', (row.original.rMultiple ?? 0) >= 0 ? 'text-[#92a8c0]' : 'text-[#f0a0a0]')}>
            {row.original.rMultiple == null ? '—' : `${row.original.rMultiple}R`}
          </span>
        ),
      },
      {
        id: 'duration',
        accessorFn: (row) => durationMs(row),
        header: 'Hold',
        size: 66,
        cell: ({ row }) => <span className="num text-[10.5px] text-[#A1A1AA]">{formatDuration(durationMs(row.original))}</span>,
      },
      {
        id: 'strategy',
        accessorFn: (row) => (row.strategyId ? strategyMap.get(row.strategyId) ?? '' : ''),
        header: 'Strategy',
        size: 142,
        cell: ({ row }) => (
          <span className="block max-w-[140px] truncate text-[11px] text-[#93a8c0]">
            {row.original.strategyId ? strategyMap.get(row.original.strategyId) ?? '—' : '—'}
          </span>
        ),
      },
      {
        id: 'grade',
        accessorKey: 'grade',
        header: 'Grade',
        size: 58,
        cell: ({ row }) =>
          row.original.grade ? <Badge tone="outline">{row.original.grade}</Badge> : <span className="text-[#71717A]">—</span>,
      },
      {
        id: 'fees',
        accessorKey: 'fees',
        header: 'Fees',
        size: 66,
        cell: ({ row }) => <span className="num text-[10.5px] text-[#A1A1AA]">{money(row.original.fees)}</span>,
      },
      {
        id: 'images',
        accessorKey: 'imageCount',
        header: 'Charts',
        size: 58,
        cell: ({ row }) =>
          row.original.imageCount ? (
            <span className="inline-flex items-center gap-1 text-[10.5px] text-[#A1A1AA]">
              <ImageIcon className="h-3 w-3" /> {row.original.imageCount}
            </span>
          ) : (
            <span className="text-[#41536a]">—</span>
          ),
      },
      {
        id: 'session',
        accessorKey: 'session',
        header: 'Session',
        size: 92,
        cell: ({ row }) => <span className="text-[10.5px] text-[#A1A1AA]">{row.original.session ?? '—'}</span>,
      },
      {
        id: 'tags',
        accessorFn: (row) => row.tags.join(', '),
        header: 'Tags',
        size: 130,
        cell: ({ row }) => (
          <span className="block max-w-[128px] truncate text-[10.5px] text-[#A1A1AA]">
            {row.original.tags.length ? row.original.tags.join(' · ') : '—'}
          </span>
        ),
      },
    ],
    [settings.timezone, settings.currency, accountMap, strategyMap]
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, rowSelection, columnVisibility },
    getRowId: (row) => row.id,
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 25 } },
    enableRowSelection: true,
  });

  const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id]);
  const totalNet = rows.reduce((sum, trade) => sum + effectivePnl(trade), 0);
  const wins = rows.filter((trade) => effectivePnl(trade) > 0).length;

  const exportCsv = async () => {
    setExporting(true);
    try {
      const result = await api.exportTradesCsv();
      if (result.ok) {
        toast({
          title: 'CSV exported',
          description: isDemo ? 'Downloaded from the browser preview.' : result.path,
          tone: 'success',
        });
      }
    } catch (error) {
      toast({ title: 'Export failed', description: friendlyError(error), tone: 'error' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page-enter">
      <PageHeader
        title="Trade Ledger"
        subtitle="Every completed execution, searchable and reviewed."
        actions={
          <>
            <Button variant="secondary" size="md" onClick={exportCsv} loading={exporting}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </>
        }
      />

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-3.5 py-2.5">
          <div className="relative min-w-[190px] flex-1 sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5b708a]" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search symbol, notes, tags…"
              className="h-8 pl-8 text-[11.5px]"
            />
          </div>
          <Select compact className="w-[126px]" value={result} onValueChange={setResult} options={RESULT_OPTIONS} />
          <Select
            compact
            className="w-[130px]"
            value={instrumentFilter}
            onValueChange={setInstrumentFilter}
            options={[
              { value: 'all', label: 'All instruments' },
              ...instruments.map((instrument) => ({ value: instrument.symbol, label: instrument.symbol })),
            ]}
          />
          <Select
            compact
            className="w-[150px]"
            value={strategyFilter}
            onValueChange={setStrategyFilter}
            options={[
              { value: 'all', label: 'All strategies' },
              ...strategies.map((strategy) => ({ value: strategy.id, label: strategy.name })),
            ]}
          />
          {sessions.length > 0 ? (
            <Select
              compact
              className="w-[130px]"
              value={sessionFilter}
              onValueChange={setSessionFilter}
              options={[{ value: 'all', label: 'All sessions' }, ...sessions.map((s) => ({ value: s, label: s }))]}
            />
          ) : null}
          <div className="ml-auto flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm">
                  <Columns3 className="h-3.5 w-3.5" />
                  Columns
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[190px]">
                <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
                {table.getAllLeafColumns().filter((column) => column.id !== 'select').map((column) => (
                  <DropdownMenuItem
                    key={column.id}
                    onSelect={(event) => {
                      event.preventDefault();
                      column.toggleVisibility();
                    }}
                  >
                    <span
                      className={cn(
                        'flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border',
                        column.getIsVisible() ? 'border-accent bg-accent text-white' : 'border-[#3A4354]'
                      )}
                    >
                      {column.getIsVisible() ? '✓' : ''}
                    </span>
                    <span className="capitalize">{column.id.replace(/([A-Z])/g, ' $1')}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => table.resetColumnVisibility()}>Reset columns</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex items-center gap-3 border-b border-line-soft bg-[#0E1118]/50 px-4 py-2 text-[10.5px] text-[#72879f]">
          <span>
            <span className="num text-[#F8FAFC]">{rows.length}</span> trades
          </span>
          <span className="h-3 w-px bg-[#242C3A]" />
          <span>
            Net{' '}
            <span className={cn('num font-medium', totalNet >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
              {signedMoney(totalNet, settings.currency)}
            </span>
          </span>
          <span className="h-3 w-px bg-[#242C3A]" />
          <span>
            Win rate <span className="num text-[#F8FAFC]">{pct(rows.length ? wins / rows.length : null, 1)}</span>
          </span>
          {selectedIds.length > 0 ? (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-[#9eb4ca]">{selectedIds.length} selected</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await setReviewed(selectedIds, true);
                  setRowSelection({});
                  toast({ title: `${selectedIds.length} trades marked reviewed`, tone: 'success' });
                }}
              >
                <CheckCheck className="h-3 w-3" /> Mark reviewed
              </Button>
              <Button variant="ghost" size="sm" className="text-[#f87171]" onClick={() => setConfirmBulkDelete(true)}>
                <Trash2 className="h-3 w-3" /> Delete
              </Button>
            </div>
          ) : null}
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title={filteredTrades.length === 0 ? 'No trades in this range' : 'No trades match these filters'}
            description={
              filteredTrades.length === 0
                ? 'Adjust the header date range or account filter, or add a completed trade.'
                : 'Clear the search and filter controls to see the rest of the ledger.'
            }
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setResult('all');
                  setInstrumentFilter('all');
                  setStrategyFilter('all');
                  setSessionFilter('all');
                  setFilters((current) => ({ ...current, accountId: 'all', instrument: 'all', strategyId: 'all' }));
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="scroll-thin max-h-[calc(100vh-300px)] overflow-auto">
            <table className="data-table min-w-[1040px]">
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const sortable = header.column.getCanSort();
                      return (
                        <th
                          key={header.id}
                          style={{ width: header.getSize() }}
                          className={cn(header.column.id === 'netPnl' || header.column.id === 'quantity' ? 'text-right' : '')}
                        >
                          {header.isPlaceholder ? null : sortable ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className={cn(
                                'inline-flex items-center gap-1 transition-colors hover:text-[#b8cce1]',
                                header.column.getIsSorted() && 'text-[#9dc0e8]'
                              )}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              <ArrowUpDown className="h-2.5 w-2.5 opacity-45" />
                            </button>
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={cn('cursor-pointer', row.getIsSelected() && 'is-selected')}
                    onClick={() => openTradeDetail(row.original.id)}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={cn(
                          cell.column.id === 'netPnl' || cell.column.id === 'quantity' ? 'text-right' : '',
                          cell.column.id === 'select' && 'pr-0'
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-4 py-2.5">
          <div className="flex items-center gap-2 text-[10.5px] text-[#71717A]">
            <span>
              Page <span className="num text-[#b4c6da]">{table.getState().pagination.pageIndex + 1}</span> of{' '}
              <span className="num text-[#b4c6da]">{Math.max(1, table.getPageCount())}</span>
            </span>
            <span className="h-3 w-px bg-[#242C3A]" />
            <label className="flex items-center gap-1.5">
              Rows
              <select
                value={table.getState().pagination.pageSize}
                onChange={(event) => table.setPageSize(Number(event.target.value))}
                className="h-6 rounded border border-[#242C3A] bg-[#0E1118] px-1 text-[10.5px] text-[#A1A1AA]"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="icon-sm" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button variant="secondary" size="icon-sm" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Panel>

      <ConfirmDialog
        open={confirmBulkDelete}
        onOpenChange={setConfirmBulkDelete}
        title={`Delete ${selectedIds.length} trade${selectedIds.length === 1 ? '' : 's'}?`}
        description="The selected trades and their attached screenshots will be permanently removed. This cannot be undone."
        confirmLabel="Delete trades"
        onConfirm={async () => {
          try {
            for (const id of selectedIds) {
              await deleteTrade(id);
            }
            setRowSelection({});
            toast({ title: 'Trades deleted', tone: 'success' });
          } catch (error) {
            toast({ title: 'Delete failed', description: friendlyError(error), tone: 'error' });
          }
        }}
      />
    </div>
  );
}
