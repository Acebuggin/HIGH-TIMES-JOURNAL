'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { contactSchema } from '@htt/validation';
import { supportMessages } from '@htt/db/schema';
import { getDb } from '@/lib/db';
import { db } from '@/lib/db';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { getSessionUser } from '@/lib/auth/session';
import { sendEmail } from '@/lib/email';

export async function contactAction(formData: FormData): Promise<void> {
  const parsed = contactSchema.safeParse({
    name: formData.get('name') ?? '',
    email: formData.get('email') ?? '',
    subject: formData.get('subject') ?? '',
    message: formData.get('message') ?? '',
  });
  if (!parsed.success) {
    redirect('/contact?error=invalid');
  }

  await db();
  const headerList = await headers();
  const ip = clientIp(headerList);
  const limit = await rateLimit(`contact:${ip}`, 5, 60 * 60);
  if (!limit.allowed) redirect('/contact?error=rate');

  const user = await getSessionUser().catch(() => null);

  await getDb().insert(supportMessages).values({
    userId: user?.id ?? null,
    name: parsed.data.name,
    email: parsed.data.email,
    subject: parsed.data.subject,
    message: parsed.data.message,
  });

  if (process.env.SUPPORT_EMAIL) {
    await sendEmail({
      to: process.env.SUPPORT_EMAIL,
      subject: `[Support] ${parsed.data.subject || 'New message'}`,
      text: `From: ${parsed.data.name} <${parsed.data.email}>\nAccount: ${user?.email ?? 'not signed in'}\n\n${parsed.data.message}`,
    });
  }

  redirect('/contact?sent=1');
}
