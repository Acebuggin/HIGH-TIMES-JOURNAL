import type { Metadata } from 'next';
import { Badge, Button, Card, Notice } from '@/components/ui';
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
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-white">Operations</h1>

      {params.maintenance ? (
        <div className="mb-4">
          <Notice tone={params.maintenance === 'on' ? 'warn' : 'success'}>
            Maintenance mode is now {params.maintenance === 'on' ? 'enabled' : 'disabled'}.
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Runtime</h2>
          <ul className="mt-3 space-y-2 text-[12px]">
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Database</span>
              <Badge tone={health.databaseOk ? 'gain' : 'loss'}>{health.databaseOk ? 'ok' : 'down'}</Badge>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">DB latency</span>
              <span className="font-mono text-white">{health.latencyMs} ms</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Uptime</span>
              <span className="font-mono text-white">{Math.floor(health.uptimeSeconds / 60)}m</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Memory</span>
              <span className="font-mono text-white">{health.memoryMb} MB</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Version</span>
              <span className="font-mono text-white">{health.version}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Node</span>
              <span className="font-mono text-white">{health.nodeVersion}</span>
            </li>
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Maintenance mode</h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
            Shows a banner to customers and signals planned work. It does not lock accounts or stop billing.
          </p>
          <div className="mt-3">
            <Badge tone={maintenance ? 'warn' : 'gain'}>{maintenance ? 'enabled' : 'disabled'}</Badge>
          </div>
          <form action={toggleMaintenanceAction} className="mt-3">
            <input type="hidden" name="enabled" value={maintenance ? 'false' : 'true'} />
            <Button type="submit" size="sm" variant={maintenance ? 'secondary' : 'danger'}>
              {maintenance ? 'Disable maintenance mode' : 'Enable maintenance mode'}
            </Button>
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Health checks</h2>
          <ul className="mt-3 space-y-2 text-[11.5px]">
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">/api/health</span>
              <a href="/api/health" className="text-[color:var(--color-blue-300)] hover:text-white">
                open
              </a>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Export endpoint</span>
              <a href="/api/export" className="text-[color:var(--color-blue-300)] hover:text-white">
                open
              </a>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Webhook</span>
              <span className="font-mono text-[10px] text-[color:var(--color-muted)]">/api/billing/webhook</span>
            </li>
          </ul>
          <p className="mt-3 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
            Background jobs and backup status are reported by the deployment tooling, not this page.
          </p>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Security events</h2>
          <ul className="mt-3 space-y-1.5">
            {security.length === 0 ? (
              <li className="text-[11.5px] text-[color:var(--color-muted-dim)]">No events recorded.</li>
            ) : (
              security.slice(0, 12).map((event) => (
                <li key={event.id} className="flex items-start justify-between gap-3 border-b border-white/[0.04] pb-1.5 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] text-white">{event.kind}</p>
                    <p className="truncate text-[10px] text-[color:var(--color-muted-dim)]">
                      {event.detail} · {event.ipAddress || 'ip unknown'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[color:var(--color-muted-dim)]">{relativeTime(event.createdAt)}</span>
                </li>
              ))
            )}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Administrative audit log</h2>
          <ul className="mt-3 space-y-1.5">
            {audit.length === 0 ? (
              <li className="text-[11.5px] text-[color:var(--color-muted-dim)]">No administrative actions yet.</li>
            ) : (
              audit.slice(0, 12).map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 border-b border-white/[0.04] pb-1.5 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] text-white">{entry.action}</p>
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
        </Card>
      </div>

      <div className="mt-4">
        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Billing events</h2>
          <ul className="mt-3 space-y-1.5">
            {billing.length === 0 ? (
              <li className="text-[11.5px] text-[color:var(--color-muted-dim)]">No provider events received.</li>
            ) : (
              billing.slice(0, 10).map((event) => (
                <li key={event.id} className="flex items-center justify-between gap-3 border-b border-white/[0.04] pb-1.5 last:border-0">
                  <span className="text-[11.5px] text-white">{event.eventType}</span>
                  <span className="flex items-center gap-2">
                    <Badge tone={event.result === 'duplicate_ignored' ? 'neutral' : 'info'}>{event.result ?? 'pending'}</Badge>
                    <span className="text-[10px] text-[color:var(--color-muted-dim)]">{relativeTime(event.createdAt)}</span>
                  </span>
                </li>
              ))
            )}
          </ul>
        </Card>
      </div>
    </div>
  );
}
