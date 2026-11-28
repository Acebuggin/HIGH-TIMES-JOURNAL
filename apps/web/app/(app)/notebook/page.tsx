import type { Metadata } from 'next';
import Link from 'next/link';
import { Notebook as NotebookIcon, Pin, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Field, Input, Notice, Textarea } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listNotes } from '@/lib/services/notes';
import { deleteNoteAction, saveNoteAction } from '@/app/(app)/actions';
import { formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Notebook' };

export default async function NotebookPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; saved?: string; deleted?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [notes, entitlement] = await Promise.all([listNotes(user.id), getEntitlement(user)]);
  const editing = params.edit ? notes.find((note) => note.id === params.edit) : undefined;

  return (
    <div>
      <PageHeader title="Notebook" description={`${notes.length} entr${notes.length === 1 ? 'y' : 'ies'} · long-form notes, observations and checklists`} />

      {params.saved ? <div className="mb-4"><Notice tone="success">Note saved.</Notice></div> : null}
      {params.deleted ? <div className="mb-4"><Notice tone="info">Note deleted.</Notice></div> : null}

      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3">
          {notes.length === 0 ? (
            <EmptyState
              icon={<NotebookIcon size={22} />}
              title="The notebook is empty"
              description="Use it for market observations, rules you keep forgetting, or a pre-session checklist."
            />
          ) : (
            notes.map((note) => (
              <Card key={note.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {note.pinned ? <Pin size={12} className="text-[color:var(--color-blue-400)]" /> : null}
                      <h2 className="truncate text-[13.5px] font-semibold text-white">{note.title || 'Untitled note'}</h2>
                    </div>
                    <p className="mt-1 text-[10.5px] text-[color:var(--color-muted-dim)]">
                      Updated {formatDateTime(note.updatedAt, user.timezone)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Link href={`/notebook?edit=${note.id}`} className="text-[11.5px] text-[color:var(--color-blue-300)] hover:text-white">
                      Edit
                    </Link>
                    <form action={deleteNoteAction}>
                      <input type="hidden" name="id" value={note.id} />
                      <Button type="submit" variant="ghost" size="sm" className="text-[color:var(--color-loss)]" disabled={!entitlement.active}>
                        <Trash2 size={12} />
                      </Button>
                    </form>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-[12px] leading-relaxed text-[color:var(--color-muted)]">
                  {note.body.length > 600 ? `${note.body.slice(0, 600)}…` : note.body || 'No content.'}
                </p>
                {note.tags.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {note.tags.map((tag) => (
                      <Badge key={tag}>{tag}</Badge>
                    ))}
                  </div>
                ) : null}
              </Card>
            ))
          )}
        </div>

        <Panel title={editing ? 'Edit note' : 'New note'}>
          <form action={saveNoteAction} className="space-y-3">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <Field label="Title" htmlFor="title">
              <Input id="title" name="title" defaultValue={editing?.title ?? ''} placeholder="Pre-session checklist" />
            </Field>
            <Field label="Body" htmlFor="body">
              <Textarea id="body" name="body" rows={10} defaultValue={editing?.body ?? ''} placeholder="Write freely — Markdown-style text is fine." />
            </Field>
            <Field label="Tags" htmlFor="tags" hint="comma separated">
              <Input id="tags" name="tags" defaultValue={(editing?.tags ?? []).join(', ')} />
            </Field>
            <label className="flex items-center gap-2 text-[12px] text-[color:var(--color-muted)]">
              <input type="checkbox" name="pinned" defaultChecked={editing?.pinned ?? false} className="h-4 w-4 rounded border-[color:var(--color-line)] bg-[#070b14]" />
              Pin to top
            </label>
            <Button type="submit" className="w-full" disabled={!entitlement.active}>
              {editing ? 'Save note' : 'Create note'}
            </Button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
