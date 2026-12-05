# Queues 10–14 — Continuation & Pre-Launch Roadmap

## Queue 10 — Full Multi-Resolution Visual Acceptance
- **Scope:** Capture and inspect updated GLACIER and MIDNIGHT screenshots across desktop (`1440x900`), laptop (`1280x800`), tablet (`768x1024`), and mobile (`390x844`) viewports for all public, terminal, and admin pages.
- **Dependencies:** Queue 08/09 green baseline.

## Queue 11 — Real PostgreSQL & `htt_app` RLS Runtime Verification
- **Scope:** Wire `withTenant(userId, fn)` (or non-owner `htt_app` connection pool) so PostgreSQL RLS policies (`0002_row_level_security`, `0006`, `0007_htt_app_grants`) act as an enforced second layer behind app `userId` scoping.
- **Dependencies:** Queue 06 (`0007_htt_app_grants` applied).

## Queue 12 — Media & Performance Optimization
- **Scope:** Generate real downscaled `thumbKey` thumbnails on upload, add Redis-backed rate limiting option for multi-instance scaling, and optimize large-history page queries.
- **Dependencies:** Queue 04/05.

## Queue 13 — Staging Production-Like Verification & Drills
- **Scope:** Execute Docker Compose production build, `migrate` container, `smoke-check.mjs`, `npm run load`, and `backup.sh` / `restore-drill.sh` against a real staging PostgreSQL instance.
- **Dependencies:** VDS / Docker staging environment.

## Queue 14 — Final Commercial & Launch Sign-Off
- **Scope:** Configure live Stripe keys/prices/webhook, verified Resend domain, S3/R2 private bucket, and execute final pre-launch security & acceptance sign-off.
- **Blocked By:** Owner-supplied production credentials and deployment authorization.
