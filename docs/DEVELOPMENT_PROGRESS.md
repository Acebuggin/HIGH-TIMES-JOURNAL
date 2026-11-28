# Development progress

Last updated: 2026-11-28. This file records what is true, not what is planned.

## Where the work stands

| Layer | State |
| --- | --- |
| Local implementation | Complete for the modules listed below |
| Automated tests | 82 unit/integration + 17 browser acceptance tests |
| Production build | Passing |
| Local run | Running at `http://127.0.0.1:3100` with a seeded demo account |
| Staging | Not deployed — no server details or authorization |
| Production | Not deployed — no server, DNS, Stripe live keys, domain or authorization |

The commercial cloud build is implemented and exercised. This is not a claim that every
line of the master directive is complete: image annotations, saved import templates,
guided desktop migration and load testing remain below. Admin MFA and the split
financing/swap/funding cost model are implemented and tested.

## Verified in this session

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit -p apps/web/tsconfig.json` | exit 0 |
| Financial + analytics + security + tenancy + export tests | `npx vitest run` | 82 passed, 0 failed |
| Production build | `npm run build` | exit 0 |
| Migrations on real PostgreSQL engine | `npm run db:migrate` | 5 migrations applied |
| Seed | `npm run db:seed -- --demo` | owner + customer + 18 trades |
| Dev server | `npm run dev` | HTTP 200 on `/` in 2.2 s |
| Browser acceptance (local) | `PLAYWRIGHT_CHANNEL=chrome npx playwright test` | 17 passed |
| GitHub Actions | run `46194029780` at `5b49bfd` | typecheck/test/build and the Playwright browser job passed |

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
- CSV import: detection, mapping, preview, duplicate detection, commit, history,
  reversal; executions matched FIFO into round trips.
- Attachments: upload, private read via signed URL, gallery, captions, categories,
  delete, storage accounting.
- Export: complete JSON archive (profile, subscription, accounts, instruments,
  strategies, trades, reviews, notebook, import batches, screenshot metadata, support
  messages) plus the trade-ledger CSV, both available in read-only state.
- Security boundaries: admin pages and actions re-check role and MFA, production fixture
  billing is hard-disabled, private attachments are owner-only with no admin bypass, and
  failed webhook events remain retryable instead of being treated as duplicates.
- Admin: revenue and subscriber overview, customer search, suspension, feature flags,
  runtime health, security events, audit log, billing events, maintenance mode.
- Project cleanup: Electron shell, installer pipelines, hardware licensing, desktop QA
  scripts, generated installers and the desktop renderer removed; ~386 MB recovered.

### Verified in a browser (Playwright, 17 tests)

Public homepage and pricing, unauthenticated redirect, synthetic demo labelling,
registration, sign-in, Command Center data, ledger → trade detail, calendar
month and selected-day panel, Performance Lab, Trade Vault, billing plan
display, session list, admin route blocked for customers, CSV export, screenshot
upload through private storage, customer TOTP enrolment and disable, the owner
sign-in challenge (password → TOTP → console), the owner console (revenue,
customers, operations), the full CSV Import Center journey (header analysis,
automatic mapping, preview, commit, duplicate rejection, reversal), and the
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

### Not built

- Image annotations on screenshots.
- Saved CSV mapping templates.
- Guided SQLite → PostgreSQL migration wizard. The desktop CSV export imports cleanly
  today; silent upload is deliberately forbidden.
- Load testing and any concurrent-user claim.

## Known limitations

- Import parsing happens in the request; 25 MB is the practical ceiling without a worker.
- Rate limiting is database-backed for a single instance; move to Redis before scaling
  horizontally.
- Fixture billing is hard-disabled in production; there is no environment override.
- Email verification is not enforced before browsing; it is enforced for password reset
  delivery only. Decide the policy before launch.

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
2. Load test import and analytics endpoints with realistic volumes.
3. Saved import templates, screenshot annotations and guided desktop migration.
4. Make email verification a gate before trading (product decision).
