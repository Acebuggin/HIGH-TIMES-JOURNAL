import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { listTrades, tradesToCsv } from '@/lib/services/trades';
import { listAccounts } from '@/lib/services/accounts';
import { listStrategies } from '@/lib/services/strategies';
import { listReviews } from '@/lib/services/reviews';
import { buildDataExport } from '@/lib/services/export';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Full data export. Available to every signed-in customer, including read-only
 * and expired accounts — cancelling never blocks access to your own records.
 */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return new NextResponse('Sign in required.', { status: 401 });

  if (new URL(request.url).searchParams.get('format') === 'json') {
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

  const [trades, accounts, strategies, reviews] = await Promise.all([
    listTrades(user.id, { limit: 20000 }),
    listAccounts(user.id),
    listStrategies(user.id),
    listReviews(user.id),
  ]);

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
    metadata: { trades: trades.length },
  });

  return new NextResponse(`${header}${csv}`, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="high-times-tradings-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
