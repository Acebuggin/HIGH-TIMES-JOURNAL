import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { subDays } from 'date-fns';
import type {
  Account,
  DailyReview,
  ImageCategory,
  Settings,
  Strategy,
  Trade,
  TradeImage,
} from '@/shared/types';
import { DEFAULT_SETTINGS, INSTRUMENTS, MISTAKES } from '@/shared/instruments';
import { computeTradeMetrics } from '@/shared/calc';
import { uid } from '@/shared/utils';

export interface DemoState {
  accounts: Account[];
  strategies: Strategy[];
  trades: Trade[];
  images: TradeImage[];
  reviews: DailyReview[];
  imports: {
    id: string;
    filename: string;
    format: string;
    accountId: string | null;
    importedAt: string;
    rowCount: number;
    tradeCount: number;
    skippedCount: number;
    status: string;
    kind: string;
  }[];
  settings: Settings;
  mistakeCategories: string[];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rnd: () => number, list: T[]): T {
  return list[Math.floor(rnd() * list.length)];
}

const ACCOUNTS: Account[] = [
  {
    id: 'acc-apex',
    name: 'Apex 150K Evaluation',
    firm: 'Apex Trader Funding',
    externalAccountId: 'APX-150K-4821',
    type: 'evaluation',
    startingBalance: 150000,
    profitTarget: 9000,
    maxLoss: 7500,
    dailyLossLimit: 5000,
    consistencyPct: 30,
    status: 'active',
    currency: 'USD',
    notes:
      'Rule set configured by the trader. Confirm current firm rules in the official dashboard before trading.',
    createdAt: '2026-07-02T13:05:00.000Z',
  },
  {
    id: 'acc-topstep',
    name: 'Lucid 50K Funded',
    firm: 'Lucid Trading',
    externalAccountId: 'LUC-50K-0917',
    type: 'funded',
    startingBalance: 50000,
    profitTarget: null,
    maxLoss: 2000,
    dailyLossLimit: 1000,
    consistencyPct: 50,
    status: 'active',
    currency: 'USD',
    notes: 'Funded account. Payout buffer tracked manually.',
    createdAt: '2026-08-14T14:20:00.000Z',
  },
  {
    id: 'acc-personal',
    name: 'MyFundedFutures 100K',
    firm: 'MyFundedFutures',
    externalAccountId: 'MFF-100K-3320',
    type: 'funded',
    startingBalance: 100000,
    profitTarget: null,
    maxLoss: 3000,
    dailyLossLimit: 2000,
    consistencyPct: 40,
    status: 'active',
    currency: 'USD',
    notes: 'Funded account. Payout buffer tracked manually.',
    createdAt: '2026-05-20T15:40:00.000Z',
  },
  {
    id: 'acc-elite',
    name: 'Futures Elite 50K Evaluation',
    firm: 'Futures Elite',
    externalAccountId: 'FEL-50K-2210',
    type: 'evaluation',
    startingBalance: 50000,
    profitTarget: 3000,
    maxLoss: 2500,
    dailyLossLimit: 1250,
    consistencyPct: null,
    status: 'active',
    currency: 'USD',
    notes: 'Evaluation account. Confirm the current rule set in the firm dashboard.',
    createdAt: '2026-09-03T13:10:00.000Z',
  },
];

