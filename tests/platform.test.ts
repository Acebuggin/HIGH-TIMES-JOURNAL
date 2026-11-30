import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * Support inbox and saved import mappings run against a real PostgreSQL engine
 * (PGlite) so the tenant rules and reply side effects are exercised, not mocked.
 */

process.env.PGLITE_DATA_DIR = path.join(tmpdir(), `htt-platform-test-${randomUUID()}`);
process.env.NODE_ENV = 'test';

let dbModule: typeof import('@htt/db');
let support: typeof import('@/lib/services/support');
let imports: typeof import('@/lib/services/imports');

let adminId = '';
let customerA = '';
let customerB = '';
let openMessageId = '';
let templateA = '';
let templateB = '';

beforeAll(async () => {
  dbModule = await import('@htt/db');
  support = await import('@/lib/services/support');
  imports = await import('@/lib/services/imports');

  await dbModule.ensureSchema();
  const db = dbModule.getDb();

  async function createUser(label: string, role = 'customer') {
    const rows = await db
      .insert(dbModule.schema.users)
      .values({
        email: `${label}-${randomUUID().slice(0, 8)}@example.test`,
        passwordHash: 'scrypt$16384$8$1$AA$AA',
        role,
      })
      .returning({ id: dbModule.schema.users.id });
    return rows[0]!.id;
  }

  adminId = await createUser('support-admin', 'admin');
  customerA = await createUser('support-customer-a');
  customerB = await createUser('support-customer-b');

  const inserted = await db
    .insert(dbModule.schema.supportMessages)
    .values([
      {
        userId: customerA,
        name: 'Customer A',
        email: 'a@example.test',
        subject: 'Import question',
        message: 'My executions file is not detected.',
      },
      {
        name: 'Anonymous visitor',
        email: 'visitor@example.test',
        subject: 'Pricing',
        message: 'Does the trial need a card?',
        status: 'resolved',
        resolvedAt: new Date('2026-01-02T10:00:00.000Z'),
      },
    ])
    .returning({ id: dbModule.schema.supportMessages.id });
  openMessageId = inserted[0]!.id;
});

describe('owner support inbox', () => {
  it('lists open and resolved messages separately', async () => {
    const open = await support.listSupportMessages('open');
    expect(open.map((message) => message.id)).toContain(openMessageId);
    expect(open.every((message) => message.status === 'open')).toBe(true);

    const resolved = await support.listSupportMessages('resolved');
    expect(resolved.some((message) => message.subject === 'Pricing')).toBe(true);

    const all = await support.listSupportMessages('all');
    expect(all.length).toBeGreaterThanOrEqual(2);
  });

  it('refuses an empty reply', async () => {
    await expect(support.replyToSupportMessage(adminId, openMessageId, '   ')).rejects.toThrow(/write a reply/i);
  });

  it('emails the reply, stores it and resolves the message', async () => {
    const result = await support.replyToSupportMessage(
      adminId,
      openMessageId,
      'Send the executions file as CSV and check the Side column mapping.'
    );
    expect(result.provider === 'outbox' || result.provider === 'resend').toBe(true);

    const open = await support.listSupportMessages('open');
    expect(open.some((message) => message.id === openMessageId)).toBe(false);

    const resolved = await support.listSupportMessages('resolved');
    const message = resolved.find((row) => row.id === openMessageId);
    expect(message?.adminReply).toContain('Side column');
    expect(message?.repliedAt).toBeInstanceOf(Date);
    expect(message?.repliedBy).toBe(adminId);

    const audits = await dbModule
      .getDb()
      .select()
      .from(dbModule.schema.auditLogs)
      .where(eq(dbModule.schema.auditLogs.action, 'admin.support_reply'));
    expect(audits.some((entry) => entry.targetId === openMessageId && entry.actorId === adminId)).toBe(true);
  });

  it('reopens and resolves a message without a reply', async () => {
    await support.setSupportStatus(adminId, openMessageId, 'open');
    const reopened = await support.listSupportMessages('open');
    const row = reopened.find((message) => message.id === openMessageId);
    expect(row?.status).toBe('open');
    expect(row?.resolvedAt).toBeNull();

    await support.setSupportStatus(adminId, openMessageId, 'resolved');
    const resolved = await support.listSupportMessages('resolved');
    expect(resolved.find((message) => message.id === openMessageId)?.status).toBe('resolved');
    // The reply itself is preserved when only the status changes.
    expect(resolved.find((message) => message.id === openMessageId)?.adminReply).toContain('Side column');
  });

  it('rejects a status change for an unknown message', async () => {
    await expect(support.setSupportStatus(adminId, randomUUID(), 'resolved')).rejects.toThrow(/not found/i);
  });
});

describe('saved import mappings', () => {
  it('saves a customer mapping and lists it with its kind and columns', async () => {
    const saved = await imports.saveMappingTemplate(customerA, {
      name: 'Tradovate fills',
      kind: 'executions',
      mapping: { symbol: 'Contract', side: 'B/S', quantity: 'Filled Qty', price: 'Fill Price', time: 'Fill Time' },
    });
    templateA = saved.id;
    expect(saved.kind).toBe('executions');

    const list = await imports.listMappingTemplates(customerA);
    const found = list.find((item) => item.id === saved.id);
    expect(found?.name).toBe('Tradovate fills');
    expect(found?.mapping.price).toBe('Fill Price');
  });

  it('upserts by name instead of duplicating', async () => {
    const updated = await imports.saveMappingTemplate(customerA, {
      name: 'Tradovate fills',
      kind: 'executions',
      mapping: { symbol: 'Symbol', side: 'Side', quantity: 'Qty', price: 'Price', time: 'Time' },
    });
    expect(updated.id).toBe(templateA);

    const list = await imports.listMappingTemplates(customerA);
    expect(list.filter((item) => item.name === 'Tradovate fills')).toHaveLength(1);
    expect(list.find((item) => item.id === templateA)?.mapping.symbol).toBe('Symbol');
  });

  it('keeps templates private to the customer who saved them', async () => {
    const savedB = await imports.saveMappingTemplate(customerB, {
      name: 'Customer B mapping',
      kind: 'trades',
      mapping: { symbol: 'Instrument', entryPrice: 'Open', exitPrice: 'Close' },
    });
    templateB = savedB.id;

    const listA = await imports.listMappingTemplates(customerA);
    const listB = await imports.listMappingTemplates(customerB);
    expect(listA.some((item) => item.id === templateB)).toBe(false);
    expect(listB.some((item) => item.id === templateA)).toBe(false);
    expect(listA.some((item) => item.id === templateA)).toBe(true);
  });

  it('will not delete another customer’s template', async () => {
    const removed = await imports.deleteMappingTemplate(customerA, templateB);
    expect(removed).toBe(false);
    const listB = await imports.listMappingTemplates(customerB);
    expect(listB.some((item) => item.id === templateB)).toBe(true);
  });

  it('deletes an owned template', async () => {
    const removed = await imports.deleteMappingTemplate(customerB, templateB);
    expect(removed).toBe(true);
    const listB = await imports.listMappingTemplates(customerB);
    expect(listB.some((item) => item.id === templateB)).toBe(false);
  });

  it('refuses blank names and empty mappings', async () => {
    await expect(
      imports.saveMappingTemplate(customerA, { name: '   ', kind: 'trades', mapping: { symbol: 'Symbol' } })
    ).rejects.toThrow(/name is required/i);
    await expect(imports.saveMappingTemplate(customerA, { name: 'Empty', kind: 'trades', mapping: {} })).rejects.toThrow(
      /mapping is empty/i
    );
  });
});
