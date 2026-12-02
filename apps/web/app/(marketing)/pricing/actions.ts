'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { requestOrigin } from '@/lib/http-security';
import { startCheckout } from '@/lib/billing/service';
import { planFromId } from '@/lib/billing/plans';

export async function checkoutAction(formData: FormData): Promise<void> {
  const plan = planFromId(String(formData.get('plan') ?? ''));
  if (!plan) redirect('/pricing?error=plan');

  const user = await getSessionUser();
  if (!user) redirect(`/register?plan=${plan}`);

  let url: string;
  try {
    const origin = requestOrigin(await headers());
    const result = await startCheckout(user, plan, origin);
    url = result.url;
  } catch {
    redirect('/pricing?error=billing');
  }
  redirect(url);
}
