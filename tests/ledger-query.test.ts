import { describe, expect, it } from 'vitest';
import {
  activeLedgerFilterCount,
  compareLedgerIds,
  ledgerExportHref,
  ledgerHref,
  parseLedgerFilters,
} from '@/lib/ledger-query';

const ACCOUNT = '0b6f6f2e-6d0a-4d1f-9d3a-1b2c3d4e5f60';
const STRATEGY = '7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';

describe('ledger filter parsing', () => {
  it('defaults to newest first on page one with no filters', () => {
    expect(parseLedgerFilters({})).toEqual({
      q: null,
      account: null,
      symbol: null,
      strategy: null,
      result: null,
      from: null,
      to: null,
      sort: 'exit_desc',
      page: 1,
    });
  });

  it('trims text, uppercases symbols and keeps valid identifiers', () => {
    const filters = parseLedgerFilters({
      q: '  needs work  ',
      account: ACCOUNT,
      symbol: ' nq ',
      strategy: STRATEGY,
      result: 'loss',
      sort: 'pnl_asc',
      page: '3',
    });
    expect(filters).toMatchObject({
      q: 'needs work',
      account: ACCOUNT,
      symbol: 'NQ',
      strategy: STRATEGY,
      result: 'loss',
      sort: 'pnl_asc',
      page: 3,
    });
  });

  it('discards unknown sort, result, identifier and page values', () => {
    const filters = parseLedgerFilters({
      account: 'not-a-uuid',
      strategy: '1',
      result: 'maybe',
      sort: 'net; drop table',
      page: '-4',
    });
    expect(filters.account).toBeNull();
    expect(filters.strategy).toBeNull();
    expect(filters.result).toBeNull();
    expect(filters.sort).toBe('exit_desc');
    expect(filters.page).toBe(1);
  });

  it('validates real calendar dates and normalises a backwards range', () => {
    expect(parseLedgerFilters({ from: '2026-02-31' }).from).toBeNull();
    expect(parseLedgerFilters({ to: '2026-13-01' }).to).toBeNull();
    const filters = parseLedgerFilters({ from: '2026-11-10', to: '2026-11-03' });
    expect([filters.from, filters.to]).toEqual(['2026-11-03', '2026-11-10']);
  });

  it('caps the search length and the page number', () => {
    const filters = parseLedgerFilters({ q: 'x'.repeat(400), page: '999999999' });
    expect(filters.q).toHaveLength(120);
    expect(filters.page).toBe(100_000);
  });
});

describe('ledger URLs', () => {
  const filters = parseLedgerFilters({
    q: 'breakout',
    account: ACCOUNT,
    strategy: STRATEGY,
    result: 'win',
    from: '2026-11-01',
    to: '2026-11-30',
    sort: 'pnl_desc',
    page: '2',
  });

  it('omits default values and keeps every active filter', () => {
    expect(ledgerHref(parseLedgerFilters({}))).toBe('/ledger');
    const href = ledgerHref(filters);
    expect(href.startsWith('/ledger?')).toBe(true);
    const params = new URL(href, 'http://local').searchParams;
    expect(params.get('q')).toBe('breakout');
    expect(params.get('account')).toBe(ACCOUNT);
    expect(params.get('strategy')).toBe(STRATEGY);
    expect(params.get('result')).toBe('win');
    expect(params.get('from')).toBe('2026-11-01');
    expect(params.get('to')).toBe('2026-11-30');
    expect(params.get('sort')).toBe('pnl_desc');
    expect(params.get('page')).toBe('2');
  });

  it('drops pagination when an override resets the page', () => {
    const href = ledgerHref(filters, { page: 1 });
    const params = new URL(href, 'http://local').searchParams;
    expect(params.has('page')).toBe(false);
    expect(params.get('sort')).toBe('pnl_desc');
    expect(ledgerHref(filters, { page: 1, sort: 'exit_desc' })).not.toContain('sort=');
    expect(ledgerHref(parseLedgerFilters({ sort: 'exit_desc', page: '1' }))).toBe('/ledger');
  });

  it('builds a filter-aware export URL without the page', () => {
    const href = ledgerExportHref(filters);
    const url = new URL(href, 'http://local');
    expect(url.pathname).toBe('/api/export');
    expect(url.searchParams.get('q')).toBe('breakout');
    expect(url.searchParams.has('page')).toBe(false);
  });

  it('counts only active filters', () => {
    expect(activeLedgerFilterCount(parseLedgerFilters({}))).toBe(0);
    expect(activeLedgerFilterCount(parseLedgerFilters({ q: 'nq', result: 'loss', sort: 'pnl_asc' }))).toBe(2);
  });
});

describe('selection ordering', () => {
  it('sorts exported trades into the order the customer selected them', () => {
    const ids = ['c', 'a', 'b'];
    expect(['b', 'c', 'a'].sort((left, right) => compareLedgerIds(ids, left, right))).toEqual(['c', 'a', 'b']);
  });
});
