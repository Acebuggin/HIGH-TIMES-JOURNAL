# Development progress

Last updated: 2026-12-02. This file records what is true, not what is planned.

## Where the work stands

| Layer | State |
| --- | --- |
| Local implementation | Complete for the modules listed below |
| Automated tests | 147 unit/integration + 28 browser acceptance tests |
| Production build | Passing |
| Local run | Running at `http://127.0.0.1:3100` with a seeded demo account |
| Staging | Not deployed — no server details or authorization |
| Production | Not deployed — no server, DNS, Stripe live keys, domain or authorization |
| VDS deployment package | Prepared, not executed — `docs/VDS_RUNBOOK.md`, Docker `migrate` target, encrypted backup, restore drill and read-only smoke scripts |

The commercial cloud build is implemented and exercised. Screenshot annotations, saved
import mapping templates, the guided desktop migration walkthrough, the dedicated
legacy CSV migration, the owner support inbox, verification resend and a repeatable load
probe are now built and tested. The product interface was then redesigned around the
private OBSIDIAN reference: flat near-black surfaces, a 52px icon rail, a collapsible
contextual sidebar, readable data-dense tables and a restored synthetic `/demo`. What
remains is deployment to a real VDS, live provider credentials and the restore drill —
all blocked on access rather than code.

