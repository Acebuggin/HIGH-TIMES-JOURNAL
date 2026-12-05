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
| OBSIDIAN public visual system | Built, visually inspected | Flat near-black surfaces, original monogram, responsive navigation and legal/resource pages; desktop and 390px captures in `docs/media/obsidian/` |
| Isolated synthetic product demo | Built, visually inspected | `/demo` is `noindex`, client-only, uses synthetic trades and cannot read customer data or call customer APIs |
| 14-day cardless trial | Built, Tested | Created on registration, full access, reminder email in the final 24 hours, then read-only |

## 4. Terminal

| Requirement | Status | Notes |
| --- | --- | --- |
| Command Center, Calendar, Ledger, Performance Lab, Vault, Accounts, Playbook, Review Room, Import Center, Backtest, Notebook, Settings | Built | All routes present, redesigned on the OBSIDIAN primitives and rendering with seeded data |
| Two-level desktop shell and mobile drawer | Built, visually inspected | 52px icon rail + 232px collapsible contextual sidebar; accessible mobile drawer; owner console has its own rail |
| Billing and sessions screens | Built, Tested | |
| Calendar day detail with trades, P&L, notes, screenshots | Built | Day panel plus `/ledger?date=` |
| Screenshot gallery, zoom, categories, annotations, captions, ordering | Built, Tested | Lightbox with zoom, categories and annotations. In the private Vault gallery the owner can edit a caption and reorder screenshots within their trade through the owner-scoped PATCH route; read-only accounts can view both but cannot change them |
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
| Commissions, exchange fees, financing, swaps, funding | Built, Tested | Kept as separate adjustments: positive financing/swap/funding values are charges deducted from net P&L, negative values are credits that increase it. Fees remain charges only. Manual entry, completed-trade CSV import, trade detail, CSV export and JSON archive preserve the sign. Engine, form and browser tests cover both directions. Execution-level imports currently carry fees only |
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
| Daily gallery | Built, Tested | `/vault` and calendar day panel; Vault groups screenshots by trade and persists caption/order changes |

## 8. Database and tenancy

| Requirement | Status | Notes |
| --- | --- | --- |
| PostgreSQL replaces SQLite | Built | Drizzle schema + SQL migrations |
| Ownership on every table | Built | `user_id` on all tenant tables, cascade on user delete |
| Enforce on every server operation | Built, Tested | Service-layer assertion suite |
| RLS where appropriate | Built | Policies in `0002_row_level_security`; enforced when connecting as non-owner |
| Constraints, transactions, indexes | Built | Unique dedupe key, FKs, per-user indexes |
| Local SQLite migration path | Built, Tested | Direct SQLite ingestion remains absent. `/import/legacy` recognises the discontinued desktop journal's 27-column CSV, inspects it locally, requires explicit consent before upload, previews duplicates, routes legacy accounts to owned accounts, preserves journal fields and reverses a committed batch. `/import/guide` remains the platform-neutral walkthrough |

## 9. Authentication and security

| Requirement | Status | Notes |
| --- | --- | --- |
| Registration, verification, login, reset | Built, Tested | Email delivery falls back to a local outbox without a provider key; Settings re-sends verification links (3/hour, previous unused tokens invalidated) |
| Strong password hashing | Built, Tested | scrypt with per-password salt |
| Session revocation, secure cookies | Built, Tested | HttpOnly, SameSite=Lax, Secure in production |
| CSRF protection | Built, Tested | SameSite cookies + Next server-action origin checks + same-origin assertions on mutating API routes |
| Safe authentication redirects | Built, Tested | `safeRedirectPath` rejects protocol-relative, backslash and external return paths; billing redirects use configured origins instead of the Host header |
| CSV formula-injection protection | Built, Tested | Text cells beginning with `=`, `+`, `-`, `@` or whitespace before one are exported as literal text; numeric charges and credits keep their signs (`tests/csv.test.ts`) |
| Confirmed destructive actions | Built, Tested | Trade and account deletion require an explicit second click; account delete removes local/S3 image objects and is covered against a real PostgreSQL engine |
| Keyboard-hidden collapsed navigation | Built, Tested | Collapsed contextual sidebar is `inert`; mobile drawer traps focus, closes on Escape and restores the trigger. Browser tests cover collapsed focus and deletion confirmation |
| Rate limiting and brute-force protection | Built | DB-backed limiter on login, register, reset, contact |
| Audit and security logging | Built | `audit_logs`, `security_events`, admin view |
| Optional customer MFA | Built, Tested | TOTP enrolment in Settings → Security, RFC vectors in `tests/security.test.ts` |
| Mandatory admin MFA | Built, Tested | Admin layout and admin server actions redirect to enrolment until TOTP is enabled; browser test signs in with a generated code |
| Entitlement enforcement server-side | Built, Tested | `requireWriteAccess` on every mutation |
| Read-only after expiry, export always | Built, Tested | Entitlement tests |
| Account closure and export | Built, Tested | Type-email confirmation closes the account and revokes sessions; records remain under the documented retention policy, and the UI says so. JSON archive and trade CSV include read-only accounts (`tests/export.test.ts`); the ZIP archive adds owner-scoped private screenshots with relative paths and SHA-256 hashes, without signed or public URLs |

