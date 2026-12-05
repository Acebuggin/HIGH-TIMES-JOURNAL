'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Check, Columns3, Download, RotateCcw } from 'lucide-react';
import { Badge, Button, buttonClass } from '@/components/ui';
import { reviewTradesAction } from '@/app/(app)/actions';
import { cn, formatDate, formatDateTime, money, pnlClass } from '@/lib/utils';

export interface LedgerTableRow {
  id: string;
  symbol: string;
  direction: string;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  exitTime: string;
  netPnl: number;
  rMultiple: number | null;
  grade: string | null;
  reviewed: boolean;
  imageCount: number;
  assetClass: string;
  strategy: string | null;
  session: string | null;
}

type ColumnKey =
  | 'exitTime'
  | 'symbol'
  | 'direction'
  | 'quantity'
  | 'entryPrice'
  | 'exitPrice'
  | 'rMultiple'
  | 'strategy'
  | 'session'
  | 'grade'
  | 'imageCount'
  | 'reviewed'
  | 'netPnl';

interface Column {
  key: ColumnKey;
  label: string;
  align?: 'right' | 'center';
  /** Symbol and net P&L stay visible so the table always identifies a row. */
  locked?: boolean;
  sort?: 'exitTime' | 'netPnl' | 'rMultiple';
  defaultVisible?: boolean;
}

const COLUMNS: Column[] = [
  { key: 'exitTime', label: 'Closed', sort: 'exitTime' },
  { key: 'symbol', label: 'Symbol', locked: true },
  { key: 'direction', label: 'Side' },
  { key: 'quantity', label: 'Qty', align: 'right' },
  { key: 'entryPrice', label: 'Entry', align: 'right', defaultVisible: false },
  { key: 'exitPrice', label: 'Exit', align: 'right', defaultVisible: false },
  { key: 'rMultiple', label: 'R', align: 'right', sort: 'rMultiple' },
  { key: 'strategy', label: 'Strategy' },
  { key: 'session', label: 'Session', defaultVisible: false },
  { key: 'grade', label: 'Grade', align: 'center' },
  { key: 'imageCount', label: 'IMG', align: 'center', defaultVisible: false },
  { key: 'reviewed', label: 'Reviewed', align: 'center' },
  { key: 'netPnl', label: 'Net', align: 'right', locked: true, sort: 'netPnl' },
];

const DEFAULT_VISIBLE = COLUMNS.filter((column) => column.defaultVisible !== false).map((column) => column.key);
const STORAGE_KEY = 'htt:ledger:columns';

function isColumnKey(value: unknown): value is ColumnKey {
  return typeof value === 'string' && COLUMNS.some((column) => column.key === value);
}

