import type { Metadata } from 'next';
import { Badge } from '@/components/ui';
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
    <div className="mx-auto max-w-[880px] px-5 py-12">
      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[color:var(--color-blue-300)]">
        Changelog
      </p>
      <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-ink)]">
        What changed, and when
      </h1>
      <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">
        Released versions are deployed centrally — you always get the current build when you open the site.
      </p>

      <div className="mt-5 flex items-center gap-2">
        <Badge tone="info">Current version {appVersion()}</Badge>
        <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">Newest release first</span>
      </div>

      <div className="mt-8 border-t border-[color:var(--color-line)]">
        {RELEASES.map((release) => (
          <article
            key={release.version}
            className="grid gap-3 border-b border-[color:var(--color-line-soft)] py-6 sm:grid-cols-[128px_1fr] sm:gap-8"
          >
            <div>
              <p className="font-mono text-[13px] font-semibold text-[color:var(--color-ink)]">v{release.version}</p>
              <p className="mt-1 text-[10.5px] text-[color:var(--color-muted-dim)]">{release.date}</p>
              <div className="mt-2">
                <Badge>{release.title}</Badge>
              </div>
            </div>
            <ul className="space-y-2">
              {release.notes.map((note) => (
                <li
                  key={note}
                  className="flex items-start gap-2.5 text-[12px] leading-relaxed text-[color:var(--color-muted)]"
                >
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[color:var(--color-blue-400)]" />
                  {note}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <p className="mt-5 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
        Historical desktop releases are listed for transparency only. They are not available for download and are
        not supported on the cloud platform.
      </p>
    </div>
  );
}
