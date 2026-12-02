import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth/session';
import { isSameOriginRequest } from '@/lib/http-security';
import { requireWriteAccess } from '@/lib/entitlement';
import { deleteMappingTemplate, listMappingTemplates, saveMappingTemplate } from '@/lib/services/imports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const saveSchema = z.object({
  name: z.string().min(1).max(60),
  kind: z.enum(['trades', 'executions']),
  mapping: z.record(z.string().max(120)).refine((value) => Object.keys(value).length > 0, 'Mapping is empty.'),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  const templates = await listMappingTemplates(user.id);
  return NextResponse.json({ templates });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    await requireWriteAccess(user);
  } catch {
    return NextResponse.json({ error: 'An active membership is required to save mappings.' }, { status: 403 });
  }

  const parsed = saveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid mapping template.' }, { status: 400 });

  try {
    const template = await saveMappingTemplate(user.id, parsed.data);
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not save the mapping.' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    await requireWriteAccess(user);
  } catch {
    return NextResponse.json({ error: 'An active membership is required to delete mappings.' }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: 'Invalid template id.' }, { status: 400 });
  }
  const removed = await deleteMappingTemplate(user.id, id);
  if (!removed) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
  return NextResponse.json({ removed: true });
}
