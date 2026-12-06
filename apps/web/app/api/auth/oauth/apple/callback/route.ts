import { createPrivateKey, createSign } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { signInWithOAuthProvider } from '@/lib/auth/account';
import { requestOrigin } from '@/lib/http-security';
import { clientIp } from '@/lib/rate-limit';

function makeAppleClientSecret(clientId: string, teamId: string, keyId: string, pem: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'ES256', kid: keyId })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: teamId,
      iat: now,
      exp: now + 300,
      aud: 'https://appleid.apple.com',
      sub: clientId,
    })
  ).toString('base64url');
  const signingInput = `${header}.${payload}`;
  const key = createPrivateKey(pem.replace(/\\n/g, '\n'));
  const sig = createSign('SHA256').update(signingInput).sign({ key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `${signingInput}.${sig}`;
}

export async function POST(request: NextRequest) {
  const origin = requestOrigin(request.headers);
  const form = await request.formData();
  const code = String(form.get('code') ?? '');
  const state = String(form.get('state') ?? '');
  const userJson = form.get('user') ? String(form.get('user')) : null;

  const cookieStore = await cookies();
  const expectedState = cookieStore.get('htt_oauth_state')?.value;
  cookieStore.delete('htt_oauth_state');

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
  }

  const clientId = process.env.APPLE_CLIENT_ID?.trim();
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const keyId = process.env.APPLE_KEY_ID?.trim();
  const privateKey = process.env.APPLE_PRIVATE_KEY?.trim();
  if (!clientId || !teamId || !keyId || !privateKey) {
    return NextResponse.redirect(new URL('/login?error=oauth_unconfigured&provider=Apple', origin));
  }

  try {
    const clientSecret = makeAppleClientSecret(clientId, teamId, keyId, privateKey);
    const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${origin}/api/auth/oauth/apple/callback`,
      }),
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
    }
    const tokens = (await tokenRes.json()) as { id_token?: string };
    const idToken = tokens.id_token;
    if (!idToken || idToken.split('.').length < 2) {
      return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
    }
    const claims = JSON.parse(
      Buffer.from(idToken.split('.')[1]!, 'base64url').toString('utf8')
    ) as { email?: string };
    if (!claims.email) {
      return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
    }

    let displayName: string | undefined;
    if (userJson) {
      try {
        const parsed = JSON.parse(userJson) as { name?: { firstName?: string; lastName?: string } };
        const full = [parsed.name?.firstName, parsed.name?.lastName].filter(Boolean).join(' ').trim();
        if (full) displayName = full;
      } catch {
        // ignore malformed user payload
      }
    }

    await signInWithOAuthProvider(
      { provider: 'apple', email: claims.email, displayName },
      {
        ip: clientIp(request.headers),
        userAgent: request.headers.get('user-agent'),
      }
    );

    return NextResponse.redirect(new URL('/dashboard', origin));
  } catch {
    return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
  }
}
