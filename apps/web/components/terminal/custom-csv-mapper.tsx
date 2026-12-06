'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Save, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { Panel } from '@/components/terminal/widgets';

type StandardField =
  | 'symbol'
  | 'side'
  | 'quantity'
  | 'entryPrice'
  | 'exitPrice'
  | 'entryTime'
  | 'exitTime'
  | 'pnl'
  | 'fees';

const TARGET_FIELDS: { key: StandardField; label: string; required?: boolean }[] = [
  { key: 'symbol', label: 'Symbol', required: true },
  { key: 'side', label: 'Side (Buy/Sell/Long/Short)', required: true },
  { key: 'quantity', label: 'Quantity', required: true },
  { key: 'entryPrice', label: 'Entry Price', required: true },
  { key: 'exitPrice', label: 'Exit Price', required: true },
  { key: 'entryTime', label: 'Entry Time / Date', required: true },
  { key: 'exitTime', label: 'Exit Time / Date', required: true },
  { key: 'pnl', label: 'Net / Gross P&L' },
  { key: 'fees', label: 'Fees / Commission' },
];

const STORAGE_KEY = 'htt-custom-csv-presets-v1';

type SavedPreset = {
  id: string;
  name: string;
  mapping: Partial<Record<StandardField, string>>;
};

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function autoGuess(headers: string[]): Partial<Record<StandardField, string>> {
  const lower = headers.map((h) => ({ raw: h, norm: h.toLowerCase().replace(/[^a-z0-9]/g, '') }));
  const find = (patterns: string[]) =>
    lower.find((h) => patterns.some((p) => h.norm.includes(p)))?.raw;
  return {
    symbol: find(['symbol', 'instrument', 'contract', 'ticker']),
    side: find(['side', 'direction', 'type', 'buysell']),
    quantity: find(['qty', 'quantity', 'contracts', 'size', 'lots', 'volume']),
    entryPrice: find(['entryprice', 'buyprice', 'openprice', 'avgprice', 'price']),
    exitPrice: find(['exitprice', 'sellprice', 'closeprice', 'price']),
    entryTime: find(['entrytime', 'opentime', 'bought', 'time', 'date']),
    exitTime: find(['exittime', 'closetime', 'sold', 'time', 'date']),
    pnl: find(['netpnl', 'pnl', 'profit', 'pl', 'realized']),
    fees: find(['fee', 'commission', 'comm']),
  };
}

function csvEscape(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function CustomCsvMapper() {
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Partial<Record<StandardField, string>>>({});
  const [presets, setPresets] = useState<SavedPreset[]>([]);
  const [presetName, setPresetName] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setPresets(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function savePresets(next: SavedPreset[]) {
    setPresets(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setStatus(null);
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      setStatus('CSV needs a header row and at least one data row.');
      return;
    }
    const first = lines[0];
    const delimiter = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
    const hdrs = parseCsvLine(first, delimiter);
    const body = lines.slice(1, 5000).map((l) => parseCsvLine(l, delimiter));
    setFileName(file.name);
    setHeaders(hdrs);
    setRows(body);
    setMapping(autoGuess(hdrs));
  }

  const normalizedCsv = useMemo(() => {
    if (headers.length === 0 || rows.length === 0) return '';
    const idxMap = new Map(headers.map((h, i) => [h, i]));
    const outHeaders = ['Symbol', 'Side', 'Qty', 'Entry Price', 'Exit Price', 'Entry Time', 'Exit Time', 'PnL', 'Fees'];
    const lines = [outHeaders.join(',')];
    for (const row of rows) {
      const get = (field: StandardField) => {
        const col = mapping[field];
        if (!col) return '';
        const idx = idxMap.get(col);
        return idx === undefined ? '' : (row[idx] ?? '');
      };
      const outRow = [
        get('symbol'),
        get('side'),
        get('quantity'),
        get('entryPrice'),
        get('exitPrice'),
        get('entryTime'),
        get('exitTime'),
        get('pnl'),
        get('fees'),
      ].map(csvEscape);
      lines.push(outRow.join(','));
    }
    return lines.join('\n');
  }, [headers, rows, mapping]);

  function handleDownloadNormalized() {
    if (!normalizedCsv) return;
    const blob = new Blob([normalizedCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const base = fileName ? fileName.replace(/\.(csv|txt|tsv)$/i, '') : 'custom-broker';
    a.download = `${base}-normalized.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Downloaded normalized CSV — drop it into New import above.');
  }

  function handleSavePreset() {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    const next = [
      ...presets.filter((p) => p.name.toLowerCase() !== trimmed.toLowerCase()),
      { id: `${Date.now()}`, name: trimmed, mapping },
    ];
    savePresets(next);
    setPresetName('');
    setStatus(`Saved mapping preset "${trimmed}".`);
  }

  return (
    <Panel
      title="Custom CSV Column Mapper"
      description="Using an unsupported broker or prop firm export? Map any CSV columns into a clean, ready-to-import file and save your template."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)] px-3 py-2 text-[12px] font-semibold text-[color:var(--color-ink)] transition hover:border-[color:var(--color-ink-soft)]">
            <FileSpreadsheet className="h-4 w-4 text-[color:var(--color-blue-400)]" />
            <span>{fileName ? `Loaded: ${fileName} (${rows.length} rows)` : 'Load any broker CSV'}</span>
            <input
              type="file"
              accept=".csv,.txt,.tsv"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
          </label>

          {presets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[color:var(--color-muted)]">Saved presets:</span>
              {presets.map((p) => (
                <div
                  key={p.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)] px-2.5 py-1 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMapping(p.mapping);
                      setStatus(`Applied preset "${p.name}".`);
                    }}
                    className="font-semibold text-[color:var(--color-ink)] hover:underline"
                  >
                    {p.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${p.name}`}
                    onClick={() => savePresets(presets.filter((x) => x.id !== p.id))}
                    className="text-[color:var(--color-muted)] hover:text-rose-500"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {headers.length > 0 && (
          <>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {TARGET_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="block text-[11px] font-medium text-[color:var(--color-muted)]">
                    {field.label}
                    {field.required ? ' *' : ''}
                  </label>
                  <select
                    value={mapping[field.key] ?? ''}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [field.key]: e.target.value || undefined }))
                    }
                    className="w-full rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-2.5 py-1.5 text-[12px] text-[color:var(--color-ink)]"
                  >
                    <option value="">— Skip / Not mapped —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[color:var(--color-line-soft)] pt-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name (e.g. Apex CSV)"
                  className="rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-2.5 py-1.5 text-[12px] text-[color:var(--color-ink)]"
                />
                <Button type="button" variant="secondary" onClick={handleSavePreset} disabled={!presetName.trim()}>
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                  Save preset
                </Button>
              </div>

              <Button type="button" onClick={handleDownloadNormalized}>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download Normalized CSV
              </Button>
            </div>
          </>
        )}

        {status && (
          <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-emerald-500">
            <Sparkles className="h-3.5 w-3.5" /> {status}
          </p>
        )}
      </div>
    </Panel>
  );
}
