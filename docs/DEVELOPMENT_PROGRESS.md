# Development progress

Last updated: 2026-11-30. This file records what is true, not what is planned.

## Where the work stands

| Layer | State |
| --- | --- |
| Local implementation | Complete for the modules listed below |
| Automated tests | 94 unit/integration + 18 browser acceptance tests |
| Production build | Passing |
| Local run | Running at `http://127.0.0.1:3100` with a seeded demo account |
| Staging | Not deployed — no server details or authorization |
| Production | Not deployed — no server, DNS, Stripe live keys, domain or authorization |

The commercial cloud build is implemented and exercised. Screenshot annotations, saved
import mapping templates, the guided desktop migration walkthrough, the owner support
inbox, verification resend and a repeatable load probe are now built and tested. What
remains is deployment to a real VDS, live provider credentials and the restore drill —
all blocked on access rather than code.

## Verified in this session

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit -p apps/web/tsconfig.json` | exit 0 |
| Financial + analytics + security + tenancy + export + platform tests | `npx vitest run` | 94 passed, 0 failed |
| Production build | `npm run build` | exit 0 |
| Migrations on real PostgreSQL engine | `npm run db:migrate` | 6 migrations applied |
| Seed | `npm run db:seed -- --demo` | owner + customer + 18 trades |
| Dev server | `npm run dev` | HTTP 200 on `/` in 2.2 s |
| Browser acceptance (local) | `PLAYWRIGHT_CHANNEL=chrome npx playwright test` | 18 passed |
| Load probe (local) | `npm run load` (120 requests, concurrency 8) | 0 failures · p50 203 ms · p95 470 ms · p99 539 ms |
| Documentation screenshots | `node scripts/capture-media.mjs` | 16 pages captured into `docs/media/` and inspected |
| GitHub Actions | run `46448143685` at `26aa2b1` | both jobs success: typecheck, 94 tests and the production build; 18 browser tests |

Tenant isolation is tested against a live PostgreSQL engine (PGlite), not mocks:
listing, reading by id, updating, deleting, posting into another customer's account,
attaching a screenshot, exporting, and RLS session settings.

## Module status

### Complete and exercised

- Marketing: home, features, markets index + 7 market pages, pricing, about, help,
  FAQ, contact, changelog, status, legal drafts, auth pages. The public interactive
  demo was removed; the product CTA is the cardless trial.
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
- Terminal: Command Center, Calendar (month + day detail), Ledger (filter, paginate,
  detail, edit, duplicate, review), Performance Lab, Trade Vault, Account Center,
  Playbook, Review Room, Import Center, Backtesting Journal, Notebook, Settings,
  Sessions, Billing.
- Multi-asset engine and 31-instrument catalogue with custom instrument overrides;
  financing, swap and funding are stored and deducted as separate cost lines in
  manual entry, completed-trade CSV import, trade detail, CSV export and JSON archive.
- CSV import: detection, editable header mapping, preview, duplicate detection, commit,
  history, reversal; executions matched FIFO into round trips. Mappings can be saved per
  customer under a name, applied only to files of the same kind, and deleted.
- Guided desktop migration at `/import/guide`: platform-neutral steps, usual export
  locations, duplicate behaviour and the reversibility rules, with honest wording about
  presets not being verified broker integrations.
- Attachments: upload, private read via signed URL, gallery, captions, categories,
  delete, storage accounting, and a freehand annotation editor that saves the marked-up
  chart as a new private image without modifying the original.
- Export: complete JSON archive (profile, subscription, accounts, instruments,
  strategies, trades, reviews, notebook, import batches, screenshot metadata, support
  messages) plus the trade-ledger CSV, both available in read-only state.
- Security boundaries: admin pages and actions re-check role and MFA, production fixture
  billing is hard-disabled, private attachments are owner-only with no admin bypass, and
  failed webhook events remain retryable instead of being treated as duplicates.
- Admin: revenue and subscriber overview, customer search, suspension, feature flags,
  runtime health, security events, audit log, billing events, maintenance mode, and a
  support inbox that replies to contact messages by email, resolves or reopens them, and
  writes an audit entry for every privileged action.
- Verification: Settings re-sends the verification link (3/hour, rate limited, earlier
  unused tokens invalidated) and reports delivery state.
- Project cleanup: Electron shell, installer pipelines, hardware licensing, desktop QA
  scripts, generated installers and the desktop renderer removed; ~386 MB recovered.

### Verified in a browser (Playwright, 18 tests)

Public homepage and pricing, unauthenticated redirect, synthetic demo labelling,
registration, sign-in, Command Center data, ledger → trade detail, calendar
month and selected-day panel, Performance Lab (including the cross-asset panel),
Trade Vault, billing plan display, session list, admin route blocked for
customers, CSV export, screenshot upload through private storage, drawing an
annotation and saving it as a new private image, customer TOTP enrolment and
disable, the owner sign-in challenge (password → TOTP → console), the owner
console (revenue, customers, operations, support inbox reply and resolution),
the full CSV Import Center journey (header analysis, automatic mapping, saved
template apply/delete, preview, commit, duplicate rejection, reversal), and the
fixture membership lifecycle (activate → cancel at period end → expire →
read-only dashboard and Import Center).

Screenshots of the running application are in `docs/media/`.

### Built but unverified (needs external credentials)

- Stripe network checkout/portal calls against the real API (no keys; fixture mode is
  what runs). The webhook handler is tested with signed events and real database writes.
- Resend transactional email (falls back to `.data/outbox/emails.log`).
- S3-compatible storage (local private disk is what runs; SigV4 presigning untested
  against a real bucket).
- Docker Compose, nginx TLS, systemd, backup and restore scripts (never executed on a
  server).

### Deliberately not built

- Direct SQLite/desktop database ingestion. Silent upload is forbidden; the supported
  path is the desktop CSV export plus `/import/guide`, with a preview and reversal.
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

1. Stand up staging from `infrastructure/` and run the backup/restore drill.
2. Point the load probe at staging and run import/analytics volumes with realistic data.
3. Connect the live Stripe, Resend and S3/R2 credentials and repeat the provider checks.
4. Make email verification a gate before trading (product decision, after a verified
   sending domain exists).
