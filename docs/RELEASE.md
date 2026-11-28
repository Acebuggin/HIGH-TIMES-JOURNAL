# Release process

## Versioning

Semantic versioning, single source of truth in the root `package.json` and
`APP_VERSION`. Database migrations are additive; a release must never require a
destructive migration without an explicit, tested backup/restore step.

## Pre-release checklist

Run from a clean checkout:

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run db:migrate            # against a copy of production data if available
npm audit --omit=dev
```

Then, on staging:

1. Deploy the exact image that will go to production.
2. Run the customer journey: register → verify → subscribe (test mode) → create account
   → create trade → import CSV → upload screenshot → view analytics → export → cancel →
   confirm read-only after expiry.
3. Sign in as the owner and confirm the admin console, suspension and maintenance mode.
4. Confirm `/api/health` and nginx logs are clean.
5. Confirm backups ran and a restore into a scratch database succeeds.

## Release

1. Update `CHANGELOG.md` with the version, date and user-visible changes.
2. Merge to `main` through a pull request; CI must be green.
3. Tag: `git tag -a v2.0.0 -m "HIGH TIMES TRADINGS 2.0.0"`.
4. Take a database dump.
5. Trigger the deploy workflow with the production environment (manual approval).
6. The workflow builds, deploys, waits for the health check and rolls back the previous
   image if the check fails.
7. Verify the deployed origin: homepage, login, dashboard, one trade write, one export,
   one attachment read.
8. Record the deployed commit SHA and version in the release notes.

## Hotfix

Branch from the deployed tag, make the smallest change, run the full local checks,
deploy through the same workflow. Do not bundle unrelated changes. If the fix needs a
migration, take a dump first and confirm the rollback path.

## Rollback

```bash
cd /srv/htt/app
git fetch --tags && git checkout <previous-tag>
docker compose build && docker compose up -d
curl -fsS http://127.0.0.1:3100/api/health
```

Restore the pre-migration dump only if the new migration changed data rather than adding
tables or columns. Announced in `/status` and `CHANGELOG.md` if customer-visible.

## What customers experience

Deploys are automatic for customers: reloading the browser gets the new version. No
installer, no update prompt, no migration on their machine. In-flight sessions are not
invalidated unless `AUTH_SECRET` rotates.
