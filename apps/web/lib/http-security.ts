type HeaderReader = { get(name: string): string | null };

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const HOST_PATTERN = /^(?:\[[0-9a-f:.]+\]|[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::(\d{1,5}))?$/i;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

/**
 * Only same-origin absolute paths are valid post-login destinations.
 * Reject protocol-relative URLs, backslashes and control characters rather
 * than relying on a prefix check such as `startsWith('/')`.
 */
export function safeRedirectPath(value: unknown, fallback = '/dashboard'): string {
  if (typeof value !== 'string') return fallback;
  const path = value.trim();
  if (!path.startsWith('/')) return fallback;
  if (path.startsWith('//')) return fallback;
  if (path.includes('\\')) return fallback;
  if (CONTROL_CHARACTERS.test(path)) return fallback;
  // Some proxies decode these before following the Location header.
  if (/\/(?:%2f|%5c)/i.test(path)) return fallback;
  return path;
}

function normalizeConfiguredOrigin(value: string): string {
  const url = new URL(value);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('APP_ORIGIN must use http or https.');
  }
  if (url.username || url.password) throw new Error('APP_ORIGIN must not contain credentials.');
  if (url.pathname !== '/' || url.search || url.hash) {
    throw new Error('APP_ORIGIN must be an origin without a path, query or fragment.');
  }
  return url.origin;
}

function hostFromHeaders(headers: HeaderReader): string {
  const forwarded = headers.get('x-forwarded-host');
  const raw = (forwarded ?? headers.get('host') ?? '').split(',')[0]!.trim();
  if (!raw) throw new Error('Request host is missing.');
  const match = raw.match(HOST_PATTERN);
  if (!match) throw new Error('Request host is invalid.');
  const port = match[1] ? Number(match[1]) : null;
  if (port != null && (port < 1 || port > 65535)) throw new Error('Request port is invalid.');
  return raw.toLowerCase();
}

function isLoopbackHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';
}

function sameDevelopmentOrigin(origin: URL, requestUrl: URL): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (origin.origin === requestUrl.origin) return true;
  return (
    origin.protocol === requestUrl.protocol &&
    origin.port === requestUrl.port &&
    isLoopbackHostname(origin.hostname) &&
    isLoopbackHostname(requestUrl.hostname)
  );
}

function protocolFromHeaders(headers: HeaderReader, host: string): string {
  const forwarded = headers.get('x-forwarded-proto');
  const raw = forwarded?.split(',')[0]?.trim().toLowerCase();
  if (raw === 'http' || raw === 'https') return raw;
  if (raw) throw new Error('Forwarded protocol is invalid.');
  const hostname = host.replace(/^\[|\](?::\d+)?$/g, '').replace(/:\d+$/, '');
  return LOOPBACK_HOSTS.has(hostname) ? 'http' : 'https';
}

/**
 * Billing redirects must use the configured public origin when available.
 * Production fails closed if it is missing; development may derive a validated
 * origin from the request headers for local fixtures and tunnels.
 */
export function requestOrigin(headers: HeaderReader): string {
  const configured = process.env.APP_ORIGIN?.trim();
  if (configured) return normalizeConfiguredOrigin(configured);
  if (process.env.NODE_ENV === 'production') {
    throw new Error('APP_ORIGIN must be set in production.');
  }
  const host = hostFromHeaders(headers);
  const protocol = protocolFromHeaders(headers, host);
  return new URL(`${protocol}://${host}`).origin;
}

/**
 * Defense-in-depth same-origin check for cookie-authenticated mutation routes.
 * Browser requests normally carry Origin and/or Sec-Fetch-Site; non-browser API
 * clients without either header are left to session authorization and rate limits.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (origin) {
    if (origin === 'null') return false;
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      return false;
    }
    const requestUrl = new URL(request.url);
    const configured = process.env.APP_ORIGIN?.trim();
    try {
      if (configured) {
        const expected = normalizeConfiguredOrigin(configured);
        if (parsed.origin === expected) return true;
        // Local development and tests may deliberately run against a different
        // origin than the configured production public origin.
        return sameDevelopmentOrigin(parsed, requestUrl);
      }
      return sameDevelopmentOrigin(parsed, requestUrl);
    } catch {
      return false;
    }
  }

  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  return true;
}
