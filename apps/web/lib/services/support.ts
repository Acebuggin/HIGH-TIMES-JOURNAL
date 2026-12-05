import 'server-only';
import { desc, eq } from 'drizzle-orm';
import { supportMessages } from '@htt/db/schema';
import { getSystemDb } from '@/lib/db';
import { systemDb } from '@/lib/db';
import { audit } from '@/lib/audit';
import { sendEmail } from '@/lib/email';

export type SupportStatus = 'open' | 'resolved';

/**
 * Owner-only support inbox. Messages are customer-submitted contact form
 * entries; replies are written by the owner and emailed to the address on the
 * message. Nothing here is exposed to customers other than the reply email.
 */
export async function listSupportMessages(status: 'open' | 'resolved' | 'all' = 'open', limit = 100) {
  await systemDb();
  const dbc = getSystemDb();
  const bounded = Math.min(Math.max(limit, 1), 200);
  if (status === 'all') {
    return dbc.select().from(supportMessages).orderBy(desc(supportMessages.createdAt)).limit(bounded);
  }
  return dbc
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.status, status))
    .orderBy(desc(supportMessages.createdAt))
    .limit(bounded);
}

export async function replyToSupportMessage(
  adminId: string,
  messageId: string,
  reply: string
): Promise<{ delivered: boolean; provider: string }> {
  await systemDb();
  const body = reply.trim().slice(0, 6000);
  if (!body) throw new Error('Write a reply before sending.');

  const rows = await getSystemDb().select().from(supportMessages).where(eq(supportMessages.id, messageId)).limit(1);
  const message = rows[0];
  if (!message) throw new Error('Support message not found.');

  const result = await sendEmail({
    to: message.email,
    subject: `Re: ${message.subject || 'Your HIGH TIMES TRADINGS support request'}`,
    text: body,
  });

  const now = new Date();
  await getSystemDb()
    .update(supportMessages)
    .set({ adminReply: body, repliedAt: now, repliedBy: adminId, status: 'resolved', resolvedAt: now })
    .where(eq(supportMessages.id, messageId));

  await audit({
    actorId: adminId,
    actorRole: 'admin',
    action: 'admin.support_reply',
    targetType: 'support_message',
    targetId: messageId,
    metadata: { delivered: result.delivered, provider: result.provider },
  });

  return { delivered: result.delivered, provider: result.provider };
}

export async function setSupportStatus(
  adminId: string,
  messageId: string,
  status: SupportStatus
): Promise<void> {
  await systemDb();
  const rows = await getSystemDb().select({ id: supportMessages.id }).from(supportMessages).where(eq(supportMessages.id, messageId)).limit(1);
  if (!rows[0]) throw new Error('Support message not found.');

  await getSystemDb()
    .update(supportMessages)
    .set({ status, resolvedAt: status === 'resolved' ? new Date() : null })
    .where(eq(supportMessages.id, messageId));

  await audit({
    actorId: adminId,
    actorRole: 'admin',
    action: status === 'resolved' ? 'admin.support_resolve' : 'admin.support_reopen',
    targetType: 'support_message',
    targetId: messageId,
  });
}
