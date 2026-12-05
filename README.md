# HIGH TIMES TRADINGS

A cloud trading journal for futures, forex, CFDs, equities, options and crypto. One
membership ($5/month or $35/year, identical features), accessed in the browser on any
device. No installers, no license keys, no per-computer activation.

**Status: built and running locally; not deployed.** Production billing, email, object
storage and the VDS itself need credentials and authorization that have not been
provided. See `docs/DEVELOPMENT_PROGRESS.md` for exactly what is verified and what is not.

## What it does

- **Journal** multi-asset trades with market-correct maths: contract multipliers, tick
  and point values, pip values, lot sizes, option premiums, fees, FX conversion.
- **Import** broker CSVs (completed trades or executions) with format detection, column
  mapping, FIFO reconstruction, duplicate detection, preview, history and reversal.
- **Analyse** equity curve, drawdown, profit factor, expectancy, streaks, session and
  hour buckets, day-of-week, per-instrument and per-strategy breakdowns — always with
  sample sizes.
- **Review** every trading day: P&L, trades, notes, screenshots, daily/weekly/monthly
  reviews, mistakes and discipline tracking.
- **Store screenshots** privately: uploads are validated by magic bytes, converted to
  WebP, kept out of the public directory and served through expiring signed URLs.
- **Bill** through Stripe subscriptions with server-verified, idempotent webhooks. A
  canceled membership stays readable and exportable; nothing is deleted.
- **Administer** the business from a separate console that never shows customer trade
  content.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Radix primitives ·
Recharts · Drizzle ORM · PostgreSQL (PGlite embedded for local dev) · Zod · Stripe REST ·
Resend · private S3-compatible or local-disk storage · Vitest · Docker Compose.

Monorepo layout:

```
apps/web            Next.js application (marketing, auth, terminal, admin, APIs)
packages/engine     Asset classes, instruments, P&L maths, dedupe keys
packages/analytics  Aggregations: equity, drawdown, calendar, breakdowns
packages/import     CSV parsing, format detection, FIFO execution matching
packages/db         Drizzle schema, SQL migrations, PGlite/PostgreSQL driver
packages/validation Zod schemas shared by server actions and APIs
infrastructure/     Docker, nginx, systemd, backups
tests/              Unit, financial, security and tenant-isolation tests
docs/               Requirements, architecture, deployment, security, release
```

## Windows launcher

`Launch High Times Tradings.bat` starts the whole app with a double-click. It works both
inside the project folder and when placed directly next to it: it validates Node/npm,
installs from the lockfile when needed, applies the local migration only when no
`DATABASE_URL` is configured, restarts a stale instance of this project that is still
holding port 3100, refuses a port held by any other program, waits for the health
endpoint, then opens `http://127.0.0.1:3100`.

## Run it locally

Requirements: Node 20.9+ (22 LTS recommended) and npm 10+.

```bash
npm install
cp .env.example .env          # optional: the app runs without any secrets
npm run db:migrate            # creates the embedded database in .data/pg
npm run db:seed -- --demo     # owner + demo customer with 18 synthetic trades
npm run dev                   # http://127.0.0.1:3100
```

Development accounts created by the seed:

| Role     | Email                              | Password        |
| -------- | ---------------------------------- | --------------- |
| Owner    | `owner@hightimestradings.local`    | `OwnerPass1234` |
| Customer | `demo@hightimestradings.local`     | `DemoPass1234`  |

Both are development-only. The customer has a test-mode subscription so every terminal
module is writable immediately. Never reuse these credentials on a public host.

Without `DATABASE_URL` the app uses **PGlite** — real PostgreSQL compiled to WebAssembly,
persisted in `.data/pg`. The same migrations run against a server PostgreSQL when
`DATABASE_URL` is set, so behaviour does not diverge.

## Verify

```bash
npm run typecheck   # tsc across the web app and packages
npm test            # 143 tests: financial maths, analytics, security, tenant isolation
npm run build       # production build of all routes

# browser acceptance (uses installed Chrome; 28 tests)
# Start the development server with RATE_LIMIT_DISABLED=1 first for the repeated logins.
# That switch is ignored in production.
PLAYWRIGHT_CHANNEL=chrome npx playwright test
```

The tenant-isolation suite starts a real PostgreSQL engine (PGlite) and proves that one
customer cannot read, edit, delete, export or attach a screenshot to another customer's
records through the service layer every API route uses.

## Billing

Two plans, identical functionality:

- **Monthly — $5 USD/month**
- **Annual — $35 USD/year**

Prices live on the server; the browser never supplies an amount. Access is granted only
after a signed webhook confirms the subscription — the checkout return page cannot
activate anything.

Without Stripe keys the app runs in **fixture mode**: test activations only. Fixture
billing is hard-disabled in production, with no environment override, so a free paid
subscription cannot be minted on a live deployment. See `docs/DEPLOYMENT.md` for the
live Stripe checklist.

## Privacy and tenant isolation

Every query is scoped by `user_id` in the service layer, and the schema also enables
row-level security with an `app.user_id` policy for deployments that connect as a
non-owner role. Attachments are never public: the file route requires a valid HMAC
signature *and* a live session that owns the object.

The admin console shows customers, subscriptions, revenue, storage and security events —
not trade content, notes, strategies or screenshots.

## Documentation

- `docs/REQUIREMENTS.md` — every requirement and its current status
- `docs/ARCHITECTURE.md` — how the pieces fit together
- `docs/DEVELOPMENT_PROGRESS.md` — evidence-based status, blockers, next steps
- `docs/DEPLOYMENT.md` — VDS, Docker, nginx, TLS, migrations, rollback
- `docs/VDS_RUNBOOK.md` — queue-07 staging/production runbook, backup/restore drill, smoke checks and evidence template
- `docs/SECURITY.md` — threat model, controls, disclosure
- `docs/RELEASE.md` — release and hotfix procedure
- `CHANGELOG.md` — version history

## License

Proprietary. All rights reserved. Not for redistribution.
