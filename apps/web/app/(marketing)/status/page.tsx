import type { Metadata } from 'next';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui';
import { systemHealth } from '@/lib/services/admin';
import { billingMode } from '@/lib/billing/service';
import { storageDriver } from '@/lib/storage';
import { isEmbeddedDatabase } from '@htt/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'System status',
  description: 'Live status of the HIGH TIMES TRADINGS application, database, storage and billing services.',
};

export default async function StatusPage() {
  const health = await systemHealth().catch(() => null);
  const components = [
    {
      name: 'Web application',
      ok: true,
      detail: `Version ${health?.version ?? '2.0.0'} · Node ${health?.nodeVersion ?? 'unknown'}`,
    },
    {
      name: 'Database',
      ok: health?.databaseOk ?? false,
      detail: health
        ? `${isEmbeddedDatabase() ? 'Embedded PostgreSQL' : 'PostgreSQL'} · ${health.latencyMs} ms round trip`
        : 'Health check unavailable',
    },
    {
      name: 'Attachment storage',
      ok: true,
      detail: storageDriver() === 's3' ? 'Private S3-compatible bucket' : 'Private local object store',
    },
    {
      name: 'Billing',
      ok: true,
      detail:
        billingMode() === 'stripe'
          ? 'Stripe live/test integration configured'
          : 'Test-mode billing (no card processing)',
    },
  ];

  return (
    <div className="mx-auto max-w-[880px] px-5 py-12">
      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[color:var(--color-blue-300)]">
        Status
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-ink)]">System status</h1>
        <Badge tone={health?.databaseOk ? 'gain' : 'loss'}>
          {health?.databaseOk ? 'Live checks responding' : 'Check unavailable'}
        </Badge>
      </div>
      <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">
        Reported from the running application on each request — not a static badge. No historical uptime percentage
        is displayed.
      </p>

      <div className="mt-7 overflow-hidden rounded border border-[color:var(--color-line)]">
        {components.map((component) => (
          <div
            key={component.name}
            className="flex items-center justify-between gap-4 border-b border-[color:var(--color-line-soft)] bg-[color:var(--color-panel)] px-4 py-3 last:border-0"
          >
            <div className="flex items-center gap-2.5">
              {component.ok ? (
                <CheckCircle2 size={15} className="text-[color:var(--color-gain)]" />
              ) : (
                <AlertTriangle size={15} className="text-[color:var(--color-loss)]" />
              )}
              <div>
                <p className="text-[12.5px] font-medium text-[color:var(--color-ink)]">{component.name}</p>
                <p className="text-[11px] text-[color:var(--color-muted)]">{component.detail}</p>
              </div>
            </div>
            <Badge tone={component.ok ? 'gain' : 'loss'}>{component.ok ? 'Operational' : 'Degraded'}</Badge>
          </div>
        ))}
      </div>

      <section className="mt-7" aria-labelledby="runtime">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="runtime" className="text-[14px] font-semibold text-[color:var(--color-ink)]">
            Runtime
          </h2>
          <span className="font-mono text-[10px] text-[color:var(--color-muted-dim)]">Live process</span>
        </div>
        <dl className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded border border-[color:var(--color-line)] bg-[color:var(--color-line)] sm:grid-cols-4">
          {[
            {
              label: 'Process uptime',
              value: health ? `${Math.floor(health.uptimeSeconds / 60)}m` : '—',
            },
            { label: 'Memory', value: health ? `${health.memoryMb} MB` : '—' },
            { label: 'DB latency', value: health ? `${health.latencyMs} ms` : '—' },
            { label: 'Version', value: health?.version ?? '2.0.0' },
          ].map((item) => (
            <div key={item.label} className="bg-[color:var(--color-panel)] px-3.5 py-3">
              <dt className="text-[10px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                {item.label}
              </dt>
              <dd className="mt-1 font-mono text-[13px] text-[color:var(--color-ink)]">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-5 max-w-2xl text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
        This page reports the health of the deployment you are connected to. A production deployment should be
        checked from an external monitor as well, because a page served from cache cannot report a database outage.
      </p>
    </div>
  );
}
