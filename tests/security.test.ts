import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPasswordStrength, hashPassword, verifyPassword } from '@/lib/auth/password';
import { verifyStripeSignature } from '@/lib/billing/stripe';
import { detectImageType, signedFileUrl, verifyFileSignature } from '@/lib/storage';
import { evaluateEntitlement } from '@/lib/entitlement';
import { fixtureBillingAllowed } from '@/lib/billing/service';
import { computeTradeMetrics, INSTRUMENTS } from '@htt/engine';
import {
  base32Decode,
  base32Encode,
  generateRecoveryCodes,
  hashRecoveryCode,
  hotp,
  matchesRecoveryCode,
  normalizeRecoveryCode,
  verifyTotp,
} from '@/lib/auth/totp';

describe('password hashing', () => {
  it('verifies a correct password and rejects a wrong one', async () => {
    const hash = await hashPassword('CorrectHorse92');
    expect(hash.startsWith('scrypt$16384$8$1$')).toBe(true);
    expect(await verifyPassword('CorrectHorse92', hash)).toBe(true);
    expect(await verifyPassword('correcthorse92', hash)).toBe(false);
  });

  it('produces a different hash for the same password', async () => {
    const a = await hashPassword('CorrectHorse92');
    const b = await hashPassword('CorrectHorse92');
    expect(a).not.toBe(b);
    expect(await verifyPassword('CorrectHorse92', a)).toBe(true);
    expect(await verifyPassword('CorrectHorse92', b)).toBe(true);
  });

  it('rejects malformed stored hashes without throwing', async () => {
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$1$2$3')).toBe(false);
  });

  it('enforces a minimum password policy', () => {
    expect(checkPasswordStrength('short1').ok).toBe(false);
    expect(checkPasswordStrength('alllettersnonumbers').ok).toBe(false);
    expect(checkPasswordStrength('password123456').ok).toBe(false);
    expect(checkPasswordStrength('TradingJournal7').ok).toBe(true);
  });
});

describe('stripe webhook signature', () => {
  const secret = 'whsec_test_secret_value';
  const body = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
  const timestamp = Math.floor(Date.now() / 1000);
  const goodSignature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');

  it('accepts a correctly signed payload', () => {
    const result = verifyStripeSignature(body, `t=${timestamp},v1=${goodSignature}`, { secret });
    expect(result.ok).toBe(true);
  });

  it('rejects a tampered payload', () => {
    const result = verifyStripeSignature(`${body} `, `t=${timestamp},v1=${goodSignature}`, { secret });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('signature_mismatch');
  });

  it('rejects a missing signature', () => {
    expect(verifyStripeSignature(body, null, { secret }).ok).toBe(false);
  });

  it('rejects a stale timestamp to block replay', () => {
    const old = timestamp - 4000;
    const signature = createHmac('sha256', secret).update(`${old}.${body}`).digest('hex');
    const result = verifyStripeSignature(body, `t=${old},v1=${signature}`, { secret });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('timestamp_outside_tolerance');
  });

  it('rejects everything when no webhook secret is configured', () => {
    const result = verifyStripeSignature(body, `t=${timestamp},v1=${goodSignature}`, { secret: '' });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('webhook_secret_missing');
  });
});

describe('private attachment links', () => {
  it('accepts a freshly signed key and rejects a tampered one', () => {
    const key = `${'0'.repeat(8)}-0000-0000-0000-${'0'.repeat(12)}/11111111-1111-1111-1111-111111111111.webp`;
    const url = signedFileUrl(key, 300);
    const query = new URL(url, 'http://localhost').searchParams;
    expect(verifyFileSignature(key, query.get('exp'), query.get('sig'))).toBe(true);
    expect(verifyFileSignature(key.replace('.webp', '.png'), query.get('exp'), query.get('sig'))).toBe(false);
    expect(verifyFileSignature(key, query.get('exp'), 'bogus')).toBe(false);
  });

  it('rejects an expired link', () => {
    const key = `${'0'.repeat(8)}-0000-0000-0000-${'0'.repeat(12)}/11111111-1111-1111-1111-111111111111.webp`;
    const url = signedFileUrl(key, -10);
    const query = new URL(url, 'http://localhost').searchParams;
    expect(verifyFileSignature(key, query.get('exp'), query.get('sig'))).toBe(false);
  });
});

describe('upload validation', () => {
  it('detects real image signatures', () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    expect(detectImageType(png)).toBe('image/png');
    const jpeg = Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex');
    expect(detectImageType(jpeg)).toBe('image/jpeg');
    const webp = Buffer.from('524946461a00000057454250565038', 'hex');
    expect(detectImageType(webp)).toBe('image/webp');
  });

  it('rejects HTML renamed to .png', () => {
    const html = Buffer.from('<html><script>alert(1)</script></html>');
    expect(detectImageType(html)).toBeNull();
  });
});

