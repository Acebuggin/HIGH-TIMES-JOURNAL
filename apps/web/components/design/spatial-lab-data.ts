export type SyntheticAssetClass = 'Futures' | 'Forex' | 'Crypto';
export type SyntheticDirection = 'Long' | 'Short';
export type SyntheticSymbol = 'MNQ' | 'NQ' | 'ES' | 'EURUSD' | 'BTCUSD';

export interface SyntheticTrade {
  id: string;
  symbol: SyntheticSymbol;
  assetClass: SyntheticAssetClass;
  direction: SyntheticDirection;
  qty: number;
  entryPrice: number;
  exitPrice: number;
  date: string;
  time: string;
  netPnl: number;
  rMultiple: number;
  fees: number;
  setup: string;
  note: string;
  account: string;
}

export interface SyntheticCalendarDay {
  date: string;
  netPnl: number;
  wins: number;
  losses: number;
  tradeCount: number;
  tradeIds: string[];
}

export interface SyntheticEquityPoint {
  date: string;
  equity: number;
  drawdown: number;
}

export interface SyntheticPropAccount {
  firm: string;
  label: string;
  balance: number;
  startingBalance: number;
  profitTarget: number;
  maxDrawdown: number;
  drawdownUsed: number;
  dailyLossLimit: number;
  consistencyPct: number;
  status: string;
}

export interface SyntheticReceipt {
  date: string;
  pnl: number;
  trades: number;
  wins: number;
  losses: number;
  rulesFollowed: string;
  steps: string[];
}

const ACCOUNT_LABEL = 'Apex 50K Evaluation';

export const SYNTHETIC_TRADES: SyntheticTrade[] = [
  {
    id: 'sl-tr-01',
    symbol: 'MNQ',
    assetClass: 'Futures',
    direction: 'Long',
    qty: 3,
    entryPrice: 20412.5,
    exitPrice: 20466.0,
    date: '2026-11-04',
    time: '09:41',
    netPnl: 315.0,
    rMultiple: 1.75,
    fees: 6.0,
    setup: 'OR Breakout',
    note: 'Held VWAP reclaim cleanly through NY open.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-02',
    symbol: 'EURUSD',
    assetClass: 'Forex',
    direction: 'Short',
    qty: 1.5,
    entryPrice: 1.0842,
    exitPrice: 1.0854,
    date: '2026-11-06',
    time: '04:15',
    netPnl: -180.0,
    rMultiple: -1.0,
    fees: 5.2,
    setup: 'London Sweep',
    note: 'Stopped on ECB headline spike; respected hard stop.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-03',
    symbol: 'ES',
    assetClass: 'Futures',
    direction: 'Long',
    qty: 2,
    entryPrice: 5918.25,
    exitPrice: 5922.75,
    date: '2026-11-09',
    time: '10:12',
    netPnl: 440.0,
    rMultiple: 2.2,
    fees: 10.0,
    setup: 'NY Pullback',
    note: 'Clean 50% IB pullback with delta divergence.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-04',
    symbol: 'NQ',
    assetClass: 'Futures',
    direction: 'Short',
    qty: 1,
    entryPrice: 20685.0,
    exitPrice: 20656.75,
    date: '2026-11-12',
    time: '13:28',
    netPnl: 560.0,
    rMultiple: 2.8,
    fees: 5.0,
    setup: 'PM Reversal',
    note: 'Failed high of day at prior week value area high.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-05',
    symbol: 'BTCUSD',
    assetClass: 'Crypto',
    direction: 'Long',
    qty: 0.25,
    entryPrice: 94280.0,
    exitPrice: 93340.0,
    date: '2026-11-14',
    time: '19:05',
    netPnl: -240.0,
    rMultiple: -1.2,
    fees: 8.5,
    setup: 'Range Support',
    note: 'Weekend liquidity sweep; cut at invalidation.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-06',
    symbol: 'MNQ',
    assetClass: 'Futures',
    direction: 'Long',
    qty: 2,
    entryPrice: 20510.0,
    exitPrice: 20466.5,
    date: '2026-11-17',
    time: '09:34',
    netPnl: -180.0,
    rMultiple: -1.0,
    fees: 4.0,
    setup: 'OR Breakout',
    note: 'Choppy open; stepped aside after single stop.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-07',
    symbol: 'ES',
    assetClass: 'Futures',
    direction: 'Short',
    qty: 2,
    entryPrice: 5946.0,
    exitPrice: 5942.0,
    date: '2026-11-19',
    time: '11:04',
    netPnl: 390.0,
    rMultiple: 1.95,
    fees: 10.0,
    setup: 'VWAP Rejection',
    note: 'Scaled half at 1R, trailed runner to LOD.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-08',
    symbol: 'EURUSD',
    assetClass: 'Forex',
    direction: 'Long',
    qty: 2.0,
    entryPrice: 1.0765,
    exitPrice: 1.0779,
    date: '2026-11-21',
    time: '03:50',
    netPnl: 275.0,
    rMultiple: 1.53,
    fees: 6.4,
    setup: 'London Open',
    note: 'Asia low sweep into Frankfurt continuation.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-09',
    symbol: 'NQ',
    assetClass: 'Futures',
    direction: 'Long',
    qty: 1,
    entryPrice: 20740.0,
    exitPrice: 20766.5,
    date: '2026-11-24',
    time: '09:52',
    netPnl: 525.0,
    rMultiple: 2.63,
    fees: 5.0,
    setup: 'NY Pullback',
    note: 'Strong breadth; held target at overnight high.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-10',
    symbol: 'MNQ',
    assetClass: 'Futures',
    direction: 'Short',
    qty: 3,
    entryPrice: 20892.0,
    exitPrice: 20923.75,
    date: '2026-11-27',
    time: '14:15',
    netPnl: -195.0,
    rMultiple: -1.08,
    fees: 6.0,
    setup: 'PM Reversal',
    note: 'Holiday-thinned tape; closed before EOD.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-11',
    symbol: 'BTCUSD',
    assetClass: 'Crypto',
    direction: 'Long',
    qty: 0.3,
    entryPrice: 95100.0,
    exitPrice: 96280.0,
    date: '2026-12-01',
    time: '08:20',
    netPnl: 345.0,
    rMultiple: 1.92,
    fees: 9.0,
    setup: 'Breakout Retest',
    note: 'Spot bid led perp; clean 4H higher-low.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-12',
    symbol: 'NQ',
    assetClass: 'Futures',
    direction: 'Long',
    qty: 1,
    entryPrice: 20914.5,
    exitPrice: 20921.87,
    date: '2026-12-03',
    time: '10:36',
    netPnl: 142.5,
    rMultiple: 0.79,
    fees: 5.0,
    setup: 'OR Breakout',
    note: 'Took early partial ahead of ISM release.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-13',
    symbol: 'MNQ',
    assetClass: 'Futures',
    direction: 'Long',
    qty: 3,
    entryPrice: 21018.0,
    exitPrice: 21087.75,
    date: '2026-12-05',
    time: '03:42',
    netPnl: 412.5,
    rMultiple: 2.29,
    fees: 6.0,
    setup: 'London Open',
    note: 'Clean Asia range expansion; trailed under 5m higher lows.',
    account: ACCOUNT_LABEL,
  },
  {
    id: 'sl-tr-14',
    symbol: 'ES',
    assetClass: 'Futures',
    direction: 'Long',
    qty: 2,
    entryPrice: 5984.25,
    exitPrice: 5986.65,
    date: '2026-12-05',
    time: '09:48',
    netPnl: 230.0,
    rMultiple: 1.28,
    fees: 10.0,
    setup: 'NY Pullback',
    note: 'Added on VWAP bounce; capped risk at 0.5%.',
    account: ACCOUNT_LABEL,
  },
];

