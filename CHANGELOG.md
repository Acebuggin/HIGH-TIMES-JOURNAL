# Changelog

All notable changes to HIGH TIMES TRADINGS. Dates are UTC.

## [Unreleased] — 2026-11-30

### Added

- Screenshot annotations: a freehand pen in four colours over the fullscreen viewer,
  with undo and clear. The marked-up image is composited in the browser and saved as a
  new private attachment; the original is untouched.
- Saved CSV mapping templates: name the detected header mapping, edit any column before
  re-running the preview, apply the template to later files of the same kind, and delete
  it. Templates are per-customer, upserted by name and covered by tenant tests.
- Guided migration page at `/import/guide` with export → map → preview → commit steps,
  usual desktop export locations, duplicate rules and reversal guidance.
- Owner support inbox at `/admin/support`: read contact messages, reply by email,
  resolve or reopen, filter by status, and audit every reply or status change.
- Re-send email verification from Settings, limited to three requests an hour; earlier
  unused verification tokens are invalidated.
- Cross-asset analytics: an Asset class breakdown dimension and a compact cross-asset
  panel with per-class trade counts, win rate and net P&L.
- Read-only load probe (`npm run load`) reporting throughput, p50/p95/p99 latency and
  failure counts; 120 requests at concurrency 8 completed with no failures locally.
- Repeatable documentation screenshot capture (`scripts/capture-media.mjs`) and a
  refreshed 16-page set in `docs/media/`.

### Added (earlier in this release)

- Complete customer data export as a single JSON archive covering profile,
  subscription, accounts, instruments, strategies, trades, reviews, notebook, import
  batches, screenshot metadata and support messages, alongside the existing trades CSV.
- Cross-tenant export tests proving another customer's records never appear and
  credentials are never serialized.
- Financing, swap and funding are now first-class trade costs: entered manually,
  mapped from completed-trade CSV files, deducted separately from net P&L, shown on
  trade detail, and included in CSV and JSON exports.

### Fixed

- The screenshot upload and delete API routes were excluded from Git by an overly broad
  `uploads/` ignore rule. They existed locally but not in CI, causing the Linux-only 500.
  The rule now targets `.data/uploads` and both routes are tracked.
- Upload failures now return structured JSON and log the server-side exception instead of
  an opaque HTML 500.
- A Stripe event that failed during application is retried rather than being treated as a
  processed duplicate.

### Security

- Row-level security is enabled for `import_mapping_templates` with a tenant policy, in
  addition to the `user_id` predicate in every service query.
- Support replies and status changes are owner-only, require the admin role and MFA, and
  are written to the audit log. The inbox never reads trade content or screenshots.
- Fixture billing is hard-disabled in production; `ALLOW_FIXTURE_BILLING` no longer
  exists as an override.
- Private attachment reads are owner-only; administrators no longer have a bypass.
- Every admin page and server action now re-checks the admin role and mandatory MFA.

## [2.0.0] — 2026-11-28

The desktop application is discontinued. This release is a browser-based,
multi-tenant SaaS platform. The previous product is preserved on the
`archive/desktop-v1` branch and in an external Git bundle; it is no longer
maintained or distributed.

### Added

- Next.js 15 application with marketing site, authentication, trading terminal
  and a separate owner administration console.
- Multi-tenant PostgreSQL schema (Drizzle) with `user_id` scoping on every
  service query, row-level security policies, indexes and transactional writes.
- Embedded PGlite database for local development and tests, using the same
  migrations as production PostgreSQL.
- Account system: scrypt password hashing, HMAC session cookies stored hashed,
  email verification, password reset, session listing and revocation, login
  rate limiting, security-event and audit logging.
- TOTP two-factor authentication (RFC 6238): optional for customers, mandatory
  before the owner console renders, eight single-use recovery codes stored as
  salted hashes, replay protection and rate-limited verification.
- 14-day cardless free trial for every new account, with full access and a reminder
  email in the final 24 hours linking to pricing; an expired trial becomes read-only
  without deleting anything. Reminder delivery is idempotent via a guarded cron route.

### Removed

- The public interactive demo (`/demo`) and its synthetic terminal, along with every
  marketing and empty-state link to it. Seeded development data remains available for
  tests only.
- Subscriptions: $5/month and $35/year with identical features. Stripe Checkout,
  billing portal, idempotent webhook handling, past-due and cancellation
  lifecycle, read-only access after expiry, export at any time.
- Fixture billing mode so the full journey can be exercised without Stripe keys,
  hard-blocked in production unless explicitly enabled.
- Multi-asset engine: futures, forex, CFDs, equities, options, crypto spot and
  perpetuals, plus custom and paper instruments. Point/tick values, pip and lot
  values, contract multipliers, fees, FX conversion, R multiples and broker
  reconciliation.
- CSV Import Center: drag and drop, header-based format detection, column
  mapping, execution-level FIFO reconstruction, duplicate detection, preview,
  batch history and reversal.
- Terminal modules: Command Center, Calendar, Ledger, Performance Lab, Trade
  Vault, Account Center, Strategy Playbook, Review Room, Import Center,
  Backtesting Journal, Notebook, Settings, Sessions and Billing.
- Private screenshot storage with magic-byte validation, 8 MB cap, WebP
  normalisation, storage quotas, signed expiring URLs and owner checks.
- Analytics with explicit sample sizes: equity curve, drawdown, profit factor,
  expectancy, streaks, hour/session/weekday buckets, per-instrument and
  per-strategy breakdowns.
- Owner console: MRR/ARR, subscriber mix, registrations, cancellations, failed
  payments, storage, runtime health, security events, audit log, maintenance
  mode, per-customer suspension and feature flags.
- Vitest suites covering financial calculations, analytics, security controls
  and cross-tenant isolation (59 tests).
- Docker Compose, Dockerfile, nginx TLS proxy, systemd unit, encrypted backup
  script and CI workflow for the VDS deployment.

### Changed

- Commercial storage moved from local SQLite to PostgreSQL.
- Distribution moved from signed installers to the web; customers receive
  updates automatically on deploy.
- Licensing moved from hardware fingerprints to account sessions and
  server-enforced subscription entitlements.

### Removed

- Electron main/preload processes, IPC layer, builder configuration and icons.
- NSIS/DMG/ZIP installer pipelines, Windows ARM64/x64 and macOS packaging.
- Hardware fingerprinting and one-computer activation.
- Desktop update installer and its manual update flow.
- `installers/`, `dist/`, `dist-electron/`, `build/`, `src/` (desktop renderer),
  `electron/`, desktop QA scripts and the macOS installer workflow.
