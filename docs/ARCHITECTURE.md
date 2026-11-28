# Architecture

## Product shape

One Next.js application, one PostgreSQL database, one private object bucket. No
microservices, no queue cluster, no per-customer containers. The whole platform is
designed to run comfortably on a single 4 vCPU / 8 GB VDS and to be split later only
where measurement shows a need.

```
Browser (desktop, tablet, phone)
   │  HTTPS
   ▼
nginx  ── TLS, HSTS, rate limits, request size cap, static caching
   │  proxy_pass 127.0.0.1:3100
   ▼
Next.js (Node runtime)
   ├── /              marketing pages (server rendered)
   ├── /(auth)        register, verify, login, reset, password change
   ├── /(app)         authenticated terminal
   ├── /admin         owner console (role-gated)
   └── /api/*         uploads, signed file reads, export, health, webhook, import
        │
        ├── PostgreSQL 16  (users, trades, reviews, subscriptions, audit…)
        ├── Object store   (private S3-compatible bucket, or local disk)
        └── Stripe / Resend over HTTPS
```

## Packages

| Package | Responsibility | Depends on |
| --- | --- | --- |
| `packages/engine` | Asset classes, instrument catalogue, `computeTradeMetrics`, dedupe keys, `reconcilePnl`, formatting helpers | — |
| `packages/analytics` | Equity curve, drawdown, calendar buckets, breakdowns, streaks, timezone-aware trading day | engine |
| `packages/import` | CSV parsing, header-based format detection, execution FIFO matching, preview building | engine |
| `packages/db` | Drizzle schema, hand-written SQL migrations, PGlite/PostgreSQL selection, `withTenant` | engine |
| `packages/validation` | Zod schemas shared by server actions and route handlers | engine |
| `apps/web` | UI, server actions, route handlers, auth, billing, storage, admin | all of the above |

The engine, analytics, import and validation packages have no Node or database
dependency, which is why they can be unit-tested directly and reused by future clients.

## Request and data flow

1. **Authentication** — `lib/auth/session.ts` reads the `htt_session` cookie, hashes it
   (SHA-256) and looks the hash up in `sessions`, joining the user row. The raw token is
   never stored. Session rows carry IP, user agent, creation and last-seen timestamps so
   customers can revoke devices.
2. **Authorisation** — every `(app)` layout calls `getSessionUser()`; every admin route
   additionally checks `role === 'admin'`. Server actions call `guardWrite()`, which
   combines the session check with `requireWriteAccess()` so an expired subscription
   cannot mutate data even by replaying a form post.
3. **Tenant scoping** — services take `userId` as the first argument and add
   `eq(table.userId, userId)` to every read and write, including `update`/`delete` where
   the id alone would otherwise be enough. `withTenant()` additionally sets
   `app.user_id` for row-level security on deployments that connect as a non-owner role.
4. **Financial correctness** — a trade stores its inputs and the derived figures
   (`grossPnl`, `fees`, `netPnl`, `points`, `ticks`, `rMultiple`, `calculatorVersion`).
   Broker-reported P&L is kept separately in `brokerPnl` and shown next to the computed
   value with the difference, never overwritten silently. Changing an instrument
   specification does not retroactively alter historical trades.
5. **Attachments** — the browser downsizes to WebP (canvas) before upload. The server
   re-validates by magic bytes, enforces an 8 MB cap and a per-user storage allowance,
   writes to private storage, and returns a signed URL valid for five minutes. The file
   route verifies the HMAC signature **and** that the session user owns the object.

## Database

`packages/db/src/migrations.ts` contains reviewable SQL rather than generated diffs.
`0001_core` creates the schema; `0002_row_level_security` enables RLS and policies keyed
on `current_setting('app.user_id')`.

Tables: `users`, `sessions`, `auth_tokens`, `subscriptions`, `billing_events`,
`trading_accounts`, `instruments`, `strategies`, `trades`, `trade_images`, `reviews`,
`import_batches`, `notebook_entries`, `audit_logs`, `security_events`,
`support_messages`, `app_settings`, `rate_limits`, `htt_migrations`.

Notable choices:

- Money is stored as `numeric(18,6)` and rounded at the edges, not in floats.
- Timestamps are `timestamptz`; the user's timezone and session boundary decide which
  trading day a trade belongs to (`tradingDayInTz`).
- `trades.dedupe_key` is unique per user, which is what makes imports idempotent.
- `import_batches.preview` keeps the original parsed payload so an import can be audited
  and reversed.
- Deleting a user cascades only their own rows.

## Billing

`lib/billing/service.ts` is the only place that writes subscriptions.

- Checkout is created server-side with price IDs from env; the browser never sends an
  amount.
- The webhook handler verifies the Stripe signature with a timestamp tolerance, records
  the event id in `billing_events` before applying it, and ignores duplicates.
- Entitlement is computed from the subscription row on every request
  (`evaluateEntitlement`): active while the paid period is valid, read-only after it
  ends, suspended when the owner blocks writes. Records are never deleted on cancel.
- Without Stripe keys the app is in fixture mode. Test activation writes
  `provider='fixture'` and is refused in production unless `ALLOW_FIXTURE_BILLING=1`.

## Rendering and performance

- Marketing and legal pages are statically generated; the terminal is dynamic and
  per-user.
- Ledger pagination is server-side (50 rows, up to 500) and the table is virtualised.
- Analytics are computed in one pass over the filtered trade set — no per-row queries.
- Charts are code-split with the pages that use them; first-load JS for terminal pages
  is ~106 kB shared plus chart chunks only on analytics routes.
- Images are stored once at display size; galleries request signed URLs lazily.

## Deliberate limits

- No background job runner is included. Import parsing happens in the request (files up
  to 25 MB are streamed and parsed with Papa Parse); if imports grow beyond that, the
  seam is `lib/services/imports.ts` plus a worker process, not a rewrite.
- Redis is optional; rate limiting uses the database so a single VDS needs no extra
  service. Swap `lib/rate-limit.ts` for Redis when running more than one app instance.
- No PWA service worker yet; the app is fully responsive and installable metadata can be
  added without changing the architecture.