export function LedgerTable({
  rows,
  currency,
  timezone,
  canWrite,
  returnTo,
  sort,
  sortHrefs,
}: {
  rows: LedgerTableRow[];
  currency: string;
  timezone: string;
  canWrite: boolean;
  returnTo: string;
  sort: string;
  sortHrefs: Record<'exitTime' | 'netPnl' | 'rMultiple', string>;
}) {
  const [visible, setVisible] = useState<ColumnKey[]>(DEFAULT_VISIBLE);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);
  const rowsKey = rows.map((row) => row.id).join(',');

  // Read the saved column choice after hydration so the server and client
  // first render agree, then write only when the customer changes it.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const keys = parsed.filter(isColumnKey);
      if (keys.length > 0) setVisible(keys);
    } catch {
      // A blocked or full storage area is not a reason to break the ledger.
    }
  }, []);

  // A new page or filter result is a new selection context.
  useEffect(() => {
    setSelected(new Set());
  }, [rowsKey]);

  const shown = COLUMNS.filter((column) => visible.includes(column.key));
  const selectedIds = rows.filter((row) => selected.has(row.id)).map((row) => row.id);
  const allSelected = rows.length > 0 && selectedIds.length === rows.length;
  const someSelected = selectedIds.length > 0 && !allSelected;

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);

  function updateVisible(next: ColumnKey[]) {
    setVisible(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Column choice is a convenience; the table still works without it.
    }
  }

  function toggleColumn(key: ColumnKey) {
    updateVisible(visible.includes(key) ? visible.filter((item) => item !== key) : [...visible, key]);
  }

  function toggleRow(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(rows.map((row) => row.id)));
  }

  function resetColumns() {
    updateVisible(DEFAULT_VISIBLE);
  }

  function cell(row: LedgerTableRow, key: ColumnKey) {
    switch (key) {
      case 'exitTime':
        return (
          <span title={formatDateTime(row.exitTime, timezone)} className="whitespace-nowrap">
            {formatDate(row.exitTime, timezone)}
          </span>
        );
      case 'symbol':
        return (
          <Link
            href={`/ledger/${row.id}`}
            className="font-mono text-[color:var(--color-ink)] hover:text-[color:var(--color-blue-300)]"
            data-col="symbol"
          >
            {row.symbol}
          </Link>
        );
      case 'direction':
        return (
          <span className={row.direction === 'long' ? 'text-[color:var(--color-gain)]' : 'text-[color:var(--color-loss)]'}>
            {row.direction === 'long' ? 'LONG' : 'SHORT'}
          </span>
        );
      case 'quantity':
        return row.quantity;
      case 'entryPrice':
        return row.entryPrice;
      case 'exitPrice':
        return row.exitPrice;
      case 'rMultiple':
        return row.rMultiple != null ? `${row.rMultiple}R` : '—';
      case 'strategy':
        return (
          <span className="block max-w-[150px] truncate" title={row.strategy ?? 'Unassigned'} data-col="strategy">
            {row.strategy ?? <span className="text-[color:var(--color-muted-dim)]">Unassigned</span>}
          </span>
        );
      case 'session':
        return row.session ?? <span className="text-[color:var(--color-muted-dim)]">—</span>;
      case 'grade':
        return row.grade ? <Badge>{row.grade}</Badge> : <span className="text-[color:var(--color-muted-dim)]">—</span>;
      case 'imageCount':
        return row.imageCount > 0 ? row.imageCount : <span className="text-[color:var(--color-muted-dim)]">—</span>;
      case 'reviewed':
        return <Badge tone={row.reviewed ? 'gain' : 'neutral'}>{row.reviewed ? 'Reviewed' : 'Open'}</Badge>;
      case 'netPnl':
        return (
          <span className={cn('font-mono', pnlClass(row.netPnl))} data-col="net">
            {money(row.netPnl, currency, true)}
          </span>
        );
    }
  }

  const ariaSort = (column: Column): 'ascending' | 'descending' | 'none' => {
    if (column.key === 'exitTime') return sort === 'exit_asc' ? 'ascending' : sort === 'exit_desc' ? 'descending' : 'none';
    if (column.key === 'netPnl') return sort === 'pnl_asc' ? 'ascending' : sort === 'pnl_desc' ? 'descending' : 'none';
    if (column.key === 'rMultiple') return sort === 'r_desc' ? 'descending' : 'none';
    return 'none';
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <details className="relative">
            <summary className={buttonClass('secondary', 'sm', 'cursor-pointer list-none [&::-webkit-details-marker]:hidden')}>
              <Columns3 size={13} /> Columns
            </summary>
            <div className="absolute left-0 z-20 mt-1 w-52 rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-2 shadow-xl backdrop-blur-xl">
              <p className="px-1 pb-1.5 text-[9.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                Visible columns
              </p>
              <div className="space-y-0.5">
                {COLUMNS.map((column) => (
                  <label
                    key={column.key}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[11.5px] text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]',
                      column.locked && 'cursor-default opacity-60'
                    )}
                  >
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-blue-500"
                      checked={visible.includes(column.key)}
                      disabled={column.locked}
                      onChange={() => toggleColumn(column.key)}
                      aria-label={`Show ${column.label} column`}
                    />
                    {column.label}
                    {column.locked ? <span className="ml-auto text-[9px]">always</span> : null}
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={resetColumns}
                className="mt-1.5 flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11px] text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
              >
                <RotateCcw size={11} /> Reset columns
              </button>
            </div>
          </details>
          <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
            {visible.length} of {COLUMNS.length} columns
          </span>
        </div>
        <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">Select rows for bulk review or export</p>
      </div>

      {selectedIds.length > 0 ? (
        <div
          role="region"
          aria-label="Bulk actions"
          className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-[color:var(--color-blue-500)]/30 bg-[color:var(--color-blue-500)]/[0.06] px-2.5 py-2"
        >
          <p role="status" className="text-[11.5px] font-medium text-[color:var(--color-ink)]">
            {selectedIds.length} selected
          </p>
          <span className="hidden text-[10.5px] text-[color:var(--color-muted-dim)] sm:inline">on this page</span>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <form action={reviewTradesAction}>
              <input type="hidden" name="next" value={returnTo} />
              <input type="hidden" name="reviewed" value="true" />
              {selectedIds.map((id) => (
                <input key={id} type="hidden" name="ids" value={id} />
              ))}
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                disabled={!canWrite}
                title={canWrite ? undefined : 'An active membership is required to change records.'}
              >
                <Check size={13} /> Mark reviewed
              </Button>
            </form>
            <form action={reviewTradesAction}>
              <input type="hidden" name="next" value={returnTo} />
              <input type="hidden" name="reviewed" value="false" />
              {selectedIds.map((id) => (
                <input key={id} type="hidden" name="ids" value={id} />
              ))}
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                disabled={!canWrite}
                title={canWrite ? undefined : 'An active membership is required to change records.'}
              >
                Mark unreviewed
              </Button>
            </form>
            <a
              href={`/api/export?ids=${encodeURIComponent(selectedIds.join(','))}`}
              className={buttonClass('secondary', 'sm')}
            >
              <Download size={13} /> Export selected
            </a>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="inline-flex h-8 items-center rounded-md px-2 text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-md border border-dashed border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] px-5 py-9 text-center">
          <p className="text-[13px] text-[color:var(--color-ink)]">No trades match these filters</p>
          <p className="mt-1 text-[12px] text-[color:var(--color-muted)]">
            Broaden the search, clear a filter, or log a new trade.
          </p>
          <div className="mt-4 flex justify-center gap-3 text-[12px]">
            <Link href="/ledger" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
              Reset filters
            </Link>
            <Link href="/ledger?new=1" className="text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
              New trade
            </Link>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[12.5px]" aria-label="Trade ledger">
            <thead className="sticky top-0 border-b border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[10px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
              <tr>
                <th className="w-8 py-2 pr-2 font-medium">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all trades on this page"
                    className="h-3.5 w-3.5 accent-blue-500"
                  />
                </th>
                {shown.map((column) => {
                  const alignment =
                    column.align === 'right' ? 'text-right' : column.align === 'center' ? 'text-center' : '';
                  const active =
                    (column.key === 'exitTime' && (sort === 'exit_asc' || sort === 'exit_desc')) ||
                    (column.key === 'netPnl' && (sort === 'pnl_asc' || sort === 'pnl_desc')) ||
                    (column.key === 'rMultiple' && sort === 'r_desc');
                  return (
                    <th
                      key={column.key}
                      aria-sort={column.sort ? ariaSort(column) : undefined}
                      className={cn('whitespace-nowrap py-2 pr-3 font-medium', alignment)}
                    >
                      {column.sort ? (
                        <Link
                          href={sortHrefs[column.sort]}
                          className={cn(
                            'inline-flex items-center gap-1 hover:text-[color:var(--color-ink)]',
                            active && 'text-[color:var(--color-blue-300)]'
                          )}
                          title={`Sort by ${column.label}`}
                        >
                          {column.label}
                          {active ? (
                            sort === 'exit_asc' || sort === 'pnl_asc' ? (
                              <ArrowUp size={11} />
                            ) : (
                              <ArrowDown size={11} />
                            )
                          ) : null}
                        </Link>
                      ) : (
                        column.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  data-row-id={row.id}
                  data-symbol={row.symbol}
                  className={cn(
                    'border-b border-[color:var(--color-line-soft)] transition-colors last:border-0 hover:bg-[color:var(--color-line-soft)]',
                    selected.has(row.id) && 'bg-[color:var(--color-blue-500)]/[0.05]'
                  )}
                >
                  <td className="py-2 pr-2">
                    <input
                      type="checkbox"
                      checked={selected.has(row.id)}
                      onChange={() => toggleRow(row.id)}
                      aria-label={`Select ${row.symbol} ${row.direction} trade from ${formatDate(row.exitTime, timezone)}`}
                      className="h-3.5 w-3.5 accent-blue-500"
                    />
                  </td>
                  {shown.map((column) => (
                    <td
                      key={column.key}
                      data-col={column.key}
                      className={cn(
                        'py-2 pr-3 text-[color:var(--color-muted)]',
                        column.align === 'right' && 'text-right font-mono',
                        column.align === 'center' && 'text-center',
                        (column.key === 'exitTime' || column.key === 'symbol' || column.key === 'direction') &&
                          'whitespace-nowrap'
                      )}
                    >
                      {cell(row, column.key)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
