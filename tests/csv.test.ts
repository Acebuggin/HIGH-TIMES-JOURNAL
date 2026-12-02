import { describe, expect, it } from 'vitest';
import { csvCell } from '@/lib/csv';

describe('CSV export escaping', () => {
  it('neutralises spreadsheet formula prefixes in text', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(csvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(csvCell('-2+3')).toBe("'-2+3");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('  =HYPERLINK("https://example.test")')).toBe(
      '"\'  =HYPERLINK(""https://example.test"")"'
    );
  });

  it('preserves numbers, including negative charges and credits', () => {
    expect(csvCell(-12.5)).toBe('-12.5');
    expect(csvCell(0)).toBe('0');
    expect(csvCell(null)).toBe('');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('plan, review')).toBe('"plan, review"');
    expect(csvCell('said "hold"')).toBe('"said ""hold"""');
    expect(csvCell('first\nsecond')).toBe('"first\nsecond"');
  });
});
