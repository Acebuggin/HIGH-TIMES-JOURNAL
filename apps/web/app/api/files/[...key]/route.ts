import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { readImage, verifyFileSignature } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Private attachment delivery.
 *
 * Access requires BOTH a valid, unexpired signature for this exact object and a
 * signed-in session whose id matches the owner segment of the key. A leaked URL
 * is useless without the account, and a signed-in user cannot enumerate another
 * customer's keys.
 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: segments } = await params;
  const key = segments.join('/');
  const url = new URL(request.url);
  const exp = url.searchParams.get('exp');
  const sig = url.searchParams.get('sig');

  if (!verifyFileSignature(key, exp, sig)) {
    return new NextResponse('Link expired or invalid.', { status: 403 });
  }

  const user = await getSessionUser();
  if (!user) return new NextResponse('Sign in required.', { status: 401 });

  const ownerSegment = key.split('/')[0];
  if (ownerSegment !== user.id && user.role !== 'admin') {
    return new NextResponse('Not found.', { status: 404 });
  }

  const object = await readImage(key);
  if (!object) return new NextResponse('Not found.', { status: 404 });

  return new NextResponse(new Uint8Array(object.body), {
    status: 200,
    headers: {
      'Content-Type': object.contentType,
      'Content-Length': String(object.body.byteLength),
      'Cache-Control': 'private, max-age=300, no-transform',
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
