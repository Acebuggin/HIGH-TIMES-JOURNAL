'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Bookmark, CheckCircle2, FileUp, Loader2, Trash2, Upload } from 'lucide-react';
import { Badge, Button, Notice, Select } from '@/components/ui';
import { bytes, money } from '@/lib/utils';
import type { ImportAnalysis, ImportPreview } from '@htt/engine';

type Issue = { file: string; row: number; message: string; severity: string };
type SavedTemplate = { id: string; name: string; kind: string; mapping: Record<string, string> };

const FIELD_LABELS: Record<string, string> = {
  symbol: 'Symbol',
  side: 'Side',
  quantity: 'Quantity',
  price: 'Fill price',
  entryPrice: 'Entry price',
  exitPrice: 'Exit price',
  time: 'Fill time',
  account: 'Account',
  entryTime: 'Entry time',
  exitTime: 'Exit time',
  fees: 'Fees',
  financing: 'Financing',
  swap: 'Swap',
  funding: 'Funding',
  pnl: 'P&L',
  stopLoss: 'Stop loss',
  takeProfit: 'Take profit',
  strategy: 'Strategy',
  notes: 'Notes',
  tags: 'Tags',
};

/**
 * Import flow: read files → show the detected header mapping (editable) →
 * preview reconstructed trades → commit. Saved templates are customer-owned
 * header mappings; they are applied only to files of the same kind.
 */
