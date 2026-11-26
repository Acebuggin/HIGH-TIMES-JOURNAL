import * as React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Layers,
  RotateCcw,
  UploadCloud,
  X,
} from 'lucide-react';
import Papa from 'papaparse';
import { useJournal } from '@/app/JournalProvider';
import { PageHeader, Panel, PanelHeader, EmptyState } from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { fileToText, getApi, isElectron } from '@/lib/api';
import { guessMapping, parseCsv } from '@/shared/csv';
import { SESSIONS } from '@/shared/instruments';
import type {
  ImportAnalysis,
  ImportBatch,
  ImportFile,
  ImportKind,
  ImportMapping,
  ImportOptions,
  ImportPreview,
  ImportResult,
} from '@/shared/types';
import { cn, formatDate, friendlyError, money, signedMoney } from '@/lib/utils';
import { computeTradeMetrics } from '@/shared/calc';

const TRADE_FIELDS: { key: keyof ImportMapping; label: string; required?: boolean }[] = [
  { key: 'symbol', label: 'Instrument', required: true },
  { key: 'side', label: 'Direction', required: true },
  { key: 'quantity', label: 'Quantity', required: true },
  { key: 'entryPrice', label: 'Entry price', required: true },
  { key: 'exitPrice', label: 'Exit price', required: true },
  { key: 'entryTime', label: 'Entry time', required: true },
  { key: 'exitTime', label: 'Exit time', required: true },
  { key: 'fees', label: 'Fees / commission' },
  { key: 'pnl', label: 'Broker P&L' },
  { key: 'stopLoss', label: 'Stop loss' },
  { key: 'takeProfit', label: 'Take profit' },
  { key: 'strategy', label: 'Strategy text' },
  { key: 'notes', label: 'Notes' },
  { key: 'tags', label: 'Tags' },
];

const EXECUTION_FIELDS: { key: keyof ImportMapping; label: string; required?: boolean }[] = [
  { key: 'symbol', label: 'Instrument', required: true },
  { key: 'side', label: 'Side', required: true },
  { key: 'quantity', label: 'Quantity', required: true },
  { key: 'price', label: 'Fill price', required: true },
  { key: 'time', label: 'Execution time', required: true },
  { key: 'fees', label: 'Fees / commission' },
];