## 10. Interface and visual system

| Requirement | Status | Notes |
| --- | --- | --- |
| Semantic OBSIDIAN design tokens | Built | `app/globals.css`; flat surfaces, border hierarchy, gain/loss/amber states and retained legacy aliases |
| Original HTT brand mark | Built | `components/brand.tsx`; no copied reference logo or proprietary visual asset |
| Shared data primitives | Built | `components/ui.tsx`, terminal widgets and chart palette; compact tables, metric rings and consistent empty states |
| Responsive and accessible interaction | Built, visually inspected | Focus-visible rules, reduced-motion handling, keyboard-operable gallery and mobile drawer; desktop and 390px route captures inspected |
| Privacy of reference material | Built | Proprietary reference video and stills are ignored outside Git; only new synthetic HTT screenshots are tracked |

## 11. Administration

| Requirement | Status | Notes |
| --- | --- | --- |
| Customers, subscribers, MRR, ARR, churn inputs | Built | `/admin` |
| Failed payments, refunds, cancellations | Built (data) | Reads subscription state; live Stripe events blocked |
| Customer management, suspension, feature flags | Built | Audit-logged |
| Storage, runtime health, security events, audit log | Built | `/admin/ops` |
| Maintenance mode | Built | Banner + admin toggle; does not lock accounts |
| No access to customer trade content | Built, Tested | Admin queries never select trade, note, strategy or image rows; the private file route no longer has an admin bypass, and tenant tests prove owner-only reads |
| Audited support access | Built | `/admin/support` inbox for contact messages with reply-by-email, resolve/reopen and an audit entry per privileged action. No impersonation tool exists and no trade content is readable |

## 12. Deployment and operations

| Requirement | Status | Notes |
| --- | --- | --- |
| Docker Compose, Dockerfile, nginx TLS, systemd | Prepared (not executed) | In `infrastructure/`; never run on a server. Dockerfile has a one-off `migrate` stage |
| Migrations and rollback | Prepared (not executed) | `scripts/migrate.ts`, Compose `migrate` service and rollback procedure; local PGlite migration passes, server PostgreSQL run pending |
| Encrypted off-server backups | Prepared (not executed) | `infrastructure/backups/backup.sh` encrypts with age, writes checksums/manifest and copies with rclone; needs a real target |
| Backup restore drill | Prepared (not executed) | `infrastructure/backups/restore-drill.sh` restores into a scratch DB and verifies migrations/counts/uploads; staging run pending |
| Deployment smoke check | Prepared (not executed on a server) | `scripts/smoke-check.mjs` uses GET only; exercised against local dev |
| Health checks | Built | `/api/health`; minimal `{status,timestamp}` body |
| CI: install, typecheck, test, build, browser suite | Built, Tested locally; CI rerun pending | Last recorded GitHub run `46194029780` at `5b49bfd` was green with the then-current 17 browser tests. The current local suite is 147 unit/integration + 28 browser tests; rerun CI for this checkpoint |
| Staging then approved production deploy | Prepared (not run) | `.github/workflows/deploy.yml`, manual approval; backup, explicit migration, health, smoke and application-code rollback |
| Load testing | Local probe built | `npm run load` sends read-only requests with configurable concurrency and reports p50/p95/p99. 120 requests at concurrency 8: 0 failures, p95 470 ms on the local dev server. No production capacity claim is made |

## 13. Documentation

`README.md`, `CHANGELOG.md`, and
`docs/{ARCHITECTURE,DEVELOPMENT_PROGRESS,DEPLOYMENT,VDS_RUNBOOK,SECURITY,RELEASE,OVERNIGHT_PROGRESS,FREEBUFF_TAKEOVER,AGENT_ORCHESTRATION,SKILL_INVENTORY}.md`
are current. Historical desktop decisions are recorded only in `CHANGELOG.md` and the
archived branch.

## 14. Gemini Takeover Tracking Status

For the 14 queued assignments following takeover (`95929b8`), requirements are additionally tracked using:
- **Existing and verified** — Freebuff implementation verified by tests/build/inspection (`typecheck`, 147 Vitest, `build`, Playwright E2E).
- **Existing but unverified** — Present in code; not yet exercised end-to-end or missing dedicated coverage.
- **Requires improvement** — Working baseline with documented gaps (e.g., GLACIER/MIDNIGHT glass theme evolution, `resetPassword` session revocation, `withTenant` runtime wiring, prop firm daily loss/consistency calculations, Vault thumbnails).
- **Missing** — Not yet implemented (e.g., GLACIER light glass / MIDNIGHT dark glass themes, floating dock, optional movable/resizable workspace windows).
- **Implemented by Gemini** — Added or updated after takeover checkpoint.
- **Independently tested** — Verified after final edit via automated tests/build/browser run.
- **Blocked by external requirements** — Waiting on live VDS, DNS/TLS, Stripe keys, Resend domain, or S3/R2 bucket credentials.
