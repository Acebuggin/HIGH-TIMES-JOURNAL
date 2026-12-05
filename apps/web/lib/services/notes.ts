import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { notebookEntries } from '@htt/db/schema';
import { db, withTenant } from '@/lib/db';

export interface NotebookEntry {
  id: string;
  title: string;
  body: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

function toEntry(row: typeof notebookEntries.$inferSelect): NotebookEntry {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    tags: row.tags ?? [],
    pinned: row.pinned,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listNotes(userId: string): Promise<NotebookEntry[]> {
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(notebookEntries)
      .where(eq(notebookEntries.userId, userId))
      .orderBy(desc(notebookEntries.pinned), desc(notebookEntries.updatedAt))
  );
  return rows.map(toEntry);
}

export async function saveNote(
  userId: string,
  input: { id?: string; title: string; body: string; tags?: string[]; pinned?: boolean }
): Promise<NotebookEntry> {
  await db();
  return withTenant(userId, async (dbc) => {
    if (input.id) {
      const rows = await dbc
        .update(notebookEntries)
        .set({
          title: input.title.slice(0, 160),
          body: input.body,
          tags: input.tags ?? [],
          pinned: input.pinned ?? false,
          updatedAt: new Date(),
        })
        .where(and(eq(notebookEntries.userId, userId), eq(notebookEntries.id, input.id)))
        .returning();
      if (!rows[0]) throw new Error('Note not found.');
      return toEntry(rows[0]);
    }
    const rows = await dbc
      .insert(notebookEntries)
      .values({
        userId,
        title: input.title.slice(0, 160),
        body: input.body,
        tags: input.tags ?? [],
        pinned: input.pinned ?? false,
      })
      .returning();
    return toEntry(rows[0]!);
  });
}

export async function deleteNote(userId: string, id: string): Promise<void> {
  await db();
  await withTenant(userId, (dbc) =>
    dbc
      .delete(notebookEntries)
      .where(and(eq(notebookEntries.userId, userId), eq(notebookEntries.id, id)))
  );
}
