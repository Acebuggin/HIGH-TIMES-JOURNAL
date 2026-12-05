import 'server-only';
import { auditLogs } from '@htt/db/schema';
import { getSystemDb } from '@/lib/db';

export interface AuditInput {
  actorId?: string | null;
  actorRole?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}

/**
 * Administrative audit trail. Every privileged action (plan changes,
 * suspensions, support access, maintenance toggles) is recorded here with the
 * acting user, target and request metadata.
 */
export async function audit(input: AuditInput): Promise<void> {
  try {
    await getSystemDb()
      .insert(auditLogs)
      .values({
        actorId: input.actorId ?? null,
        actorRole: input.actorRole ?? 'system',
        action: input.action,
        targetType: input.targetType ?? '',
        targetId: input.targetId ?? '',
        metadata: input.metadata ?? {},
        ipAddress: (input.ip ?? '').slice(0, 100),
      });
  } catch (error) {
    console.error('[audit] failed to record event', input.action, error);
  }
}
