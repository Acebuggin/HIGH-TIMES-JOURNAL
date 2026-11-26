import type { Instrument } from './types';

export const INSTRUMENTS: Instrument[] = [
  { symbol: 'NQ', name: 'E-mini Nasdaq-100', tickSize: 0.25, tickValue: 5, pointValue: 20, defaultFees: 4.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'MNQ', name: 'Micro E-mini Nasdaq-100', tickSize: 0.25, tickValue: 0.5, pointValue: 2, defaultFees: 1.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'ES', name: 'E-mini S&P 500', tickSize: 0.25, tickValue: 12.5, pointValue: 50, defaultFees: 4.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'MES', name: 'Micro E-mini S&P 500', tickSize: 0.25, tickValue: 1.25, pointValue: 5, defaultFees: 1.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'YM', name: 'E-mini Dow $5', tickSize: 1, tickValue: 5, pointValue: 5, defaultFees: 4.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'MYM', name: 'Micro E-mini Dow $0.50', tickSize: 1, tickValue: 0.5, pointValue: 0.5, defaultFees: 1.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'RTY', name: 'E-mini Russell 2000', tickSize: 0.1, tickValue: 5, pointValue: 50, defaultFees: 4.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'M2K', name: 'Micro E-mini Russell 2000', tickSize: 0.1, tickValue: 0.5, pointValue: 5, defaultFees: 1.2, sector: 'Equity Index', isCustom: false },
  { symbol: 'GC', name: 'Gold', tickSize: 0.1, tickValue: 10, pointValue: 100, defaultFees: 4.2, sector: 'Metals', isCustom: false },
  { symbol: 'MGC', name: 'Micro Gold', tickSize: 0.1, tickValue: 1, pointValue: 10, defaultFees: 1.2, sector: 'Metals', isCustom: false },
  { symbol: 'CL', name: 'Crude Oil', tickSize: 0.01, tickValue: 10, pointValue: 1000, defaultFees: 4.2, sector: 'Energy', isCustom: false },
  { symbol: 'MCL', name: 'Micro Crude Oil', tickSize: 0.01, tickValue: 1, pointValue: 100, defaultFees: 1.2, sector: 'Energy', isCustom: false },
];

const CONTRACT_MONTHS = 'FGHJKMNQUVXZ';

/**
 * Resolve a raw contract string ("NQZ5", "MNQ 12-25", "ESH6", "NQ.Dec25")
 * to a base instrument. Uses the longest instrument prefix so MNQ never
 * collapses to NQ and MCL never collapses to CL.
 */
export function resolveInstrument(
  raw: string,
  instruments: Instrument[]
): Instrument | null {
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
  // Month-code + single-digit year: Z5, U25, M6
  if (new RegExp(`^[${CONTRACT_MONTHS}]\\d{1,2}$`).test(compactSuffix)) return true;
  // Two-digit year + month code: 25Z
  if (new RegExp(`^\\d{2}[${CONTRACT_MONTHS}]$`).test(compactSuffix)) return true;
  // Numeric expiry: 12-25, 2025-12, 12/2025
  if (/^\d{1,4}[-/.]?\d{2,4}$/.test(rawSuffix.replace(/\s/g, ''))) return true;
  // Month name: .Dec25 / Dec25
  if (/^\.?[A-Z]{3}\d{0,4}$/.test(rawSuffix.replace(/\s/g, ''))) return true;
  return false;
}

export function pointValueOf(instrument: Instrument): number {
  return instrument.pointValue || instrument.tickValue / instrument.tickSize;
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
  firstDayOfWeek: 0,
  displayName: '',
  firmName: '',
  defaultRisk: 200,
} as const;
