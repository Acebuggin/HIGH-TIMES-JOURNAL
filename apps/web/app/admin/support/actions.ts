'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth/session';
import { replyToSupportMessage, setSupportStatus } from '@/lib/services/support';

export async function replySupportAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const messageId = String(formData.get('messageId') ?? '');
  const reply = String(formData.get('reply') ?? '');
  if (!messageId) redirect('/admin/support');

  let delivered = false;
  try {
    const result = await replyToSupportMessage(admin.id, messageId, reply);
    delivered = result.delivered;
  } catch {
    redirect('/admin/support?error=reply');
  }

  revalidatePath('/admin/support');
  revalidatePath('/admin');
  redirect(`/admin/support?replied=${delivered ? 'delivered' : 'outbox'}`);
}

export async function supportStatusAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const messageId = String(formData.get('messageId') ?? '');
  const status = String(formData.get('status') ?? '') === 'resolved' ? 'resolved' : 'open';
  if (!messageId) redirect('/admin/support');

  try {
    await setSupportStatus(admin.id, messageId, status);
  } catch {
    redirect('/admin/support?error=status');
  }

  revalidatePath('/admin/support');
  revalidatePath('/admin');
  redirect(`/admin/support?status=${status}`);
}
