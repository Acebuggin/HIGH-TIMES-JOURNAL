'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, FileUp, Loader2, Upload } from 'lucide-react';
import { Badge, Button, Notice, Select } from '@/components/ui';
import { bytes, money } from '@/lib/utils';
import type { ImportAnalysis, ImportPreview } from '@htt/engine';

type Issue = { file: string; row: number; message: string; severity: string };

export function ImportWizard({
  accountId,
  accounts,
  readOnly,
}: {
  accountId: string;
  accounts: { id: string; name: string; currency: string }[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const [selectedAccount, setSelectedAccount] = useState(accountId || accounts[0]?.id || '');
  const [commissionMode, setCommissionMode] = useState<'from-file' | 'default' | 'none'>('from-file');
  const [files, setFiles] = useState<{ name: string; text: string; size: number }[]>([]);
  const [analyses, setAnalyses] = useState<ImportAnalysis[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState<'analyze' | 'commit' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ imported: number; duplicates: number } | null>(null);

  async function readFiles(list: FileList | File[]) {
    setError(null);
    const incoming: { name: string; text: string; size: number }[] = [];
    for (const file of Array.from(list)) {
      if (!/\.(csv|txt|tsv)$/i.test(file.name)) {
        setError(`${file.name} is not a CSV file.`);
        continue;
      }
      if (file.size > 20 * 1024 * 1024) {
        setError(`${file.name} is larger than 20 MB.`);
        continue;
      }
      incoming.push({ name: file.name, text: await file.text(), size: file.size });
    }
    if (incoming.length === 0) return;
    const next = [...files, ...incoming].slice(0, 10);
    setFiles(next);
    await analyze(next.map((file) => ({ name: file.name, text: file.text })));
  }

  async function analyze(payload: { name: string; text: string }[], mappings?: ImportAnalysis[]) {
    if (!selectedAccount) {
      setError('Choose a trading account first.');
      return;
    }
    setBusy('analyze');
    setError(null);
    try {
      const response = await fetch('/api/import/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: payload,
          accountId: selectedAccount,
          commissionMode,
          mappings: mappings?.map((analysis) => ({
            fileName: analysis.fileName,
            kind: analysis.kind,
            mapping: analysis.mapping as Record<string, string>,
          })),
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        analyses?: ImportAnalysis[];
        preview?: ImportPreview;
      };
      if (!response.ok) {
        setError(data.error ?? 'Could not read those files.');
        return;
      }
      setAnalyses(data.analyses ?? []);
      setPreview(data.preview ?? null);
    } catch {
      setError('Network error while analysing the file.');
    } finally {
      setBusy(null);
    }
  }

  async function commit() {
    if (!preview || !selectedAccount) return;
    setBusy('commit');
    setError(null);
    try {
      const response = await fetch('/api/import/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: selectedAccount,
          filename: files.map((file) => file.name).join(', ').slice(0, 240),
          format: analyses[0]?.formatLabel ?? 'generic',
          kind: preview.kind,
          mapping: (analyses[0]?.mapping ?? {}) as Record<string, string>,
          rowsRead: preview.rowsRead,
          skipped: preview.skippedRows,
          issues: preview.issues,
          trades: preview.trades,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        result?: { imported: number; duplicates: number };
      };
      if (!response.ok || !data.result) {
        setError(data.error ?? 'Import failed.');
        return;
      }
      setResult(data.result);
      setFiles([]);
      setAnalyses([]);
      setPreview(null);
      router.refresh();
    } catch {
      setError('Network error while committing the import.');
    } finally {
      setBusy(null);
    }
  }

  if (readOnly) {
    return (
      <Notice tone="warn" title="Read-only mode">
        Importing requires an active membership. You can still export your existing records.
      </Notice>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {result ? (
        <Notice tone="success" title="Import complete">
          {result.imported} trade{result.imported === 1 ? '' : 's'} created. {result.duplicates > 0 ? `${result.duplicates} duplicate row(s) skipped.` : 'No duplicates found.'} The batch is listed in import history below and can be reversed.
        </Notice>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Destination account</label>
          <Select value={selectedAccount} onChange={(event) => setSelectedAccount(event.target.value)}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Commissions</label>
          <Select value={commissionMode} onChange={(event) => setCommissionMode(event.target.value as typeof commissionMode)}>
            <option value="from-file">Use the commission column when present</option>
            <option value="none">No commission</option>
            <option value="default">Use instrument default fees</option>
          </Select>
        </div>
      </div>

      <div
        className="rounded-xl border border-dashed border-[color:var(--color-line)] bg-black/20 px-5 py-10 text-center"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (event.dataTransfer.files.length) void readFiles(event.dataTransfer.files);
        }}
      >
        <FileUp size={20} className="mx-auto text-[color:var(--color-blue-400)]" />
        <p className="mt-2 text-[13px] text-white">Drop broker CSV files here</p>
        <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
          Completed-trade and execution-level exports are both supported. Up to 10 files, 20 MB each.
        </p>
        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[color:var(--color-line)] px-3 py-2 text-[12px] text-white hover:bg-white/[0.05]">
          <Upload size={13} /> Choose files
          <input
            type="file"
            accept=".csv,.txt,.tsv"
            multiple
            className="hidden"
            onChange={(event) => {
              if (event.target.files?.length) void readFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
      </div>

      {files.length > 0 ? (
        <div className="rounded-xl border border-[color:var(--color-line-soft)] bg-black/20 p-3">
          <p className="mb-2 text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Files</p>
          <ul className="space-y-1">
            {files.map((file) => (
              <li key={file.name} className="flex items-center justify-between text-[11.5px]">
                <span className="truncate text-[color:var(--color-muted)]">{file.name}</span>
                <span className="font-mono text-[10.5px] text-[color:var(--color-muted-dim)]">{bytes(file.size)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {analyses.length > 0 ? (
        <div className="space-y-3">
          {analyses.map((analysis) => (
            <div key={analysis.fileName} className="rounded-xl border border-[color:var(--color-line-soft)] bg-black/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] text-white">{analysis.fileName}</p>
                <div className="flex items-center gap-2">
                  <Badge tone="info">{analysis.formatLabel}</Badge>
                  <Badge>{analysis.kind}</Badge>
                  <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">{analysis.rowCount} rows</span>
                </div>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {(Object.entries(analysis.mapping) as [string, string][]).map(([field, header]) => (
                  <div key={field} className="flex items-center justify-between gap-2 rounded border border-[color:var(--color-line-soft)] px-2 py-1">
                    <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">{field}</span>
                    <span className="truncate font-mono text-[10.5px] text-white">{header}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {preview ? (
        <div className="rounded-xl border border-[color:var(--color-line-soft)] bg-black/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] font-medium text-white">Preview</p>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="gain">{preview.trades.length} trades</Badge>
              <Badge tone={preview.duplicates.length > 0 ? 'warn' : 'neutral'}>{preview.duplicates.length} duplicates</Badge>
              <Badge tone={preview.skippedRows > 0 ? 'warn' : 'neutral'}>{preview.skippedRows} skipped</Badge>
              <span className="font-mono text-[11px] text-[color:var(--color-muted)]">
                net {money(preview.totals.netPnl, 'USD', true)}
              </span>
            </div>
          </div>

          {preview.issues.length > 0 ? (
            <div className="mt-3 max-h-[160px] overflow-y-auto rounded border border-amber-400/25 bg-amber-400/[0.05] p-2">
              {preview.issues.slice(0, 40).map((issue: Issue, index) => (
                <p key={`${issue.file}-${issue.row}-${index}`} className="flex items-start gap-2 py-0.5 text-[10.5px] text-amber-200">
                  <AlertTriangle size={11} className="mt-0.5 shrink-0" />
                  {issue.file} row {issue.row}: {issue.message}
                </p>
              ))}
              {preview.issues.length > 40 ? (
                <p className="pt-1 text-[10.5px] text-amber-200">…and {preview.issues.length - 40} more.</p>
              ) : null}
            </div>
          ) : null}

          {preview.openPositions.length > 0 ? (
            <div className="mt-3">
              <p className="text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Unmatched executions (not imported)</p>
              <ul className="mt-1 space-y-0.5">
                {preview.openPositions.map((position) => (
                  <li key={`${position.symbol}-${position.direction}`} className="text-[10.5px] text-[color:var(--color-muted)]">
                    {position.symbol} {position.direction} {position.quantity} @ {position.avgPrice}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[11px]">
              <thead className="border-b border-[color:var(--color-line-soft)] text-[9px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                <tr>
                  <th className="py-1.5 pr-2 font-medium">Symbol</th>
                  <th className="py-1.5 pr-2 font-medium">Side</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Qty</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Entry</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Exit</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Fees</th>
                  <th className="py-1.5 text-right font-medium">Broker P&L</th>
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
                    <td className="py-1.5 pr-2 text-right font-mono text-[color:var(--color-muted)]">{trade.fees ?? 0}</td>
                    <td className="py-1.5 text-right font-mono text-[color:var(--color-muted)]">{trade.brokerPnl ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.trades.length > 12 ? (
              <p className="mt-1 text-[10px] text-[color:var(--color-muted-dim)]">Showing 12 of {preview.trades.length}.</p>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" onClick={() => void commit()} disabled={busy !== null || preview.trades.length === 0}>
              {busy === 'commit' ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
              Import {preview.trades.length} trade{preview.trades.length === 1 ? '' : 's'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFiles([]);
                setAnalyses([]);
                setPreview(null);
              }}
            >
              Discard
            </Button>
          </div>
        </div>
      ) : null}

      {busy === 'analyze' ? (
        <p className="flex items-center gap-2 text-[11.5px] text-[color:var(--color-muted)]">
          <Loader2 size={12} className="animate-spin" /> Reading and matching executions…
        </p>
      ) : null}
    </div>
  );
}
