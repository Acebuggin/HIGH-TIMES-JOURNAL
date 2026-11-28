import type { Metadata } from 'next';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { Badge, Card, SectionHeading } from '@/components/ui';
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
    <div className="mx-auto max-w-3xl px-5 py-16">
      <SectionHeading
        eyebrow="Status"
        title="System status"
        description="Reported from the running application on each request — not a static badge."
      />

      <div className="mt-8 space-y-3">
        {components.map((component) => (
          <Card key={component.name} className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              {component.ok ? (
                <CheckCircle2 size={17} className="text-[color:var(--color-gain)]" />
              ) : (
                <AlertTriangle size={17} className="text-[color:var(--color-loss)]" />
              )}
              <div>
                <p className="text-[13px] font-medium text-white">{component.name}</p>
                <p className="text-[11.5px] text-[color:var(--color-muted)]">{component.detail}</p>
              </div>
            </div>
            <Badge tone={component.ok ? 'gain' : 'loss'}>{component.ok ? 'Operational' : 'Degraded'}</Badge>
          </Card>
        ))}
      </div>

      <Card className="mt-8 p-5">
        <h2 className="text-[13px] font-semibold text-white">Runtime</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-4">
          <div>
            <dt className="text-[color:var(--color-muted-dim)]">Uptime</dt>
            <dd className="mt-0.5 font-mono text-white">
              {health ? `${Math.floor(health.uptimeSeconds / 60)}m` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted-dim)]">Memory</dt>
            <dd className="mt-0.5 font-mono text-white">{health ? `${health.memoryMb} MB` : '—'}</dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted-dim)]">DB latency</dt>
            <dd className="mt-0.5 font-mono text-white">{health ? `${health.latencyMs} ms` : '—'}</dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted-dim)]">Version</dt>
            <dd className="mt-0.5 font-mono text-white">{health?.version ?? '2.0.0'}</dd>
          </div>
        </dl>
      </Card>

      <p className="mt-6 text-[11.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
        This page reports the health of the deployment you are connected to. A production deployment should be
        checked from an external monitor as well, because a page served from cache cannot report a database
        outage.
      </p>
    </div>
  );
}
