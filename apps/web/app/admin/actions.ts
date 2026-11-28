'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getSessionUser } from '@/lib/auth/session';
import { clientIp } from '@/lib/rate-limit';
import { setFeatureFlag, setMaintenanceMode, setSuspension } from '@/lib/services/admin';

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'admin') redirect('/dashboard');
  if (!user.mfaEnabled) redirect('/settings?section=security&mfa=required');
  return user;
}

export async function suspendCustomerAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = String(formData.get('userId') ?? '');
  const suspend = String(formData.get('action') ?? '') === 'suspend';
  const reason = String(formData.get('reason') ?? '').slice(0, 500);
  if (!userId) redirect('/admin/customers');
  await setSuspension(admin.id, userId, suspend, reason || 'Administrative action');
  revalidatePath('/admin/customers');
  redirect('/admin/customers?updated=1');
}

export async function toggleFeatureFlagAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = String(formData.get('userId') ?? '');
  const flag = String(formData.get('flag') ?? '');
  const value = String(formData.get('value') ?? '') === 'on';
  if (!userId || !/^[a-z0-9_-]{1,40}$/.test(flag)) redirect('/admin/customers?error=flag');
  await setFeatureFlag(admin.id, userId, flag, value);
  revalidatePath('/admin/customers');
  redirect('/admin/customers?updated=1');
}

export async function toggleMaintenanceAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const enabled = String(formData.get('enabled') ?? '') === 'true';
  const headerList = await headers();
  await setMaintenanceMode(admin.id, enabled);
  void clientIp(headerList);
  revalidatePath('/admin/ops');
  redirect(`/admin/ops?maintenance=${enabled ? 'on' : 'off'}`);
}
