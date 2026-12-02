/**
 * Pure parsing and URL building for the trade ledger.
 *
 * Kept free of server-only imports so the same rules can be unit tested and
 * shared by the page, the bulk action and the CSV route.
 */

export const LEDGER_SORTS = [
  { value: 'exit_desc', label: 'Newest first' },
  { value: 'exit_asc', label: 'Oldest first' },
  { value: 'pnl_desc', label: 'Largest win' },
  { value: 'pnl_asc', label: 'Largest loss' },
  { value: 'r_desc', label: 'Highest R' },
  { value: 'symbol_asc', label: 'Symbol A–Z' },
] as const;

export type LedgerSort = (typeof LEDGER_SORTS)[number]['value'];

export const LEDGER_RESULTS = [
  { value: 'win', label: 'Wins' },
  { value: 'loss', label: 'Losses' },
  { value: 'breakeven', label: 'Breakeven' },
] as const;

export type LedgerResult = (typeof LEDGER_RESULTS)[number]['value'];

export interface LedgerFilters {
  q: string | null;
  account: string | null;
  symbol: string | null;
  strategy: string | null;
  result: LedgerResult | null;
  from: string | null;
  to: string | null;
  sort: LedgerSort;
  page: number;
}

export type LedgerSearchParams = Record<string, string | string[] | undefined>;

const DEFAULT_SORT: LedgerSort = 'exit_desc';
const MAX_PAGE = 100_000;
const MAX_SEARCH = 120;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const SORT_VALUES = new Set<string>(LEDGER_SORTS.map((sort) => sort.value));
const RESULT_VALUES = new Set<string>(LEDGER_RESULTS.map((result) => result.value));

function single(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function text(value: string | string[] | undefined, max: number): string | null {
  const trimmed = single(value).trim().slice(0, max);
  return trimmed || null;
}

function uuid(value: string | string[] | undefined): string | null {
  const raw = single(value).trim();
  return UUID.test(raw) ? raw : null;
}

function date(value: string | string[] | undefined): string | null {
  const raw = single(value).trim();
  if (!DATE.test(raw)) return null;
  const parsed = new Date(`${raw}T00:00:00Z`);
  // Reject calendar slips such as 2026-02-31 that Date would roll forward.
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === raw ? raw : null;
}

export function parseLedgerFilters(params: LedgerSearchParams): LedgerFilters {
  const sortRaw = single(params.sort).trim();
  const resultRaw = single(params.result).trim();
  const pageRaw = Number.parseInt(single(params.page), 10);

  let from = date(params.from);
  let to = date(params.to);
  // A backwards range is a slip, not an empty result: normalise it.
  if (from && to && from > to) [from, to] = [to, from];

  return {
    q: text(params.q, MAX_SEARCH),
    account: uuid(params.account),
    symbol: text(params.symbol, 24)?.toUpperCase() ?? null,
    strategy: uuid(params.strategy),
    result: RESULT_VALUES.has(resultRaw) ? (resultRaw as LedgerResult) : null,
    from,
    to,
    sort: SORT_VALUES.has(sortRaw) ? (sortRaw as LedgerSort) : DEFAULT_SORT,
    page: Number.isFinite(pageRaw) && pageRaw > 0 ? Math.min(pageRaw, MAX_PAGE) : 1,
  };
}

/** Filters and ordering, without pagination. Used by the CSV export. */
export function ledgerQuery(filters: LedgerFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.account) params.set('account', filters.account);
  if (filters.symbol) params.set('symbol', filters.symbol);
  if (filters.strategy) params.set('strategy', filters.strategy);
  if (filters.q) params.set('q', filters.q);
  if (filters.result) params.set('result', filters.result);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.sort !== DEFAULT_SORT) params.set('sort', filters.sort);
  return params;
}

export function ledgerHref(filters: LedgerFilters, overrides: Partial<LedgerFilters> = {}): string {
  const merged = { ...filters, ...overrides };
  const params = ledgerQuery(merged);
  if (merged.page > 1) params.set('page', String(merged.page));
  const query = params.toString();
  return query ? `/ledger?${query}` : '/ledger';
}

export function ledgerExportHref(filters: LedgerFilters): string {
  const query = ledgerQuery(filters).toString();
  return query ? `/api/export?${query}` : '/api/export';
}

export function activeLedgerFilterCount(filters: LedgerFilters): number {
  return [filters.q, filters.account, filters.symbol, filters.strategy, filters.result, filters.from, filters.to].filter(
    Boolean
  ).length;
}

export function compareLedgerIds(ids: string[], a: string, b: string): number {
  const left = ids.indexOf(a);
  const right = ids.indexOf(b);
  return (left === -1 ? Number.MAX_SAFE_INTEGER : left) - (right === -1 ? Number.MAX_SAFE_INTEGER : right);
}

export { DEFAULT_SORT };
