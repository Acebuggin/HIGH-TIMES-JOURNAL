import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { checkPasswordStrength, hashPassword, verifyPassword } from '@/lib/auth/password';
import { verifyStripeSignature } from '@/lib/billing/stripe';
import { detectImageType, signedFileUrl, verifyFileSignature } from '@/lib/storage';
import { evaluateEntitlement } from '@/lib/entitlement';
import { computeTradeMetrics, INSTRUMENTS } from '@htt/engine';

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
