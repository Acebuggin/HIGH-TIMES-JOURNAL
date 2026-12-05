import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isSameOriginRequest,
  requestOrigin,
  safeRedirectPath,
} from '@/lib/http-security';

const originalOrigin = process.env.APP_ORIGIN;
const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  if (originalOrigin === undefined) delete process.env.APP_ORIGIN;
  else process.env.APP_ORIGIN = originalOrigin;
  process.env.NODE_ENV = originalNodeEnv;
});

describe('safe redirect paths', () => {
  it('accepts same-origin absolute paths', () => {
    expect(safeRedirectPath('/settings?section=security')).toBe('/settings?section=security');
    expect(safeRedirectPath('/')).toBe('/');
  });

  it('rejects protocol-relative, absolute and malformed destinations', () => {
    for (const value of [
      'https://attacker.example',
      '//attacker.example',
      '/\\attacker.example',
      '/%2f%2fattacker.example',
      '/%5cattacker.example',
      '/settings\u0000',
      '/settings\nLocation: https://attacker.example',
      'dashboard',
      '',
    ]) {
      expect(safeRedirectPath(value)).toBe('/dashboard');
    }
    expect(safeRedirectPath(undefined)).toBe('/dashboard');
  });
});

describe('request origins for billing redirects', () => {
  it('prefers a configured APP_ORIGIN and ignores hostile request headers', () => {
    process.env.NODE_ENV = 'test';
    process.env.APP_ORIGIN = 'https://app.example.test/';
    const headers = new Headers({
      host: 'attacker.example',
      'x-forwarded-host': 'attacker.example',
      'x-forwarded-proto': 'http',
    });
    expect(requestOrigin(headers)).toBe('https://app.example.test');
  });

  it('rejects a configured origin with a path', () => {
    process.env.APP_ORIGIN = 'https://app.example.test/billing';
    expect(() => requestOrigin(new Headers())).toThrow(/without a path/i);
  });

  it('validates the development fallback host and protocol', () => {
    delete process.env.APP_ORIGIN;
    process.env.NODE_ENV = 'test';
    expect(requestOrigin(new Headers({ host: '127.0.0.1:3100' }))).toBe('http://127.0.0.1:3100');
    expect(
      requestOrigin(
        new Headers({
          host: 'journal.example.test',
          'x-forwarded-host': 'journal.example.test',
          'x-forwarded-proto': 'https',
        })
      )
    ).toBe('https://journal.example.test');
  });

  it('fails closed for invalid hosts and protocols', () => {
    delete process.env.APP_ORIGIN;
    process.env.NODE_ENV = 'test';
    expect(() =>
      requestOrigin(new Headers({ host: 'attacker.example/path', 'x-forwarded-proto': 'https' }))
    ).toThrow(/host is invalid/i);
    expect(() =>
      requestOrigin(new Headers({ host: 'journal.example.test', 'x-forwarded-proto': 'javascript' }))
    ).toThrow(/protocol is invalid/i);
  });

  it('fails closed in production when APP_ORIGIN is absent', () => {
    delete process.env.APP_ORIGIN;
    process.env.NODE_ENV = 'production';
    expect(() => requestOrigin(new Headers({ host: 'journal.example.test' }))).toThrow(
      /APP_ORIGIN must be set/i
    );
  });
});

describe('same-origin mutation guard', () => {
  beforeEach(() => {
    delete process.env.APP_ORIGIN;
    process.env.NODE_ENV = 'test';
  });

  const request = (headers: Record<string, string> = {}) =>
    new Request('http://127.0.0.1:3100/api/uploads', {
      method: 'POST',
      headers,
    });

  it('accepts same-origin browser requests', () => {
    expect(isSameOriginRequest(request({ origin: 'http://127.0.0.1:3100' }))).toBe(true);
    expect(isSameOriginRequest(request({ 'sec-fetch-site': 'same-origin' }))).toBe(true);
    expect(isSameOriginRequest(request())).toBe(true);
  });

  it('rejects cross-origin, same-site and opaque origins', () => {
    expect(isSameOriginRequest(request({ origin: 'https://attacker.example' }))).toBe(false);
    expect(isSameOriginRequest(request({ origin: 'null' }))).toBe(false);
    expect(isSameOriginRequest(request({ 'sec-fetch-site': 'same-site' }))).toBe(false);
    expect(isSameOriginRequest(request({ 'sec-fetch-site': 'cross-site' }))).toBe(false);
  });

  it('uses the configured public origin when the request URL is internal', () => {
    process.env.APP_ORIGIN = 'https://app.example.test';
    expect(isSameOriginRequest(request({ origin: 'https://app.example.test' }))).toBe(true);
    expect(isSameOriginRequest(request({ origin: 'https://attacker.example' }))).toBe(false);
  });

  it('allows local loopback spellings in development', () => {
    process.env.APP_ORIGIN = 'https://app.example.test';
    expect(isSameOriginRequest(request({ origin: 'http://localhost:3100' }))).toBe(true);
    expect(isSameOriginRequest(request({ origin: 'http://127.0.0.1:3100' }))).toBe(true);
  });

  it('does not allow the local fallback in production', () => {
    process.env.APP_ORIGIN = 'https://app.example.test';
    process.env.NODE_ENV = 'production';
    expect(isSameOriginRequest(request({ origin: 'http://127.0.0.1:3100' }))).toBe(false);
  });
});

describe('Content-Security-Policy header', () => {
  it('omits unsafe-eval in production while allowing it in development', async () => {
    const nextConfig = (await import('../apps/web/next.config')).default;
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      const prodRules = await nextConfig.headers!();
      const prodCsp = prodRules[0]!.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
      expect(prodCsp).toContain("script-src 'self' 'unsafe-inline'");
      expect(prodCsp).not.toContain('unsafe-eval');

      process.env.NODE_ENV = 'development';
      const devRules = await nextConfig.headers!();
      const devCsp = devRules[0]!.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
      expect(devCsp).toContain("'unsafe-eval'");
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});
