/**
 * Escape one CSV cell and neutralise spreadsheet formula prefixes on
 * user-supplied text. Numbers are written as numbers so negative finance
 * adjustments keep their sign; only strings are guarded with a leading
 * apostrophe, which spreadsheets treat as literal text.
 */
export function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  const guarded = typeof value === 'string' && /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}
