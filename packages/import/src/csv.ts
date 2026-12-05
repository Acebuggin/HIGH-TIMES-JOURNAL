import Papa from 'papaparse';
import { fromZonedTime } from 'date-fns-tz';
import { parse as parseDate, isValid } from 'date-fns';
import type {
  Direction,
  ImportAnalysis,
  ImportFile,
  ImportIssue,
  ImportKind,
  ImportMapping,
  ImportOptions,
  ImportPreview,
  Instrument,
  OpenPosition,
  TradeInput,
} from '@htt/engine';
import { looksLikeLegacyDesktopExport, resolveInstrument } from '@htt/engine';
import { computeTradeMetrics, tradeDedupeKey } from '@htt/engine';
import { roundMoney, uid } from '@htt/engine';

/* ------------------------------------------------------------------ */
/* Header detection & mapping                                          */
/* ------------------------------------------------------------------ */

const ALIASES: Record<string, string[]> = {
  symbol: ['symbol', 'instrument', 'contract', 'market', 'ticker', 'contractsymbol', 'product', 'instrumentname', 'root', 'underlying'],
  account: ['account', 'accountname', 'accountnumber', 'accountid', 'portfolio'],
  side: ['side', 'direction', 'bs', 'buysell', 'position', 'type', 'action', 'orderside', 'buysellindicator', 'longshort'],
  quantity: ['quantity', 'qty', 'size', 'contracts', 'volume', 'filledqty', 'filled', 'amount', 'shares', 'filledquantity'],
  price: ['price', 'fillprice', 'executionprice', 'avglevel', 'averageprice', 'tradeprice', 'lastprice', 'fill', 'avgprice'],
  entryPrice: ['entryprice', 'entry', 'openprice', 'open', 'avgentryprice', 'entryfillprice', 'buyprice', 'avgfillprice'],
  exitPrice: ['exitprice', 'exit', 'closeprice', 'close', 'avgexitprice', 'exitfillprice', 'sellprice'],
  entryTime: ['entrytime', 'entrydate', 'opentime', 'opendate', 'entrydatetime', 'opened', 'buytime', 'entrytimefull', 'open'],
  exitTime: ['exittime', 'exitdate', 'closetime', 'closedate', 'exitdatetime', 'closed', 'selltime', 'exittimefull'],
  time: ['time', 'datetime', 'executedat', 'filltime', 'timestamp', 'date', 'tradetime', 'executiontime', 'execdate', 'executed'],
  fees: ['fees', 'commission', 'commissions', 'fee', 'commissionfees', 'totalcommission', 'comm', 'brokerage', 'total fees', 'commissionsfees'],
  financing: ['financing', 'financingfee', 'financingfees', 'overnightfinancing', 'interest', 'carry'],
  swap: ['swap', 'swapfee', 'swapfees', 'swaps', 'rollover'],
  funding: ['funding', 'fundingfee', 'fundingfees', 'fundingrate', 'fundingpayment'],
  pnl: ['pnl', 'profit', 'netpnl', 'realizedpnl', 'profitloss', 'netprofit', 'pl', 'grosspnl', 'grossprofit', 'realizedprofit', 'netpl'],
  stopLoss: ['stoploss', 'stop', 'sl', 'stopprice', 'stopvalue'],
  takeProfit: ['takeprofit', 'target', 'tp', 'limitprice', 'profittarget', 'profitprice'],
  strategy: ['strategy', 'setup', 'system', 'playbook', 'tagname', 'setupname'],
  session: ['session', 'tradingsession', 'marketsession'],
  grade: ['grade', 'setupgrade', 'tradegrade'],
  emotion: ['emotion', 'emotionalstate', 'mood'],
  setupQuality: ['quality', 'setupquality', 'setupqualityrating'],
  mistakes: ['mistakes', 'mistake', 'errors', 'errorcategories'],
  lessons: ['lessons', 'lesson', 'lessonlearned', 'takeaways'],
  notes: ['notes', 'comment', 'comments', 'description', 'memo', 'journal', 'note'],
  tags: ['tags', 'tag', 'label', 'labels'],
  reviewed: ['reviewed', 'isreviewed', 'reviewstatus'],
};

