# Requirements and traceability

The desktop master document is superseded by the cloud directive. This file tracks the
cloud requirements and what actually exists. Status vocabulary:

- **Built** — implemented and exercised locally.
- **Tested** — covered by an automated test that passes.
- **Blocked** — implementation exists but cannot be verified without credentials or
  infrastructure the owner has not provided.
- **Not built** — no implementation yet.

## 1. Commercial model

| Requirement | Status | Evidence / notes |
| --- | --- | --- |
| Exactly two plans, $5/month and $35/year | Built, Tested | `lib/billing/plans.ts`; price constants asserted in tests and admin UI |
| Identical functionality on both plans | Built | No feature gating on plan anywhere; entitlement only checks active period |
| Server-controlled pricing | Built | Price IDs from env; checkout created server-side |
| Stripe checkout, renewals, cancellation, portal | Blocked | Implemented against Stripe REST; needs `STRIPE_SECRET_KEY`, price IDs, webhook secret |
| Idempotent, verified webhooks | Built, Tested | Signature/timeout/duplicate tests in `tests/security.test.ts`; live event untested |
| Grant access only after server confirmation | Built | Entitlement reads subscription row, never a URL parameter |
| Fixture mode for development | Built, Tested | `fixtureBillingAllowed()` is hard-disabled in production with no override |
| Refunds and billing history | Blocked | Portal handles both; requires live keys to confirm |

## 2. Access and devices

| Requirement | Status | Notes |
| --- | --- | --- |
| Browser access on Windows/macOS/Linux/iOS/Android | Built | Responsive layouts; no desktop runtime |
| No hardware licensing | Built | Removed with the desktop app |
| Session management and revocation | Built | `/sessions`, hashed tokens, per-device revoke, sign-out-everywhere |
| Tenant data isolation | Built, Tested | 9-test cross-tenant suite against real PostgreSQL (PGlite) |
| Optional PWA | Not built | Deferred deliberately; not required for access |

## 3. Marketing site

| Requirement | Status | Notes |
| --- | --- | --- |
| Home, features, markets, pricing, about, help, FAQ, contact | Built | All routes generated in the production build |
| Seven market landing pages | Built | `markets/[slug]` static params for futures, forex, CFDs, stocks, options, crypto, prop firms |
| Auth pages, billing portal, changelog, status | Built | |
| Legal drafts (privacy, terms, subscription) | Built | Clearly marked drafts for counsel review |
| Original visuals, no fabricated social proof | Built | No testimonials, no invented customer counts; seeded development data labelled synthetic |
| 14-day cardless trial | Built, Tested | Created on registration, full access, reminder email in the final 24 hours, then read-only |

## 4. Terminal

| Requirement | Status | Notes |
| --- | --- | --- |
| Command Center, Calendar, Ledger, Performance Lab, Vault, Accounts, Playbook, Review Room, Import Center, Backtest, Notebook, Settings | Built | All routes present and rendering with seeded data |
| Billing and sessions screens | Built, Tested | |
| Calendar day detail with trades, P&L, notes, screenshots | Built | Day panel plus `/ledger?date=` |
| Screenshot gallery, zoom, captions, categories | Built, Tested | Lightbox with zoom, captions and categories; drawing annotations are saved as a new image beside the original |
| Advanced analytics with sample sizes | Built, Tested | `tests/analytics.test.ts` |
| Prop firm tracking | Built | Account type, targets, drawdown fields |
| Every control functional | Partly verified | Build, typecheck and a browser smoke pass; not every control individually clicked |

## 5. Multi-asset calculations

| Requirement | Status | Notes |
| --- | --- | --- |
| Futures multipliers, ticks, points | Built, Tested | NQ, ES, MNQ, MES, GC, CL, RTY and micros |
| Forex pips, lots, JPY point value | Built, Tested | |
| CFDs, equities, options premiums | Built, Tested | Option 100× multiplier asserted |
| Crypto spot and perpetual | Built, Tested | Fractional size |
| Partial fills, scaling, reversals | Built | Execution-level FIFO import; manual trades record one round trip |
| Commissions, exchange fees, financing, swaps, funding | Built, Tested | Each is a separate stored cost deducted from net P&L; manual entry, completed-trade CSV import, trade detail, CSV export and JSON archive. Engine test asserts the combined deduction. Execution-level imports currently carry fees only |
| Currency conversion | Built, Tested | `fxRate` applied and stored |
| Imported vs calculated figures | Built | `brokerPnl` shown beside computed P&L with difference |
| Never guess missing data | Built | Unknown instruments rejected with an actionable error |

## 6. Import

| Requirement | Status | Notes |
| --- | --- | --- |
| Drag and drop, multiple files, large files | Built | 25 MB cap, Papa Parse streaming |
| Format detection and custom mapping | Built | Header-based detection, manual mapping fallback |
| Saved import templates | Built, Tested | Per-customer named mappings, edited per column, applied only to files of the same kind, upserted by name and deletable |
| Duplicate prevention | Built, Tested | Per-user unique dedupe key |
| FIFO reconstruction of executions | Built | `matchExecutions` |
| Timezone handling | Built | Wall-clock inputs converted server-side |
| Invalid rows reported | Built | Skipped rows with reasons in preview |
| Import history and reversal | Built | Batch table, reverse action removes only that batch's trades |
| Original record auditing | Built | Preview JSON stored on the batch |
| Verified broker integrations | Not claimed | Generic mapping only; no broker is advertised as verified |

