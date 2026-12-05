import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn, money, pct, pnlClass } from '@/lib/utils';
import { Badge, Card } from '@/components/ui';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[color:var(--color-line-soft)] pb-4">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-tight text-[color:var(--color-ink)]">{title}</h1>
        {description ? <p className="mt-1 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatGrid({
  items,
  columns = 4,
}: {
  items: { label: string; value: ReactNode; note?: string; tone?: 'gain' | 'loss' | 'neutral' }[];
  columns?: 2 | 3 | 4 | 5;
}) {
  const cols = {
    2: 'sm:grid-cols-2',
    3: 'sm:grid-cols-3',
    4: 'sm:grid-cols-2 xl:grid-cols-4',
    5: 'sm:grid-cols-3 xl:grid-cols-5',
  }[columns];
  return (
    <div className={cn('grid grid-cols-2 gap-2.5', cols)}>
      {items.map((item) => (
        <div key={item.label} className="surface p-3.5">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
            {item.label}
          </p>
          <p
            className={cn(
              'mt-1 text-[20px] font-semibold tracking-tight tnum',
              item.tone === 'gain' && 'text-[color:var(--color-gain)]',
              item.tone === 'loss' && 'text-[color:var(--color-loss)]',
              (!item.tone || item.tone === 'neutral') && 'text-[color:var(--color-ink)]'
            )}
          >
            {item.value}
          </p>
          {item.note ? <p className="mt-0.5 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">{item.note}</p> : null}
        </div>
      ))}
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('p-4 sm:p-5', className)}>
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2 border-b border-[color:var(--color-line-soft)] pb-3">
        <div>
          <h2 className="text-[14px] font-semibold text-[color:var(--color-ink)]">{title}</h2>
          {description ? <p className="mt-0.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </Card>
  );
}

export interface LedgerRow {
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
}

export function TradeTable({ rows, currency = 'USD' }: { rows: LedgerRow[]; currency?: string }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] px-5 py-9 text-center">
        <p className="text-[13px] text-[color:var(--color-ink)]">No trades here yet</p>
        <p className="mt-1 text-[12px] text-[color:var(--color-muted)]">
          Log a trade manually or import a broker CSV to populate this view.
        </p>
        <div className="mt-4 flex justify-center gap-3 text-[12px]">
          <Link href="/ledger?new=1" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
            New trade
          </Link>
          <Link href="/import" className="text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
            Import CSV
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-[12.5px]">
        <thead className="sticky top-0 border-b border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[10px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
          <tr>
            <th className="py-2 pr-3 font-medium">Exit</th>
            <th className="py-2 pr-3 font-medium">Symbol</th>
            <th className="py-2 pr-3 font-medium">Side</th>
            <th className="py-2 pr-3 text-right font-medium">Qty</th>
            <th className="py-2 pr-3 text-right font-medium">Entry</th>
            <th className="py-2 pr-3 text-right font-medium">Exit</th>
            <th className="py-2 pr-3 text-right font-medium">R</th>
            <th className="py-2 pr-3 text-center font-medium">Grade</th>
            <th className="py-2 pr-3 text-center font-medium">IMG</th>
            <th className="py-2 text-right font-medium">Net</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-[color:var(--color-line-soft)] transition-colors last:border-0 hover:bg-[color:var(--color-line-soft)]">
              <td className="py-2 pr-3 text-[color:var(--color-muted)]">
                {new Date(row.exitTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </td>
              <td className="py-2 pr-3">
                <Link href={`/ledger/${row.id}`} className="font-mono text-[color:var(--color-ink)] hover:text-[color:var(--color-blue-300)]">
                  {row.symbol}
                </Link>
              </td>
              <td className="py-2 pr-3">
                <span className={row.direction === 'long' ? 'text-[color:var(--color-gain)]' : 'text-[color:var(--color-loss)]'}>
                  {row.direction === 'long' ? 'LONG' : 'SHORT'}
                </span>
              </td>
              <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{row.quantity}</td>
              <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{row.entryPrice}</td>
              <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{row.exitPrice}</td>
              <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                {row.rMultiple != null ? `${row.rMultiple}R` : '—'}
              </td>
              <td className="py-2 pr-3 text-center">
                {row.grade ? <Badge>{row.grade}</Badge> : <span className="text-[color:var(--color-muted-dim)]">—</span>}
              </td>
              <td className="py-2 pr-3 text-center text-[color:var(--color-muted-dim)]">
                {row.imageCount > 0 ? row.imageCount : '—'}
              </td>
              <td className={cn('py-2 text-right font-mono', pnlClass(row.netPnl))}>
                {money(row.netPnl, currency, true)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BreakdownTable({
  rows,
  currency = 'USD',
  columnLabel = 'Group',
}: {
  rows: {
    key: string;
    label: string;
    count: number;
    winRate: number | null;
    netPnl: number;
    avgPnl: number;
    profitFactor: number | null;
  }[];
  currency?: string;
  columnLabel?: string;
}) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-[12px] text-[color:var(--color-muted-dim)]">No data in this range.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-[12.5px]">
        <thead className="border-b border-[color:var(--color-line)] text-[10px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
          <tr>
            <th className="py-2 pr-3 font-medium">{columnLabel}</th>
            <th className="py-2 pr-3 text-right font-medium">Trades</th>
            <th className="py-2 pr-3 text-right font-medium">Win rate</th>
            <th className="py-2 pr-3 text-right font-medium">PF</th>
            <th className="py-2 pr-3 text-right font-medium">Net</th>
            <th className="py-2 text-right font-medium">Avg</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-[color:var(--color-line-soft)] last:border-0">
              <td className="py-2 pr-3 text-[color:var(--color-ink)]">{row.label}</td>
              <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{row.count}</td>
              <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{pct(row.winRate)}</td>
              <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                {row.profitFactor != null ? row.profitFactor.toFixed(2) : '—'}
              </td>
              <td className={cn('py-2 pr-3 text-right font-mono', pnlClass(row.netPnl))}>
                {money(row.netPnl, currency, true)}
              </td>
              <td className="py-2 text-right font-mono text-[color:var(--color-muted)]">
                {money(row.avgPnl, currency, true)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SampleNote({ count, label }: { count: number; label: string }) {
  return (
    <p className="mt-3 text-[10.5px] text-[color:var(--color-muted-dim)]">
      Based on {count} {count === 1 ? 'trade' : 'trades'} · {label}
    </p>
  );
}