const FIELD_ORDER: (keyof ImportMapping)[] = [
  'symbol',
  'account',
  'side',
  'quantity',
  'entryPrice',
  'exitPrice',
  'price',
  'entryTime',
  'exitTime',
  'time',
  'fees',
  'financing',
  'swap',
  'funding',
  'pnl',
  'stopLoss',
  'takeProfit',
  'strategy',
  'session',
  'grade',
  'emotion',
  'setupQuality',
  'mistakes',
  'lessons',
  'notes',
  'tags',
  'reviewed',
];

export function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function aliasScore(header: string, field: string): number {
  const normalized = normalizeHeader(header);
  if (!normalized) return 0;
  const aliases = ALIASES[field] ?? [];
  let best = 0;
  for (const alias of aliases) {
    if (normalized === alias) best = Math.max(best, 100);
    else if (normalized.replace(/s$/, '') === alias) best = Math.max(best, 92);
    else if (normalized.includes(alias) && alias.length >= 4) best = Math.max(best, 60 + alias.length);
  }
  return best;
}

export function guessMapping(headers: string[], kind: ImportKind): ImportMapping {
  const mapping: ImportMapping = {};
  const used = new Set<string>();
  const fields = kind === 'executions' ? ['symbol', 'account', 'side', 'quantity', 'price', 'time', 'fees'] : FIELD_ORDER;

  for (const field of fields) {
    let bestHeader: string | null = null;
    let bestScore = 0;
    for (const header of headers) {
      if (used.has(header)) continue;
      const score = aliasScore(header, field);
      if (score > bestScore) {
        bestScore = score;
        bestHeader = header;
      }
    }
    if (bestHeader && bestScore >= 60) {
      mapping[field as keyof ImportMapping] = bestHeader;
      used.add(bestHeader);
    }
  }

  // A generic "open" / "close" name can be mistaken for time; prefer prices when prices are missing.
  if (!mapping.entryPrice && mapping.time && headers.some((h) => normalizeHeader(h) === 'open')) {
    mapping.entryPrice = headers.find((h) => normalizeHeader(h) === 'open');
  }
  return mapping;
}

function detectKind(mapping: ImportMapping): ImportKind {
  if (mapping.entryPrice && mapping.exitPrice && mapping.symbol && mapping.quantity) return 'trades';
  if (mapping.price && mapping.symbol && mapping.quantity && (mapping.time || mapping.entryTime)) return 'executions';
  if (mapping.entryPrice && mapping.exitPrice) return 'trades';
  if (mapping.price && mapping.side) return 'executions';
  return 'unknown';
}

/** Exact field mapping for the discontinued desktop journal's trade export. */
const LEGACY_COLUMNS: [keyof ImportMapping, string][] = [
  ['account', 'Account'],
  ['symbol', 'Instrument'],
  ['side', 'Direction'],
  ['quantity', 'Contracts'],
  ['entryTime', 'Entry Time'],
  ['entryPrice', 'Entry Price'],
  ['exitTime', 'Exit Time'],
  ['exitPrice', 'Exit Price'],
  ['fees', 'Fees'],
  ['pnl', 'Net P&L'],
  ['strategy', 'Strategy'],
  ['session', 'Session'],
  ['grade', 'Grade'],
  ['emotion', 'Emotion'],
  ['setupQuality', 'Quality'],
  ['mistakes', 'Mistakes'],
  ['tags', 'Tags'],
  ['lessons', 'Lessons'],
  ['notes', 'Notes'],
  ['reviewed', 'Reviewed'],
];

function legacyMapping(headers: string[]): ImportMapping {
  const byNormalized = new Map(headers.map((header) => [normalizeHeader(header), header]));
  const mapping: ImportMapping = {};
  for (const [field, name] of LEGACY_COLUMNS) {
    const header = byNormalized.get(normalizeHeader(name));
    if (header) mapping[field] = header;
  }
  return mapping;
}

function formatLabel(headers: string[], fileName: string): string {
  const set = new Set(headers.map(normalizeHeader));
  const name = fileName.toLowerCase();
  if (looksLikeLegacyDesktopExport(headers)) return 'Legacy desktop journal export';
  if (name.includes('ninja') || (set.has('bs') && set.has('fillprice'))) return 'NinjaTrader-style export';
  if (name.includes('tradovate') || set.has('orderside')) return 'Tradovate-style export';
  if (name.includes('quantower') || set.has('avglevel')) return 'Quantower-style export';
  if (name.includes('rithmic') || set.has('executiontime')) return 'Rithmic-style export';
  return 'Generic futures CSV';
}