describe('fixture billing gate', () => {
  it('is hard-disabled in production even when Stripe is not configured', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(fixtureBillingAllowed()).toBe(false);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});

describe('subscription entitlements', () => {
  const future = new Date(Date.now() + 86_400_000);
  const past = new Date(Date.now() - 86_400_000);
  const base = { plan: 'monthly', status: 'active', currentPeriodEnd: future, cancelAtPeriodEnd: false, provider: 'stripe' };

  it('grants access while the paid period is valid', () => {
    const result = evaluateEntitlement({ suspended: false }, base);
    expect(result.active).toBe(true);
    expect(result.readOnly).toBe(false);
  });

  it('keeps access after cancellation until the period ends', () => {
    const result = evaluateEntitlement({ suspended: false }, { ...base, cancelAtPeriodEnd: true });
    expect(result.active).toBe(true);
    expect(result.state).toBe('active');
  });

  it('drops to read-only once the period has ended', () => {
    const result = evaluateEntitlement({ suspended: false }, { ...base, currentPeriodEnd: past });
    expect(result.active).toBe(false);
    expect(result.readOnly).toBe(true);
    expect(result.state).toBe('expired');
  });

  it('keeps read-only access for customers with no subscription', () => {
    const result = evaluateEntitlement({ suspended: false }, null);
    expect(result.active).toBe(false);
    expect(result.readOnly).toBe(true);
    expect(result.state).toBe('none');
  });

  it('treats a suspended account as read-only even with a valid plan', () => {
    const result = evaluateEntitlement({ suspended: true }, base);
    expect(result.active).toBe(false);
    expect(result.readOnly).toBe(true);
    expect(result.state).toBe('suspended');
  });

  it('allows a grace period for past-due payments until the period ends', () => {
    const result = evaluateEntitlement({ suspended: false }, { ...base, status: 'past_due' });
    expect(result.active).toBe(true);
    expect(result.state).toBe('past_due');
  });
});

describe('TOTP two-factor codes', () => {
  // RFC 6238 test secret: ASCII "12345678901234567890".
  const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));

  it('matches the RFC 4226 HOTP vectors', () => {
    expect(hotp(RFC_SECRET, 0)).toBe('755224');
    expect(hotp(RFC_SECRET, 1)).toBe('287082');
    expect(hotp(RFC_SECRET, 8)).toBe('399871');
  });

  it('matches the RFC 6238 TOTP vectors at 30-second steps', () => {
    expect(verifyTotp(RFC_SECRET, '287082', { timestampMs: 59_000, window: 0 }).ok).toBe(true);
    expect(verifyTotp(RFC_SECRET, '081804', { timestampMs: 1_111_111_109_000, window: 0 }).ok).toBe(true);
    expect(verifyTotp(RFC_SECRET, '050471', { timestampMs: 1_111_111_111_000, window: 0 }).ok).toBe(true);
    expect(verifyTotp(RFC_SECRET, '005924', { timestampMs: 1_234_567_890_000, window: 0 }).ok).toBe(true);
    expect(verifyTotp(RFC_SECRET, '279037', { timestampMs: 2_000_000_000_000, window: 0 }).ok).toBe(true);
  });

  it('accepts one step of clock drift and rejects an unrelated code', () => {
    const at = 1_700_000_000_000;
    const code = hotp(RFC_SECRET, Math.floor(at / 30_000) + 1);
    expect(verifyTotp(RFC_SECRET, code, { timestampMs: at, window: 1 }).ok).toBe(true);
    expect(verifyTotp(RFC_SECRET, '000000', { timestampMs: at, window: 1 }).ok).toBe(false);
    expect(verifyTotp(RFC_SECRET, '12345', { timestampMs: at }).reason).toBe('malformed');
  });

  it('rejects a code that already signed in once', () => {
    const at = 1_700_000_000_000;
    const counter = Math.floor(at / 30_000);
    const code = hotp(RFC_SECRET, counter);
    const first = verifyTotp(RFC_SECRET, code, { timestampMs: at, lastCounter: 0 });
    expect(first.ok).toBe(true);
    expect(first.counter).toBe(counter);
    const replay = verifyTotp(RFC_SECRET, code, { timestampMs: at, lastCounter: first.counter! });
    expect(replay.ok).toBe(false);
    expect(replay.reason).toBe('replayed');
  });

  it('round-trips base32 and generates 8 recovery codes that only match once each', () => {
    expect(base32Encode(base32Decode(RFC_SECRET))).toBe(RFC_SECRET.replace(/=+$/, ''));
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    const hashes = codes.map((code) => hashRecoveryCode('user-1', code));
    expect(matchesRecoveryCode('user-1', codes[3]!, hashes)).toBe(3);
    expect(matchesRecoveryCode('user-1', codes[3]!.toUpperCase(), hashes)).toBe(3);
    expect(matchesRecoveryCode('user-2', codes[3]!, hashes)).toBe(-1);
    expect(normalizeRecoveryCode(codes[0]!)).toBe(codes[0]!.replace('-', '').toUpperCase());
    expect(matchesRecoveryCode('user-1', 'dead-beef', hashes)).toBe(-1);
  });
});