export function ImportWizard({
  accountId,
  accounts,
  readOnly,
  templates,
}: {
  accountId: string;
  accounts: { id: string; name: string; currency: string }[];
  readOnly: boolean;
  templates: SavedTemplate[];
}) {
  const router = useRouter();
  const [selectedAccount, setSelectedAccount] = useState(accountId || accounts[0]?.id || '');
  const [commissionMode, setCommissionMode] = useState<'from-file' | 'default' | 'none'>('from-file');
  const [files, setFiles] = useState<{ name: string; text: string; size: number }[]>([]);
  const [analyses, setAnalyses] = useState<ImportAnalysis[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState<'analyze' | 'commit' | 'template' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ imported: number; duplicates: number; failed?: number } | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>(templates);
  const [templateId, setTemplateId] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [mappingDirty, setMappingDirty] = useState(false);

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
    setTemplateId('');
    setMappingDirty(false);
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
      setMappingDirty(false);
    } catch {
      setError('Network error while analysing the file.');
    } finally {
      setBusy(null);
    }
  }

  async function applyTemplate(id: string) {
    setTemplateId(id);
    const template = savedTemplates.find((item) => item.id === id);
    if (!template) return;
    if (analyses.length === 0) return;
    const matched = analyses.filter((analysis) => analysis.kind === template.kind);
    if (matched.length === 0) {
      setError(
        `“${template.name}” is a ${template.kind} mapping, and none of the current files were detected as ${template.kind}.`
      );
      return;
    }
    const overrides = matched.map((analysis) => ({
      ...analysis,
      mapping: template.mapping as ImportAnalysis['mapping'],
    }));
    await analyze(
      files.map((file) => ({ name: file.name, text: file.text })),
      overrides
    );
  }

  function updateMapping(fileName: string, field: string, header: string) {
    setAnalyses((list) =>
      list.map((analysis) =>
        analysis.fileName === fileName
          ? { ...analysis, mapping: { ...analysis.mapping, [field]: header } }
          : analysis
      )
    );
    setMappingDirty(true);
  }

  async function saveTemplate() {
    const source = analyses[0];
    if (!source) return;
    setBusy('template');
    setError(null);
    try {
      const response = await fetch('/api/import/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: templateName, kind: source.kind, mapping: source.mapping }),
      });
      const data = (await response.json()) as { error?: string; template?: SavedTemplate };
      if (!response.ok || !data.template) {
        setError(data.error ?? 'Could not save the mapping.');
        return;
      }
      setSavedTemplates((list) => [data.template!, ...list.filter((item) => item.id !== data.template!.id)]);
      setTemplateName('');
    } catch {
      setError('Network error while saving the mapping.');
    } finally {
      setBusy(null);
    }
  }

  async function deleteTemplate(id: string) {
    const response = await fetch(`/api/import/templates?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (response.ok) {
      setSavedTemplates((list) => list.filter((item) => item.id !== id));
      if (templateId === id) setTemplateId('');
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
        result?: { imported: number; duplicates: number; failed?: number };
      };
      if (!response.ok || !data.result) {
        setError(data.error ?? 'Import failed.');
        return;
      }
      setResult(data.result);
      setFiles([]);
      setAnalyses([]);
      setPreview(null);
      setMappingDirty(false);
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
          {result.imported} trade{result.imported === 1 ? '' : 's'} created. {result.duplicates > 0 ? `${result.duplicates} duplicate row(s) skipped.` : 'No duplicates found.'}{result.failed ? ` ${result.failed} row(s) failed — see the batch issues in history.` : ''} The batch is listed in import history below and can be reversed.
        </Notice>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Destination account</label>
          <Select aria-label="Destination account" value={selectedAccount} onChange={(event) => setSelectedAccount(event.target.value)}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Commissions</label>
          <Select aria-label="Commissions" value={commissionMode} onChange={(event) => setCommissionMode(event.target.value as typeof commissionMode)}>
            <option value="from-file">Use the commission column when present</option>
            <option value="none">No commission</option>
            <option value="default">Use instrument default fees</option>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Saved mapping</label>
          <Select
            aria-label="Saved mapping"
            value={templateId}
            onChange={(event) => void applyTemplate(event.target.value)}
            disabled={savedTemplates.length === 0}
          >
            <option value="">{savedTemplates.length === 0 ? 'None saved yet' : 'Detect automatically'}</option>
            {savedTemplates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name} ({template.kind})
              </option>
            ))}
          </Select>
        </div>
      </div>

      {savedTemplates.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {savedTemplates.map((template) => (
            <span
              key={template.id}
              className="inline-flex items-center gap-1 rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-2 py-1 text-[10.5px] text-[color:var(--color-muted)]"
            >
              <Bookmark size={10} />
              {template.name}
              <button
                type="button"
                onClick={() => void deleteTemplate(template.id)}
                className="ml-0.5 text-[color:var(--color-muted-dim)] hover:text-[color:var(--color-loss)]"
                aria-label={`Delete mapping ${template.name}`}
              >
                <Trash2 size={10} />
              </button>
            </span>
          ))}
        </div>
      ) : null}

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
              <p className="mt-2 text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                Header mapping — edit a value to point at a different column
              </p>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                {(Object.entries(analysis.mapping) as [string, string][]).map(([field, header]) => (
                  <label key={field} className="flex items-center justify-between gap-2 rounded border border-[color:var(--color-line-soft)] px-2 py-1">
                    <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">{FIELD_LABELS[field] ?? field}</span>
                    <input
                      value={header}
                      onChange={(event) => updateMapping(analysis.fileName, field, event.target.value)}
                      className="w-[55%] truncate rounded bg-transparent px-1 py-0.5 text-right font-mono text-[10.5px] text-white outline-none focus:bg-white/[0.06]"
                      aria-label={`Column for ${FIELD_LABELS[field] ?? field}`}
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}

          {mappingDirty ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void analyze(files.map((file) => ({ name: file.name, text: file.text })), analyses)}
              disabled={busy !== null}
            >
              {busy === 'analyze' ? <Loader2 size={13} className="animate-spin" /> : null}
              Re-run preview with edited mapping
            </Button>
          ) : null}

          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-[color:var(--color-line-soft)] bg-black/20 p-3">
            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                Save this mapping for next time
              </label>
              <input
                value={templateName}
                onChange={(event) => setTemplateName(event.target.value)}
                maxLength={60}
                aria-label="Mapping template name"
                placeholder="e.g. Tradovate executions"
                className="w-full rounded-lg border border-[color:var(--color-line)] bg-black/30 px-2.5 py-1.5 text-[12px] text-white outline-none placeholder:text-[color:var(--color-muted-dim)]"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy !== null || !templateName.trim()}
              onClick={() => void saveTemplate()}
            >
              {busy === 'template' ? <Loader2 size={13} className="animate-spin" /> : <Bookmark size={13} />}
              Save mapping
            </Button>
          </div>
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
                setMappingDirty(false);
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
