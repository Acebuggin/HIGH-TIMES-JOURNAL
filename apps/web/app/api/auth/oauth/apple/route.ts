import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { requestOrigin } from '@/lib/http-security';

export async function GET(request: NextRequest) {
  const origin = requestOrigin(request.headers);
  const mode = request.nextUrl.searchParams.get('mode') === 'register' ? '/register' : '/login';
  const clientId = process.env.APPLE_CLIENT_ID?.trim();
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const keyId = process.env.APPLE_KEY_ID?.trim();
  const privateKey = process.env.APPLE_PRIVATE_KEY?.trim();

  if (!clientId || !teamId || !keyId || !privateKey) {
    return NextResponse.redirect(
      new URL(`${mode}?error=oauth_unconfigured&provider=Apple`, origin)
    );
  }

  const state = randomBytes(24).toString('base64url');
  const cookieStore = await cookies();
  cookieStore.set('htt_oauth_state', state, {
    httpOnly: true,
    sameSite: 'none',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });

  const redirectUri = `${origin}/api/auth/oauth/apple/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    response_mode: 'form_post',
    scope: 'name email',
    state,
  });

  return NextResponse.redirect(`https://appleid.apple.com/auth/authorize?${params.toString()}`);
}
