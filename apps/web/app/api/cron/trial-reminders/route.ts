import { NextResponse } from 'next/server';
import { sendTrialEndingReminders } from '@/lib/billing/trial';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Called hourly by the host cron. In development (no CRON_SECRET) it is open
 * so the reminder can be exercised locally; production requires the secret.
 */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== 'production';
  return (
    request.headers.get('authorization') === `Bearer ${secret}` ||
    request.headers.get('x-cron-secret') === secret
  );
}

async function handle(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  const result = await sendTrialEndingReminders();
  return NextResponse.json(result);
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