const STRATEGIES: Strategy[] = [
  {
    id: 'strat-orb',
    name: 'Opening Range Breakout',
    description:
      'Trade the first clean break of the 15-minute opening range with volume expansion and acceptance above the range.',
    entryRules:
      'Wait for the first 15 minutes. Mark the high and low. Enter on a close beyond the range with above-average volume. Skip if price is inside the prior day value area.',
    exitRules:
      'Scale 50% at 1R, trail the remainder under the 5-minute structure. Exit fully at the session close.',
    riskManagement: 'Risk 0.5–1R. Stop back inside the range. Maximum two attempts per session.',
    confluences: 'HTF trend alignment, overnight high/low sweep, delta divergence, VWAP reclaim.',
    sessions: ['New York AM'],
    instruments: ['NQ', 'MNQ', 'ES', 'MES'],
    checklist: [
      '15-minute range clearly defined',
      'HTF bias documented before the open',
      'Risk not more than 1R',
      'Volume confirming the break',
    ],
    notes: 'Best on trend days. Avoid FOMC and CPI mornings.',
    createdAt: '2026-06-01T13:00:00.000Z',
  },
  {
    id: 'strat-vwap',
    name: 'VWAP Reclaim',
    description: 'Failed acceptance below VWAP followed by a reclaim that holds above the anchored level.',
    entryRules: 'Price sweeps below VWAP, then closes back above. Enter on the higher low that follows.',
    exitRules: 'First target prior high of day. Runner to VWAP extension. Stop below the sweep low.',
    riskManagement: 'Risk 0.75R maximum. No adds above 1R.',
    confluences: 'Positive delta shift, repeat tape absorption, aligned with daily trend.',
    sessions: ['New York AM', 'New York PM'],
    instruments: ['NQ', 'ES', 'MNQ'],
    checklist: ['Sweep has a clear low', 'Reclaim is on real volume', 'Daily bias supports the long'],
    notes: 'Works best after a morning liquidation break.',
    createdAt: '2026-06-04T13:00:00.000Z',
  },
  {
    id: 'strat-sweep',
    name: 'Liquidity Sweep Reversal',
    description: 'Reversal after a stop-run beyond a well-known high or low with immediate reclamation.',
    entryRules: 'Identify obvious liquidity. Wait for the sweep, then enter on the reclaim close.',
    exitRules: 'Target the opposite side of the range. Stop beyond the sweep extreme.',
    riskManagement: 'Risk 0.5R. Skip if sweep occurs inside the first five minutes.',
    confluences: 'Absorption footprint, diverging cumulative delta, HTF level confluence.',
    sessions: ['New York AM', 'Asia'],
    instruments: ['NQ', 'ES', 'GC'],
    checklist: ['Level is obvious to the crowd', 'Sweep reclaims quickly', 'Risk defined below the wick'],
    notes: 'Avoid chasing the initial reclaim candle — wait for the retest.',
    createdAt: '2026-06-09T13:00:00.000Z',
  },
  {
    id: 'strat-trend',
    name: 'Trend Continuation',
    description: 'Buy the first clean pullback to a rising 20 EMA while the higher timeframe trends up.',
    entryRules: 'HTF trend up. Price pulls into the 20 EMA on declining volume, then prints a reclaim candle.',
    exitRules: 'Target prior high, or trail below higher lows. Exit on trend structure break.',
    riskManagement: 'Stop below the pullback low. Risk 0.75R.',
    confluences: 'Higher low sequence, VWAP above, breadth supportive.',
    sessions: ['London', 'New York AM', 'New York PM'],
    instruments: ['NQ', 'MNQ', 'ES', 'MES'],
    checklist: ['HTF trend clear', 'Pullback is orderly', 'Risk under 1R'],
    notes: 'Needs patience. The best continuation entries often look boring.',
    createdAt: '2026-06-15T13:00:00.000Z',
  },
  {
    id: 'strat-fbo',
    name: 'Failed Breakout',
    description: 'Fade a breakout that fails to find acceptance beyond a key intraday level.',
    entryRules: 'Price breaks a level, fails to hold, and closes back inside. Enter on the retest of the level.',
    exitRules: 'Target the mid-range or VWAP. Stop above the failed breakout high/low.',
    riskManagement: 'Risk 0.5R. One attempt per level.',
    confluences: 'Exhaustion delta, no follow-through volume, time-of-day headwind.',
    sessions: ['New York AM', 'New York PM'],
    instruments: ['NQ', 'ES', 'CL'],
    checklist: ['Level is well defined', 'Breakout has no volume follow-through', 'Stop beyond the extreme'],
    notes: 'Only take afternoon failed breakouts on range days.',
    createdAt: '2026-06-18T13:00:00.000Z',
  },
  {
    id: 'strat-news',
    name: 'News Fade',
    description: 'Fade the first irrational spike after a scheduled release once order flow stabilises.',
    entryRules: 'Wait 3–5 minutes after the release. Identify the failed extension, enter on the reclaim.',
    exitRules: 'Target the pre-news price. Stop beyond the spike extreme.',
    riskManagement: 'Quarter size. Skip if spreads remain wide.',
    confluences: 'Rested liquidity, tape calm after the spike, no second leg.',
    sessions: ['New York AM'],
    instruments: ['NQ', 'ES', 'GC'],
    checklist: ['Wait at least 3 minutes', 'Size reduced', 'Stop beyond the spike'],
    notes: 'Highest variance setup in the playbook. Only with reduced size.',
    createdAt: '2026-06-22T13:00:00.000Z',
  },
];

const CHART_SEEDS = [11, 27, 41, 58, 73, 89, 104, 121];