/* ------------------------------------------------------------------ */
/* Parsing helpers                                                     */
/* ------------------------------------------------------------------ */

export function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

function lines(text: string): string[] {
  return stripBom(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

function delimiterForLine(line: string): string {
  const counts = [',', ';', '\t', '|'].map((delimiter) => ({
    delimiter,
    count: line.split(delimiter).length - 1,
  }));
  counts.sort((a, b) => b.count - a.count);
  return counts[0].count > 0 ? counts[0].delimiter : ',';
}

function splitLine(line: string, delimiter: string): string[] {
  return line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, ''));
}

function isHeaderRow(cells: string[]): boolean {
  if (cells.length < 3) return false;
  const score = cells.reduce((sum, cell) => {
    const normalized = normalizeHeader(cell);
    if (!normalized) return sum;
    const known = FIELD_ORDER.some((field) => (ALIASES[field] ?? []).includes(normalized));
    return sum + (known ? 1 : 0);
  }, 0);
  return score >= 2;
}

interface PreparedCsv {
  text: string;
  delimiter: string;
  headerLine: number;
}

export function prepareCsv(text: string): PreparedCsv {
  const all = lines(text);
  let headerLine = 0;
  let delimiter = ',';
  for (let i = 0; i < Math.min(all.length, 20); i++) {
    const line = all[i];
    if (!line.trim()) continue;
    const candidate = delimiterForLine(line);
    const cells = splitLine(line, candidate);
    if (isHeaderRow(cells)) {
      headerLine = i;
      delimiter = candidate;
      break;
    }
  }
  if (headerLine === 0) {
    const first = all.find((l) => l.trim());
    if (first) delimiter = delimiterForLine(first);
  }
  return { text: all.slice(headerLine).join('\n'), delimiter, headerLine };
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[]; delimiter: string } {
  const prepared = prepareCsv(text);
  const result = Papa.parse<Record<string, string>>(prepared.text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const headers = (result.meta.fields ?? []).filter((h) => h && !/^_/.test(h));
  const rows = (result.data ?? []).filter((row) =>
    Object.values(row).some((value) => (value ?? '').toString().trim() !== '')
  );
  return { headers, rows, delimiter: prepared.delimiter };
}

export function analyzeCsv(file: ImportFile): ImportAnalysis {
  const parsed = parseCsv(file.text);
  const legacy = looksLikeLegacyDesktopExport(parsed.headers);
  const kindGuess = detectKind(guessMapping(parsed.headers, 'trades'));
  const executionsGuess = detectKind(guessMapping(parsed.headers, 'executions'));
  let kind: ImportKind = legacy ? 'trades' : kindGuess === 'trades' ? 'trades' : executionsGuess;
  if (kind === 'unknown') kind = 'trades';
  const mapping = legacy ? legacyMapping(parsed.headers) : guessMapping(parsed.headers, kind);
  const sourceAccounts = mapping.account
    ? [
        ...new Set(
          parsed.rows
            .map((row) => String(row[mapping.account!] ?? '').trim())
            .filter(Boolean)
        ),
      ].slice(0, 50)
    : [];
  return {
    fileName: file.name,
    headers: parsed.headers,
    sample: parsed.rows.slice(0, 8),
    rowCount: parsed.rows.length,
    delimiter: parsed.delimiter,
    kind,
    formatLabel: formatLabel(parsed.headers, file.name),
    mapping,
    sourceAccounts,
  };
}

export function parseNumber(value: string | number | undefined | null): number | null {
  if (value == null) return null;
  let text = String(value).trim();
  if (!text || text === '-' || text.toLowerCase() === 'nan') return null;
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  text = text.replace(/[$\s£€%]/g, '');
  if (text.endsWith('-')) {
    negative = true;
    text = text.slice(0, -1);
  }
  if (text.includes(',') && text.includes('.')) text = text.replace(/,/g, '');
  else if (text.includes(',')) text = text.replace(',', '.');
  const n = Number(text);
  if (!Number.isFinite(n)) return null;
  return negative ? -Math.abs(n) : n;
}

const DATE_FORMATS_MDY = [
  'yyyy-MM-dd HH:mm:ss.SSS',
  'yyyy-MM-dd HH:mm:ss',
  'yyyy-MM-dd HH:mm',
  "yyyy-MM-dd'T'HH:mm:ss",
  'MM/dd/yyyy HH:mm:ss',
  'M/d/yyyy H:mm:ss',
  'MM/dd/yyyy HH:mm',
  'M/d/yyyy H:mm',
  'MM/dd/yy HH:mm:ss',
  'M/d/yy H:mm:ss',
  'MM/dd/yy HH:mm',
  'M/d/yy H:mm',
  'MM/dd/yyyy h:mm a',
  'M/d/yyyy h:mm:ss a',
  'yyyy/MM/dd HH:mm:ss',
  'yyyy.MM.dd HH:mm:ss',
  'yyyy-MM-dd',
  'MM/dd/yyyy',
  'M/d/yyyy',
];

const DATE_FORMATS_DMY = [
  'dd/MM/yyyy HH:mm:ss',
  'd/M/yyyy H:mm:ss',
  'dd/MM/yyyy HH:mm',
  'd/M/yyyy H:mm',
  'dd.MM.yyyy HH:mm:ss',
  'dd/MM/yyyy',
  'dd.MM.yyyy',
  'yyyy-MM-dd HH:mm:ss',
  'yyyy-MM-dd HH:mm',
  'yyyy-MM-dd',
];

export function detectDateOrder(values: string[]): 'MDY' | 'DMY' {
  const firstParts = values
    .map((v) => v.trim().split(/[ /]/)[0])
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n));
  return firstParts.some((n) => n > 12) ? 'DMY' : 'MDY';
}

