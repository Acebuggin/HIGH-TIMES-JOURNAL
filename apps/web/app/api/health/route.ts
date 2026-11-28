import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { getDb, isEmbeddedDatabase } from '@htt/db';
import { appVersion } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Liveness + readiness probe used by the reverse proxy and deployment scripts. */
export async function GET() {
  const started = Date.now();
  try {
    await getDb().execute(sql`SELECT 1`);
    return NextResponse.json({
      status: 'ok',
      version: appVersion(),
      database: isEmbeddedDatabase() ? 'embedded' : 'postgres',
      latencyMs: Date.now() - started,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'degraded',
        version: appVersion(),
        error: error instanceof Error ? error.message.slice(0, 200) : 'database unavailable',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
