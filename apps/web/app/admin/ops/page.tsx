import type { Metadata } from 'next';
import { Badge, Button, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import {
  getMaintenanceMode,
  listAuditLogs,
  listBillingEvents,
  listSecurityEvents,
  systemHealth,
} from '@/lib/services/admin';
import { formatDateTime, relativeTime } from '@/lib/utils';
import { requireAdmin } from '@/lib/auth/session';
import { toggleMaintenanceAction } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin operations' };

export default async function AdminOpsPage({
  searchParams,
}: {
  searchParams: Promise<{ maintenance?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [health, maintenance, security, audit, billing] = await Promise.all([
    systemHealth(),
    getMaintenanceMode(),
    listSecurityEvents(40),
    listAuditLogs(40),
    listBillingEvents(25),
  ]);

  return (
    <div>
      <PageHeader
        title="Operations"
        description="Runtime health, maintenance state and privileged event history."
        actions={<Badge tone={health.databaseOk ? 'gain' : 'loss'}>{health.databaseOk ? 'Database ok' : 'Database down'}</Badge>}
      />

      {params.maintenance ? (
        <div className="mb-3">
          <Notice tone={params.maintenance === 'on' ? 'warn' : 'success'}>
            Maintenance mode is now {params.maintenance === 'on' ? 'enabled' : 'disabled'}.
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Runtime" description="Current process and database.">
          <dl className="divide-y divide-[color:var(--color-line-soft)] text-[12px]">
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Database</dt>
              <dd>
                <Badge tone={health.databaseOk ? 'gain' : 'loss'}>{health.databaseOk ? 'ok' : 'down'}</Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">DB latency</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{health.latencyMs} ms</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Uptime</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{Math.floor(health.uptimeSeconds / 60)}m</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Memory</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{health.memoryMb} MB</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Version</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{health.version}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Node</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{health.nodeVersion}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Maintenance mode" description="Customer banner only; does not stop billing.">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] text-[color:var(--color-muted)]">Current state</span>
            <Badge tone={maintenance ? 'warn' : 'gain'}>{maintenance ? 'enabled' : 'disabled'}</Badge>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
            Shows a planned-work banner to customers. It does not lock accounts, revoke sessions or pause
            subscriptions.
          </p>
          <form action={toggleMaintenanceAction} className="mt-3">
            <input type="hidden" name="enabled" value={maintenance ? 'false' : 'true'} />
            <Button type="submit" size="sm" variant={maintenance ? 'secondary' : 'danger'}>
              {maintenance ? 'Disable maintenance mode' : 'Enable maintenance mode'}
            </Button>
          </form>
        </Panel>

        <Panel title="Health checks" description="Endpoints available to this deployment.">
          <dl className="divide-y divide-[color:var(--color-line-soft)] text-[11.5px]">
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Application health</dt>
              <dd>
                <a href="/api/health" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
                  /api/health
                </a>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Billing webhook</dt>
              <dd className="font-mono text-[10px] text-[color:var(--color-muted)]">/api/billing/webhook</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Own journal export</dt>
              <dd>
                <a href="/api/export" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
                  /api/export
                </a>
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
            Background jobs and backup status are reported by deployment tooling. This page does not inspect
            customer trade content.
          </p>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Security events" description="Newest authentication and abuse signals.">
          <ul className="divide-y divide-[color:var(--color-line-soft)]">
            {security.length === 0 ? (
              <li className="py-5 text-center text-[11.5px] text-[color:var(--color-muted-dim)]">
                No events recorded.
              </li>
            ) : (
              security.slice(0, 12).map((event) => (
                <li key={event.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] text-[color:var(--color-ink)]">{event.kind}</p>
                    <p className="truncate text-[10px] text-[color:var(--color-muted-dim)]">
                      {event.detail} · {event.ipAddress || 'ip unknown'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[color:var(--color-muted-dim)]">
                    {relativeTime(event.createdAt)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </Panel>

        <Panel title="Administrative audit log" description="Privileged actions written by the console.">
          <ul className="divide-y divide-[color:var(--color-line-soft)]">
            {audit.length === 0 ? (
              <li className="py-5 text-center text-[11.5px] text-[color:var(--color-muted-dim)]">
                No administrative actions yet.
              </li>
            ) : (
              audit.slice(0, 12).map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] text-[color:var(--color-ink)]">{entry.action}</p>
                    <p className="truncate text-[10px] text-[color:var(--color-muted-dim)]">
                      {entry.actorRole} · {entry.targetType} {entry.targetId?.slice(0, 8)}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[color:var(--color-muted-dim)]">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </Panel>
      </div>

      <div className="mt-4">
        <Panel title="Billing events" description="Provider events and idempotency results.">
          <ul className="divide-y divide-[color:var(--color-line-soft)]">
            {billing.length === 0 ? (
              <li className="py-5 text-center text-[11.5px] text-[color:var(--color-muted-dim)]">
                No provider events received.
              </li>
            ) : (
              billing.slice(0, 10).map((event) => (
                <li key={event.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-[11.5px] text-[color:var(--color-ink)]">{event.eventType}</span>
                  <span className="flex items-center gap-2">
                    <Badge tone={event.result === 'duplicate_ignored' ? 'neutral' : 'info'}>
                      {event.result ?? 'pending'}
                    </Badge>
                    <span className="text-[10px] text-[color:var(--color-muted-dim)]">
                      {relativeTime(event.createdAt)}
                    </span>
                  </span>
                </li>
              ))
            )}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
