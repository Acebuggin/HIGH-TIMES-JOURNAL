import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, FileCheck2, Lock, RotateCcw } from 'lucide-react';
import { Card, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { LegacyMigration } from '@/components/terminal/legacy-migration';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Desktop journal migration' };

export default async function LegacyMigrationPage({
  searchParams,
}: {
  searchParams: Promise<{ reversed?: string; error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [accounts, entitlement] = await Promise.all([listAccounts(user.id), getEntitlement(user)]);

  return (
    <div>
      <PageHeader
        title="Desktop journal migration"
        description="Move the trades exported by the old local journal — with a preview, duplicate detection and rollback."
      />

      {params.reversed ? (
        <div className="mb-4">
          <Notice tone="success" title="Migration rolled back">
            {params.reversed} trade{params.reversed === '1' ? '' : 's'} removed from the reversed batch. Manual
            trades and other imports were left untouched.
          </Notice>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-4">
          <Notice tone="danger">
            {params.error === 'readonly'
              ? 'An active membership is required to roll back a migration.'
              : 'That migration batch could not be reversed. Open Import Center history to check its status.'}
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card className="self-start p-5">
          <h2 className="mb-1 text-[13px] font-semibold text-[color:var(--color-ink)]">Migrate a desktop export</h2>
          <p className="mb-4 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
            The file is inspected in this browser first. Nothing is sent to the server until you choose to preview
            it, and no trade is written until you press Import.
          </p>
          <LegacyMigration
            accounts={accounts.map((account) => ({ id: account.id, name: account.name, currency: account.currency }))}
            readOnly={!entitlement.active}
          />
        </Card>

        <div className="space-y-4">
          <Panel title="What the old export contains" description="One row per closed round trip.">
            <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              <li>· Account, instrument, direction, contracts, entry and exit prices.</li>
              <li>· Entry and exit timestamps, fees and the broker&apos;s net P&amp;L.</li>
              <li>· Strategy name, session, grade, emotion and setup quality.</li>
              <li>· Mistakes, tags, lessons, notes and the reviewed flag.</li>
            </ul>
            <p className="mt-3 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
              The old application wrote these columns from Settings → Export Trades CSV. Other columns are ignored
              rather than guessed.
            </p>
          </Panel>

          <Panel title="Safety rules" description="No silent upload, no silent write.">
            <ul className="space-y-2 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              <li className="flex gap-2">
                <Lock size={13} className="mt-0.5 shrink-0 text-[color:var(--color-blue-400)]" />
                Selecting a file only reads it locally. The upload starts when you tick the consent box and press
                Preview.
              </li>
              <li className="flex gap-2">
                <FileCheck2 size={13} className="mt-0.5 shrink-0 text-[color:var(--color-blue-400)]" />
                The preview validates instruments, timestamps, prices, accounts and duplicates before anything is
                written.
              </li>
              <li className="flex gap-2">
                <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-300" />
                Unknown instruments and malformed rows are reported and skipped, never given invented values.
              </li>
              <li className="flex gap-2">
                <RotateCcw size={13} className="mt-0.5 shrink-0 text-[color:var(--color-blue-400)]" />
                The committed batch can be reversed here or later in Import Center. Reversal removes only that
                batch&apos;s trades.
              </li>
            </ul>
          </Panel>

          <Panel title="Before you delete the old journal" description="Keep the export until you have verified the result.">
            <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              <li>· Map each legacy account to a journal account in the preview.</li>
              <li>· Check the duplicate count — re-running a migration is safe.</li>
              <li>· Open a few imported trades in the ledger before removing the old app.</li>
            </ul>
            <Link
              href="/import"
              className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
            >
              <CheckCircle2 size={12} /> Open Import Center history
            </Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}
