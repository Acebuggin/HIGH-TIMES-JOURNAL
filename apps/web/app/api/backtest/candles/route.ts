import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import {
  listAvailableCmeCatalog,
  loadCmeCandles,
  type BacktestTimeframe,
  type CmeSymbol,
} from '@/lib/cme-data';

const VALID_SYMBOLS = new Set<CmeSymbol>(['NQ', 'MNQ', 'ES', 'MES', 'GC']);
const VALID_TFS = new Set<BacktestTimeframe>(['1m', '5m', '15m', '1h', '4h', '1d']);

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  if (sp.get('meta') === '1') {
    return NextResponse.json(listAvailableCmeCatalog());
  }

  const rawSymbol = (sp.get('symbol') ?? 'NQ').toUpperCase() as CmeSymbol;
  const symbol: CmeSymbol = VALID_SYMBOLS.has(rawSymbol) ? rawSymbol : 'NQ';

  const rawMonth = sp.get('month') ?? '2026-08';
  const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : '2026-08';

  const rawTf = (sp.get('tf') ?? '5m') as BacktestTimeframe;
  const tf: BacktestTimeframe = VALID_TFS.has(rawTf) ? rawTf : '5m';

  const result = await loadCmeCandles({ symbol, month, tf });
  return NextResponse.json({
    symbol,
    month,
    tf,
    source: result.source,
    count: result.bars.length,
    bars: result.bars,
  });
}
