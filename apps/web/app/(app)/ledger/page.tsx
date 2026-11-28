import type { Metadata } from 'next';
import Link from 'next/link';
import { Download, Plus } from 'lucide-react';
import { Badge, ButtonLink, Card, Notice, Select } from '@/components/ui';
import { PageHeader, Panel, TradeTable } from '@/components/terminal/widgets';
import { TradeForm } from '@/components/terminal/trade-form';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';
import { listInstruments } from '@/lib/services/instruments';
import { listStrategies } from '@/lib/services/strategies';
import { pageTrades, listTrades } from '@/lib/services/trades';
import { money, pnlClass } from '@/lib/utils';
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
    direction?: string;
    page?: string;
    new?: string;
    error?: string;
    created?: string;
    deleted?: string;
    reviewed?: string;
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

  return (
    <div>
      <PageHeader
        title="Trade Ledger"
        description={`${total} trade${total === 1 ? '' : 's'} matching the current filter · net ${money(summary.netPnl, user.currency, true)}`}
        actions={
          <>
            <ButtonLink href="/ledger?new=1" size="sm">
              <Plus size={14} /> New trade
            </ButtonLink>
            <ButtonLink href="/api/export" size="sm" variant="secondary" external>
              <Download size={14} /> Export CSV
            </ButtonLink>
          </>
        }
      />

      {params.error ? (
        <div className="mb-4">
          <Notice tone="danger" title="Could not save">
            {params.error}
          </Notice>
        </div>
      ) : null}
      {params.created ? (
        <div className="mb-4">
          <Notice tone="success">Trade saved.</Notice>
        </div>
      ) : null}
      {params.deleted ? (
        <div className="mb-4">
          <Notice tone="info">Trade deleted.</Notice>
        </div>
      ) : null}

      {showForm ? (
        <Card className="mb-4 p-5">
          <h2 className="mb-4 text-[13px] font-semibold text-white">New trade</h2>
          <TradeForm
            accounts={accounts}
            instruments={instruments}
            strategies={strategies}
            timezone={user.timezone}
            currency={user.currency}
            readOnly={!entitlement.active}
          />
        </Card>
      ) : null}

      <Card className="mb-4 p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div className="min-w-[160px]">
            <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
              Account
            </label>
            <Select name="account" defaultValue={params.account ?? ''} className="h-9 text-[12px]">
              <option value="">All accounts</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-[150px]">
            <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
              Instrument
            </label>
            <Select name="symbol" defaultValue={params.symbol ?? ''} className="h-9 text-[12px]">
              <option value="">All instruments</option>
              {instruments.map((instrument) => (
                <option key={instrument.symbol} value={instrument.symbol}>
                  {instrument.symbol}
                </option>
              ))}
            </Select>
          </div>
          <button type="submit" className="h-9 rounded-lg bg-white/[0.06] px-3 text-[12px] text-white hover:bg-white/[0.1]">
            Apply
          </button>
          <Link href="/ledger" className="h-9 rounded-lg px-3 py-2 text-[12px] text-[color:var(--color-muted)] hover:text-white">
            Reset
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <Badge tone={summary.netPnl >= 0 ? 'gain' : 'loss'}>{money(summary.netPnl, user.currency, true)}</Badge>
            <span className={`font-mono text-[11.5px] ${pnlClass(summary.netPnl)}`}>
              {summary.count} trades · {summary.wins}W
            </span>
          </div>
        </form>
      </Card>

      <Panel title="Trades" description={`Page ${page} of ${pages}`}>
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

        {pages > 1 ? (
          <div className="mt-4 flex items-center justify-between">
            <Link
              href={`/ledger?page=${Math.max(1, page - 1)}${params.account ? `&account=${params.account}` : ''}${params.symbol ? `&symbol=${params.symbol}` : ''}`}
              className={`text-[12px] ${page === 1 ? 'pointer-events-none opacity-40' : 'text-[color:var(--color-muted)] hover:text-white'}`}
            >
              ← Previous
            </Link>
            <span className="text-[11px] text-[color:var(--color-muted-dim)]">
              {page} / {pages}
            </span>
            <Link
              href={`/ledger?page=${Math.min(pages, page + 1)}${params.account ? `&account=${params.account}` : ''}${params.symbol ? `&symbol=${params.symbol}` : ''}`}
              className={`text-[12px] ${page === pages ? 'pointer-events-none opacity-40' : 'text-[color:var(--color-muted)] hover:text-white'}`}
            >
              Next →
            </Link>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
