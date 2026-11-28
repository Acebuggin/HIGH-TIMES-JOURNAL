export interface MarketPage {
  slug: string;
  nav: string;
  eyebrow: string;
  title: string;
  description: string;
  intro: string;
  instrumentExamples: { symbol: string; name: string; basis: string }[];
  capabilities: string[];
  pitfalls: string[];
}

export const MARKET_PAGES: MarketPage[] = [
  {
    slug: 'futures-trading-journal',
    nav: 'Futures',
    eyebrow: 'Futures',
    title: 'Futures trading journal',
    description:
      'Log ES, NQ, CL, GC and micro contracts with correct tick values, contract multipliers and round-turn commissions.',
    intro:
      'A futures trade is not a price difference. It is ticks × tick value × contracts, minus fees. The journal stores the exact point value it used for every trade, so a review six months from now can still explain the number.',
    instrumentExamples: [
      { symbol: 'NQ', name: 'E-mini Nasdaq-100', basis: '$5.00 tick ÷ 0.25 = $20.00 per point per contract' },
      { symbol: 'MNQ', name: 'Micro Nasdaq-100', basis: '$0.50 tick ÷ 0.25 = $2.00 per point per contract' },
      { symbol: 'ES', name: 'E-mini S&P 500', basis: '$12.50 tick ÷ 0.25 = $50.00 per point per contract' },
      { symbol: 'CL', name: 'Crude Oil', basis: '$10.00 tick ÷ 0.01 = $1,000 per point per contract' },
    ],
    capabilities: [
      'Contract-month resolution (NQZ5 and MNQ 12-25 map to the right root, never the wrong one)',
      'Round-turn commission and exchange-fee tracking per trade',
      'Stop-based risk and R-multiples when a stop price is recorded',
      'Prop-firm evaluation, funded and personal account tracking',
      'Execution-level import that rebuilds scaled entries and partial exits',
    ],
    pitfalls: [
      'Applying full-size multipliers to micro contracts',
      'Recording gross P&L and then subtracting commissions again in reports',
      'Treating an overnight session as two calendar days',
    ],
  },
  {
    slug: 'forex-trading-journal',
    nav: 'Forex',
    eyebrow: 'Forex',
    title: 'Forex trading journal',
    description:
      'Journal spot FX with pip-accurate values, lot sizing, swap and commission tracking, and session breakdowns.',
    intro:
      'Pip value depends on the pair and the lot size. EURUSD pays $10 per pip per standard lot; USDJPY does not. The journal derives value per point from the instrument specification instead of assuming every pair behaves the same.',
    instrumentExamples: [
      { symbol: 'EURUSD', name: 'Euro / US Dollar', basis: '$10 pip ÷ 0.0001 = $100,000 per 1.0000 move per lot' },
      { symbol: 'GBPUSD', name: 'Pound / US Dollar', basis: '$10 pip ÷ 0.0001 = $100,000 per 1.0000 move per lot' },
      { symbol: 'USDJPY', name: 'Dollar / Yen', basis: '¥1,000 pip ÷ 0.01 = ¥100,000 per 1.00 move per lot' },
      { symbol: 'XAUUSD', name: 'Gold spot', basis: '1 lot = 100 oz; $1 move = $100' },
    ],
    capabilities: [
      'Lot-based sizing with an explicit pip size and lot size per pair',
      'Commission, swap and financing fields kept separate from price P&L',
      'Session and hour breakdowns (Asia, London, New York AM/PM)',
      'Configurable account currency with an explicit FX conversion rate',
      'Multi-account comparison across brokers and prop firms',
    ],
    pitfalls: [
      'Using the same pip value for JPY and non-JPY pairs',
      'Mixing swap charges into the entry price',
      'Ignoring the account-currency conversion on non-USD pairs',
    ],
  },
  {
    slug: 'cfd-trading-journal',
    nav: 'CFDs',
    eyebrow: 'CFDs',
    title: 'CFD trading journal',
    description:
      'Track index, commodity and share CFDs with point values, overnight financing and per-instrument fees.',
    intro:
      'CFD P&L is straightforward per point — but financing, spreads and per-instrument commissions quietly decide whether a strategy works. The journal keeps those costs visible instead of folding them into a single number.',
    instrumentExamples: [
      { symbol: 'US500', name: 'S&P 500 index CFD', basis: '1 unit = $1 per index point' },
      { symbol: 'NAS100', name: 'Nasdaq 100 index CFD', basis: '1 unit = $1 per index point' },
      { symbol: 'XAUUSD', name: 'Gold CFD', basis: '1 lot = 100 oz; $1 move = $100' },
    ],
    capabilities: [
      'Per-instrument point value and tick size',
      'Financing and swap entered as a cost line, reported separately',
      'Long and short performance split with identical maths',
      'Custom instruments for broker-specific contract sizes',
    ],
    pitfalls: [
      'Comparing CFD and futures results as if the multipliers matched',
      'Leaving overnight financing out of net performance',
      'Mixing index points with currency amounts',
    ],
  },
  {
    slug: 'stock-trading-journal',
    nav: 'Stocks',
    eyebrow: 'Equities',
    title: 'Stock trading journal',
    description:
      'Journal shares with per-share economics, partial exits, commissions and hold-time analysis.',
    intro:
      'For equities, one unit is one share. That sounds simple until partial fills and scaled exits arrive. The importer reconstructs individual lots so a single position becomes correctly matched closed trades rather than one averaged guess.',
    instrumentExamples: [
      { symbol: 'AAPL', name: 'Apple', basis: '1 share = $1 per $1 move' },
      { symbol: 'NVDA', name: 'NVIDIA', basis: '1 share = $1 per $1 move' },
      { symbol: 'SPY', name: 'S&P 500 ETF', basis: '1 share = $1 per $1 move' },
    ],
    capabilities: [
      'Share-level quantities with fractional support',
      'Commission per execution or a default per-share rate',
      'Hold time, day-of-week and hour-of-entry analysis',
      'Position size analysis relative to account equity',
      'Strategy attribution across swing and intraday books',
    ],
    pitfalls: [
      'Averaging entries without preserving the original fills',
      'Reporting realised P&L before commissions',
      'Treating a partial exit as a separate strategy',
    ],
  },
  {
    slug: 'options-trading-journal',
    nav: 'Options',
    eyebrow: 'Options',
    title: 'Options trading journal',
    description:
      'Track premiums and contract multipliers, with P&L that understands 100-share deliverable contracts.',
    intro:
      'An option quoted at 2.35 is $235 per contract, not $2.35. The journal applies the contract multiplier to the premium difference, so a credit or debit is reported at the size you actually traded.',
    instrumentExamples: [
      { symbol: 'OPT', name: 'US listed equity option', basis: '1 contract = 100 shares; $1.00 premium = $100' },
      { symbol: 'SPXOPT', name: 'SPX index option', basis: '1 contract = 100 multiplier; $0.05 tick = $5' },
    ],
    capabilities: [
      'Contract multiplier applied to premium differences',
      'Per-contract commission defaults',
      'Long and short premium recorded with identical maths',
      'Strategy tagging for spreads, single legs and hedges',
      'Custom instruments for non-standard multipliers',
    ],
    pitfalls: [
      'Journaling the quoted premium instead of the cash amount',
      'Forgetting assignment or exercise fees',
      'Comparing option P&L to share P&L without normalising size',
    ],
  },
  {
    slug: 'crypto-trading-journal',
    nav: 'Crypto',
    eyebrow: 'Crypto',
    title: 'Crypto trading journal',
    description:
      'Journal spot and perpetual contracts with funding rates, taker fees and fractional position sizes.',
    intro:
      'Crypto trades in fractions, runs 24/7 and pays funding. The journal handles fractional quantities, keeps funding and fees as explicit costs, and does not force your trading into a futures session template.',
    instrumentExamples: [
      { symbol: 'BTCUSD', name: 'Bitcoin spot', basis: '1 unit = $1 per $1 move' },
      { symbol: 'ETHUSD', name: 'Ethereum spot', basis: '1 unit = $1 per $1 move' },
      { symbol: 'BTCPERP', name: 'Bitcoin perpetual', basis: 'Contract multiplier configurable; funding tracked separately' },
    ],
    capabilities: [
      'Fractional quantities without rounding away size',
      'Funding and financing recorded as an explicit cost',
      '24/7 timestamps with a configurable trading-day boundary',
      'Custom contracts for exchange-specific multipliers',
      'Tag-based separation of spot, perps and altcoin books',
    ],
    pitfalls: [
      'Rounding fractional size to whole units',
      'Ignoring funding payments in net performance',
      'Assuming a market close that does not exist',
    ],
  },
  {
    slug: 'prop-firm-trading-journal',
    nav: 'Prop firms',
    eyebrow: 'Prop firms',
    title: 'Prop firm trading journal',
    description:
      'Track evaluations, funded accounts, profit targets, drawdown limits and consistency rules in one place.',
    intro:
      'Prop trading adds constraints on top of P&L: a profit target, a maximum loss, a daily loss limit and often a consistency rule. The journal tracks each account separately so you can see how close you are to a breach before it happens.',
    instrumentExamples: [
      { symbol: 'EVAL-50K', name: 'Evaluation account', basis: 'Starting balance, target and trailing drawdown tracked' },
      { symbol: 'FUNDED-100K', name: 'Funded account', basis: 'Daily loss limit and consistency percentage tracked' },
    ],
    capabilities: [
      'Evaluation, funded, personal and simulated account types',
      'Profit target, max loss, daily loss limit and consistency fields',
      'Per-account equity curves and drawdown',
      'Account comparison across firms and phases',
      'Prop-firm tracking without pretending to be the firm’s risk engine',
    ],
    pitfalls: [
      'Blending evaluation and funded results into one curve',
      'Ignoring a trailing drawdown that moves with equity highs',
      'Assuming the journal enforces the firm’s rules for you',
    ],
  },
];

export function marketBySlug(slug: string): MarketPage | undefined {
  return MARKET_PAGES.find((page) => page.slug === slug);
}
