'use client';

import { useCallback, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  FileUp,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Badge, Button, Notice, Select } from '@/components/ui';
import { bytes, money } from '@/lib/utils';
import { looksLikeLegacyDesktopExport } from '@htt/engine';
import type { ImportAnalysis, ImportPreview } from '@htt/engine';
import { reverseLegacyMigrationAction } from '@/app/(app)/import/legacy/actions';

const MAX_BYTES = 18 * 1024 * 1024;

const FIELD_LABELS: Record<string, string> = {
  account: 'Account',
  symbol: 'Instrument',
  side: 'Direction',
  quantity: 'Contracts',
  entryTime: 'Entry time',
  entryPrice: 'Entry price',
  exitTime: 'Exit time',
  exitPrice: 'Exit price',
  fees: 'Fees',
  pnl: 'Broker net P&L',
  strategy: 'Strategy',
  session: 'Session',
  grade: 'Grade',
  emotion: 'Emotion',
  setupQuality: 'Quality',
  mistakes: 'Mistakes',
  tags: 'Tags',
  lessons: 'Lessons',
  notes: 'Notes',
  reviewed: 'Reviewed',
};

interface LocalFile {
  name: string;
  size: number;
  text: string;
  headers: string[];
  rowCount: number;
  sourceAccounts: string[];
  legacy: boolean;
}

interface MigrationResult {
  batchId: string;
  imported: number;
  duplicates: number;
  failed?: number;
}