function chartImage(seed: number, direction: 'long' | 'short'): string {
  const rnd = mulberry32(seed * 7919);
  const width = 1280;
  const height = 760;
  const pad = 44;
  const count = 54;
  let price = 100;
  const candles: string[] = [];
  const step = (width - pad * 2) / count;
  const values: { high: number; low: number }[] = [];
  for (let i = 0; i < count; i++) {
    const open = price;
    const drift = Math.sin(i / 8 + seed) * 0.5 + (rnd() - 0.48) * 4.2;
    const close = open + drift;
    const high = Math.max(open, close) + rnd() * 1.9;
    const low = Math.min(open, close) - rnd() * 1.9;
    price = close;
    values.push({ high, low });
    candles.push(`|${open.toFixed(2)}|${close.toFixed(2)}|${high.toFixed(2)}|${low.toFixed(2)}`);
  }
  const min = Math.min(...values.map((v) => v.low));
  const max = Math.max(...values.map((v) => v.high));
  const scale = (v: number) => height - pad - ((v - min) / (max - min || 1)) * (height - pad * 2);
  const bodyWidth = Math.max(4, step * 0.52);

  const bars = candles
    .map((raw, i) => {
      const [, o, c, h, l] = raw.split('|');
      const open = Number(o);
      const close = Number(c);
      const high = Number(h);
      const low = Number(l);
      const x = pad + i * step + step / 2;
      const up = close >= open;
      const color = up ? '#72C784' : '#F87171';
      const bodyTop = scale(Math.max(open, close));
      const bodyHeight = Math.max(2, Math.abs(scale(open) - scale(close)));
      return `<line x1="${x.toFixed(1)}" y1="${scale(high).toFixed(1)}" x2="${x.toFixed(1)}" y2="${scale(low).toFixed(1)}" stroke="${color}" stroke-width="1" opacity="0.75"/><rect x="${(x - bodyWidth / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${bodyWidth.toFixed(1)}" height="${bodyHeight.toFixed(1)}" fill="${color}" opacity="${up ? '0.9' : '0.85'}"/>`;
    })
    .join('');

  const grid = Array.from({ length: 5 })
    .map((_, i) => {
      const y = pad + (i * (height - pad * 2)) / 4;
      return `<line x1="${pad}" y1="${y}" x2="${width - pad}" y2="${y}" stroke="#242C3A" stroke-width="1"/>`;
    })
    .join('');

  const entryY = height * 0.58;
  const exitY = height * (direction === 'long' ? 0.4 : 0.72);
  const entryX = width * 0.36;
  const exitX = width * 0.68;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#080f1a"/>
  <rect x="0" y="0" width="${width}" height="${height}" fill="url(#bg)"/>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#131722"/>
      <stop offset="1" stop-color="#070c14"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.1" r="0.8">
      <stop offset="0" stop-color="#1d4ed8" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#1d4ed8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#glow)"/>
  ${grid}
  ${bars}
  <line x1="${entryX}" y1="${entryY}" x2="${exitX}" y2="${entryY}" stroke="#60a5fa" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.9"/>
  <circle cx="${entryX}" cy="${entryY}" r="5" fill="#3b82f6"/>
  <text x="${entryX - 12}" y="${entryY - 12}" fill="#60A5FA" font-family="monospace" font-size="17" text-anchor="end">ENTRY</text>
  <line x1="${exitX}" y1="${exitY}" x2="${width - pad}" y2="${exitY}" stroke="#A1A1AA" stroke-width="1.2" stroke-dasharray="4 5" opacity="0.55"/>
  <circle cx="${exitX}" cy="${exitY}" r="5" fill="#F8FAFC"/>
  <text x="${exitX + 12}" y="${exitY - 12}" fill="#cbd5e1" font-family="monospace" font-size="17">EXIT</text>
  <text x="${pad}" y="30" fill="#3f5570" font-family="monospace" font-size="16">HTT · 5m · ${direction.toUpperCase()}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createDemoState(): DemoState {
  const rnd = mulberry32(20261125);
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    defaultAccountId: ACCOUNTS[0].id,
    displayName: 'Alex',
    firmName: '',
  };
  const trades: Trade[] = [];
  const images: TradeImage[] = [];
  const reviews: DailyReview[] = [];
  const today = new Date();
  const tz = settings.timezone;

  const instrumentWeights = ['NQ', 'NQ', 'NQ', 'MNQ', 'MNQ', 'ES', 'ES', 'MES', 'GC', 'CL'];
  const accountWeights = [
    ACCOUNTS[0].id,
    ACCOUNTS[0].id,
    ACCOUNTS[0].id,
    ACCOUNTS[0].id,
    ACCOUNTS[1].id,
    ACCOUNTS[1].id,
    ACCOUNTS[2].id,
  ];
  const bases: Record<string, number> = { NQ: 24780, MNQ: 24780, ES: 6842, MES: 6842, GC: 4158, CL: 68.42 };
  const vol: Record<string, number> = { NQ: 16, MNQ: 16, ES: 5.5, MES: 5.5, GC: 6.5, CL: 0.42 };
  const sizeWeights = [1, 1, 1, 2, 2, 3];
  const tagsPool = ['A+ setup', 'HTF aligned', 'News day', 'Red folder', 'Clean risk', 'Chased', 'Fast tape'];
  const wellPool = [
    'Waited for the reclaim instead of chasing the first candle.',
    'Sized correctly and respected the daily loss limit.',
    'Cut the loser at plan without hesitation.',
    'Only took setups that were on the checklist.',
  ];
  const wrongPool = [
    'Took an entry before the range was confirmed.',
    'Moved the stop once and turned a small loss into a larger one.',
    'Overtraded the afternoon chop.',
    'Ignored the higher timeframe bias on the second trade.',
  ];

  let imageIndex = 0;

  for (let dayOffset = 132; dayOffset >= 0; dayOffset--) {
    const day = subDays(today, dayOffset);
    const weekday = day.getDay();
    if (weekday === 0 || weekday === 6) continue;
    if (rnd() < 0.16) continue;
    const dateKey = formatInTimeZone(day, tz, 'yyyy-MM-dd');
    const tradeCount = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < tradeCount; i++) {
      const symbol = pick(rnd, instrumentWeights);
      const instrument = INSTRUMENTS.find((entry) => entry.symbol === symbol)!;
      const strategy = pick(rnd, STRATEGIES);
      const accountId = pick(rnd, accountWeights);
      const direction: 'long' | 'short' = rnd() > 0.46 ? 'long' : 'short';
      const quantity = pick(rnd, sizeWeights);
      const base = bases[symbol];
      const volatility = vol[symbol];
      const entryRaw = base + (rnd() - 0.5) * volatility * 8;
      const entryPrice = Math.round(entryRaw / instrument.tickSize) * instrument.tickSize;
      const stopDistance = volatility * (0.6 + rnd() * 0.9);
      const stopLoss = Math.round((entryPrice - (direction === 'long' ? 1 : -1) * stopDistance) / instrument.tickSize) * instrument.tickSize;
      const takeProfit =
        Math.round(
          (entryPrice + (direction === 'long' ? 1 : -1) * stopDistance * (1.8 + rnd() * 1.2)) /
            instrument.tickSize
        ) * instrument.tickSize;

      const outcome = rnd();
      let move: number;
      if (outcome < 0.53) move = stopDistance * (1.05 + rnd() * 2.1);
      else if (outcome < 0.965) move = -stopDistance * (0.42 + rnd() * 1.05);
      else move = -stopDistance * 0.04;
      let exitPrice =
        Math.round((entryPrice + (direction === 'long' ? 1 : -1) * move) / instrument.tickSize) *
        instrument.tickSize;
      if (Math.abs(exitPrice - entryPrice) < instrument.tickSize / 2) {
        exitPrice = entryPrice + (direction === 'long' ? 1 : -1) * instrument.tickSize;
      }

      const startMinutes = 9 * 60 + 32 + Math.floor(rnd() * 340);
      const duration = 4 + Math.floor(rnd() * 150);
      const entryLocal = `${dateKey}T${String(Math.floor(startMinutes / 60)).padStart(2, '0')}:${String(startMinutes % 60).padStart(2, '0')}:00`;
      const exitDate = new Date(fromZonedTime(entryLocal, tz).getTime() + duration * 60000);
      const entryTime = fromZonedTime(entryLocal, tz).toISOString();
      const exitTime = exitDate.toISOString();
      const fees = Math.round(instrument.defaultFees * quantity * 100) / 100;

      const computed = computeTradeMetrics(
        {
          accountId,
          symbol,
          direction,
          quantity,
          entryPrice,
          exitPrice,
          entryTime,
          exitTime,
          stopLoss,
          fees,
        },
        instrument
      );

      const isLoss = computed.netPnl < 0;
      const quality = Math.max(1, Math.min(5, Math.round((isLoss ? 2.4 : 3.7) + (rnd() - 0.5) * 2)));
      const grade = quality >= 5 ? 'A+' : quality === 4 ? 'A' : quality === 3 ? 'B' : quality === 2 ? 'C' : 'D';
      const emotion = isLoss
        ? pick(rnd, ['Frustrated', 'Hesitant', 'Anxious', 'Neutral'])
        : pick(rnd, ['Calm', 'Focused', 'Confident', 'Neutral']);
      const mistakes = isLoss && rnd() < 0.58 ? [pick(rnd, MISTAKES), ...(rnd() < 0.3 ? [pick(rnd, MISTAKES)] : [])] : [];
      const hour = Number(formatInTimeZone(entryTime, tz, 'HH'));
      const session =
        hour < 4 ? 'Asia' : hour < 8 ? 'London' : hour < 12 ? 'New York AM' : hour < 17 ? 'New York PM' : 'Overnight';

      const trade: Trade = {
        id: `trade-${trades.length + 1}`,
        accountId,
        symbol,
        direction,
        quantity,
        entryPrice,
        exitPrice,
        entryTime,
        exitTime,
        stopLoss,
        takeProfit,
        fees,
        grossPnl: computed.grossPnl,
        netPnl: computed.netPnl,
        brokerPnl: null,
        pnlOverride: null,
        points: computed.points,
        ticks: computed.ticks,
        riskAmount: computed.riskAmount,
        rMultiple: computed.rMultiple,
        strategyId: strategy.id,
        session,
        setupQuality: quality,
        grade,
        emotion,
        mistakes: Array.from(new Set(mistakes)),
        lessons:
          isLoss && rnd() < 0.42
            ? 'Wait for the retest. The first reclaim candle is not the entry.'
            : '',
        tags: rnd() < 0.4 ? [pick(rnd, tagsPool)] : [],
        notes:
          rnd() < 0.28
            ? isLoss
              ? 'Entered before acceptance. Tape thinned out immediately after my fill.'
              : 'Clean execution. Waited for the level to prove itself and let the runner work.'
            : '',
        reviewed: rnd() < 0.58,
        dedupeKey: computed.dedupeKey,
        importBatchId: null,
        createdAt: exitDate.toISOString(),
        updatedAt: exitDate.toISOString(),
        imageCount: 0,
        thumbUrl: null,
      };

      const imageRoll = rnd();
      const count = imageRoll < 0.22 ? 2 : imageRoll < 0.46 ? 1 : 0;
      const categories: ImageCategory[] = ['entry', 'higher-timeframe', 'management', 'exit', 'setup'];
      for (let n = 0; n < count; n++) {
        const seed = CHART_SEEDS[imageIndex % CHART_SEEDS.length];
        const url = chartImage(seed, direction);
        imageIndex++;
        images.push({
          id: uid(),
          tradeId: trade.id,
          url,
          thumbUrl: url,
          caption: count > 1 ? (n === 0 ? '5m execution' : '15m context') : 'Trade review',
          category: count > 1 ? (n === 0 ? 'entry' : 'higher-timeframe') : pick(rnd, categories),
          sortOrder: n,
          width: 1280,
          height: 760,
          createdAt: exitDate.toISOString(),
          symbol,
          exitTime,
          netPnl: computed.netPnl,
          direction,
        });
      }
      trade.imageCount = count;
      trade.thumbUrl = count > 0 ? images[images.length - 1].thumbUrl : null;
      trades.push(trade);
    }

    if (rnd() < 0.32) {
      reviews.push({
        id: uid(),
        date: dateKey,
        scope: 'daily',
        accountId: null,
        wentWell: pick(rnd, wellPool),
        wentWrong: pick(rnd, wrongPool),
        planAdherence: 2 + Math.floor(rnd() * 4),
        emotionalState: pick(rnd, ['Calm', 'Focused', 'Frustrated', 'Neutral']),
        bestSetup: pick(rnd, STRATEGIES).name,
        biggestMistake: pick(rnd, MISTAKES),
        lessons: 'Protect the first hour. The best trades came from patience, not prediction.',
        nextSession: 'One setup only before 10:30. Stop after two losses.',
        notes: '',
        createdAt: fromZonedTime(`${dateKey}T17:30:00`, tz).toISOString(),
        updatedAt: fromZonedTime(`${dateKey}T17:30:00`, tz).toISOString(),
      });
    }
  }

  trades.sort((a, b) => new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime());

  return {
    accounts: ACCOUNTS,
    strategies: STRATEGIES,
    trades,
    images,
    reviews,
    imports: [],
    settings,
    mistakeCategories: [...MISTAKES, 'Custom: early size-up'],
  };
}