## Verified in this session

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit -p apps/web/tsconfig.json` | exit 0 |
| Financial + analytics + security + tenancy + export + platform + legacy tests | `npx vitest run` | 147 passed, 0 failed |
| Production build | `npm run build` | exit 0 |
| Migrations on real PostgreSQL engine | `npm run db:migrate` | 6 migrations applied |
| Seed | `npm run db:seed -- --demo` | owner + customer + 18 trades |
| Dev server | `npm run dev` | HTTP 200 on `/` in 2.2 s |
| Browser acceptance (local) | `PLAYWRIGHT_CHANNEL=chrome npx playwright test` (dev server with `RATE_LIMIT_DISABLED=1`) | 28 passed, 0 failed |
| Load probe (local) | `npm run load` (120 requests, concurrency 8) | 0 failures · p50 203 ms · p95 470 ms · p99 539 ms |
| Documentation screenshots | `node scripts/capture-media.mjs` | 16 pages in `docs/media/`; OBSIDIAN captures in `docs/media/obsidian/` |
| GitHub Actions | not run for this checkpoint | Last recorded run `46448143685` at `26aa2b1` predates the redesign; the local checks above are current |

Tenant isolation is tested against a live PostgreSQL engine (PGlite), not mocks:
listing, reading by id, updating, deleting, posting into another customer's account,
  attaching a screenshot, exporting, deleting an account with its image objects, and RLS
  session settings.

## Module status

### Complete and exercised

- Marketing: home, features, markets index + 7 market pages, pricing, about, help,
  FAQ, contact, changelog, status, legal drafts and auth pages, all on the OBSIDIAN
  system. `/demo` is a noindex, client-only synthetic preview with no customer API
  access; the product CTA remains the cardless trial.
- Auth: register, email verification, login, forgot/reset password, password change,
  session listing and revocation, login rate limiting, security events, audit log.
- Two-factor authentication: RFC 6238 TOTP (validated against the RFC vectors), optional
  for customers, mandatory before the owner console renders, eight single-use recovery
  codes stored as salted hashes, replay protection via the last accepted counter, and
  rate-limited challenges (per IP and per account).
- Entitlements: active / past-due / canceled-until-period-end / expired read-only /
  suspended, enforced on every mutation.
- Billing: 14-day cardless trial created at registration, plan selection, Stripe
  checkout creation, portal, webhook verification and idempotency, cancellation, resume,
  fixture test activation, and a guarded hourly trial-reminder endpoint that emails in
  the final 24 hours and then lets access lapse to read-only. The webhook route is
  covered end to end with synthetically signed Stripe events (checkout, renewal,
  cancel-at-period-end, failed payment, refund, duplicate delivery) asserting the
  resulting subscription row and entitlement on each transition.
- Terminal: Command Center, Calendar (month + day detail), Ledger (search, account,
  instrument, strategy, result and close-date filters, sort, column visibility,
  selection, bulk review, filtered/selected CSV export, pagination, detail, edit,
  duplicate), Performance Lab, Trade Vault (private gallery with owner caption editing
  and within-trade screenshot reordering), Account Center,
  Playbook, Review Room, Import Center, Backtesting Journal, Notebook, Settings,
  Sessions, Billing. The shell now uses a narrow icon rail plus a collapsible
  contextual sidebar, a mobile drawer and the shared flat design system.
- Owner administration: overview, customers, operations and support use the compact
  OBSIDIAN admin rail and flat data surfaces while retaining the metadata-only privacy
  boundary and mandatory owner MFA.
- Multi-asset engine and 31-instrument catalogue with custom instrument overrides;
  financing, swap and funding are stored as signed adjustments: positive values are
  charges, negative values are credits, in manual entry, completed-trade CSV import,
  trade detail, CSV export and JSON archive. Fees remain charges only.
- CSV import: detection, editable header mapping, preview, duplicate detection, commit,
  history, reversal; executions matched FIFO into round trips. Mappings can be saved per
  customer under a name, applied only to files of the same kind, and deleted.
- Guided desktop migration at `/import/guide`: platform-neutral steps, usual export
  locations, duplicate behaviour and the reversibility rules, with honest wording about
  presets not being verified broker integrations.
- Legacy desktop migration at `/import/legacy`: local inspection of the archived app's
  27-column export, explicit consent before the first upload, journal-field preservation,
  per-source-account routing to owned accounts, duplicate and issue preview, commit and
  batch-scoped rollback. Unit, PGlite and browser tests cover consent, routing, field
  preservation, duplicate rejection, tenant scoping and reversal.
- Attachments: upload, private read via signed URL, gallery, categories, delete,
  storage accounting, and a freehand annotation editor that saves the marked-up chart as
  a new private image without modifying the original. The private Vault gallery exposes
  owner caption editing and within-trade screenshot reordering; read-only accounts can
  read captions but cannot edit or reorder.
- Export: JSON archive (profile, subscription, accounts, instruments, strategies,
  trades, reviews, notebook, import batches, screenshot metadata, support messages) plus
  the trade-ledger CSV, both available in read-only state. `GET /api/export?format=archive`
  streams a portable ZIP with the complete manifest, README and owner-scoped private
  screenshot bytes under relative paths with SHA-256 and byte counts; it writes no signed,
  permanent or public URLs and no storage keys. CSV text is guarded against formula injection.
- Security boundaries: admin pages and actions re-check role and MFA, production fixture
  billing is hard-disabled, private attachments are owner-only with no admin bypass, and
  failed webhook events remain retryable instead of being treated as duplicates. Login
  redirects reject protocol-relative paths, billing redirects use validated configured
  origins, mutating APIs assert same origin and the public health endpoint no longer
  exposes version, database driver, latency, uptime or raw errors.
- Admin: revenue and subscriber overview, customer search, suspension, feature flags,
  runtime health, security events, audit log, billing events, maintenance mode, and a
  support inbox that replies to contact messages by email, resolves or reopens them, and
  writes an audit entry for every privileged action.
- Verification: Settings re-sends the verification link (3/hour, rate limited, earlier
  unused tokens invalidated) and reports delivery state.
- Project cleanup: Electron shell, installer pipelines, hardware licensing, desktop QA
  scripts, generated installers and the desktop renderer removed; ~386 MB recovered.

### Verified in a browser (Playwright, 28 tests)

Public homepage and pricing, unauthenticated redirect, synthetic demo labelling,
registration, sign-in, collapsed-sidebar keyboard removal, confirmed account deletion,
Command Center data, ledger → trade detail, creating a trade
with signed financing, swap and funding credits and charges, calendar
month and selected-day panel, Performance Lab (including the cross-asset panel),
Trade Vault, billing plan display, session list, admin route blocked for
customers, CSV export, screenshot upload through private storage, drawing an
annotation, saving it as a new private image and reopening it through the signed
fullscreen viewer, customer TOTP enrolment and
disable, the owner sign-in challenge (password → TOTP → console), the owner
console (revenue, customers, operations, support inbox reply and resolution),
the full CSV Import Center journey (header analysis, automatic mapping, saved
template apply/delete, preview, commit, duplicate rejection, reversal), and the
fixture membership lifecycle (activate → cancel at period end → expire →
read-only dashboard and Import Center).

Screenshots of the running application are in `docs/media/`. The OBSIDIAN redesign set,
including desktop and mobile routes and the owner console, is in `docs/media/obsidian/`.

### Built but unverified (needs external credentials)

- Stripe network checkout/portal calls against the real API (no keys; fixture mode is
  what runs). The webhook handler is tested with signed events and real database writes.
- Resend transactional email (falls back to `.data/outbox/emails.log`).
- S3-compatible storage (local private disk is what runs; SigV4 presigning untested
  against a real bucket).
- Docker Compose, nginx TLS, systemd, the one-off migration target, encrypted backup,
  restore drill and smoke scripts (prepared; never executed on a server).

### Deliberately not built

- Direct SQLite/desktop database ingestion. Silent upload is forbidden; the supported
  path is the desktop CSV export plus `/import/legacy` (or `/import/guide` for the
  platform-neutral walkthrough), with a preview and reversal.
- Any concurrent-user or capacity claim from the local load probe. A staging drill with
  realistic volumes is still required before launch.

## Known limitations

- Import parsing happens in the request; 25 MB is the practical ceiling without a worker.
- Rate limiting is database-backed for a single instance; move to Redis before scaling
  horizontally.
- Fixture billing is hard-disabled in production; there is no environment override.
- Email verification is not enforced before browsing; re-sending is available and rate
  limited. Decide the gate policy before launch — enforcing it without a verified
  sending domain risks locking customers out.
- The load probe measures one local Node process and one embedded database; it is a
  regression check, not a capacity study.

## Blockers for deployment

1. VDS operating system, resources and access method.
2. Domain/DNS authorization and TLS certificates.
3. `AUTH_SECRET`, `FILE_SIGNING_SECRET`.
4. Stripe live keys, monthly and annual price IDs, webhook secret, business approval.
5. Resend API key and a verified sending domain.
6. S3/R2 bucket and credentials (or a decision to keep local disk).
7. Authorization to deploy and to push the repository.

None of these block local development, which is why the platform runs fully without
them.

## Immediate next steps

1. Stand up staging from `infrastructure/` using `docs/VDS_RUNBOOK.md`; run the explicit
   migration, encrypted backup and restore drill, then the smoke checks.
2. Point the load probe at staging and run import/analytics volumes with realistic data.
3. Connect the live Stripe, Resend and S3/R2 credentials and repeat the provider checks.
4. Make email verification a gate before trading (product decision, after a verified
   sending domain exists).
