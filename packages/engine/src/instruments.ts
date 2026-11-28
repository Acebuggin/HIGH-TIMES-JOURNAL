import type { Instrument } from './types';

/**
 * Seeded instrument catalogue.
 *
 * Point values are expressed in the instrument's profit currency per 1.0 price
 * move for one unit of quantity:
 *   future  — tick value / tick size (e.g. NQ = 5 / 0.25 = 20)
 *   forex   — pip value per lot / pip size (EURUSD = 10 / 0.0001 = 100,000)
 *   option  — 100 shares per contract
 *   equity  — 1 per share
 *   crypto  — 1 per coin
 * Customers can add or override any instrument in Settings.
 */
export const INSTRUMENTS: Instrument[] = [
  // ---------------------------------------------------------------- futures
  { symbol: 'NQ', name: 'E-mini Nasdaq-100', assetClass: 'future', tickSize: 0.25, tickValue: 5, pointValue: 20, currency: 'USD', defaultFees: 4.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'MNQ', name: 'Micro E-mini Nasdaq-100', assetClass: 'future', tickSize: 0.25, tickValue: 0.5, pointValue: 2, currency: 'USD', defaultFees: 1.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'ES', name: 'E-mini S&P 500', assetClass: 'future', tickSize: 0.25, tickValue: 12.5, pointValue: 50, currency: 'USD', defaultFees: 4.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'MES', name: 'Micro E-mini S&P 500', assetClass: 'future', tickSize: 0.25, tickValue: 1.25, pointValue: 5, currency: 'USD', defaultFees: 1.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'YM', name: 'E-mini Dow $5', assetClass: 'future', tickSize: 1, tickValue: 5, pointValue: 5, currency: 'USD', defaultFees: 4.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'MYM', name: 'Micro E-mini Dow $0.50', assetClass: 'future', tickSize: 1, tickValue: 0.5, pointValue: 0.5, currency: 'USD', defaultFees: 1.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'RTY', name: 'E-mini Russell 2000', assetClass: 'future', tickSize: 0.1, tickValue: 5, pointValue: 50, currency: 'USD', defaultFees: 4.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'M2K', name: 'Micro E-mini Russell 2000', assetClass: 'future', tickSize: 0.1, tickValue: 0.5, pointValue: 5, currency: 'USD', defaultFees: 1.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'GC', name: 'Gold', assetClass: 'future', tickSize: 0.1, tickValue: 10, pointValue: 100, currency: 'USD', defaultFees: 4.2, sector: 'Metals', isCustom: false },
  { symbol: 'MGC', name: 'Micro Gold', assetClass: 'future', tickSize: 0.1, tickValue: 1, pointValue: 10, currency: 'USD', defaultFees: 1.2, sector: 'Metals', isCustom: false },
  { symbol: 'CL', name: 'Crude Oil', assetClass: 'future', tickSize: 0.01, tickValue: 10, pointValue: 1000, currency: 'USD', defaultFees: 4.2, sector: 'Energy', isCustom: false },
  { symbol: 'MCL', name: 'Micro Crude Oil', assetClass: 'future', tickSize: 0.01, tickValue: 1, pointValue: 100, currency: 'USD', defaultFees: 1.2, sector: 'Energy', isCustom: false },

  // ------------------------------------------------------------------ forex
  { symbol: 'EURUSD', name: 'Euro / US Dollar', assetClass: 'forex', tickSize: 0.00001, tickValue: 1, pointValue: 100000, pipSize: 0.0001, lotSize: 100000, currency: 'USD', defaultFees: 7, sector: 'Majors', isCustom: false },
  { symbol: 'GBPUSD', name: 'British Pound / US Dollar', assetClass: 'forex', tickSize: 0.00001, tickValue: 1, pointValue: 100000, pipSize: 0.0001, lotSize: 100000, currency: 'USD', defaultFees: 7, sector: 'Majors', isCustom: false },
  { symbol: 'USDJPY', name: 'US Dollar / Japanese Yen', assetClass: 'forex', tickSize: 0.001, tickValue: 6.67, pointValue: 1000, pipSize: 0.01, lotSize: 100000, currency: 'USD', defaultFees: 7, sector: 'Majors', isCustom: false },
  { symbol: 'AUDUSD', name: 'Australian Dollar / US Dollar', assetClass: 'forex', tickSize: 0.00001, tickValue: 1, pointValue: 100000, pipSize: 0.0001, lotSize: 100000, currency: 'USD', defaultFees: 7, sector: 'Majors', isCustom: false },
  { symbol: 'USDCAD', name: 'US Dollar / Canadian Dollar', assetClass: 'forex', tickSize: 0.00001, tickValue: 1, pointValue: 100000, pipSize: 0.0001, lotSize: 100000, currency: 'USD', defaultFees: 7, sector: 'Majors', isCustom: false },
  { symbol: 'XAUUSD', name: 'Gold Spot / US Dollar', assetClass: 'cfd', tickSize: 0.01, tickValue: 1, pointValue: 100, currency: 'USD', defaultFees: 0, sector: 'Metals', isCustom: false },

  // -------------------------------------------------------------------- cfd
  { symbol: 'US500', name: 'S&P 500 Index CFD', assetClass: 'cfd', tickSize: 0.1, tickValue: 0.1, pointValue: 1, currency: 'USD', defaultFees: 0, sector: 'Indices', isCustom: false },
  { symbol: 'NAS100', name: 'Nasdaq 100 Index CFD', assetClass: 'cfd', tickSize: 0.1, tickValue: 0.1, pointValue: 1, currency: 'USD', defaultFees: 0, sector: 'Indices', isCustom: false },

  // ---------------------------------------------------------------- equities
  { symbol: 'AAPL', name: 'Apple Inc.', assetClass: 'equity', tickSize: 0.01, tickValue: 0.01, pointValue: 1, currency: 'USD', defaultFees: 0, sector: 'Technology', isCustom: false },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', assetClass: 'equity', tickSize: 0.01, tickValue: 0.01, pointValue: 1, currency: 'USD', defaultFees: 0, sector: 'Technology', isCustom: false },
  { symbol: 'TSLA', name: 'Tesla, Inc.', assetClass: 'equity', tickSize: 0.01, tickValue: 0.01, pointValue: 1, currency: 'USD', defaultFees: 0, sector: 'Automotive', isCustom: false },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF', assetClass: 'equity', tickSize: 0.01, tickValue: 0.01, pointValue: 1, currency: 'USD', defaultFees: 0, sector: 'ETF', isCustom: false },

  // ----------------------------------------------------------------- options
  { symbol: 'OPT', name: 'US Listed Option (100 shares)', assetClass: 'option', tickSize: 0.01, tickValue: 1, pointValue: 100, contractMultiplier: 100, currency: 'USD', defaultFees: 0.65, sector: 'Options', isCustom: false },
  { symbol: 'SPXOPT', name: 'SPX Index Option (100 multiplier)', assetClass: 'option', tickSize: 0.05, tickValue: 5, pointValue: 100, contractMultiplier: 100, currency: 'USD', defaultFees: 0.65, sector: 'Options', isCustom: false },

  // ------------------------------------------------------------ cryptocurrency
  { symbol: 'BTCUSD', name: 'Bitcoin / US Dollar', assetClass: 'crypto-spot', tickSize: 0.01, tickValue: 0.01, pointValue: 1, currency: 'USD', defaultFees: 0, sector: 'Crypto', isCustom: false },
  { symbol: 'ETHUSD', name: 'Ethereum / US Dollar', assetClass: 'crypto-spot', tickSize: 0.01, tickValue: 0.01, pointValue: 1, currency: 'USD', defaultFees: 0, sector: 'Crypto', isCustom: false },
  { symbol: 'BTCPERP', name: 'Bitcoin Perpetual (1x contract)', assetClass: 'crypto-perp', tickSize: 0.1, tickValue: 0.1, pointValue: 1, contractMultiplier: 1, currency: 'USD', defaultFees: 0, sector: 'Crypto', isCustom: false },
  { symbol: 'ETHPERP', name: 'Ethereum Perpetual (1x contract)', assetClass: 'crypto-perp', tickSize: 0.01, tickValue: 0.01, pointValue: 1, contractMultiplier: 1, currency: 'USD', defaultFees: 0, sector: 'Crypto', isCustom: false },
];