function delimiterFor(headerLine: string): string {
  const candidates = [',', ';', '\t', '|'];
  let best = ',';
  let bestCount = 0;
  for (const candidate of candidates) {
    const count = headerLine.split(candidate).length - 1;
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
}

/** Small CSV reader used only for local inspection; the server re-parses the file. */
function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index++;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }
    if (character === '"') {
      quoted = true;
    } else if (character === delimiter) {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (character !== '\r') {
      field += character;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

function inspect(text: string): Pick<LocalFile, 'headers' | 'rowCount' | 'sourceAccounts' | 'legacy'> {
  const cleaned = text.replace(/^\uFEFF/, '');
  const headerLine = cleaned.split(/\r?\n/).find((line) => line.trim()) ?? '';
  const delimiter = delimiterFor(headerLine);
  const rows = parseDelimited(cleaned, delimiter);
  const headers = (rows[0] ?? []).map((header) => header.trim()).filter(Boolean);
  const body = rows.slice(1);
  const accountIndex = headers.findIndex((header) => header.toLowerCase().replace(/[^a-z0-9]/g, '') === 'account');
  const sourceAccounts =
    accountIndex >= 0
      ? [
          ...new Set(
            body
              .map((row) => (row[accountIndex] ?? '').trim())
              .filter(Boolean)
          ),
        ].slice(0, 50)
      : [];
  return {
    headers,
    rowCount: body.length,
    sourceAccounts,
    legacy: looksLikeLegacyDesktopExport(headers),
  };
}

export function LegacyMigration({
  accounts,
  readOnly,
}: {
  accounts: { id: string; name: string; currency: string }[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<LocalFile | null>(null);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [commissionMode, setCommissionMode] = useState<'from-file' | 'default' | 'none'>('from-file');
  const [consent, setConsent] = useState(false);
  const [accountMap, setAccountMap] = useState<Record<string, string>>({});
  const [mappingDirty, setMappingDirty] = useState(false);
  const [analyses, setAnalyses] = useState<ImportAnalysis[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [sourceAccounts, setSourceAccounts] = useState<string[]>([]);
  const [busy, setBusy] = useState<'analyze' | 'commit' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MigrationResult | null>(null);
  const [, startTransition] = useTransition();

  const currency = accounts.find((account) => account.id === accountId)?.currency ?? 'USD';

  const resetPreview = useCallback(() => {
    setAnalyses([]);
    setPreview(null);
    setSourceAccounts([]);
    setMappingDirty(false);
    setResult(null);
    setError(null);
  }, []);

  const matchAccount = useCallback(
    (name: string, fallback: string) =>
      accounts.find((account) => account.name.trim().toLowerCase() === name.trim().toLowerCase())?.id ?? fallback,
    [accounts]
  );

  async function chooseFile(list: FileList | File[]) {
    const selected = Array.from(list)[0];
    if (!selected) return;
    setError(null);
    setResult(null);
    if (!/\.(csv|txt|tsv)$/i.test(selected.name)) {
      setError('Choose the CSV file exported by the desktop journal.');
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError(`That file is ${bytes(selected.size)}. The guided migration accepts up to ${bytes(MAX_BYTES)}.`);
      return;
    }
    const text = await selected.text();
    if (text.length > 20_000_000) {
      setError('That file is too large to migrate in one batch. Split the export and migrate it in parts.');
      return;
    }
    const local = inspect(text);
    setFile({ name: selected.name, size: selected.size, text, ...local });
    setAccountMap(
      Object.fromEntries(local.sourceAccounts.map((name) => [name, matchAccount(name, accountId)]))
    );
    resetPreview();
    setConsent(false);
  }

  function changeDestination(next: string) {
    const previous = accountId;
    setAccountId(next);
    setAccountMap((current) =>
      Object.fromEntries(Object.entries(current).map(([name, id]) => [name, id === previous ? next : id]))
    );
    if (preview) setMappingDirty(true);
  }

  async function requestPreview() {
    if (!file) return;
    if (!file.legacy) {
      setError('This does not look like the desktop journal export. Use Import Center for broker CSVs.');
      return;
    }
    if (!accountId) {
      setError('Choose a destination account first.');
      return;
    }
    setBusy('analyze');
    setError(null);
    try {
      const response = await fetch('/api/import/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: [{ name: file.name, text: file.text }],
          accountId,
          commissionMode,
          accountMapping: accountMap,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        analyses?: ImportAnalysis[];
        preview?: ImportPreview;
        sourceAccounts?: string[];
      };
      if (!response.ok) {
        setError(data.error ?? 'The file could not be validated.');
        return;
      }
      const names = data.sourceAccounts ?? file.sourceAccounts;
      setAnalyses(data.analyses ?? []);
      setPreview(data.preview ?? null);
      setSourceAccounts(names);
      setAccountMap((current) =>
        Object.fromEntries(names.map((name) => [name, current[name] ?? matchAccount(name, accountId)]))
      );
      setMappingDirty(false);
    } catch {
      setError('Network error while validating the file.');
    } finally {
      setBusy(null);
    }
  }

  async function commit() {
    if (!file || !preview || !accountId) return;
    setBusy('commit');
    setError(null);
    try {
      const response = await fetch('/api/import/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId,
          filename: file.name,
          format: analyses[0]?.formatLabel ?? 'Legacy desktop journal export',
          kind: preview.kind,
          mapping: Object.fromEntries(
            Object.entries(analyses[0]?.mapping ?? {}).filter(([, value]) => typeof value === 'string')
          ),
          rowsRead: preview.rowsRead,
          skipped: preview.skippedRows,
          issues: preview.issues,
          trades: preview.trades,
        }),
      });
      const data = (await response.json()) as { error?: string; result?: MigrationResult };
      if (!response.ok || !data.result) {
        setError(data.error ?? 'The migration could not be committed.');
        return;
      }
      setResult(data.result);
      setPreview(null);
      setAnalyses([]);
      setFile(null);
      setConsent(false);
      setAccountMap({});
      setSourceAccounts([]);
      startTransition(() => router.refresh());
    } catch {
      setError('Network error while committing the migration.');
    } finally {
      setBusy(null);
    }
  }

  if (readOnly) {
    return (
      <Notice tone="warn" title="Read-only mode">
        Migrating requires an active membership. Existing records remain exportable, and you can return here when
        the membership is active.
      </Notice>
    );
  }

  if (accounts.length === 0) {
    return (
      <Notice tone="warn" title="Create a trading account first">
        Imports are written into a trading account.{' '}
        <Link href="/accounts" className="underline hover:text-white">
          Open Account Center
        </Link>{' '}
        to create one, then return here.
      </Notice>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <Notice tone="danger">{error}</Notice> : null}

      {result ? (
        <Notice tone={result.failed ? 'warn' : 'success'} title="Migration committed">
          {result.imported} trade{result.imported === 1 ? '' : 's'} imported.
          {result.duplicates > 0 ? ` ${result.duplicates} duplicate row(s) skipped.` : ' No duplicates found.'}
          {result.failed ? ` ${result.failed} row(s) failed and are listed in Import Center history.` : ''} The
          batch can be reversed now or later from Import Center.
          <form action={reverseLegacyMigrationAction} className="mt-3">
            <input type="hidden" name="batchId" value={result.batchId} />
            <Button type="submit" size="sm" variant="danger">
              <RotateCcw size={13} /> Roll back this import
            </Button>
          </form>
        </Notice>
      ) : null}

      {!file ? (
        <div
          className="rounded-xl border border-dashed border-[color:var(--color-line)] bg-black/20 px-5 py-10 text-center"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (event.dataTransfer.files.length) void chooseFile(event.dataTransfer.files);
          }}
        >
          <FileUp size={20} className="mx-auto text-[color:var(--color-blue-400)]" />
          <p className="mt-2 text-[13px] text-white">Drop the old journal&apos;s CSV here</p>
          <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
            One file, up to {bytes(MAX_BYTES)}. It is read locally first.
          </p>
          <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[color:var(--color-line)] px-3 py-2 text-[12px] text-white hover:bg-white/[0.05]">
            <Upload size={13} /> Choose export
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.txt,.tsv,text/csv"
              className="hidden"
              aria-label="Legacy CSV file"
              onChange={(event) => {
                if (event.target.files?.length) void chooseFile(event.target.files);
                event.target.value = '';
              }}
            />
          </label>
        </div>
      ) : (
        <div className="rounded-xl border border-[color:var(--color-line-soft)] bg-black/20 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[12px] text-white">{file.name}</p>
              <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted-dim)]">
                {bytes(file.size)} · {file.rowCount} row{file.rowCount === 1 ? '' : 's'} · {file.headers.length}{' '}
                columns · read locally, not uploaded
              </p>
            </div>
            <div className="flex items-center gap-2">
              {file.legacy ? (
                <Badge tone="gain">Desktop export detected</Badge>
              ) : (
                <Badge tone="warn">Not recognised</Badge>
              )}
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  resetPreview();
                  setConsent(false);
                }}
                className="text-[11px] text-[color:var(--color-muted)] hover:text-white"
              >
                Remove
              </button>
            </div>
          </div>

          {!file.legacy ? (
            <div className="mt-3">
              <Notice tone="danger" title="This is not the desktop journal export">
                The core columns (Account, Instrument, Direction, Contracts, Entry/Exit Time and Price, Net P&amp;L)
                are missing.{' '}
                <Link href="/import" className="underline hover:text-white">
                  Use Import Center
                </Link>{' '}
                for broker or generic CSV files.
              </Notice>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-1">
              {file.headers.map((header) => (
                <span
                  key={header}
                  className="rounded border border-[color:var(--color-line-soft)] px-1.5 py-0.5 font-mono text-[9.5px] text-[color:var(--color-muted)]"
                >
                  {header}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {file?.legacy ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
              Default destination account
            </label>
            <Select aria-label="Destination account" value={accountId} onChange={(event) => changeDestination(event.target.value)}>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} ({account.currency})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
              Commissions
            </label>
            <Select
              aria-label="Commissions"
              value={commissionMode}
              onChange={(event) => {
                setCommissionMode(event.target.value as typeof commissionMode);
                if (preview) setMappingDirty(true);
              }}
            >
              <option value="from-file">Use the Fees column</option>
              <option value="default">Use instrument default fees</option>
              <option value="none">No commission</option>
            </Select>
          </div>
        </div>
      ) : null}

      {file?.legacy && !preview && !result ? (
        <div className="rounded-xl border border-[color:var(--color-blue-500)]/25 bg-[color:var(--color-blue-500)]/[0.05] p-3">
          <label htmlFor="legacy-consent" className="flex cursor-pointer items-start gap-2 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
            <input
              id="legacy-consent"
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 accent-[color:var(--color-blue-500)]"
            />
            <span>
              I understand that pressing Preview sends this CSV to my journal server for validation. It is not saved
              to the database until I press Import, and I can roll the batch back afterwards.
            </span>
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => void requestPreview()} disabled={!consent || busy !== null || !accountId}>
              {busy === 'analyze' ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />}
              Preview on server
            </Button>
            <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
              Nothing has been uploaded yet.
            </span>
          </div>
        </div>
      ) : null}

      {preview ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-[color:var(--color-line-soft)] bg-black/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12.5px] font-medium text-white">Validated preview</p>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="gain">{preview.trades.length} trades</Badge>
                <Badge tone={preview.duplicates.length > 0 ? 'warn' : 'neutral'}>
                  {preview.duplicates.length} duplicates
                </Badge>
                <Badge tone={preview.skippedRows > 0 ? 'warn' : 'neutral'}>{preview.skippedRows} skipped</Badge>
                <span className="font-mono text-[11px] text-[color:var(--color-muted)]">
                  net {money(preview.totals.netPnl, currency, true)}
                </span>
              </div>
            </div>
            <p className="mt-1 text-[10.5px] text-[color:var(--color-muted-dim)]">
              {preview.rowsRead} row(s) read. Nothing has been written yet.
            </p>

            {sourceAccounts.length > 0 ? (
              <div className="mt-3 rounded-lg border border-[color:var(--color-line-soft)] p-3">
                <p className="text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                  Legacy accounts → journal accounts
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {sourceAccounts.map((name) => (
                    <label key={name} className="flex items-center justify-between gap-2 rounded border border-[color:var(--color-line-soft)] px-2 py-1.5">
                      <span className="min-w-0 truncate text-[11px] text-[color:var(--color-muted)]">{name}</span>
                      <Select
                        aria-label={`Destination for ${name}`}
                        value={accountMap[name] ?? accountId}
                        onChange={(event) => {
                          setAccountMap((current) => ({ ...current, [name]: event.target.value }));
                          setMappingDirty(true);
                        }}
                        className="h-7 w-auto min-w-[130px] text-[11px]"
                      >
                        {accounts.map((account) => (
                          <option key={account.id} value={account.id}>
                            {account.name}
                          </option>
                        ))}
                      </Select>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
                  New distinct destinations are re-previewed before commit. Legacy account names are not created
                  automatically.
                </p>
                {mappingDirty ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="mt-2"
                    onClick={() => void requestPreview()}
                    disabled={busy !== null}
                  >
                    {busy === 'analyze' ? <Loader2 size={13} className="animate-spin" /> : null}
                    Refresh preview with this mapping
                  </Button>
                ) : null}
              </div>
            ) : null}

            {preview.duplicates.length > 0 ? (
              <div className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/[0.05] p-2">
                <p className="flex items-center gap-1.5 text-[10.5px] font-medium text-amber-200">
                  <AlertTriangle size={11} /> Already in this journal — these rows will be skipped
                </p>
                <ul className="mt-1 space-y-0.5">
                  {preview.duplicates.slice(0, 5).map((trade, index) => (
                    <li key={`${trade.symbol}-${index}`} className="text-[10.5px] text-amber-100/80">
                      {trade.symbol} {trade.direction} {trade.quantity} · {trade.entryPrice} → {trade.exitPrice} ·{' '}
                      {trade.exitTime.slice(0, 10)}
                    </li>
                  ))}
                  {preview.duplicates.length > 5 ? (
                    <li className="text-[10.5px] text-amber-100/80">…and {preview.duplicates.length - 5} more.</li>
                  ) : null}
                </ul>
              </div>
            ) : null}

            {preview.issues.length > 0 ? (
              <div className="mt-3 max-h-[150px] overflow-y-auto rounded border border-amber-400/25 bg-amber-400/[0.05] p-2">
                {preview.issues.slice(0, 25).map((issue, index) => (
                  <p key={`${issue.file}-${issue.row}-${index}`} className="flex items-start gap-2 py-0.5 text-[10.5px] text-amber-200">
                    <AlertTriangle size={11} className="mt-0.5 shrink-0" />
                    row {issue.row}: {issue.message}
                  </p>
                ))}
                {preview.issues.length > 25 ? (
                  <p className="pt-1 text-[10.5px] text-amber-200">…and {preview.issues.length - 25} more.</p>
                ) : null}
              </div>
            ) : null}

            {analyses[0] ? (
              <details className="mt-3 rounded-lg border border-[color:var(--color-line-soft)] p-2">
                <summary className="cursor-pointer text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                  Detected mapping
                </summary>
                <div className="mt-2 grid gap-1 sm:grid-cols-2">
                  {Object.entries(analyses[0].mapping).map(([field, header]) => (
                    <div key={field} className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="text-[color:var(--color-muted-dim)]">{FIELD_LABELS[field] ?? field}</span>
                      <span className="truncate font-mono text-white">{header}</span>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[590px] text-left text-[11px]">
                <thead className="border-b border-[color:var(--color-line-soft)] text-[9px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                  <tr>
                    <th className="py-1.5 pr-2 font-medium">Symbol</th>
                    <th className="py-1.5 pr-2 font-medium">Side</th>
                    <th className="py-1.5 pr-2 text-right font-medium">Qty</th>
                    <th className="py-1.5 pr-2 text-right font-medium">Entry</th>
                    <th className="py-1.5 pr-2 text-right font-medium">Exit</th>
                    <th className="py-1.5 pr-2 font-medium">Account</th>
                    <th className="py-1.5 text-right font-medium">Fees</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.trades.slice(0, 12).map((trade, index) => (
                    <tr key={`${trade.symbol}-${index}`} className="border-b border-white/[0.04] last:border-0">
                      <td className="py-1.5 pr-2 font-mono text-white">{trade.symbol}</td>
                      <td className="py-1.5 pr-2 text-[color:var(--color-muted)]">{trade.direction}</td>
                      <td className="py-1.5 pr-2 text-right font-mono text-[color:var(--color-muted)]">{trade.quantity}</td>
                      <td className="py-1.5 pr-2 text-right font-mono text-[color:var(--color-muted)]">{trade.entryPrice}</td>
                      <td className="py-1.5 pr-2 text-right font-mono text-[color:var(--color-muted)]">{trade.exitPrice}</td>
                      <td className="max-w-[120px] truncate py-1.5 pr-2 text-[color:var(--color-muted)]">
                        {accounts.find((account) => account.id === trade.accountId)?.name ?? '—'}
                      </td>
                      <td className="py-1.5 text-right font-mono text-[color:var(--color-muted)]">{trade.fees ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.trades.length > 12 ? (
                <p className="mt-1 text-[10px] text-[color:var(--color-muted-dim)]">
                  Showing 12 of {preview.trades.length}.
                </p>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => void commit()}
                disabled={busy !== null || preview.trades.length === 0 || mappingDirty}
              >
                {busy === 'commit' ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                Import {preview.trades.length} trade{preview.trades.length === 1 ? '' : 's'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setPreview(null);
                  setAnalyses([]);
                  setMappingDirty(false);
                }}
              >
                Back to file
              </Button>
            </div>
            {mappingDirty ? (
              <p className="mt-2 text-[10.5px] text-amber-200">
                Account routing or commissions changed. Refresh the preview before importing so the validated rows
                match these settings.
              </p>
            ) : null}
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-[color:var(--color-muted-dim)]">
              <FileCheck2 size={11} /> The import is written only when you press Import. It can be reversed afterwards.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