export function ImportCenter() {
  const { accounts, instruments, strategies, settings, refresh, trades } = useJournal();
  const { toast } = useToast();
  const api = React.useMemo(() => getApi(), []);
  const [client, setClient] = React.useState<Awaited<ReturnType<typeof getApi>> | null>(null);
  const [files, setFiles] = React.useState<ImportFile[]>([]);
  const [analyses, setAnalyses] = React.useState<ImportAnalysis[]>([]);
  const [options, setOptions] = React.useState<ImportOptions>({
    accountId: '',
    timezone: settings.timezone,
    defaultFees: settings.defaultFees,
    strategyId: null,
    session: null,
    commissionMode: 'from-file',
  });
  const [preview, setPreview] = React.useState<ImportPreview | null>(null);
  const [result, setResult] = React.useState<ImportResult | null>(null);
  const [history, setHistory] = React.useState<ImportBatch[]>([]);
  const [busy, setBusy] = React.useState<'analyze' | 'preview' | 'commit' | 'undo' | null>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const [undoing, setUndoing] = React.useState<ImportBatch | null>(null);
  const fileInput = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    api.then(setClient);
  }, [api]);

  React.useEffect(() => {
    setOptions((current) => ({
      ...current,
      accountId: current.accountId || settings.defaultAccountId || accounts[0]?.id || '',
      timezone: settings.timezone,
      defaultFees: settings.defaultFees,
    }));
  }, [accounts, settings.defaultAccountId, settings.timezone, settings.defaultFees]);

  const loadHistory = React.useCallback(async () => {
    if (!client) return;
    try {
      setHistory(await client.listImports());
    } catch (error) {
      toast({ title: 'Could not load import history', description: friendlyError(error), tone: 'error' });
    }
  }, [client, toast]);

  React.useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const addFiles = React.useCallback(
    async (incoming: ImportFile[]) => {
      if (!client) return;
      const merged = [...files];
      for (const file of incoming) {
        if (!merged.some((entry) => entry.name === file.name)) merged.push(file);
      }
      if (merged.length === files.length) return;
      setFiles(merged);
      setPreview(null);
      setResult(null);
      setBusy('analyze');
      try {
        const analyzed = await client.importAnalyze(merged);
        setAnalyses(analyzed);
      } catch (error) {
        toast({ title: 'Could not read the CSV', description: friendlyError(error), tone: 'error' });
      } finally {
        setBusy(null);
      }
    },
    [client, files, toast]
  );

  const pickFiles = async () => {
    if (isElectron && client) {
      const paths = await client.openFiles();
      if (!paths.length) return;
      setBusy('analyze');
      try {
        const selected = await client.readCsvFiles(paths);
        await addFiles(selected);
      } catch (error) {
        toast({ title: 'Could not read files', description: friendlyError(error), tone: 'error' });
        setBusy(null);
      }
    } else {
      fileInput.current?.click();
    }
  };

  const handleBrowserFiles = async (list: FileList | File[]) => {
    const incoming: ImportFile[] = [];
    for (const file of Array.from(list)) {
      if (!/\.(csv|txt)$/i.test(file.name)) continue;
      incoming.push({ name: file.name, text: await fileToText(file) });
    }
    if (incoming.length) await addFiles(incoming);
  };

  const updateMapping = (fileName: string, field: keyof ImportMapping, header: string) => {
    setAnalyses((current) =>
      current.map((analysis) =>
        analysis.fileName === fileName
          ? { ...analysis, mapping: { ...analysis.mapping, [field]: header || undefined } }
          : analysis
      )
    );
    setPreview(null);
  };

  const updateKind = (fileName: string, kind: ImportKind) => {
    setAnalyses((current) =>
      current.map((analysis) =>
        analysis.fileName === fileName ? { ...analysis, kind, mapping: guessMapping(analysis.headers, kind) } : analysis
      )
    );
    setPreview(null);
  };

  const validateMappings = (): string | null => {
    for (const analysis of analyses) {
      if (analysis.kind === 'unknown') return `${analysis.fileName}: choose whether this file contains completed trades or executions.`;
      const required = analysis.kind === 'executions' ? EXECUTION_FIELDS : TRADE_FIELDS;
      const missing = required.filter((field) => field.required && !analysis.mapping[field.key]);
      if (missing.length) {
        return `${analysis.fileName}: map ${missing.map((field) => field.label).join(', ')}.`;
      }
    }
    return null;
  };

  const buildPreview = async () => {
    if (!client) return;
    if (!options.accountId) {
      toast({ title: 'Select an account', description: 'Imported trades need an account.', tone: 'error' });
      return;
    }
    const validation = validateMappings();
    if (validation) {
      toast({ title: 'Mapping incomplete', description: validation, tone: 'error' });
      return;
    }
    setBusy('preview');
    try {
      const next = await client.importPreview(
        files,
        analyses.map((analysis) => ({ fileName: analysis.fileName, mapping: analysis.mapping, kind: analysis.kind })),
        options
      );
      setPreview(next);
      setResult(null);
    } catch (error) {
      toast({ title: 'Preview failed', description: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const commit = async () => {
    if (!client || !preview) return;
    setBusy('commit');
    try {
      const response = await client.importCommit(preview.trades, {
        filename: files.map((file) => file.name).join(', '),
        kind: preview.kind,
        accountId: options.accountId,
        rowsRead: preview.rowsRead,
        skipped: preview.skippedRows,
        issues: preview.issues,
      });
      setResult(response);
      setFiles([]);
      setAnalyses([]);
      setPreview(null);
      await loadHistory();
      await refresh();
      toast({
        title: `${response.imported} trades imported`,
        description: `${response.duplicates} duplicates skipped · ${response.skipped} invalid rows reported`,
        tone: 'success',
      });
    } catch (error) {
      toast({ title: 'Import failed', description: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const undo = async (batch: ImportBatch) => {
    if (!client) return;
    setBusy('undo');
    try {
      await client.undoImport(batch.id);
      await loadHistory();
      await refresh();
      setResult(null);
      toast({ title: 'Import undone', description: 'Only trades from that batch were removed.', tone: 'success' });
    } catch (error) {
      toast({ title: 'Could not undo import', description: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(null);
      setUndoing(null);
    }
  };

  const totalRows = files.reduce((sum, file) => {
    const analysis = analyses.find((entry) => entry.fileName === file.name);
    return sum + (analysis?.rowCount ?? 0);
  }, 0);

  return (
    <div className="page-enter">
      <PageHeader
        title="Import Center"
        subtitle="Bring in completed trades or raw executions. Duplicate-safe, reversible and fully local."
        actions={<Badge tone="outline">Schema: flexible column mapping</Badge>}
      />

      {result ? (
        <Panel className="mb-3 overflow-hidden border-[#1F3A2B]">
          <div className="flex flex-wrap items-center gap-4 px-5 py-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#11241B] text-[#72C784]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#F8FAFC]">Import complete</p>
              <p className="mt-0.5 text-[10.5px] text-[#A1A1AA]">
                {result.imported} trades added · {money(result.totals.netPnl)} net · {money(result.totals.fees)} fees ·{' '}
                {result.duplicates} duplicates skipped
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="ml-auto"
              onClick={async () => {
                const batch = history.find((entry) => entry.id === result.batchId);
                if (batch) setUndoing(batch);
              }}
            >
              <RotateCcw className="h-3 w-3" /> Undo import
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setResult(null)}>
              Dismiss
            </Button>
          </div>
        </Panel>
      ) : null}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <Panel>
            <PanelHeader title="1 · Select files" subtitle="One or many CSVs · kept local until you confirm" />
            <div className="p-3">
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragActive(false);
                  void handleBrowserFiles(event.dataTransfer.files);
                }}
                className={cn(
                  'flex min-h-[150px] flex-col items-center justify-center rounded-[10px] border border-dashed px-5 py-6 text-center transition-colors',
                  dragActive ? 'border-[#3b82f6] bg-[#0f2038]' : 'border-[#3A4354] bg-[#0E1118]/40'
                )}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-[#3A4354] bg-[#131722]">
                  <UploadCloud className="h-4 w-4 text-[#708aa8]" />
                </span>
                <p className="mt-2.5 text-[12px] font-medium text-[#c8d7e8]">Drop CSV exports here</p>
                <p className="mt-0.5 text-[10px] text-[#647992]">or select files from your computer</p>
                <Button variant="secondary" size="sm" className="mt-3" onClick={pickFiles} loading={busy === 'analyze'}>
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Browse files
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".csv,text/csv,.txt"
                  multiple
                  hidden
                  onChange={(event) => {
                    if (event.target.files) void handleBrowserFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
              </div>

              {files.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {files.map((file) => (
                    <div key={file.name} className="flex items-center gap-2 rounded-[7px] border border-[#1e2d44] bg-[#131722] px-3 py-2">
                      <FileSpreadsheet className="h-3.5 w-3.5 text-[#6f8aa8]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11.5px] text-[#c9d8e9]">{file.name}</p>
                        <p className="text-[9.5px] text-[#71717A]">
                          {analyses.find((analysis) => analysis.fileName === file.name)?.rowCount ?? 0} rows ·{' '}
                          {analyses.find((analysis) => analysis.fileName === file.name)?.formatLabel ?? 'Analyzing…'}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="rounded p-1 text-[#647992] transition-colors hover:bg-[#2A1416] hover:text-[#f87171]"
                        onClick={() => {
                          setFiles((current) => current.filter((entry) => entry.name !== file.name));
                          setAnalyses((current) => current.filter((entry) => entry.fileName !== file.name));
                          setPreview(null);
                        }}
                        aria-label={`Remove ${file.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <p className="px-1 text-[9.5px] text-[#71717A]">
                    {files.length} file{files.length === 1 ? '' : 's'} · {totalRows} data rows read
                  </p>
                </div>
              ) : null}
            </div>
          </Panel>

          {analyses.length > 0 ? (
            <Panel>
              <PanelHeader
                title="2 · Map columns"
                subtitle="Auto-detected header aliases. Review every mapping before importing."
              />
              <div className="space-y-4 p-4">
                {analyses.map((analysis) => {
                  const fields = analysis.kind === 'executions' ? EXECUTION_FIELDS : TRADE_FIELDS;
                  return (
                    <div key={analysis.fileName} className="rounded-[9px] border border-[#1e2d44] bg-[#131722] p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-medium text-[#F8FAFC]">{analysis.fileName}</p>
                          <p className="text-[9.5px] text-[#71717A]">
                            {analysis.formatLabel} · delimiter “{analysis.delimiter}” · {analysis.headers.length} columns
                          </p>
                        </div>
                        <div className="ml-auto flex items-center gap-2">
                          <span className="text-[9.5px] text-[#71717A]">File contains</span>
                          <Select
                            compact
                            className="w-[170px]"
                            value={analysis.kind}
                            onValueChange={(value) => updateKind(analysis.fileName, value as ImportKind)}
                            options={[
                              { value: 'trades', label: 'Completed trades' },
                              { value: 'executions', label: 'Executions / fills' },
                            ]}
                          />
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {fields.map((field) => (
                          <div key={field.key}>
                            <label className="mb-1 block text-[9px] font-medium uppercase tracking-[0.05em] text-[#71717A]">
                              {field.label}
                              {field.required ? <span className="ml-0.5 text-[#f87171]">*</span> : null}
                            </label>
                            <Select
                              compact
                              value={analysis.mapping[field.key] ?? ''}
                              onValueChange={(value) => updateMapping(analysis.fileName, field.key, value)}
                              options={[
                                { value: '', label: 'Not mapped' },
                                ...analysis.headers.map((header) => ({ value: header, label: header })),
                              ]}
                            />
                          </div>
                        ))}
                      </div>

                      <details className="mt-2">
                        <summary className="cursor-pointer text-[9.5px] text-[#71717A] hover:text-[#A1A1AA]">
                          Preview first rows
                        </summary>
                        <div className="scroll-thin mt-2 max-h-[140px] overflow-auto rounded-[6px] border border-[#242C3A]">
                          <table className="data-table">
                            <thead>
                              <tr>
                                {analysis.headers.slice(0, 8).map((header) => (
                                  <th key={header}>{header}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {analysis.sample.slice(0, 4).map((row, index) => (
                                <tr key={index}>
                                  {analysis.headers.slice(0, 8).map((header) => (
                                    <td key={header} className="max-w-[150px] truncate text-[10px] text-[#A1A1AA]">
                                      {row[header]}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    </div>
                  );
                })}
                <div className="rounded-[7px] border border-[#242C3A] bg-[#0E1118] px-3 py-2 text-[9.5px] leading-relaxed text-[#71717A]">
                  Header aliases cover common Quantower, NinjaTrader, Tradovate, Rithmic and generic futures exports.
                  These formats are parsed generically and are not individually certified — always validate the
                  preview totals against a known statement before relying on the history.
                </div>
              </div>
            </Panel>
          ) : null}

          {preview ? (
            <Panel>
              <PanelHeader
                title="3 · Review & import"
                subtitle="Nothing is written until you confirm"
                actions={<Badge tone={preview.trades.length ? 'blue' : 'amber'}>{preview.trades.length} new trades</Badge>}
              />
              <div className="grid grid-cols-2 gap-px bg-[#1B2029] sm:grid-cols-4">
                {[
                  ['New trades', String(preview.trades.length)],
                  ['Net P&L', money(preview.totals.netPnl)],
                  ['Fees', money(preview.totals.fees)],
                  ['Duplicates', String(preview.duplicates.length)],
                ].map(([label, value]) => (
                  <div key={label} className="bg-[#131722] px-3.5 py-3">
                    <p className="text-[9px] uppercase tracking-[0.06em] text-[#71717A]">{label}</p>
                    <p className={cn('num mt-1 text-[15px]', label === 'Net P&L' ? (preview.totals.netPnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]') : 'text-[#F8FAFC]')}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#A1A1AA]">
                  <span>{preview.rowsRead} rows read</span>
                  <span className="h-3 w-px bg-[#242C3A]" />
                  <span>{preview.skippedRows} invalid rows skipped (never silently dropped)</span>
                  <span className="h-3 w-px bg-[#242C3A]" />
                  <span>{preview.issues.length} reported issues</span>
                </div>

                {preview.duplicates.length > 0 ? (
                  <div className="rounded-[7px] border border-[#3d2f16] bg-[#231b0d] px-3 py-2 text-[10px] text-[#d6b878]">
                    <AlertTriangle className="mr-1 inline h-3 w-3" />
                    {preview.duplicates.length} rows match trades already in the journal or repeat within this file.
                    They will not be added, preventing overlapping imports from inflating P&L.
                  </div>
                ) : null}

                {preview.openPositions.length > 0 ? (
                  <div className="rounded-[8px] border border-[#242C3A] bg-[#0E1118] px-3 py-2.5">
                    <p className="text-[10px] font-medium text-[#F8FAFC]">Open positions detected</p>
                    <p className="mt-0.5 text-[9.5px] text-[#71717A]">
                      These legs have no closing execution and are not imported as completed trades.
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {preview.openPositions.map((position, index) => (
                        <Badge key={`${position.symbol}-${index}`} tone="outline">
                          <span className="font-mono">{position.symbol}</span> {position.direction} {position.quantity} @ {position.avgPrice}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}

                {preview.issues.length > 0 ? (
                  <div className="scroll-thin max-h-[170px] overflow-auto rounded-[8px] border border-[#3a2328] bg-[#1b1013]">
                    {preview.issues.slice(0, 25).map((issue, index) => (
                      <div key={index} className="flex items-start gap-2 border-b border-[#3a2328] px-3 py-1.5 last:border-b-0">
                        <AlertTriangle className={cn('mt-0.5 h-3 w-3 shrink-0', issue.severity === 'error' ? 'text-[#f87171]' : 'text-[#FBBF24]')} />
                        <p className="text-[9.5px] leading-relaxed text-[#d1b6b6]">
                          <span className="text-[#f0c8c8]">{issue.file}</span> row {issue.row}: {issue.message}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}

                {preview.trades.length > 0 ? (
                  <div className="scroll-thin max-h-[280px] overflow-auto rounded-[8px] border border-[#242C3A]">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Exit</th>
                          <th>Instrument</th>
                          <th>Side</th>
                          <th className="text-right">Qty</th>
                          <th className="text-right">Entry</th>
                          <th className="text-right">Exit</th>
                          <th className="text-right">Fees</th>
                          <th className="text-right">Net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.trades.slice(0, 50).map((trade, index) => {
                          const instrument = instruments.find((entry) => entry.symbol === trade.symbol);
                          const computed = instrument ? computeTradeMetrics(trade, instrument) : null;
                          return (
                            <tr key={index}>
                              <td className="num text-[10px] text-[#A1A1AA]">
                                {formatDate(trade.exitTime, settings.timezone, 'MMM d · h:mm a')}
                              </td>
                              <td className="font-mono text-[10.5px] text-[#F8FAFC]">{trade.symbol}</td>
                              <td className="capitalize text-[10px] text-[#A1A1AA]">{trade.direction}</td>
                              <td className="num text-right">{trade.quantity}</td>
                              <td className="num text-right text-[#A1A1AA]">{trade.entryPrice}</td>
                              <td className="num text-right text-[#A1A1AA]">{trade.exitPrice}</td>
                              <td className="num text-right text-[#A1A1AA]">{money(trade.fees ?? 0)}</td>
                              <td className={cn('num text-right', (computed?.netPnl ?? 0) >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                                {signedMoney(computed?.netPnl ?? 0)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                <div className="flex items-center justify-between gap-2 border-t border-line-soft pt-3">
                  <p className="text-[9.5px] text-[#71717A]">
                    Imports are saved as one reversible batch. Original rows are never modified.
                  </p>
                  <Button
                    variant="primary"
                    onClick={commit}
                    loading={busy === 'commit'}
                    disabled={preview.trades.length === 0}
                  >
                    Import {preview.trades.length} trade{preview.trades.length === 1 ? '' : 's'}
                  </Button>
                </div>
              </div>
            </Panel>
          ) : null}
        </div>

        <div className="space-y-3 lg:col-span-5">
          <Panel>
            <PanelHeader title="Import settings" subtitle="Account, costs and timezone" />
            <div className="space-y-3 px-4 py-4">
              <div>
                <label className="field-label">Account</label>
                <Select
                  value={options.accountId}
                  onValueChange={(value) => setOptions({ ...options, accountId: value })}
                  options={accounts.map((account) => ({ value: account.id, label: `${account.firm ? `${account.firm} · ` : ''}${account.name}` }))}
                  placeholder="Select an account"
                />
              </div>
              <div>
                <label className="field-label">Commission handling</label>
                <Select
                  value={options.commissionMode}
                  onValueChange={(value) => setOptions({ ...options, commissionMode: value as ImportOptions['commissionMode'] })}
                  options={[
                    { value: 'from-file', label: 'Use the fees column' },
                    { value: 'default', label: `Apply default fees (${money(settings.defaultFees)} / contract)` },
                    { value: 'none', label: 'No fees (gross only)' },
                  ]}
                />
              </div>
              <div>
                <label className="field-label">Strategy for imported trades</label>
                <Select
                  value={options.strategyId ?? ''}
                  onValueChange={(value) => setOptions({ ...options, strategyId: value || null })}
                  options={[{ value: '', label: 'Leave unassigned' }, ...strategies.map((strategy) => ({ value: strategy.id, label: strategy.name }))]}
                />
              </div>
              <div>
                <label className="field-label">Session tag</label>
                <Select
                  value={options.session ?? ''}
                  onValueChange={(value) => setOptions({ ...options, session: value || null })}
                  options={[{ value: '', label: 'None' }, ...SESSIONS.map((session) => ({ value: session, label: session }))]}
                />
              </div>
              <div>
                <label className="field-label">Timezone for naive timestamps</label>
                <div className="flex h-9 items-center justify-between rounded-[8px] border border-[#242C3A] bg-[#0E1118] px-3">
                  <span className="text-[11.5px] text-[#F8FAFC]">{settings.timezone}</span>
                  <Badge tone="outline">Display setting</Badge>
                </div>
                <p className="mt-1 text-[9.5px] leading-relaxed text-[#71717A]">
                  Timestamps with an explicit offset are preserved. Naive timestamps are interpreted in this zone.
                </p>
              </div>
              <Button variant="primary" className="w-full" onClick={buildPreview} loading={busy === 'preview'} disabled={files.length === 0}>
                <Layers className="h-3.5 w-3.5" />
                Build preview
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Import history" subtitle="Every batch is reversible" />
            {history.length === 0 ? (
              <EmptyState
                icon={<ClipboardList className="h-4 w-4" />}
                title="No imports yet"
                description="Your first import will appear here with a batch-level undo action."
              />
            ) : (
              <div className="scroll-thin max-h-[360px] overflow-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Imported</th>
                      <th>File</th>
                      <th className="text-right">Trades</th>
                      <th className="text-right">Skipped</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((batch) => (
                      <tr key={batch.id}>
                        <td className="num text-[9.5px] text-[#A1A1AA]">{formatDate(batch.importedAt, settings.timezone, 'MMM d, h:mm a')}</td>
                        <td className="max-w-[150px] truncate text-[10px] text-[#D4D4D8]">{batch.filename}</td>
                        <td className="num text-right text-[10px]">{batch.tradeCount}</td>
                        <td className="num text-right text-[10px] text-[#A1A1AA]">{batch.skippedCount}</td>
                        <td className="text-right">
                          {batch.status === 'undone' ? (
                            <Badge tone="outline">Undone</Badge>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Undo import"
                              disabled={busy === 'undo' || trades.length === 0}
                              onClick={() => setUndoing(batch)}
                            >
                              <RotateCcw className="h-3 w-3" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(undoing)}
        onOpenChange={(next) => (!next ? setUndoing(null) : undefined)}
        title="Undo this import?"
        description={
          undoing
            ? `Remove the ${undoing.tradeCount} trades created by “${undoing.filename}” and their screenshots. Trades from other imports and manual entries are untouched.`
            : ''
        }
        confirmLabel="Undo import"
        onConfirm={async () => {
          if (!undoing) return;
          await undo(undoing);
        }}
      />
    </div>
  );
}
