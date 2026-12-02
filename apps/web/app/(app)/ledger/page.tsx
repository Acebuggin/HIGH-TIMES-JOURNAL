import type { Metadata } from 'next';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { Badge, Button, ButtonLink, Notice, Select } from '@/components/ui';
import { PageHeader, TradeTable } from '@/components/terminal/widgets';
import { TradeForm } from '@/components/terminal/trade-form';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';
import { listInstruments } from '@/lib/services/instruments';
import { listStrategies } from '@/lib/services/strategies';
import { pageTrades, listTrades } from '@/lib/services/trades';
import { money, pct, pnlClass } from '@/lib/utils';
import { summarize } from '@htt/analytics';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Trade Ledger' };

const PAGE_SIZE = 50;

export default async function LedgerPage({
  searchParams,
}: {
  searchParams: Promise<{
    account?: string;
    symbol?: string;
    page?: string;
    new?: string;
    error?: string;
    created?: string;
    deleted?: string;
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? '1') || 1);

  const [accounts, instruments, strategies, entitlement] = await Promise.all([
    listAccounts(user.id),
    listInstruments(user.id),
    listStrategies(user.id),
    getEntitlement(user),
  ]);

  const query = {
    accountId: params.account || null,
    symbol: params.symbol || null,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  };

  const [{ trades, total }, allFiltered] = await Promise.all([
    pageTrades(user.id, query),
    listTrades(user.id, { accountId: params.account || null, symbol: params.symbol || null, limit: 20000 }),
  ]);

  const summary = summarize(allFiltered, user.timezone, 0, user.sessionEnd);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const showForm = params.new === '1';
  const firstRow = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRow = Math.min(page * PAGE_SIZE, total);
  const filterQuery = `${params.account ? `&account=${encodeURIComponent(params.account)}` : ''}${
    params.symbol ? `&symbol=${encodeURIComponent(params.symbol)}` : ''
  }`;

  return (
    <div>
      <PageHeader
        title="Trade Ledger"
        description={`${total} trade${total === 1 ? '' : 's'} matching the current filter · net ${money(
          summary.netPnl,
          user.currency,
          true
        )}`}
        actions={
          <ButtonLink href="/api/export" size="sm" variant="secondary" external>
            <Download size={14} /> Export CSV
          </ButtonLink>
        }
      />

      {params.error ? (
        <div className="mb-3">
          <Notice tone="danger" title="Could not save">
            {params.error}
          </Notice>
        </div>
      ) : null}
      {params.created ? (
        <div className="mb-3">
          <Notice tone="success">Trade saved.</Notice>
        </div>
      ) : null}
      {params.deleted ? (
        <div className="mb-3">
          <Notice tone="info">Trade deleted.</Notice>
        </div>
      ) : null}

      {showForm ? (
        <div className="surface mb-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] px-4 py-3">
            <div>
              <h2 className="text-[13px] font-semibold text-white">New trade</h2>
              <p className="mt-0.5 text-[11px] text-[color:var(--color-muted)]">
                Only the essential fields are required. Advanced journal fields are optional.
              </p>
            </div>
            <Link href="/ledger" className="text-[11px] text-[color:var(--color-muted)] hover:text-white">
              Close
            </Link>
          </div>
          <div className="p-4 sm:p-5">
            <TradeForm
              accounts={accounts}
              instruments={instruments}
              strategies={strategies}
              timezone={user.timezone}
              currency={user.currency}
              readOnly={!entitlement.active}
            />
          </div>
        </div>
      ) : null}

      <form
        method="get"
        className="surface mb-4 flex flex-wrap items-end gap-2 px-3 py-2.5"
        aria-label="Trade filters"
      >
        <div className="min-w-[160px] flex-1 sm:max-w-[220px]">
          <label htmlFor="account-filter" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
            Account
          </label>
          <Select id="account-filter" name="account" defaultValue={params.account ?? ''} className="h-8 text-[11.5px]">
            <option value="">All accounts</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-w-[140px] flex-1 sm:max-w-[180px]">
          <label htmlFor="symbol-filter" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
            Instrument
          </label>
          <Select id="symbol-filter" name="symbol" defaultValue={params.symbol ?? ''} className="h-8 text-[11.5px]">
            <option value="">All instruments</option>
            {instruments.map((instrument) => (
              <option key={instrument.symbol} value={instrument.symbol}>
                {instrument.symbol}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" size="sm" className="h-8">
          Apply
        </Button>
        <Link
          href="/ledger"
          className="inline-flex h-8 items-center rounded-md px-2.5 text-[11.5px] text-[color:var(--color-muted)] hover:text-white"
        >
          Reset
        </Link>
        <div className="ml-auto flex items-center gap-3 pb-0.5">
          <Badge tone={summary.netPnl >= 0 ? 'gain' : 'loss'}>{money(summary.netPnl, user.currency, true)}</Badge>
          <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
            {summary.count} trades · {pct(summary.winRate)} win · PF{' '}
            {summary.profitFactor != null ? summary.profitFactor.toFixed(2) : '—'}
          </span>
        </div>
      </form>

      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] px-4 py-3">
          <div>
            <h2 className="text-[13px] font-semibold text-white">Trades</h2>
            <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted-dim)]">
              {firstRow === 0 ? 'No rows' : `Showing ${firstRow}–${lastRow} of ${total}`} · page {page} of {pages}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {params.account || params.symbol ? (
              <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                {params.account ? 'Account filtered' : ''}
                {params.account && params.symbol ? ' · ' : ''}
                {params.symbol ? params.symbol : ''}
              </span>
            ) : (
              <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">All records</span>
            )}
            <span className={`font-mono text-[11.5px] ${pnlClass(summary.netPnl)}`}>
              {money(summary.netPnl, user.currency, true)}
            </span>
          </div>
        </div>

        <div className="p-2 sm:p-3">
          <TradeTable
            currency={user.currency}
            rows={trades.map((trade) => ({
              id: trade.id,
              symbol: trade.symbol,
              direction: trade.direction,
              quantity: trade.quantity,
              entryPrice: trade.entryPrice,
              exitPrice: trade.exitPrice,
              exitTime: trade.exitTime,
              netPnl: trade.pnlOverride ?? trade.netPnl,
              rMultiple: trade.rMultiple,
              grade: trade.grade,
              reviewed: trade.reviewed,
              imageCount: trade.imageCount ?? 0,
              assetClass: trade.assetClass,
            }))}
          />
        </div>

        {pages > 1 ? (
          <div className="flex items-center justify-between border-t border-[color:var(--color-line-soft)] px-4 py-2.5">
            <Link
              href={`/ledger?page=${Math.max(1, page - 1)}${filterQuery}`}
              aria-disabled={page === 1}
              className={`text-[11.5px] ${
                page === 1
                  ? 'pointer-events-none opacity-35'
                  : 'text-[color:var(--color-muted)] hover:text-white'
              }`}
            >
              ← Previous
            </Link>
            <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
              {page} / {pages}
            </span>
            <Link
              href={`/ledger?page=${Math.min(pages, page + 1)}${filterQuery}`}
              aria-disabled={page === pages}
              className={`text-[11.5px] ${
                page === pages
                  ? 'pointer-events-none opacity-35'
                  : 'text-[color:var(--color-muted)] hover:text-white'
              }`}
            >
              Next →
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
