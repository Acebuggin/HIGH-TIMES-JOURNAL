'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { startCheckout } from '@/lib/billing/service';
import { planFromId } from '@/lib/billing/plans';

export async function checkoutAction(formData: FormData): Promise<void> {
  const plan = planFromId(String(formData.get('plan') ?? ''));
  if (!plan) redirect('/pricing?error=plan');

  const user = await getSessionUser();
  if (!user) redirect(`/register?plan=${plan}`);

  const headerList = await headers();
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host') ?? '127.0.0.1:3100';
  const proto = headerList.get('x-forwarded-proto') ?? (host.startsWith('127.0.0.1') ? 'http' : 'https');
  const origin = `${proto}://${host}`;

  let url: string;
  try {
    const result = await startCheckout(user, plan, origin);
    url = result.url;
  } catch {
    redirect('/pricing?error=billing');
  }
  redirect(url);
}
