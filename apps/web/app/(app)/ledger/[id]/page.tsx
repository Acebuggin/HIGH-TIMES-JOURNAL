import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import { Badge, Button, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { TradeForm } from '@/components/terminal/trade-form';
import { AttachmentPanel } from '@/components/terminal/attachment-panel';
import { ConfirmSubmitButton } from '@/components/ui/confirm-submit';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { getTrade } from '@/lib/services/trades';
import { listAccounts } from '@/lib/services/accounts';
import { listInstruments } from '@/lib/services/instruments';
import { listStrategies } from '@/lib/services/strategies';
import { toImage } from '@/lib/services/images';
import { deleteTradeAction, duplicateTradeAction } from '@/app/(app)/actions';
import { money, num, formatDateTime, pnlClass } from '@/lib/utils';
import { pointValueOf, reconcilePnl, formatDuration, durationMs } from '@htt/engine';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return { title: `Trade ${(await params).id.slice(0, 8)}` };
}

export default async function TradeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; created?: string; updated?: string; error?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;

  const found = await getTrade(user.id, id);
  if (!found) notFound();

  const [accounts, instruments, strategies, entitlement] = await Promise.all([
    listAccounts(user.id),
    listInstruments(user.id),
    listStrategies(user.id),
    getEntitlement(user),
  ]);

  const trade = found.trade;
  const instrument = instruments.find((item) => item.symbol === trade.symbol);
  const strategy = strategies.find((item) => item.id === trade.strategyId);
  const account = accounts.find((item) => item.id === trade.accountId);
  const images = found.images.map(toImage);
  const reconciliation = reconcilePnl(trade.netPnl, trade.brokerPnl);
  const editing = query.edit === '1';
  const readOnly = !entitlement.active;
  const currency = account?.currency ?? user.currency;
  const adjustments = [
    ['Financing', trade.financing ?? 0],
    ['Swap', trade.swap ?? 0],
    ['Funding', trade.funding ?? 0],
  ] as const;

  return (
    <div>
      <PageHeader
        title={`${trade.symbol} ${trade.direction === 'long' ? 'Long' : 'Short'}`}
        description={`${account?.name ?? 'Account'} · ${formatDateTime(trade.entryTime, user.timezone)} → ${formatDateTime(
          trade.exitTime,
          user.timezone
        )} · held ${formatDuration(durationMs(trade))}`}
        actions={
          <>
            <Link
              href="/ledger"
              className="inline-flex h-8 items-center rounded-md border border-[color:var(--color-line)] px-2.5 text-[11.5px] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
            >
              Back to ledger
            </Link>
            {editing ? (
              <Link
                href={`/ledger/${trade.id}`}
                className="inline-flex h-8 items-center rounded-md bg-[color:var(--color-blue-500)] px-3 text-[11.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                View trade
              </Link>
            ) : (
              <Link
                href={`/ledger/${trade.id}?edit=1`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[color:var(--color-blue-500)] px-3 text-[11.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                <Pencil size={12} /> Edit trade
              </Link>
            )}
          </>
        }
      />

      {query.created ? (
        <div className="mb-3">
          <Notice tone="success">Trade created.</Notice>
        </div>
      ) : null}
      {query.updated ? (
        <div className="mb-3">
          <Notice tone="success">Trade updated and recalculated.</Notice>
        </div>
      ) : null}
      {query.error ? (
        <div className="mb-3">
          <Notice tone="danger">{query.error}</Notice>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <section className="surface overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">Net P&amp;L</p>
                <p
                  className={`mt-1 text-[30px] font-semibold leading-none tracking-tight tnum ${pnlClass(
                    trade.pnlOverride ?? trade.netPnl
                  )}`}
                >
                  {money(trade.pnlOverride ?? trade.netPnl, currency, true)}
                </p>
                <p className="mt-2 text-[11.5px] text-[color:var(--color-muted)]">
                  Gross {money(trade.grossPnl, currency, true)} · fees {money(trade.fees, currency)}
                  {adjustments.some(([, value]) => value !== 0) ? (
                    <>
                      {' '}
                      ·{' '}
                      {adjustments
                        .filter(([, value]) => value !== 0)
                        .map(([label, value]) => `${label.toLowerCase()} ${money(value, currency, true)}`)
                        .join(' · ')}
                    </>
                  ) : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={trade.direction === 'long' ? 'gain' : 'loss'}>{trade.direction}</Badge>
                <Badge>{trade.assetClass}</Badge>
                {trade.grade ? <Badge tone="info">{trade.grade}</Badge> : null}
                {trade.reviewed ? <Badge tone="gain">Reviewed</Badge> : <Badge tone="warn">Unreviewed</Badge>}
              </div>
            </div>

            <p className="border-t border-[color:var(--color-line-soft)] px-4 py-2 text-[10.5px] text-[color:var(--color-muted-dim)] sm:px-5">
              Fees are always charges. Financing, swap and funding are signed: a positive value is a charge and a
              negative value is a credit that increases net P&amp;L.
            </p>

            <dl className="grid grid-cols-2 border-t border-[color:var(--color-line-soft)] sm:grid-cols-3 lg:grid-cols-4">
              {[
                ['Quantity', num(trade.quantity, 4)],
                ['Entry', num(trade.entryPrice, 6)],
                ['Exit', num(trade.exitPrice, 6)],
                ['Points', num(trade.points, 4)],
                ['Ticks', num(trade.ticks, 2)],
                ['Risk', trade.riskAmount != null ? money(trade.riskAmount, currency) : 'No stop'],
                ['R multiple', trade.rMultiple != null ? `${trade.rMultiple}R` : '—'],
                ['FX rate', num(trade.fxRate, 4)],
                ['Strategy', strategy?.name ?? 'Unassigned'],
                ['Session', trade.session ?? 'Unassigned'],
                ['Emotion', trade.emotion ?? 'Unrecorded'],
                ['Setup quality', trade.setupQuality ? `${trade.setupQuality}/5` : '—'],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="border-b border-r border-[color:var(--color-line-soft)] px-4 py-2.5 last:border-r-0"
                >
                  <dt className="text-[9.5px] uppercase tracking-[0.09em] text-[color:var(--color-muted-dim)]">{label}</dt>
                  <dd className="mt-0.5 truncate font-mono text-[12px] text-[color:var(--color-ink)]">{value}</dd>
                </div>
              ))}
            </dl>

            {reconciliation && !reconciliation.matches ? (
              <div className="p-4 sm:p-5">
                <Notice tone="warn" title="Broker figure differs from the calculation">
                  Imported {money(reconciliation.broker, currency)}, calculated {money(reconciliation.calculated, currency)}{' '}
                  — difference {money(reconciliation.difference, currency, true)}. Neither value has been overwritten.
                </Notice>
              </div>
            ) : null}
          </section>

          {editing ? (
            <section className="surface overflow-hidden">
              <div className="border-b border-[color:var(--color-line-soft)] px-4 py-3">
                <h2 className="text-[13px] font-semibold text-[color:var(--color-ink)]">Edit trade</h2>
                <p className="mt-0.5 text-[11px] text-[color:var(--color-muted)]">
                  Saving recalculates the stored metrics from the instrument specification.
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <TradeForm
                  accounts={accounts}
                  instruments={instruments}
                  strategies={strategies}
                  timezone={user.timezone}
                  currency={user.currency}
                  trade={trade}
                  readOnly={readOnly}
                />
              </div>
            </section>
          ) : (
            <>
              <Panel title="Screenshots" description="Charts attached to this trade. Served through signed links.">
                <AttachmentPanel tradeId={trade.id} images={images} readOnly={readOnly} />
              </Panel>

              <Panel title="Journal" description="Notes, mistakes and lessons recorded with the trade.">
                <div className="divide-y divide-[color:var(--color-line-soft)] text-[12.5px]">
                  <div className="py-3 first:pt-0">
                    <p className="text-[9.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">Notes</p>
                    <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-[color:var(--color-muted)]">
                      {trade.notes || 'No notes recorded.'}
                    </p>
                  </div>
                  <div className="py-3">
                    <p className="text-[9.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">Lessons</p>
                    <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-[color:var(--color-muted)]">
                      {trade.lessons || 'No lessons recorded.'}
                    </p>
                  </div>
                  {trade.mistakes.length > 0 ? (
                    <div className="py-3">
                      <p className="text-[9.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                        Mistakes
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {trade.mistakes.map((mistake) => (
                          <Badge key={mistake} tone="loss">
                            {mistake}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {trade.tags.length > 0 ? (
                    <div className="py-3 last:pb-0">
                      <p className="text-[9.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">Tags</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {trade.tags.map((tag) => (
                          <Badge key={tag}>{tag}</Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </Panel>
            </>
          )}
        </div>

        <div className="space-y-4">
          <Panel title="Calculation basis" description="Stored with the trade so the number can be reconstructed.">
            {instrument ? (
              <dl className="divide-y divide-[color:var(--color-line-soft)] text-[11.5px]">
                {[
                  ['Instrument', `${instrument.symbol} · ${instrument.name}`],
                  ['Asset class', instrument.assetClass],
                  ['Tick size', String(instrument.tickSize)],
                  ['Tick value', money(instrument.tickValue, instrument.currency)],
                  ['Point value', money(pointValueOf(instrument), instrument.currency)],
                  ['Contract multiplier', instrument.contractMultiplier ? String(instrument.contractMultiplier) : '—'],
                  ['Pip size', instrument.pipSize ? String(instrument.pipSize) : '—'],
                  ['Calculator', trade.calculatorVersion],
                  ['Source', trade.source],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <dt className="text-[color:var(--color-muted)]">{label}</dt>
                    <dd className="text-right font-mono text-[color:var(--color-ink)]">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-[12px] text-[color:var(--color-muted)]">
                The instrument specification is no longer in the catalogue. The stored P&amp;L remains valid.
              </p>
            )}
          </Panel>

          <Panel title="Manage" description="Actions apply only to this trade.">
            <div className="space-y-2">
              <form action={duplicateTradeAction}>
                <input type="hidden" name="id" value={trade.id} />
                <Button type="submit" variant="secondary" size="sm" className="w-full" disabled={readOnly}>
                  <Copy size={13} /> Duplicate trade
                </Button>
              </form>
              <form action={deleteTradeAction}>
                <input type="hidden" name="id" value={trade.id} />
                <ConfirmSubmitButton
                  className="w-full"
                  disabled={readOnly}
                  confirmText="Delete trade permanently"
                  confirmLabel="Confirm delete trade"
                  description="This removes the trade and its screenshots. It cannot be undone."
                >
                  <Trash2 size={13} /> Delete trade
                </ConfirmSubmitButton>
              </form>
            </div>
          </Panel>

          <Panel title="Meta">
            <dl className="divide-y divide-[color:var(--color-line-soft)] text-[11.5px]">
              <div className="flex justify-between gap-3 py-2 first:pt-0">
                <dt className="text-[color:var(--color-muted)]">Created</dt>
                <dd className="font-mono text-[color:var(--color-ink)]">{formatDateTime(trade.createdAt, user.timezone)}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-[color:var(--color-muted)]">Updated</dt>
                <dd className="font-mono text-[color:var(--color-ink)]">{formatDateTime(trade.updatedAt, user.timezone)}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2 last:pb-0">
                <dt className="shrink-0 text-[color:var(--color-muted)]">Dedupe key</dt>
                <dd className="max-w-[150px] truncate font-mono text-[10px] text-[color:var(--color-muted)]">
                  {trade.dedupeKey}
                </dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
