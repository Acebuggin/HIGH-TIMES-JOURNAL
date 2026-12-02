/**
 * Signature of the discontinued desktop journal's "Export Trades CSV".
 *
 * The desktop application (archive/desktop-v1) wrote one row per round trip with
 * these columns. Only the identifiers needed to recognise the file live here so
 * the browser can verify a selected file without uploading it or bundling the
 * parser. The import package owns the full field mapping.
 *
 * Each entry lists acceptable spellings after punctuation is stripped, because
 * the export writes "Net P&L" (which normalises to "netpl").
 */
export const LEGACY_DESKTOP_SIGNATURE: readonly (readonly string[])[] = [
  ['account'],
  ['instrument'],
  ['direction'],
  ['contracts'],
  ['entrytime'],
  ['entryprice'],
  ['exittime'],
  ['exitprice'],
  ['netpl', 'netpnl', 'netprofitloss'],
];

export function normalizeLegacyHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** True when every core desktop-export column is present. */
export function looksLikeLegacyDesktopExport(headers: string[]): boolean {
  const present = new Set(headers.map(normalizeLegacyHeader));
  return LEGACY_DESKTOP_SIGNATURE.every((spellings) => spellings.some((column) => present.has(column)));
}