const CONTRACT_MONTHS = 'FGHJKMNQUVXZ';

/**
 * Resolve a raw contract string ("NQZ5", "MNQ 12-25", "ESH6", "NQ.Dec25")
 * to a base instrument. Uses the longest instrument prefix so MNQ never
 * collapses to NQ and MCL never collapses to CL.
 */
export function resolveInstrument(raw: string, instruments: Instrument[]): Instrument | null {
  const cleaned = (raw || '').trim().toUpperCase();
  if (!cleaned) return null;
  const compact = cleaned.replace(/[^A-Z0-9]/g, '');

  const exact = instruments.find((i) => i.symbol === cleaned || i.symbol === compact);
  if (exact) return exact;

  const candidates = instruments
    .filter((i) => compact.startsWith(i.symbol) && compact.length > i.symbol.length)
    .sort((a, b) => b.symbol.length - a.symbol.length);

  for (const candidate of candidates) {
    const suffix = compact.slice(candidate.symbol.length);
    if (isContractSuffix(suffix, cleaned.slice(candidate.symbol.length))) return candidate;
  }
  return null;
}

function isContractSuffix(compactSuffix: string, rawSuffix: string): boolean {
  if (!compactSuffix) return false;
  if (new RegExp(`^[${CONTRACT_MONTHS}]\\d{1,2}$`).test(compactSuffix)) return true;
  if (new RegExp(`^\\d{2}[${CONTRACT_MONTHS}]$`).test(compactSuffix)) return true;
  if (/^\d{1,4}[-/.]?\d{2,4}$/.test(rawSuffix.replace(/\s/g, ''))) return true;
  if (/^\.?[A-Z]{3}\d{0,4}$/.test(rawSuffix.replace(/\s/g, ''))) return true;
  return false;
}

