import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const KEYLEN = 64;
const PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function scryptAsync(password: string, salt: Buffer, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, PARAMS, (error, derived) => {
      if (error) reject(error);
      else resolve(derived as Buffer);
    });
  });
}

/** scrypt$N$r$p$salt$key — the parameters travel with the hash for future upgrades. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password.normalize('NFKC'), salt, KEYLEN);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64url'), key.toString('base64url')].join(
    '$'
  );
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, n, r, p, saltB64, keyB64] = parts;
  const salt = Buffer.from(saltB64, 'base64url');
  const expected = Buffer.from(keyB64, 'base64url');
  const options = { N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 };
  const actual = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, expected.length, options, (error, derived) => {
      if (error) reject(error);
      else resolve(derived as Buffer);
    });
  });
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export interface PasswordCheck {
  ok: boolean;
  message?: string;
}

export function checkPasswordStrength(password: string): PasswordCheck {
  if (password.length < 10) return { ok: false, message: 'Use at least 10 characters.' };
  if (password.length > 200) return { ok: false, message: 'Password is too long.' };
  if (!/[a-zA-Z]/.test(password)) return { ok: false, message: 'Include at least one letter.' };
  if (!/[0-9]/.test(password)) return { ok: false, message: 'Include at least one number.' };
  const common = ['password', '12345678', 'qwerty', 'letmein', 'high times', 'hightimes'];
  const lower = password.toLowerCase();
  if (common.some((word) => lower.includes(word))) {
    return { ok: false, message: 'That password is too easy to guess.' };
  }
  return { ok: true };
}
