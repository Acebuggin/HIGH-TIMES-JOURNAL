import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth/session';
import { isSameOriginRequest } from '@/lib/http-security';
import { requireWriteAccess } from '@/lib/entitlement';
import { removeImage, updateImage } from '@/lib/services/images';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  caption: z.string().max(280).optional(),
  category: z
    .enum(['before-entry', 'entry', 'management', 'exit', 'higher-timeframe', 'setup', 'mistake', 'other'])
    .optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    await requireWriteAccess(user);
  } catch {
    return NextResponse.json({ error: 'Membership required.' }, { status: 403 });
  }

  const { id } = await params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid update.' }, { status: 400 });

  try {
    const image = await updateImage(user.id, id, parsed.data);
    return NextResponse.json({ image });
  } catch {
    return NextResponse.json({ error: 'Screenshot not found.' }, { status: 404 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    await requireWriteAccess(user);
  } catch {
    return NextResponse.json({ error: 'Membership required.' }, { status: 403 });
  }
  const { id } = await params;
  await removeImage(user.id, id);
  return NextResponse.json({ ok: true });
}
