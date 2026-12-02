import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { getDb } from '@htt/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public liveness + readiness probe used by the reverse proxy and monitors.
 * Keep the unauthenticated body minimal: no version, database driver, latency,
 * uptime or raw error text.
 */
export async function GET() {
  try {
    await getDb().execute(sql`SELECT 1`);
    return NextResponse.json(
      { status: 'ok', timestamp: new Date().toISOString() },
      { headers: { 'cache-control': 'no-store' } }
    );
  } catch (error) {
    console.error('[health] database readiness check failed', error);
    return NextResponse.json(
      { status: 'degraded', timestamp: new Date().toISOString() },
      { status: 503, headers: { 'cache-control': 'no-store' } }
    );
  }
}
