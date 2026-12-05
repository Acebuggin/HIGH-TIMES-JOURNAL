import { NextResponse } from 'next/server';
import { fromZonedTime } from 'date-fns-tz';
import { getSessionUser } from '@/lib/auth/session';
import { listTrades, tradesToCsv } from '@/lib/services/trades';
import { listAccounts } from '@/lib/services/accounts';
import { listStrategies } from '@/lib/services/strategies';
import { listReviews } from '@/lib/services/reviews';
import { buildDataExport, buildDataExportArchive } from '@/lib/services/export';
import { compareLedgerIds, parseLedgerFilters } from '@/lib/ledger-query';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SELECTION = 500;

/**
 * Full data export. Available to every signed-in customer, including read-only
 * and expired accounts — cancelling never blocks access to your own records.
 *
 * Optional query parameters narrow the CSV:
 *   ?ids=uuid,uuid             explicit bulk selection (max 500)
 *   ?q=&account=&symbol=&strategy=&result=&from=&to=&sort=   same filters as the ledger
 *   ?format=json              complete JSON export
 *   ?format=archive           complete JSON plus private screenshots in a ZIP
 */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return new NextResponse('Sign in required.', { status: 401 });

  const params = new URL(request.url).searchParams;

  if (params.get('format') === 'json') {
    const payload = await buildDataExport(user.id);
    await audit({
      actorId: user.id,
      actorRole: 'customer',
      action: 'data.export',
      targetType: 'user',
      targetId: user.id,
      metadata: {
        format: 'json',
        trades: payload.trades.length,
        reviews: payload.reviews.length,
        screenshots: payload.screenshots.length,
      },
    });
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="high-times-tradings-${new Date().toISOString().slice(0, 10)}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  if (params.get('format') === 'archive') {
    const archive = await buildDataExportArchive(user.id);
    await audit({
      actorId: user.id,
      actorRole: 'customer',
      action: 'data.export',
      targetType: 'user',
      targetId: user.id,
      metadata: {
        format: 'archive',
        screenshots: archive.screenshotCount,
      },
    });
    return new NextResponse(archive.stream, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${archive.filename}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const idsParam = params.get('ids');
  let ids: string[] | null = null;
  if (idsParam !== null) {
    ids = [...new Set(idsParam.split(',').map((value) => value.trim()).filter(Boolean))];
    if (ids.length === 0 || ids.length > MAX_SELECTION || ids.some((id) => !UUID.test(id))) {
      return new NextResponse(`Select between 1 and ${MAX_SELECTION} valid trades.`, { status: 400 });
    }
  }

  const filters = parseLedgerFilters(Object.fromEntries(params.entries()));
  const scope = {
    accountId: filters.account,
    symbol: filters.symbol,
    strategyId: filters.strategy,
    search: filters.q,
    result: filters.result,
    from: filters.from ? fromZonedTime(`${filters.from}T00:00:00`, user.timezone) : null,
    to: filters.to ? fromZonedTime(`${filters.to}T23:59:59.999`, user.timezone) : null,
    sort: filters.sort,
  };

  const [trades, accounts, strategies, reviews] = await Promise.all([
    listTrades(user.id, { ...scope, ids, limit: ids ? ids.length : 20000 }),
    listAccounts(user.id),
    listStrategies(user.id),
    listReviews(user.id),
  ]);

  // An explicit selection is exported in the order it was shown.
  if (ids) trades.sort((a, b) => compareLedgerIds(ids!, a.id, b.id));

  const strategyName = new Map(strategies.map((strategy) => [strategy.id, strategy.name]));
  const accountName = new Map(accounts.map((account) => [account.id, account.name]));

  const csv = tradesToCsv(
    trades.map((trade) => ({
      ...trade,
      strategyId: trade.strategyId ? strategyName.get(trade.strategyId) ?? trade.strategyId : null,
    })),
    user.timezone
  );

  const header = [
    `# HIGH TIMES TRADINGS export`,
    `# account=${user.email}`,
    `# generated=${new Date().toISOString()}`,
    `# scope=${ids ? `selected (${ids.length} requested)` : 'filtered'}`,
    `# trades=${trades.length}`,
    `# accounts=${accounts.map((account) => account.name).join(' | ')}`,
    `# reviews=${reviews.length}`,
    `# mapping: account id => name`,
    ...accounts.map((account) => `#   ${account.id} => ${accountName.get(account.id) ?? ''}`),
    '',
  ].join('\n');

  await audit({
    actorId: user.id,
    actorRole: 'customer',
    action: 'data.export',
    targetType: 'user',
    targetId: user.id,
    metadata: {
      trades: trades.length,
      selection: ids?.length ?? null,
      filters: {
        q: filters.q,
        account: filters.account,
        symbol: filters.symbol,
        strategy: filters.strategy,
        result: filters.result,
        from: filters.from,
        to: filters.to,
      },
    },
  });

  const filename = ids
    ? `high-times-tradings-selection-${new Date().toISOString().slice(0, 10)}.csv`
    : `high-times-tradings-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(`${header}${csv}`, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
