import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * RFC 4226 / RFC 6238 one-time passwords.
 *
 * SHA-1, 6 digits, 30-second steps — what every authenticator app expects.
 * The implementation is deliberately dependency-free and pure so it can be
 * unit-tested against the RFC vectors.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;
const DIGITS = 6;

export const TOTP_STEP_SECONDS = STEP_SECONDS;
export const RECOVERY_CODE_COUNT = 8;

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.replace(/=+$/g, '').replace(/\s+/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) throw new Error('Invalid base32 character.');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(bytes = 20): string {
  return base32Encode(randomBytes(bytes));
}

export function hotp(secret: string, counter: number, digits = DIGITS): string {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', key).update(buffer).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const binary =
    ((digest[offset]! & 0x7f) << 24) |
    ((digest[offset + 1]! & 0xff) << 16) |
    ((digest[offset + 2]! & 0xff) << 8) |
    (digest[offset + 3]! & 0xff);
  return String(binary % 10 ** digits).padStart(digits, '0');
}

export function totp(secret: string, timestampMs = Date.now(), digits = DIGITS): string {
  return hotp(secret, Math.floor(timestampMs / 1000 / STEP_SECONDS), digits);
}

export interface TotpVerification {
  ok: boolean;
  counter: number | null;
  reason?: 'malformed' | 'mismatch' | 'replayed';
}

/**
 * Accepts the current step and one step either side to tolerate clock drift.
 * `lastCounter` rejects replay of a code that already signed in.
 */
export function verifyTotp(
  secret: string,
  input: string,
  options: { timestampMs?: number; window?: number; lastCounter?: number } = {}
): TotpVerification {
  const code = input.replace(/\D/g, '');
  if (code.length !== DIGITS) return { ok: false, counter: null, reason: 'malformed' };
  const now = Math.floor((options.timestampMs ?? Date.now()) / 1000 / STEP_SECONDS);
  const window = options.window ?? 1;
  const expected = Buffer.from(code);
  let sawStale = false;
  for (let offset = -window; offset <= window; offset += 1) {
    const counter = now + offset;
    if (counter < 0) continue;
    const candidate = Buffer.from(hotp(secret, counter));
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) {
      if (options.lastCounter !== undefined && counter <= options.lastCounter) {
        sawStale = true;
        continue;
      }
      return { ok: true, counter };
    }
  }
  return { ok: false, counter: null, reason: sawStale ? 'replayed' : 'mismatch' };
}

export function otpauthUrl(secret: string, account: string, issuer = 'HIGH TIMES TRADINGS'): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(DIGITS),
    period: String(STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/** Human-friendly, high-entropy recovery codes (8 × 8 hex characters). */
export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const raw = randomBytes(4).toString('hex');
    return `${raw.slice(0, 4)}-${raw.slice(4)}`;
  });
}

export function normalizeRecoveryCode(code: string): string {
  return code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

/** Codes are stored as salted hashes so a database leak cannot be replayed. */
export function hashRecoveryCode(userId: string, code: string): string {
  return createHash('sha256').update(`${userId}:${normalizeRecoveryCode(code)}`).digest('hex');
}

export function matchesRecoveryCode(userId: string, code: string, hashes: string[]): number {
  const target = Buffer.from(hashRecoveryCode(userId, code));
  for (let index = 0; index < hashes.length; index += 1) {
    const candidate = Buffer.from(hashes[index] ?? '');
    if (candidate.length === target.length && timingSafeEqual(candidate, target)) return index;
  }
  return -1;
}
