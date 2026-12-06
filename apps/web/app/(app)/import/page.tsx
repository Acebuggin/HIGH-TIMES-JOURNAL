import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { ImportWizard } from '@/components/terminal/import-wizard';
import { CustomCsvMapper } from '@/components/terminal/custom-csv-mapper';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';
import { listImportBatches, listMappingTemplates } from '@/lib/services/imports';
import { reverseImportAction } from '@/app/(app)/actions';
import { formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Import Center' };

export default async function ImportPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; reversed?: string; error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [accounts, batches, entitlement, templates] = await Promise.all([
    listAccounts(user.id),
    listImportBatches(user.id),
    getEntitlement(user),
    listMappingTemplates(user.id),
  ]);

  return (
    <div>
      <PageHeader
        title="Import Center"
        description="Drop a broker export. Nothing is written until you confirm the reconstructed preview."
      />

      {params.reversed ? (
        <div className="mb-4">
          <Notice tone="info">
            {params.reversed} trade(s) removed from the reversed batch. Manual trades were untouched.
          </Notice>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-4">
          <Notice tone="danger">That batch could not be reversed.</Notice>
        </div>
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[color:var(--color-line-soft)] pb-3">
              <div>
                <h2 className="text-[14px] font-semibold text-[color:var(--color-ink)]">New import</h2>
                <p className="mt-0.5 text-[11.5px] text-[color:var(--color-muted)]">
                  Completed trades or execution-level fills.
                </p>
              </div>
              <Badge tone="info">Preview first</Badge>
            </div>
            <ImportWizard
              accountId={params.account ?? ''}
              accounts={accounts.map((account) => ({
                id: account.id,
                name: account.name,
                currency: account.currency,
              }))}
              readOnly={!entitlement.active}
              templates={templates.map((template) => ({
                id: template.id,
                name: template.name,
                kind: template.kind,
                mapping: template.mapping,
              }))}
            />
          </Card>

          <CustomCsvMapper />

          <Panel
            title="Import history"
            description="Newest first. Reversing removes only the trades created by that batch."
          >
            {batches.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-[color:var(--color-muted-dim)]">No imports yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-[11.5px]">
                  <thead className="border-b border-[color:var(--color-line)] text-[10px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">File</th>
                      <th className="py-2 pr-3 font-medium">Format</th>
                      <th className="py-2 pr-3 text-right font-medium">Rows</th>
                      <th className="py-2 pr-3 text-right font-medium">Trades</th>
                      <th className="py-2 pr-3 text-right font-medium">Skipped</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 font-medium">Imported</th>
                      <th className="py-2 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((batch) => (
                      <tr
                        key={batch.id}
                        className="border-b border-[color:var(--color-line-soft)] last:border-0"
                      >
                        <td className="max-w-[200px] truncate py-2 pr-3 text-[color:var(--color-ink)]">{batch.filename}</td>
                        <td className="py-2 pr-3 text-[color:var(--color-muted)]">{batch.format}</td>
                        <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                          {batch.rowCount}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                          {batch.tradeCount}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                          {batch.skippedCount}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge
                            tone={
                              batch.status === 'committed'
                                ? 'gain'
                                : batch.status === 'reversed'
                                  ? 'warn'
                                  : 'neutral'
                            }
                          >
                            {batch.status}
                          </Badge>
                        </td>
                        <td className="py-2 pr-3 text-[10.5px] text-[color:var(--color-muted)]">
                          {formatDateTime(batch.createdAt, user.timezone)}
                        </td>
                        <td className="py-2 text-right">
                          {batch.status === 'committed' ? (
                            <form action={reverseImportAction}>
                              <input type="hidden" name="batchId" value={batch.id} />
                              <Button
                                type="submit"
                                variant="ghost"
                                size="sm"
                                className="text-[color:var(--color-loss)]"
                              >
                                Reverse
                              </Button>
                            </form>
                          ) : (
                            <span className="text-[10px] text-[color:var(--color-muted-dim)]">—</span>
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

        <div className="space-y-4">
          <Panel title="Supported formats" description="Detection is header-based, not filename-based.">
            <div className="mb-3 rounded border border-[color:var(--color-blue-500)]/25 bg-[color:var(--color-blue-500)]/[0.05] p-2.5">
              <p className="text-[11px] text-[color:var(--color-ink)]">Coming from the old desktop journal?</p>
              <Link
                href="/import/legacy"
                className="mt-0.5 inline-block text-[11.5px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
              >
                Open the guided desktop migration →
              </Link>
            </div>
            <Link
              href="/import/guide"
              className="mb-3 inline-block text-[11.5px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
            >
              New to broker imports? Open the import guide →
            </Link>
            <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              <li>· Completed trades: one row per round trip with entry and exit prices.</li>
              <li>· Executions: one row per fill, matched FIFO into round trips.</li>
              <li>· Common column names for NinjaTrader, Tradovate, Quantower, Rithmic and generic exports.</li>
              <li>· Any platform that exports CSV can be mapped manually.</li>
            </ul>
            <p className="mt-3 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
              Format presets are labels applied after header inspection. A preset is not a claim that a specific
              broker’s export was verified against live data.
            </p>
          </Panel>

          <Panel title="Rules the importer follows" description="No guessing, no silent edits.">
            <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              <li>· Unknown instruments are reported and skipped, never given a made-up multiplier.</li>
              <li>· Unmatched executions stay open positions and are not turned into trades.</li>
              <li>· Duplicate keys are detected against the database before writing.</li>
              <li>· Every batch records its original preview and can be reversed.</li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