export function parseTimestamp(value: string | undefined, timezone: string, order: 'MDY' | 'DMY' = 'MDY'): string | null {
  if (!value) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (/^\d{10}$/.test(text)) return new Date(Number(text) * 1000).toISOString();
  if (/^\d{13}$/.test(text)) return new Date(Number(text)).toISOString();
  const explicitZone = /(Z|[+-]\d{2}:?\d{2})$/.test(text);
  if (explicitZone) {
    const d = new Date(text);
    return isValid(d) ? d.toISOString() : null;
  }
  const formats = order === 'DMY' ? DATE_FORMATS_DMY : DATE_FORMATS_MDY;
  for (const fmt of formats) {
    const parsed = parseDate(text, fmt, new Date());
    if (isValid(parsed)) {
      const naive = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}T${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}:${String(parsed.getSeconds()).padStart(2, '0')}`;
      return fromZonedTime(naive, timezone).toISOString();
    }
  }
  return null;
}

export function parseSide(value: string | undefined): Direction | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if (['buy', 'b', 'long', 'bought', 'bto', 'bot', 'l'].includes(v)) return 'long';
  if (['sell', 's', 'short', 'sold', 'sto', 'stc', 'sh'].includes(v)) return 'short';
  if (v.includes('long') || v.startsWith('b')) return 'long';
  if (v.includes('short') || v.startsWith('s')) return 'short';
  return null;
}

function cell(row: Record<string, string>, header: string | undefined): string {
  if (!header) return '';
  const value = row[header];
  return value == null ? '' : String(value).trim();
}

function parseList(value: string, maxItems = 30, maxLength = 80): string[] {
  return value
    .split(/[,;|]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((item) => item.slice(0, maxLength));
}

function parseReviewed(value: string): boolean {
  return ['yes', 'true', '1', 'y', 'reviewed'].includes(value.trim().toLowerCase());
}

function inferSymbolFromRow(row: Record<string, string>, headers: string[]): string {
  for (const header of headers) {
    const value = cell(row, header);
    if (value && resolveInstrument(value, [])) return value;
  }
  return '';
}

/* ------------------------------------------------------------------ */
/* Preview building                                                    */
/* ------------------------------------------------------------------ */

interface Execution {
  accountId?: string;
  symbol: string;
  instrument: Instrument;
  side: Direction;
  quantity: number;
  price: number;
  time: string;
  fees: number;
  row: number;
  file: string;
}

interface Lot {
  symbol: string;
  side: Direction;
  quantity: number;
  price: number;
  time: string;
  feePerUnit: number;
  originalQty: number;
}

export interface ExecutionMatchResult {
  trades: TradeInput[];
  open: OpenPosition[];
  issues: ImportIssue[];
  rowsRead: number;
  skipped: number;
}

export function matchExecutions(
  executions: Execution[],
  options: ImportOptions
): ExecutionMatchResult {
  const trades: TradeInput[] = [];
  const issues: ImportIssue[] = [];
  let skipped = 0;
  const lots = new Map<string, Lot[]>();

  const ordered = [...executions].sort((a, b) => {
    const diff = new Date(a.time).getTime() - new Date(b.time).getTime();
    return diff !== 0 ? diff : a.row - b.row;
  });

  for (const execution of ordered) {
    if (!(execution.quantity > 0) || !Number.isFinite(execution.price)) {
      issues.push({ file: execution.file, row: execution.row, message: 'Invalid quantity or price — row skipped.', severity: 'error' });
      skipped++;
      continue;
    }
    const accountId = execution.accountId ?? options.accountId;
    const key = `${accountId ?? ''}\0${execution.symbol}`;
    const symbolLots = lots.get(key) ?? [];
    let remaining = execution.quantity;
    const closeSide = execution.side === 'long' ? 'short' : 'long';

    while (remaining > 0) {
      const lot = symbolLots[0];
      if (!lot || lot.side === execution.side) break;
      const matched = Math.min(remaining, lot.quantity);
      if (matched <= 0) break;
      const fees = roundMoney(lot.feePerUnit * matched + (execution.fees / execution.quantity) * matched);
      trades.push({
        accountId,
        symbol: execution.instrument.symbol,
        direction: lot.side,
        quantity: matched,
        entryPrice: lot.price,
        exitPrice: execution.price,
        entryTime: lot.time,
        exitTime: execution.time,
        fees,
        strategyId: options.strategyId,
        session: options.session,
        notes: '',
        mistakes: [],
        lessons: '',
        tags: [],
      });
      lot.quantity = roundMoney(lot.quantity - matched);
      remaining = roundMoney(remaining - matched);
      if (lot.quantity <= 1e-9) symbolLots.shift();
    }

    if (remaining > 0) {
      symbolLots.push({
        symbol: execution.symbol,
        side: execution.side,
        quantity: remaining,
        price: execution.price,
        time: execution.time,
        feePerUnit: execution.quantity > 0 ? execution.fees / execution.quantity : 0,
        originalQty: remaining,
      });
    }
    lots.set(key, symbolLots);
    void closeSide;
  }

  const open: OpenPosition[] = [];
  for (const [key, symbolLots] of lots) {
    const bySide = new Map<Direction, Lot[]>();
    for (const lot of symbolLots) {
      const list = bySide.get(lot.side) ?? [];
      list.push(lot);
      bySide.set(lot.side, list);
    }
    for (const [side, list] of bySide) {
      const quantity = roundMoney(list.reduce((s, l) => s + l.quantity, 0));
      if (quantity <= 0) continue;
      const weighted = list.reduce((s, l) => s + l.quantity * l.price, 0);
      open.push({
        symbol: list[0]?.symbol ?? key,
        direction: side,
        quantity,
        avgPrice: roundMoney(weighted / quantity),
        fees: roundMoney(list.reduce((s, l) => s + l.feePerUnit * l.quantity, 0)),
      });
    }
  }

  return { trades, open, issues, rowsRead: executions.length, skipped };
}

export function buildImportPreview(
  files: ImportFile[],
  analyses: { fileName: string; mapping: ImportMapping; kind: ImportKind }[],
  options: ImportOptions,
  instruments: Instrument[],
  existingKeys: Set<string>
): ImportPreview {
  const previewTrades: TradeInput[] = [];
  const issues: ImportIssue[] = [];
  const open: OpenPosition[] = [];
  let rowsRead = 0;
  let skipped = 0;
  const seen = new Set<string>();
  const duplicates: TradeInput[] = [];
  let kind: ImportKind = 'trades';

  for (const file of files) {
    const analysis = analyses.find((a) => a.fileName === file.name);
    if (!analysis) continue;
    kind = analysis.kind;
    const parsed = parseCsv(file.text);
    const mapping = analysis.mapping;
    const dateOrder = detectDateOrder(
      parsed.rows.slice(0, 40).map((row) => cell(row, mapping.entryTime || mapping.time))
    );
    rowsRead += parsed.rows.length;

    if (analysis.kind === 'executions') {
      const executions: Execution[] = [];
      parsed.rows.forEach((row, index) => {
        const rowNumber = index + 2;
        const rawSymbol = cell(row, mapping.symbol) || inferSymbolFromRow(row, parsed.headers);
        const instrument = resolveInstrument(rawSymbol, instruments);
        const side = parseSide(cell(row, mapping.side));
        const quantity = parseNumber(cell(row, mapping.quantity));
        const price = parseNumber(cell(row, mapping.price));
        const time = parseTimestamp(cell(row, mapping.time) || cell(row, mapping.entryTime), options.timezone, dateOrder);
        const feeValue = parseNumber(cell(row, mapping.fees));
        const fees =
          options.commissionMode === 'none'
            ? 0
            : options.commissionMode === 'default'
              ? options.defaultFees * (quantity ?? 0)
              : (feeValue ?? 0);

        if (!rawSymbol) {
          issues.push({ file: file.name, row: rowNumber, message: 'Missing instrument symbol — row skipped.', severity: 'error' });
          skipped++;
          return;
        }
        if (!instrument) {
          issues.push({ file: file.name, row: rowNumber, message: `Unknown instrument "${rawSymbol}". Add its specification in Settings → Instruments.`, severity: 'error' });
          skipped++;
          return;
        }
        if (!side) {
          issues.push({ file: file.name, row: rowNumber, message: 'Missing or unrecognized side (Buy/Sell) — row skipped.', severity: 'error' });
          skipped++;
          return;
        }
        if (!quantity || quantity <= 0) {
          issues.push({ file: file.name, row: rowNumber, message: 'Invalid quantity — row skipped.', severity: 'error' });
          skipped++;
          return;
        }
        if (price == null) {
          issues.push({ file: file.name, row: rowNumber, message: 'Invalid fill price — row skipped.', severity: 'error' });
          skipped++;
          return;
        }
        if (!time) {
          issues.push({ file: file.name, row: rowNumber, message: 'Unparseable execution time — row skipped.', severity: 'error' });
          skipped++;
          return;
        }
        const sourceAccount = cell(row, mapping.account);
        const accountId = (sourceAccount && options.accountIdsByName?.[sourceAccount]) || options.accountId;
        executions.push({ accountId, symbol: instrument.symbol, instrument, side, quantity, price, time, fees, row: rowNumber, file: file.name });
      });

      const matched = matchExecutions(executions, options);
      issues.push(...matched.issues);
      skipped += matched.skipped;
      previewTrades.push(...matched.trades);
      open.push(...matched.open);
      continue;
    }

    parsed.rows.forEach((row, index) => {
      const rowNumber = index + 2;
      const rawSymbol = cell(row, mapping.symbol) || inferSymbolFromRow(row, parsed.headers);
      const instrument = resolveInstrument(rawSymbol, instruments);
      const side = parseSide(cell(row, mapping.side));
      const quantity = parseNumber(cell(row, mapping.quantity));
      const entryPrice = parseNumber(cell(row, mapping.entryPrice));
      const exitPrice = parseNumber(cell(row, mapping.exitPrice));
      const entryTime = parseTimestamp(cell(row, mapping.entryTime), options.timezone, dateOrder);
      const exitTime = parseTimestamp(cell(row, mapping.exitTime), options.timezone, dateOrder);
      const feeValue = parseNumber(cell(row, mapping.fees));
      // A negative financing, swap or funding value is a credit and increases net P&L.
      const financing = parseNumber(cell(row, mapping.financing)) ?? 0;
      const swap = parseNumber(cell(row, mapping.swap)) ?? 0;
      const funding = parseNumber(cell(row, mapping.funding)) ?? 0;
      const brokerPnl = parseNumber(cell(row, mapping.pnl));
      const stopLoss = parseNumber(cell(row, mapping.stopLoss));
      const takeProfit = parseNumber(cell(row, mapping.takeProfit));

      if (!rawSymbol) {
        issues.push({ file: file.name, row: rowNumber, message: 'Missing instrument symbol — row skipped.', severity: 'error' });
        skipped++;
        return;
      }
      if (!instrument) {
        issues.push({ file: file.name, row: rowNumber, message: `Unknown instrument "${rawSymbol}". Add its specification in Settings → Instruments.`, severity: 'error' });
        skipped++;
        return;
      }
      if (!side) {
        issues.push({ file: file.name, row: rowNumber, message: 'Missing or unrecognized direction — row skipped.', severity: 'error' });
        skipped++;
        return;
      }
      if (!quantity || quantity <= 0) {
        issues.push({ file: file.name, row: rowNumber, message: 'Invalid quantity — row skipped.', severity: 'error' });
        skipped++;
        return;
      }
      if (entryPrice == null || exitPrice == null) {
        issues.push({ file: file.name, row: rowNumber, message: 'Missing entry or exit price — row skipped.', severity: 'error' });
        skipped++;
        return;
      }
      if (!entryTime || !exitTime) {
        issues.push({ file: file.name, row: rowNumber, message: 'Missing or unparseable entry/exit timestamp — row skipped.', severity: 'error' });
        skipped++;
        return;
      }
      if (new Date(exitTime).getTime() < new Date(entryTime).getTime()) {
        issues.push({ file: file.name, row: rowNumber, message: 'Exit time precedes entry time — imported, please review.', severity: 'warning' });
      }

      const fees =
        options.commissionMode === 'none'
          ? 0
          : options.commissionMode === 'default'
            ? roundMoney(options.defaultFees * quantity)
            : roundMoney(feeValue ?? 0);

      const notes = cell(row, mapping.notes).slice(0, 20_000);
      const tags = parseList(cell(row, mapping.tags), 30, 40);
      const mistakes = parseList(cell(row, mapping.mistakes), 30, 80);
      const strategyName = cell(row, mapping.strategy).slice(0, 120);
      const session = cell(row, mapping.session).slice(0, 40);
      const grade = cell(row, mapping.grade).slice(0, 4);
      const emotion = cell(row, mapping.emotion).slice(0, 40);
      const qualityValue = parseNumber(cell(row, mapping.setupQuality));
      const setupQuality =
        qualityValue != null && qualityValue >= 1 && qualityValue <= 5 ? Math.round(qualityValue) : null;
      const lessons = cell(row, mapping.lessons).slice(0, 8000);
      const reviewed = parseReviewed(cell(row, mapping.reviewed));
      const sourceAccount = cell(row, mapping.account);
      const accountId = (sourceAccount && options.accountIdsByName?.[sourceAccount]) || options.accountId;

      previewTrades.push({
        accountId,
        symbol: instrument.symbol,
        direction: side,
        quantity,
        entryPrice,
        exitPrice,
        entryTime,
        exitTime,
        fees,
        financing,
        swap,
        funding,
        brokerPnl,
        stopLoss,
        takeProfit,
        strategyId: options.strategyId,
        session: session || options.session,
        setupQuality,
        grade: grade || null,
        emotion: emotion || null,
        notes: [notes, strategyName ? `Imported strategy: ${strategyName}` : ''].filter(Boolean).join('\n'),
        tags,
        mistakes,
        lessons,
        reviewed,
      });
    });
  }

  const finalTrades: TradeInput[] = [];
  for (const trade of previewTrades) {
    const key = tradeDedupeKey(trade);
    if (existingKeys.has(key) || seen.has(key)) {
      duplicates.push(trade);
      continue;
    }
    seen.add(key);
    finalTrades.push(trade);
  }

  let grossPnl = 0;
  let fees = 0;
  let costs = 0;
  for (const trade of finalTrades) {
    const instrument = instruments.find((i) => i.symbol === trade.symbol);
    if (!instrument) continue;
    const computed = computeTradeMetrics(trade, instrument);
    grossPnl += computed.grossPnl;
    fees += trade.fees ?? 0;
    costs += (trade.financing ?? 0) + (trade.swap ?? 0) + (trade.funding ?? 0);
  }

  return {
    trades: finalTrades,
    issues,
    openPositions: open,
    duplicates,
    skippedRows: skipped,
    rowsRead,
    kind,
    totals: {
      netPnl: roundMoney(grossPnl - fees - costs),
      grossPnl: roundMoney(grossPnl),
      fees: roundMoney(fees),
      count: finalTrades.length,
    },
  };
}

export function emptyPreview(): ImportPreview {
  return {
    trades: [],
    issues: [],
    openPositions: [],
    duplicates: [],
    skippedRows: 0,
    rowsRead: 0,
    kind: 'trades',
    totals: { netPnl: 0, grossPnl: 0, fees: 0, count: 0 },
  };
}

export function newId(): string {
  return uid();
}
