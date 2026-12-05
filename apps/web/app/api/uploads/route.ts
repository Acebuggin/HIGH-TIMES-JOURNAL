import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { isSameOriginRequest } from '@/lib/http-security';
import { requireWriteAccess } from '@/lib/entitlement';
import { addTradeImage } from '@/lib/services/images';
import { MAX_IMAGE_BYTES } from '@/lib/storage';
import { rateLimit } from '@/lib/rate-limit';
import type { ImageCategory } from '@htt/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

    try {
      await requireWriteAccess(user);
    } catch {
      return NextResponse.json(
        { error: 'An active membership is required to upload screenshots.' },
        { status: 403 }
      );
    }

    const limit = await rateLimit(`upload:${user.id}`, 120, 60 * 60);
    if (!limit.allowed) {
      return NextResponse.json({ error: 'Too many uploads. Try again shortly.' }, { status: 429 });
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch (error) {
      console.error('[api/uploads] could not parse multipart body', error);
      return NextResponse.json({ error: 'The upload could not be read. Try again.' }, { status: 400 });
    }

    const tradeId = String(form.get('tradeId') ?? '');
    const category = String(form.get('category') ?? 'other') as ImageCategory;
    const file = form.get('file');

    if (!tradeId || !(file instanceof File)) {
      return NextResponse.json({ error: 'A trade and an image are required.' }, { status: 400 });
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Image exceeds the 8 MB limit.' }, { status: 413 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const thumb = form.get('thumb');
    const thumbData =
      thumb instanceof File && thumb.size > 0 && thumb.size <= MAX_IMAGE_BYTES
        ? Buffer.from(await thumb.arrayBuffer())
        : undefined;
    try {
      const image = await addTradeImage(user.id, buffer, {
        tradeId,
        category,
        caption: String(form.get('caption') ?? '').slice(0, 280),
        thumbData,
      });
      return NextResponse.json({ image }, { status: 201 });
    } catch (error) {
      console.error('[api/uploads] image rejected', error);
      const message = error instanceof Error ? error.message : 'Upload failed.';
      const status = message.includes('not found') ? 404 : message.includes('allowance') ? 413 : 400;
      return NextResponse.json({ error: message }, { status });
    }
  } catch (error) {
    // Never leave the browser with an opaque HTML 500: log the stack for the
    // operator and return a JSON body the client (and CI) can report.
    console.error('[api/uploads] unhandled failure', error);
    const detail = error instanceof Error ? error.message : 'Unknown error.';
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === 'production'
            ? 'Upload failed. Try again or contact support.'
            : `Upload failed: ${detail}`,
      },
      { status: 500 }
    );
  }
}