/** Human label for each asset class, used across the terminal and marketing site. */
export const ASSET_CLASSES = [
  { value: 'future', label: 'Futures' },
  { value: 'forex', label: 'Forex' },
  { value: 'cfd', label: 'CFDs' },
  { value: 'equity', label: 'Equities' },
  { value: 'option', label: 'Options' },
  { value: 'crypto-spot', label: 'Crypto Spot' },
  { value: 'crypto-perp', label: 'Crypto Derivatives' },
  { value: 'custom', label: 'Custom' },
] as const;

export function assetClassLabel(value: string): string {
  return ASSET_CLASSES.find((a) => a.value === value)?.label ?? 'Custom';
}

export const TIMEZONES: string[] = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Phoenix',
  'America/Toronto',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Frankfurt',
  'Europe/Zurich',
  'Asia/Dubai',
  'Asia/Hong_Kong',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'UTC',
];

export const SESSIONS = ['Asia', 'London', 'New York AM', 'New York PM', 'Overnight'];

export const GRADES = ['A+', 'A', 'B', 'C', 'D', 'F'];

export const EMOTIONS = [
  'Calm',
  'Focused',
  'Confident',
  'Neutral',
  'Anxious',
  'Hesitant',
  'Frustrated',
  'FOMO',
  'Revenge',
  'Greedy',
];

export const MISTAKES = [
  'Entered too early',
  'Entered too late',
  'Chased price',
  'Overtrading',
  'Revenge trading',
  'Poor risk management',
  'Ignored plan',
  'News event',
  'Incorrect bias',
  'Low-quality setup',
  'Moved stop',
  'Exited prematurely',
  'Oversized position',
];

export const IMAGE_CATEGORIES = [
  { value: 'before-entry', label: 'Before Entry' },
  { value: 'entry', label: 'Entry' },
  { value: 'management', label: 'Management' },
  { value: 'exit', label: 'Exit' },
  { value: 'higher-timeframe', label: 'Higher Timeframe' },
  { value: 'setup', label: 'Setup Analysis' },
  { value: 'mistake', label: 'Mistake Review' },
  { value: 'other', label: 'Other' },
] as const;

export const PROP_FIRMS = [
  { id: 'lucid', name: 'Lucid Trading', short: 'LUCID' },
  { id: 'apex', name: 'Apex Trader Funding', short: 'APEX' },
  { id: 'futures-elite', name: 'Futures Elite', short: 'ELITE' },
  { id: 'myfundedfutures', name: 'MyFundedFutures', short: 'MFF' },
] as const;

export function firmShort(name: string): string {
  const cleaned = name.trim();
  const known = PROP_FIRMS.find((firm) => firm.name.toLowerCase() === cleaned.toLowerCase());
  if (known) return known.short;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'HTT';
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? '').join('') || 'HTT';
}

export const ACCOUNT_TYPES = [
  { value: 'evaluation', label: 'Evaluation' },
  { value: 'funded', label: 'Funded' },
  { value: 'personal', label: 'Personal Live' },
  { value: 'simulated', label: 'Simulated' },
  { value: 'backtest', label: 'Backtest' },
] as const;

export const DEFAULT_SETTINGS = {
  timezone: 'America/New_York',
  currency: 'USD',
  dateFormat: 'MMM d, yyyy',
  defaultAccountId: null,
  defaultInstrument: 'NQ',
  defaultFees: 4.2,
  sessionStart: '18:00',
  sessionEnd: '17:00',
  firstDayOfWeek: 0 as 0 | 1,
  displayName: '',
  firmName: '',
  defaultRisk: 200,
  storageAllowanceBytes: 2 * 1024 * 1024 * 1024,
} as const;
