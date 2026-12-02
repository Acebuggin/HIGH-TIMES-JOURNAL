import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { trades } from '@htt/db/schema';
import { getDb } from '@/lib/db';
import { db } from '@/lib/db';
import { getSessionUser } from '@/lib/auth/session';
import { isSameOriginRequest } from '@/lib/http-security';
import { requireWriteAccess } from '@/lib/entitlement';
import { listInstruments } from '@/lib/services/instruments';
import { assertAccountOwned } from '@/lib/services/accounts';
import { analyzeCsv, buildImportPreview, emptyPreview, parseCsv } from '@htt/import';
import type { ImportMapping, ImportOptions } from '@htt/engine';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  files: z
    .array(z.object({ name: z.string().max(240), text: z.string().max(20_000_000) }))
    .min(1)
    .max(10),
  accountId: z.string().uuid(),
  commissionMode: z.enum(['from-file', 'default', 'none']).default('from-file'),
  /** Legacy account name → destination account id. */
  accountMapping: z.record(z.string().max(120), z.string().uuid()).optional(),
  mappings: z
    .array(
      z.object({
        fileName: z.string(),
        kind: z.enum(['trades', 'executions', 'unknown']),
        mapping: z.record(z.string()),
      })
    )
    .optional(),
});

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    await requireWriteAccess(user);
  } catch {
    return NextResponse.json({ error: 'An active membership is required to import trades.' }, { status: 403 });
  }

  const limit = await rateLimit(`import:${user.id}`, 40, 60 * 60);
  if (!limit.allowed) return NextResponse.json({ error: 'Too many import attempts. Try again shortly.' }, { status: 429 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid import payload.' }, { status: 400 });

  await db();
  try {
    const destinationIds = new Set([parsed.data.accountId, ...Object.values(parsed.data.accountMapping ?? {})]);
    for (const accountId of destinationIds) {
      await assertAccountOwned(user.id, accountId);
    }
  } catch {
    return NextResponse.json({ error: 'Trading account not found.' }, { status: 404 });
  }

  const instruments = await listInstruments(user.id);
  const analyses = parsed.data.files.map((file) => analyzeCsv(file));
  const effective = analyses.map((analysis) => {
    const override = parsed.data.mappings?.find((entry) => entry.fileName === analysis.fileName);
    return {
      fileName: analysis.fileName,
      kind: override?.kind ?? analysis.kind,
      mapping: (override?.mapping ?? analysis.mapping) as ImportMapping,
    };
  });

  const existing = await getDb()
    .select({ key: trades.dedupeKey })
    .from(trades)
    .where(eq(trades.userId, user.id));
  const existingKeys = new Set(existing.map((row) => row.key));

  const sourceAccounts = new Set<string>();
  for (let index = 0; index < parsed.data.files.length; index++) {
    const accountHeader = effective[index]?.mapping.account;
    if (!accountHeader) continue;
    const parsedFile = parseCsv(parsed.data.files[index]!.text);
    for (const row of parsedFile.rows) {
      const name = String(row[accountHeader] ?? '').trim();
      if (name) sourceAccounts.add(name.slice(0, 120));
      if (sourceAccounts.size >= 50) break;
    }
  }

  const options: ImportOptions = {
    accountId: parsed.data.accountId,
    timezone: user.timezone,
    defaultFees: 0,
    strategyId: null,
    session: null,
    commissionMode: parsed.data.commissionMode,
    accountIdsByName: parsed.data.accountMapping,
  };

  let preview;
  try {
    preview = buildImportPreview(parsed.data.files, effective, options, instruments, existingKeys);
  } catch {
    preview = emptyPreview();
  }

  return NextResponse.json({
    analyses: analyses.map((analysis, index) => ({
      ...analysis,
      kind: effective[index]!.kind,
      mapping: effective[index]!.mapping,
    })),
    preview,
    sourceAccounts: [...sourceAccounts],
    instrumentCount: instruments.length,
  });
}
