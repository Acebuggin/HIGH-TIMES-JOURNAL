import type { Metadata } from 'next';
import Link from 'next/link';
import { fromZonedTime } from 'date-fns-tz';
import { Download } from 'lucide-react';
import { Badge, Button, ButtonLink, Input, Notice, Select } from '@/components/ui';
import { PageHeader } from '@/components/terminal/widgets';
import { LedgerTable } from '@/components/terminal/ledger-table';
import { TradeForm } from '@/components/terminal/trade-form';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';
import { listInstruments } from '@/lib/services/instruments';
import { listStrategies } from '@/lib/services/strategies';
import { pageTrades, listTrades } from '@/lib/services/trades';
import { LEDGER_RESULTS, LEDGER_SORTS, activeLedgerFilterCount, ledgerExportHref, ledgerHref, parseLedgerFilters } from '@/lib/ledger-query';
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
    strategy?: string;
    q?: string;
    result?: string;
    from?: string;
    to?: string;
    sort?: string;
    page?: string;
    new?: string;
    error?: string;
    created?: string;
    deleted?: string;
    reviewed?: string;
    state?: string;
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const filters = parseLedgerFilters(params);
  const page = filters.page;

  const [accounts, instruments, strategies, entitlement] = await Promise.all([
    listAccounts(user.id),
    listInstruments(user.id),
    listStrategies(user.id),
    getEntitlement(user),
  ]);

  const query = {
    accountId: filters.account,
    symbol: filters.symbol,
    strategyId: filters.strategy,
    search: filters.q,
    result: filters.result,
    from: filters.from ? fromZonedTime(`${filters.from}T00:00:00`, user.timezone) : null,
    to: filters.to ? fromZonedTime(`${filters.to}T23:59:59.999`, user.timezone) : null,
    sort: filters.sort,
  };

  const [{ trades, total }, allFiltered] = await Promise.all([
    pageTrades(user.id, { ...query, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    listTrades(user.id, { ...query, limit: 20000 }),
  ]);

  const summary = summarize(allFiltered, user.timezone, 0, user.sessionEnd);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const showForm = params.new === '1';
  const firstRow = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRow = Math.min(page * PAGE_SIZE, total);
  const filterCount = activeLedgerFilterCount(filters);
  const reviewedCount = Number.parseInt(params.reviewed ?? '', 10);
  const strategyName = new Map(strategies.map((strategy) => [strategy.id, strategy.name]));
  const returnTo = ledgerHref(filters);
  const sortHrefs = {
    exitTime: ledgerHref(filters, { sort: filters.sort === 'exit_asc' ? 'exit_desc' : 'exit_asc', page: 1 }),
    netPnl: ledgerHref(filters, { sort: filters.sort === 'pnl_desc' ? 'pnl_asc' : 'pnl_desc', page: 1 }),
    rMultiple: ledgerHref(filters, { sort: 'r_desc', page: 1 }),
  };

  return (
    <div>
      <PageHeader
        title="Trade Ledger"
        description={`${total} trade${total === 1 ? '' : 's'} matching the current filters · net ${money(
          summary.netPnl,
          user.currency,
          true
        )}`}
        actions={
          <ButtonLink href={ledgerExportHref(filters)} size="sm" variant="secondary" external>
            <Download size={14} /> Export {filterCount > 0 ? 'filtered' : ''} CSV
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
      {Number.isFinite(reviewedCount) && reviewedCount > 0 ? (
        <div className="mb-3">
          <Notice tone="success">
            {reviewedCount} trade{reviewedCount === 1 ? '' : 's'} marked as{' '}
            {params.state === 'unreviewed' ? 'unreviewed' : 'reviewed'}.
          </Notice>
        </div>
      ) : null}

      {showForm ? (
        <div className="surface mb-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] px-4 py-3">
            <div>
              <h2 className="text-[13px] font-semibold text-[color:var(--color-ink)]">New trade</h2>
              <p className="mt-0.5 text-[11px] text-[color:var(--color-muted)]">
                Only the essential fields are required. Advanced journal fields are optional.
              </p>
            </div>
            <Link href="/ledger" className="text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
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

      <form method="get" className="surface mb-4 px-3 py-3" aria-label="Trade filters">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[180px] flex-1 sm:max-w-[260px]">
            <label htmlFor="ledger-search" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
              Search
            </label>
            <Input
              id="ledger-search"
              name="q"
              type="search"
              defaultValue={filters.q ?? ''}
              placeholder="Symbol, notes, tag, grade…"
              className="h-8 text-[11.5px]"
              maxLength={120}
            />
          </div>
          <div className="min-w-[140px] flex-1 sm:max-w-[180px]">
            <label htmlFor="account-filter" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
              Account
            </label>
            <Select id="account-filter" name="account" defaultValue={filters.account ?? ''} className="h-8 text-[11.5px]">
              <option value="">All accounts</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-[130px] flex-1 sm:max-w-[160px]">
            <label htmlFor="symbol-filter" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
              Instrument
            </label>
            <Select id="symbol-filter" name="symbol" defaultValue={filters.symbol ?? ''} className="h-8 text-[11.5px]">
              <option value="">All instruments</option>
              {instruments.map((instrument) => (
                <option key={instrument.symbol} value={instrument.symbol}>
                  {instrument.symbol}
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-[150px] flex-1 sm:max-w-[180px]">
            <label htmlFor="strategy-filter" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
              Strategy
            </label>
            <Select id="strategy-filter" name="strategy" defaultValue={filters.strategy ?? ''} className="h-8 text-[11.5px]">
              <option value="">All strategies</option>
              {strategies.map((strategy) => (
                <option key={strategy.id} value={strategy.id}>
                  {strategy.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-[110px] flex-1 sm:max-w-[130px]">
            <label htmlFor="result-filter" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
              Result
            </label>
            <Select id="result-filter" name="result" defaultValue={filters.result ?? ''} className="h-8 text-[11.5px]">
              <option value="">All results</option>
              {LEDGER_RESULTS.map((result) => (
                <option key={result.value} value={result.value}>
                  {result.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-[132px]">
            <label htmlFor="ledger-from" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
              Closed from
            </label>
            <Input id="ledger-from" name="from" type="date" defaultValue={filters.from ?? ''} className="h-8 px-2 text-[11px]" />
          </div>
          <div className="w-[132px]">
            <label htmlFor="ledger-to" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
              Closed to
            </label>
            <Input id="ledger-to" name="to" type="date" defaultValue={filters.to ?? ''} className="h-8 px-2 text-[11px]" />
          </div>
          <div className="min-w-[140px]">
            <label htmlFor="ledger-sort" className="mb-1 block text-[10px] font-medium text-[color:var(--color-muted-dim)]">
              Sort
            </label>
            <Select id="ledger-sort" name="sort" defaultValue={filters.sort} className="h-8 text-[11.5px]">
              {LEDGER_SORTS.map((sort) => (
                <option key={sort.value} value={sort.value}>
                  {sort.label}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" size="sm" className="h-8">
            Apply filters
          </Button>
          <Link
            href="/ledger"
            className="inline-flex h-8 items-center rounded-md px-2.5 text-[11.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
          >
            Reset
          </Link>
        </div>
        <p className="mt-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
          Search covers symbol, notes, lessons, session, grade, tags and mistakes. Dates apply to the close time in{' '}
          {user.timezone}.
        </p>
      </form>

      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[13px] font-semibold text-[color:var(--color-ink)]">Trades</h2>
              {filterCount > 0 ? <Badge tone="info">{filterCount} filter{filterCount === 1 ? '' : 's'}</Badge> : null}
            </div>
            <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted-dim)]">
              {firstRow === 0 ? 'No rows' : `Showing ${firstRow}–${lastRow} of ${total}`} · page {page} of {pages}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
              {summary.count} trades · {pct(summary.winRate)} win · PF{' '}
              {summary.profitFactor != null ? summary.profitFactor.toFixed(2) : '—'}
            </span>
            <span className={`font-mono text-[11.5px] ${pnlClass(summary.netPnl)}`}>
              {money(summary.netPnl, user.currency, true)}
            </span>
          </div>
        </div>

        <div className="p-2 sm:p-3">
          <LedgerTable
            currency={user.currency}
            timezone={user.timezone}
            canWrite={entitlement.active}
            returnTo={returnTo}
            sort={filters.sort}
            sortHrefs={sortHrefs}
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
              strategy: trade.strategyId ? strategyName.get(trade.strategyId) ?? 'Unknown strategy' : null,
              session: trade.session,
            }))}
          />
        </div>

        {pages > 1 ? (
          <div className="flex items-center justify-between border-t border-[color:var(--color-line-soft)] px-4 py-2.5">
            <Link
              href={ledgerHref(filters, { page: Math.max(1, page - 1) })}
              aria-disabled={page === 1}
              className={`text-[11.5px] ${
                page === 1
                  ? 'pointer-events-none opacity-35'
                  : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
              }`}
            >
              ← Previous
            </Link>
            <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
              {page} / {pages}
            </span>
            <Link
              href={ledgerHref(filters, { page: Math.min(pages, page + 1) })}
              aria-disabled={page === pages}
              className={`text-[11.5px] ${
                page === pages
                  ? 'pointer-events-none opacity-35'
                  : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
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
