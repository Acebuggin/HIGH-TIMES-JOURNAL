import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { requestOrigin } from '@/lib/http-security';

export async function GET(request: NextRequest) {
  const origin = requestOrigin(request.headers);
  const mode = request.nextUrl.searchParams.get('mode') === 'register' ? '/register' : '/login';
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL(`${mode}?error=oauth_unconfigured&provider=Google`, origin)
    );
  }

  const state = randomBytes(24).toString('base64url');
  const cookieStore = await cookies();
  cookieStore.set('htt_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });

  const redirectUri = `${origin}/api/auth/oauth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });

  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
