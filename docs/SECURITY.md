# Security

## Data we hold

Email address, display name, hashed password, session metadata (IP, user agent),
subscription identifiers, and the customer's own trading records: trades, notes,
strategies, reviews, imported CSVs and screenshots. No card numbers ever reach this
application — Stripe Checkout and the billing portal handle them.

## Controls in place

| Area | Control |
| --- | --- |
| Passwords | scrypt (N=16384, r=8, p=1), 16-byte random salt, constant-time verification, minimum length/entropy policy, breached-pattern rejection for the most obvious values |
| Sessions | 256-bit random token, only its SHA-256 hash stored, HttpOnly + SameSite=Lax cookie, Secure in production, 30-day expiry, per-device revocation |
| MFA | RFC 6238 TOTP (SHA-1, 6 digits, 30s step) with ±1 step drift. Optional for customers, **mandatory before the owner console renders**. Recovery codes are single-use, stored only as salted hashes, and switch MFA off so the account must re-enrol. Login challenges are rate limited per IP (15/10 min) and per account (5/10 min), a code cannot be replayed (`mfa_last_counter`), and the pending challenge cookie is HMAC-signed and expires in 10 minutes |
| Login abuse | Database-backed rate limits per IP and per email on login, registration, password reset and contact form |
| Password reset | Single-use token, hashed at rest, one-hour expiry, all other tokens invalidated |
| Email verification | Single-use token, 24-hour expiry; re-sending from Settings is limited to 3 per hour and invalidates earlier unused verify tokens |
| CSRF | SameSite cookies plus Next.js server-action origin validation; destructive operations are POST-only server actions and require an explicit second confirmation in the UI |
| CSV export | User-controlled text cells are prefixed when they begin with a spreadsheet formula marker (`=`, `+`, `-`, `@`, or whitespace before one), preventing formula injection. Numeric values keep their signs. Covered by `tests/csv.test.ts` |
| Authorisation | Session check in layouts, `requireWriteAccess()` in every mutation, `role === 'admin'` on the admin area |
| Tenancy | `user_id` predicate on every query; RLS policies as a second layer, including `import_mapping_templates` added with its own policy in `0006`; automated cross-tenant tests for trades, accounts, attachments, exports, support replies, saved mappings and legacy migration routing |
| Legacy migration | The selected CSV is read in the browser until the customer ticks explicit consent and presses Preview. Every mapped destination account is ownership-checked before preview and again before commit, and rollback deletes only the signed-in customer's rows for that batch id |
| Uploads | Magic-byte type detection (client MIME ignored), 8 MB cap, per-user storage allowance, generated keys, no executable extensions, stored outside the web root |
| Deletion | Trade and account deletion are owner-scoped, require a second confirmation, clean private image objects for both local and S3 storage, and cascade only after the object keys are known |
| Attachment reads | HMAC-signed URL with 5-minute expiry **and** session-owner check; administrators have no bypass and permanent public URLs do not exist. Annotations are rendered in the browser and uploaded as a new image through the same magic-byte, size, allowance and ownership checks; the original is never overwritten |
| Secrets | Environment variables only; no secret in the repository; `.env` ignored; production refuses to start billing without a webhook secret |
| Stripe | Signature verification with timestamp tolerance and constant-time compare; event id is recorded before processing, processed events are deduplicated, and an event whose application failed remains retryable instead of being silently lost. Integration tests push synthetically signed events through the real route and database for checkout, renewal, cancellation, failed payment, refund and duplicate delivery |
| Headers | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, restrictive `Permissions-Policy`, no `X-Powered-By` |
| Admin privacy | Admin queries never select trade, note, strategy or image content; private attachment delivery has no administrator bypass; every admin page and action re-checks role and MFA. The support inbox reads only contact-form fields (name, email, subject, message) and records every reply or status change in the audit log |
| Logging | Authentication events, admin actions and billing events are recorded with actor, target and IP |

## Known gaps before public launch

1. **Email verification is not a gate.** An unverified account can browse; it cannot
   reset a password by email. Re-sending a link is available in Settings and rate
   limited. Decide whether registration must verify before access; enforcing it without
   a verified sending domain risks locking customers out.
2. **Single-instance rate limiting.** The database limiter is correct on one VDS but not
   a shared-nothing cluster; move to Redis when adding instances.
3. **No WAF or bot protection.** nginx rate limits only; put the site behind Cloudflare
   or equivalent if abuse appears.
4. **Backups are scripts until executed.** `backup.sh` and `restore-drill.sh` are
   prepared, but encryption, off-server copying and a restore have never run against a
   real target. Do not treat the presence of the scripts as a restore guarantee.
5. **Local disk storage** is private but not replicated; use the S3 backend for
   production durability.
6. **No CSP header yet.** Adding one requires auditing inline styles from the chart
   library; it is deliberately not half-done.

## Production checklist

- [ ] `AUTH_SECRET` and `FILE_SIGNING_SECRET` ≥ 32 random bytes, distinct values.
- [ ] Stripe keys are live or test, never mixed; fixture billing is production-disabled in code.
- [ ] PostgreSQL not reachable from the internet; app connects as a non-owner role.
- [ ] TLS with auto-renewal; HSTS enabled after all subdomains are HTTPS.
- [ ] Uploads on encrypted storage with no public read policy.
- [ ] Backups encrypted, copied off-server, and a restore has been performed.
- [ ] Admin MFA enrolled and recovery codes stored offline before the console is used.
- [ ] `npm audit --omit=dev` reviewed.
- [ ] Logs do not contain tokens, passwords or full request bodies.
- [ ] Account closure, image cleanup and export verified on the deployed origin.

## Incident response

1. Revoke the affected sessions (`/sessions` or a direct `DELETE FROM sessions WHERE user_id = …`).
2. Rotate `AUTH_SECRET` (invalidates every session), `FILE_SIGNING_SECRET` (invalidates
   outstanding file links), Stripe and Resend keys as applicable.
3. Preserve `security_events`, `audit_logs` and nginx logs before rotating anything that
   would make them harder to interpret.
4. Notify affected customers with what was exposed; do not speculate beyond evidence.
5. Record the timeline and the fix in `CHANGELOG.md` under a security entry.

## Disclosure

Security reports: `security@hightimestradings.com` (configure before launch). Do not open
a public issue for a vulnerability. We aim to acknowledge within 72 hours.
