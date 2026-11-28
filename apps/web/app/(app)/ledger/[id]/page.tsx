import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Copy, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { TradeForm } from '@/components/terminal/trade-form';
import { AttachmentPanel } from '@/components/terminal/attachment-panel';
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

  return (
    <div>
      <PageHeader
        title={`${trade.symbol} ${trade.direction === 'long' ? 'Long' : 'Short'}`}
        description={`${account?.name ?? 'Account'} · ${formatDateTime(trade.entryTime, user.timezone)} → ${formatDateTime(trade.exitTime, user.timezone)} · held ${formatDuration(durationMs(trade))}`}
        actions={
          <>
            <Link href="/ledger" className="inline-flex h-8 items-center rounded-lg border border-[color:var(--color-line)] px-3 text-[11.5px] text-[color:var(--color-muted)] hover:text-white">
              Back to ledger
            </Link>
            <Link href={`/ledger/${trade.id}?edit=1`} className="inline-flex h-8 items-center rounded-lg bg-[color:var(--color-blue-500)] px-3 text-[11.5px] font-medium text-white hover:bg-[color:var(--color-blue-400)]">
              Edit trade
            </Link>
          </>
        }
      />

      {query.created ? <div className="mb-4"><Notice tone="success">Trade created.</Notice></div> : null}
      {query.updated ? <div className="mb-4"><Notice tone="success">Trade updated and recalculated.</Notice></div> : null}
      {query.error ? <div className="mb-4"><Notice tone="danger">{query.error}</Notice></div> : null}

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">Net P&amp;L</p>
                <p className={`mt-1 text-3xl font-semibold tracking-tight tnum ${pnlClass(trade.pnlOverride ?? trade.netPnl)}`}>
                  {money(trade.pnlOverride ?? trade.netPnl, account?.currency ?? user.currency, true)}
                </p>
                <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
                  Gross {money(trade.grossPnl, account?.currency ?? user.currency, true)} · fees{' '}
                  {money(trade.fees, account?.currency ?? user.currency)}
                  {trade.financing || trade.swap || trade.funding ? (
                    <>
                      {' '}
                      · financing {money(trade.financing ?? 0, account?.currency ?? user.currency)} · swap{' '}
                      {money(trade.swap ?? 0, account?.currency ?? user.currency)} · funding{' '}
                      {money(trade.funding ?? 0, account?.currency ?? user.currency)}
                    </>
                  ) : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={trade.direction === 'long' ? 'gain' : 'loss'}>{trade.direction}</Badge>
                <Badge>{trade.assetClass}</Badge>
                {trade.grade ? <Badge tone="info">{trade.grade}</Badge> : null}
                {trade.reviewed ? <Badge tone="gain">Reviewed</Badge> : <Badge tone="warn">Unreviewed</Badge>}
              </div>
            </div>

            {reconciliation && !reconciliation.matches ? (
              <div className="mt-4">
                <Notice tone="warn" title="Broker figure differs from the calculation">
                  Imported {money(reconciliation.broker, account?.currency ?? user.currency)}, calculated{' '}
                  {money(reconciliation.calculated, account?.currency ?? user.currency)} — difference{' '}
                  {money(reconciliation.difference, account?.currency ?? user.currency, true)}. Neither value has
                  been overwritten.
                </Notice>
              </div>
            ) : null}

            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-[12px] sm:grid-cols-3">
              {[
                ['Quantity', num(trade.quantity, 4)],
                ['Entry', num(trade.entryPrice, 6)],
                ['Exit', num(trade.exitPrice, 6)],
                ['Points', num(trade.points, 4)],
                ['Ticks', num(trade.ticks, 2)],
                ['Risk', trade.riskAmount != null ? money(trade.riskAmount, account?.currency ?? user.currency) : 'No stop'],
                ['R multiple', trade.rMultiple != null ? `${trade.rMultiple}R` : '—'],
                ['FX rate', num(trade.fxRate, 4)],
                ['Strategy', strategy?.name ?? 'Unassigned'],
                ['Session', trade.session ?? 'Unassigned'],
                ['Emotion', trade.emotion ?? 'Unrecorded'],
                ['Setup quality', trade.setupQuality ? `${trade.setupQuality}/5` : '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">{label}</dt>
                  <dd className="mt-0.5 font-mono text-white">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {editing ? (
            <Card className="p-5">
              <h2 className="mb-4 text-[13px] font-semibold text-white">Edit trade</h2>
              <TradeForm
                accounts={accounts}
                instruments={instruments}
                strategies={strategies}
                timezone={user.timezone}
                currency={user.currency}
                trade={trade}
                readOnly={readOnly}
              />
            </Card>
          ) : (
            <>
              <Panel title="Screenshots" description="Charts attached to this trade. Served through signed links.">
                <AttachmentPanel tradeId={trade.id} images={images} readOnly={readOnly} />
              </Panel>

              <Panel title="Journal" description="Notes, mistakes and lessons recorded with the trade.">
                <div className="space-y-4 text-[12.5px]">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">Notes</p>
                    <p className="mt-1 whitespace-pre-wrap text-[color:var(--color-muted)]">{trade.notes || 'No notes recorded.'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">Lessons</p>
                    <p className="mt-1 whitespace-pre-wrap text-[color:var(--color-muted)]">{trade.lessons || 'No lessons recorded.'}</p>
                  </div>
                  {trade.mistakes.length > 0 ? (
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">Mistakes</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {trade.mistakes.map((mistake) => (
                          <Badge key={mistake} tone="loss">{mistake}</Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {trade.tags.length > 0 ? (
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">Tags</p>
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
              <dl className="space-y-2 text-[12px]">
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
                  <div key={label} className="flex items-center justify-between gap-3">
                    <dt className="text-[color:var(--color-muted)]">{label}</dt>
                    <dd className="text-right font-mono text-white">{value}</dd>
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
                <Button type="submit" variant="danger" size="sm" className="w-full" disabled={readOnly}>
                  <Trash2 size={13} /> Delete trade
                </Button>
              </form>
              <p className="pt-1 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
                Deleting removes the trade and its screenshots. This cannot be undone.
              </p>
            </div>
          </Panel>

          <Panel title="Meta">
            <dl className="space-y-2 text-[12px]">
              <div className="flex justify-between gap-3">
                <dt className="text-[color:var(--color-muted)]">Created</dt>
                <dd className="font-mono text-white">{formatDateTime(trade.createdAt, user.timezone)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[color:var(--color-muted)]">Updated</dt>
                <dd className="font-mono text-white">{formatDateTime(trade.updatedAt, user.timezone)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[color:var(--color-muted)]">Dedupe key</dt>
                <dd className="max-w-[150px] truncate font-mono text-[10px] text-[color:var(--color-muted)]">{trade.dedupeKey}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
