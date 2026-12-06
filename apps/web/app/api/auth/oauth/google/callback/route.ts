import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { signInWithOAuthProvider } from '@/lib/auth/account';
import { requestOrigin } from '@/lib/http-security';
import { clientIp } from '@/lib/rate-limit';

export async function GET(request: NextRequest) {
  const origin = requestOrigin(request.headers);
  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');
  const cookieStore = await cookies();
  const expectedState = cookieStore.get('htt_oauth_state')?.value;
  cookieStore.delete('htt_oauth_state');

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/login?error=oauth_unconfigured&provider=Google', origin));
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/auth/oauth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
    }
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) {
      return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!userRes.ok) {
      return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
    }
    const profile = (await userRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    if (!profile.email || !profile.email_verified) {
      return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
    }

    await signInWithOAuthProvider(
      { provider: 'google', email: profile.email, displayName: profile.name },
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
