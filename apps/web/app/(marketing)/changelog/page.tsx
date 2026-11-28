import type { Metadata } from 'next';
import { Badge, Card, SectionHeading } from '@/components/ui';
import { appVersion } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'Release history for the HIGH TIMES TRADINGS cloud platform.',
};

const RELEASES = [
  {
    version: '2.0.0',
    date: '2026-11-28',
    title: 'Cloud platform',
    notes: [
      'The product is now a browser-based SaaS platform. The desktop application, installers and hardware licensing are retired.',
      'Instrument-aware calculation engine extended from futures to forex, CFDs, equities, options, crypto spot and crypto perpetuals.',
      'PostgreSQL multi-tenant database with row-level security and per-customer ownership on every table.',
      'Execution-level CSV import with FIFO lot matching, duplicate keys and reversible batches.',
      'Private screenshot storage with signed, expiring links and per-account storage accounting.',
      'Subscription billing for $5/month and $35/year with server-verified entitlements and read-only access after expiry.',
      'Owner administration terminal for revenue, customers, security events and maintenance mode.',
      'Active session management with per-device revocation.',
      'Full data export at any time, including after cancellation.',
    ],
  },
  {
    version: '1.0.1',
    date: '2026-11-27',
    title: 'Final desktop release',
    notes: [
      'Hardened in-app uninstall helper with checked WMI scheduling and retrying cleanup.',
      'Automated installed-app uninstall test preserving journal data.',
      'Rebuilt Windows x64 and ARM64 installers with verified checksums.',
      'This release is archived and no longer distributed.',
    ],
  },
];

export default function ChangelogPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16">
      <SectionHeading
        eyebrow="Changelog"
        title="What changed, and when"
        description="Released versions are deployed centrally — you always get the current build when you open the site."
      />

      <div className="mt-4 flex items-center gap-2">
        <Badge tone="info">Current version {appVersion()}</Badge>
      </div>

      <div className="mt-10 space-y-4">
        {RELEASES.map((release) => (
          <Card key={release.version} className="p-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[13px] font-semibold text-white">v{release.version}</span>
              <span className="text-[12px] text-[color:var(--color-muted-dim)]">{release.date}</span>
              <Badge>{release.title}</Badge>
            </div>
            <ul className="mt-4 space-y-2">
              {release.notes.map((note) => (
                <li key={note} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[color:var(--color-blue-400)]" />
                  {note}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