## 7. Storage and attachments

| Requirement | Status | Notes |
| --- | --- | --- |
| Multiple screenshots per trade, paste, drag, upload | Built | |
| Magic-byte validation, type and size limits | Built, Tested | HTML renamed to .png is rejected |
| Private storage, no public URLs | Built | Signed HMAC URLs, 5-minute TTL, owner-checked |
| Signed temporary downloads | Built, Tested | Tamper and expiry tests |
| Storage usage display and allowance | Built | Settings and admin |
| S3-compatible backend | Blocked | SigV4 presigner implemented; untested without bucket credentials |
| Annotations | Built, Tested | Freehand pen in four colours, undo/clear, composited to WebP and uploaded through the validated, owner-scoped image path |
| Daily gallery | Built | `/vault` and calendar day panel |

## 8. Database and tenancy

| Requirement | Status | Notes |
| --- | --- | --- |
| PostgreSQL replaces SQLite | Built | Drizzle schema + SQL migrations |
| Ownership on every table | Built | `user_id` on all tenant tables, cascade on user delete |
| Enforce on every server operation | Built, Tested | Service-layer assertion suite |
| RLS where appropriate | Built | Policies in `0002_row_level_security`; enforced when connecting as non-owner |
| Constraints, transactions, indexes | Built | Unique dedupe key, FKs, per-user indexes |
| Local SQLite migration path | Guided CSV only | Silent database upload remains forbidden. `/import/guide` walks through export → map → preview → commit for desktop platforms; direct SQLite ingestion is deliberately absent |

## 9. Authentication and security

| Requirement | Status | Notes |
| --- | --- | --- |
| Registration, verification, login, reset | Built, Tested | Email delivery falls back to a local outbox without a provider key; Settings re-sends verification links (3/hour, previous unused tokens invalidated) |
| Strong password hashing | Built, Tested | scrypt with per-password salt |
| Session revocation, secure cookies | Built, Tested | HttpOnly, SameSite=Lax, Secure in production |
| CSRF protection | Built | SameSite cookies + Next server-action origin checks |
| Rate limiting and brute-force protection | Built | DB-backed limiter on login, register, reset, contact |
| Audit and security logging | Built | `audit_logs`, `security_events`, admin view |
| Optional customer MFA | Built, Tested | TOTP enrolment in Settings → Security, RFC vectors in `tests/security.test.ts` |
| Mandatory admin MFA | Built, Tested | Admin layout and admin server actions redirect to enrolment until TOTP is enabled; browser test signs in with a generated code |
| Entitlement enforcement server-side | Built, Tested | `requireWriteAccess` on every mutation |
| Read-only after expiry, export always | Built, Tested | Entitlement tests |
| Account deletion and export | Built, Tested | Type-email confirmation; complete JSON archive and trade CSV, including read-only accounts (`tests/export.test.ts`) |

## 10. Administration

| Requirement | Status | Notes |
| --- | --- | --- |
| Customers, subscribers, MRR, ARR, churn inputs | Built | `/admin` |
| Failed payments, refunds, cancellations | Built (data) | Reads subscription state; live Stripe events blocked |
| Customer management, suspension, feature flags | Built | Audit-logged |
| Storage, runtime health, security events, audit log | Built | `/admin/ops` |
| Maintenance mode | Built | Banner + admin toggle; does not lock accounts |
| No access to customer trade content | Built, Tested | Admin queries never select trade, note, strategy or image rows; the private file route no longer has an admin bypass, and tenant tests prove owner-only reads |
| Audited support access | Built | `/admin/support` inbox for contact messages with reply-by-email, resolve/reopen and an audit entry per privileged action. No impersonation tool exists and no trade content is readable |

## 11. Deployment and operations

| Requirement | Status | Notes |
| --- | --- | --- |
| Docker Compose, Dockerfile, nginx TLS, systemd | Built (untested) | In `infrastructure/`; never run on a server |
| Migrations and rollback | Built | `scripts/migrate.ts`; rollback procedure documented |
| Encrypted off-server backups | Built (untested) | `infrastructure/backups/backup.sh`; needs a real target |
| Health checks | Built | `/api/health` |
| CI: install, typecheck, test, build, browser suite | Built, Tested | GitHub run `46194029780` at `5b49bfd`: both jobs green; 17 browser tests pass locally and in the browser job |
| Staging then approved production deploy | Built (not run) | `.github/workflows/deploy.yml`, manual approval |
| Load testing | Local probe built | `npm run load` sends read-only requests with configurable concurrency and reports p50/p95/p99. 120 requests at concurrency 8: 0 failures, p95 470 ms on the local dev server. No production capacity claim is made |

## 12. Documentation

`README.md`, `CHANGELOG.md`, and `docs/{ARCHITECTURE,DEVELOPMENT_PROGRESS,DEPLOYMENT,SECURITY,RELEASE}.md`
are current. Historical desktop decisions are recorded only in `CHANGELOG.md` and the
archived branch.
