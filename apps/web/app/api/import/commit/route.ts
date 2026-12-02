import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth/session';
import { isSameOriginRequest } from '@/lib/http-security';
import { requireWriteAccess } from '@/lib/entitlement';
import { commitImport } from '@/lib/services/imports';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const tradeSchema = z.object({
  accountId: z.string().uuid(),
  symbol: z.string().max(20),
  direction: z.enum(['long', 'short']),
  quantity: z.number().positive(),
  entryPrice: z.number(),
  exitPrice: z.number(),
  entryTime: z.string(),
  exitTime: z.string(),
  stopLoss: z.number().nullable().optional(),
  takeProfit: z.number().nullable().optional(),
  fees: z.number().min(0).optional(),
  financing: z.number().min(-1_000_000).max(1_000_000).optional(),
  swap: z.number().min(-1_000_000).max(1_000_000).optional(),
  funding: z.number().min(-1_000_000).max(1_000_000).optional(),
  brokerPnl: z.number().nullable().optional(),
  strategyId: z.string().nullable().optional(),
  session: z.string().nullable().optional(),
  setupQuality: z.number().int().min(1).max(5).nullable().optional(),
  grade: z.string().max(4).nullable().optional(),
  emotion: z.string().max(40).nullable().optional(),
  notes: z.string().max(20_000).optional(),
  tags: z.array(z.string().max(40)).max(30).optional(),
  mistakes: z.array(z.string().max(80)).max(30).optional(),
  lessons: z.string().max(8000).optional(),
  reviewed: z.boolean().optional(),
});

const bodySchema = z.object({
  accountId: z.string().uuid(),
  filename: z.string().max(240),
  format: z.string().max(120).default('generic'),
  kind: z.string().max(40).default('trades'),
  mapping: z.record(z.string()).default({}),
  rowsRead: z.number().int().min(0).max(1_000_000),
  skipped: z.number().int().min(0).max(1_000_000),
  issues: z.array(z.unknown()).max(5000).default([]),
  trades: z.array(tradeSchema).max(20_000),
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

  const limit = await rateLimit(`import-commit:${user.id}`, 20, 60 * 60);
  if (!limit.allowed) return NextResponse.json({ error: 'Too many commits. Try again shortly.' }, { status: 429 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid commit payload.' }, { status: 400 });
  if (parsed.data.trades.length === 0) {
    return NextResponse.json({ error: 'There are no trades to import.' }, { status: 400 });
  }

  try {
    const result = await commitImport(user.id, {
      accountId: parsed.data.accountId,
      filename: parsed.data.filename,
      format: parsed.data.format,
      kind: parsed.data.kind,
      mapping: parsed.data.mapping,
      rowsRead: parsed.data.rowsRead,
      skipped: parsed.data.skipped,
      issues: parsed.data.issues,
      trades: parsed.data.trades.map((trade) => ({
        ...trade,
        stopLoss: trade.stopLoss ?? null,
        takeProfit: trade.takeProfit ?? null,
        fees: trade.fees ?? 0,
        mistakes: trade.mistakes ?? [],
        tags: trade.tags ?? [],
        lessons: trade.lessons ?? '',
        notes: trade.notes ?? '',
        reviewed: trade.reviewed ?? false,
      })),
    });
    return NextResponse.json({ result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Import failed.' },
      { status: 400 }
    );
  }
}
