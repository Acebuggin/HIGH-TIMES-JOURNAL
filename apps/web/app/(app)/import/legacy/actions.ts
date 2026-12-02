'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
import { requireWriteAccess } from '@/lib/entitlement';
import { reverseImport } from '@/lib/services/imports';

/**
 * Reverses a legacy migration batch. Scoped to the signed-in customer and the
 * batch id, so only trades created by that migration are removed.
 */
export async function reverseLegacyMigrationAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const batchId = String(formData.get('batchId') ?? '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(batchId)) {
    redirect('/import/legacy?error=reverse');
  }

  try {
    await requireWriteAccess(user);
  } catch {
    redirect('/import/legacy?error=readonly');
  }

  let removed = 0;
  try {
    removed = await reverseImport(user.id, batchId);
  } catch {
    redirect('/import/legacy?error=reverse');
  }

  revalidatePath('/import');
  revalidatePath('/import/legacy');
  revalidatePath('/ledger');
  redirect(`/import/legacy?reversed=${removed}`);
}