export const SYNTHETIC_PROP_ACCOUNT: SyntheticPropAccount = {
  firm: 'Apex Trader Funding',
  label: 'Apex 50K Evaluation',
  balance: 52840,
  startingBalance: 50000,
  profitTarget: 3000,
  maxDrawdown: 2500,
  drawdownUsed: 420,
  dailyLossLimit: 1000,
  consistencyPct: 24,
  status: 'Active · On track',
};

export const SYNTHETIC_CALENDAR_DAYS: SyntheticCalendarDay[] = (() => {
  const byDate = new Map<string, SyntheticCalendarDay>();
  for (const trade of SYNTHETIC_TRADES) {
    const existing = byDate.get(trade.date);
    const isWin = trade.netPnl > 0;
    const isLoss = trade.netPnl < 0;
    if (existing) {
      existing.netPnl = Math.round((existing.netPnl + trade.netPnl) * 100) / 100;
      existing.wins += isWin ? 1 : 0;
      existing.losses += isLoss ? 1 : 0;
      existing.tradeCount += 1;
      existing.tradeIds.push(trade.id);
    } else {
      byDate.set(trade.date, {
        date: trade.date,
        netPnl: trade.netPnl,
        wins: isWin ? 1 : 0,
        losses: isLoss ? 1 : 0,
        tradeCount: 1,
        tradeIds: [trade.id],
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
})();

export const SYNTHETIC_EQUITY_CURVE: SyntheticEquityPoint[] = (() => {
  let equity = SYNTHETIC_PROP_ACCOUNT.startingBalance;
  let peak = equity;
  const points: SyntheticEquityPoint[] = [
    {
      date: '2026-11-01',
      equity,
      drawdown: 0,
    },
  ];
  for (const day of SYNTHETIC_CALENDAR_DAYS) {
    equity = Math.round((equity + day.netPnl) * 100) / 100;
    if (equity > peak) {
      peak = equity;
    }
    const drawdown = Math.round((peak - equity) * 100) / 100;
    points.push({
      date: day.date,
      equity,
      drawdown,
    });
  }
  return points;
})();

export const SYNTHETIC_RECEIPT: SyntheticReceipt = {
  date: '2026-12-05',
  pnl: 642.5,
  trades: 2,
  wins: 2,
  losses: 0,
  rulesFollowed: '4 / 4 checklist rules met',
  steps: [
    'Logged MNQ London Open (+$412.50)',
    'Logged ES NY Pullback (+$230.00)',
    'Verified 0.5% risk cap',
  ],
};
