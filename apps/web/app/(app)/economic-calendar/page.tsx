import type { Metadata } from 'next';
import { PageHeader } from '@/components/terminal/widgets';
import { EconomicCalendarClient } from '@/components/terminal/economic-calendar-client';
import { requireUser } from '@/lib/auth/session';
import { listStrategies } from '@/lib/services/strategies';
import { listTrades } from '@/lib/services/trades';
import type { IntelligenceTrade } from '@/lib/journal-intelligence';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Economic Calendar' };

export default async function EconomicCalendarPage() {
  const user = await requireUser();
  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  const [trades, strategies] = await Promise.all([
    listTrades(user.id, { from: since, limit: 4000 }),
    listStrategies(user.id),
  ]);

  const strategyNameById = new Map(strategies.map((s) => [s.id, s.name]));
  const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: user.timezone });

  const intelTrades: IntelligenceTrade[] = trades.map((t) => ({
    id: t.id,
    accountId: t.accountId ?? null,
    symbol: t.symbol,
    direction: t.direction,
    quantity: t.quantity,
    entryPrice: t.entryPrice,
    exitPrice: t.exitPrice,
    exitTimeIso: new Date(t.exitTime).toISOString(),
    dateKey: new Date(t.exitTime).toLocaleDateString('en-CA', { timeZone: user.timezone }),
    netPnl: t.netPnl,
    rMultiple: t.rMultiple,
    setupName: t.strategyId ? strategyNameById.get(t.strategyId) ?? null : null,
  }));

  return (
    <div>
      <PageHeader
        title="Economic Calendar"
        description="US macro releases (FOMC, CPI, NFP, PPI, GDP, ISM) correlated with your trading P&L."
      />
      <EconomicCalendarClient trades={intelTrades} todayKey={todayKey} />
    </div>
  );
}
