import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, FileSpreadsheet, ListChecks, ScanSearch, ShieldCheck } from 'lucide-react';
import { Card, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Guided migration' };

const STEPS = [
  {
    title: 'Export the trade history',
    body: 'In your current platform, open the trade history, performance or reports area and export the round-trip trades or executions as CSV. Keep the original file unchanged.',
  },
  {
    title: 'Drop it into the Import Center',
    body: 'The importer reads the header row to decide whether the file is round-trip trades or individual fills. Nothing is written to the journal at this point.',
  },
  {
    title: 'Check the mapping and preview',
    body: 'Every detected column is shown and can be corrected. Then read the reconstructed preview: symbols, quantities, prices, fees and duplicates are all visible before you commit.',
  },
  {
    title: 'Commit, or reverse the batch',
    body: 'Committing creates trades tagged with the import batch. If anything looks wrong, reversing that batch removes only the trades it created — manual entries are untouched.',
  },
];

const PLATFORMS = [
  { name: 'NinjaTrader', area: 'Control Center → Trade Performance, then export the grid or report', kind: 'Round trips or executions' },
  { name: 'Tradovate', area: 'Reports or Trade History, then export the selected rows', kind: 'Executions' },
  { name: 'Quantower', area: 'Trade History panel, using its export action', kind: 'Executions or round trips' },
  { name: 'Rithmic / R|Trader', area: 'Trade History or account reports, exported to CSV', kind: 'Executions or round trips' },
  { name: 'Other platforms', area: 'Any CSV export with a header row', kind: 'Either, mapped manually' },
];

export default async function ImportGuidePage() {
  await requireUser();

  return (
    <div>
      <PageHeader
        title="Guided migration"
        description="Move a trading history from a desktop platform without retyping a single trade."
      />

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <Panel title="Four steps, no guessing" description="Each step is reversible until you commit.">
            <ol className="space-y-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[color:var(--color-blue-500)]/40 bg-[color:var(--color-blue-500)]/10 font-mono text-[10.5px] text-[color:var(--color-blue-300)]">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-[12.5px] font-medium text-[color:var(--color-ink)]">{step.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/import"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--color-line)] px-3 py-2 text-[12px] text-[color:var(--color-ink)] hover:bg-[color:var(--color-line-soft)]"
              >
                Start an import <ArrowRight size={13} />
              </Link>
              <Link
                href="/import/legacy"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--color-blue-500)]/30 bg-[color:var(--color-blue-500)]/[0.06] px-3 py-2 text-[12px] text-[color:var(--color-ink)] hover:bg-[color:var(--color-blue-500)]/[0.12]"
              >
                Migrating the old desktop journal <ArrowRight size={13} />
              </Link>
            </div>
          </Panel>

          <Panel title="Where platforms usually keep the export" description="Menu names vary by version; these are the usual areas.">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[11.5px]">
                <thead className="border-b border-[color:var(--color-line-soft)] text-[9px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Platform</th>
                    <th className="py-2 pr-3 font-medium">Usual export location</th>
                    <th className="py-2 font-medium">Typical file</th>
                  </tr>
                </thead>
                <tbody>
                  {PLATFORMS.map((platform) => (
                    <tr key={platform.name} className="border-b border-white/[0.04] last:border-0">
                      <td className="py-2 pr-3 text-[color:var(--color-ink)]">{platform.name}</td>
                      <td className="py-2 pr-3 text-[color:var(--color-muted)]">{platform.area}</td>
                      <td className="py-2 text-[color:var(--color-muted)]">{platform.kind}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
              Presets are labels applied after the header row is inspected. They are not a claim that a particular
              broker export was verified against live data — the preview is what proves the mapping.
            </p>
          </Panel>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <FileSpreadsheet size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13px] font-semibold text-[color:var(--color-ink)]">What to export</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              A CSV with a header row. Completed trades (one row per round trip) are the simplest. Individual fills
              work too: the importer matches them FIFO into round trips and leaves unmatched fills as open positions
              instead of inventing a trade.
            </p>
          </Card>
          <Card className="p-5">
            <ScanSearch size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13px] font-semibold text-[color:var(--color-ink)]">When columns are not recognised</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Correct the field next to each detected column and re-run the preview. Once the mapping is right, save
              it by name so the next export from the same platform applies it in one selection.
            </p>
          </Card>
          <Card className="p-5">
            <ListChecks size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13px] font-semibold text-[color:var(--color-ink)]">Duplicates</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Every trade carries a deterministic key. Re-importing an overlapping file reports the duplicates
              rather than creating a second copy.
            </p>
          </Card>
          <Card className="p-5">
            <ShieldCheck size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13px] font-semibold text-[color:var(--color-ink)]">Before you delete the old journal</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Export your data from Settings as JSON and keep it until the imported history is verified. Reversing a
              batch is available at any time.
            </p>
          </Card>
          <Notice tone="info" title="No upload happens until you press Import">
            Files are parsed in the request that builds the preview. The commit is a separate, explicit action.
          </Notice>
        </div>
      </div>
    </div>
  );
}