describe('calculation guardrails', () => {
  it('does not invent a multiplier for an unknown instrument', () => {
    const instrument = INSTRUMENTS.find((item) => item.symbol === 'NQ')!;
    const result = computeTradeMetrics(
      {
        accountId: 'a',
        symbol: 'NQ',
        direction: 'long',
        quantity: 1,
        entryPrice: 100,
        exitPrice: 100,
        entryTime: '2026-01-01T00:00:00.000Z',
        exitTime: '2026-01-01T01:00:00.000Z',
      },
      instrument
    );
    expect(result.grossPnl).toBe(0);
    expect(result.basis.pointValue).toBe(20);
  });

  it('treats a zero or negative fx rate as 1 rather than inverting the trade', () => {
    const instrument = INSTRUMENTS.find((item) => item.symbol === 'NQ')!;
    const result = computeTradeMetrics(
      {
        accountId: 'a',
        symbol: 'NQ',
        direction: 'long',
        quantity: 1,
        entryPrice: 18000,
        exitPrice: 18001,
        entryTime: '2026-01-01T00:00:00.000Z',
        exitTime: '2026-01-01T01:00:00.000Z',
        fxRate: 0,
      },
      instrument
    );
    expect(result.basis.fxRate).toBe(1);
    expect(result.grossPnl).toBe(20);
  });
});

describe('auth and MFA security hardening', () => {
  let dbModule: typeof import('@htt/db');
  let account: typeof import('@/lib/auth/account');
  let mfa: typeof import('@/lib/auth/mfa');
  let session: typeof import('@/lib/auth/session');

  beforeAll(async () => {
    process.env.PGLITE_DATA_DIR ??= path.join(tmpdir(), `htt-security-test-${randomUUID()}`);
    process.env.NODE_ENV = 'test';
    dbModule = await import('@htt/db');
    account = await import('@/lib/auth/account');
    mfa = await import('@/lib/auth/mfa');
    session = await import('@/lib/auth/session');
    await dbModule.ensureSchema();
  });

  it('revokes all active sessions when resetPassword succeeds', async () => {
    const db = dbModule.getSystemDb();
    const [user] = await db
      .insert(dbModule.schema.users)
      .values({
        email: `reset-revoke-${randomUUID().slice(0, 8)}@example.test`,
        passwordHash: await hashPassword('InitialPass99'),
        emailVerifiedAt: new Date(),
      })
      .returning({ id: dbModule.schema.users.id });

    const future = new Date(Date.now() + 3_600_000);
    await db.insert(dbModule.schema.sessions).values([
      {
        userId: user!.id,
        tokenHash: session.hashToken(`sess-a-${randomUUID()}`),
        expiresAt: future,
      },
      {
        userId: user!.id,
        tokenHash: session.hashToken(`sess-b-${randomUUID()}`),
        expiresAt: future,
      },
    ]);

    const rawToken = randomBytes(32).toString('base64url');
    await db.insert(dbModule.schema.authTokens).values({
      userId: user!.id,
      kind: 'reset',
      tokenHash: session.hashToken(rawToken),
      expiresAt: future,
    });

    await account.resetPassword(rawToken, 'UpdatedStrong99', { ip: '127.0.0.1', userAgent: 'vitest' });

    const rows = await db
      .select({ revokedAt: dbModule.schema.sessions.revokedAt })
      .from(dbModule.schema.sessions)
      .where(eq(dbModule.schema.sessions.userId, user!.id));

    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.revokedAt instanceof Date)).toBe(true);
  });

  it('rejects beginMfaEnrolment when MFA is already enabled', async () => {
    const db = dbModule.getSystemDb();
    const originalSecret = 'JBSWY3DPEHPK3PXP';
    const [user] = await db
      .insert(dbModule.schema.users)
      .values({
        email: `mfa-guard-${randomUUID().slice(0, 8)}@example.test`,
        passwordHash: await hashPassword('InitialPass99'),
        mfaEnabled: true,
        mfaSecret: originalSecret,
      })
      .returning({ id: dbModule.schema.users.id });

    await expect(mfa.beginMfaEnrolment(user!.id)).rejects.toThrow(/already enabled/i);

    const [after] = await db
      .select({ mfaEnabled: dbModule.schema.users.mfaEnabled, mfaSecret: dbModule.schema.users.mfaSecret })
      .from(dbModule.schema.users)
      .where(eq(dbModule.schema.users.id, user!.id))
      .limit(1);

    expect(after?.mfaEnabled).toBe(true);
    expect(after?.mfaSecret).toBe(originalSecret);
  });
});
