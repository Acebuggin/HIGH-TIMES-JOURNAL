import type { Metadata } from 'next';
import Link from 'next/link';
import { Notebook as NotebookIcon, Pin, Trash2 } from 'lucide-react';
import { Badge, Button, EmptyState, Field, Input, Notice, Textarea } from '@/components/ui';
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
  const pinned = notes.filter((note) => note.pinned).length;

  return (
    <div>
      <PageHeader
        title="Notebook"
        description={`${notes.length} entr${notes.length === 1 ? 'y' : 'ies'} · observations, rules and pre-session checklists`}
      />

      {params.saved ? <div className="mb-4"><Notice tone="success">Note saved.</Notice></div> : null}
      {params.deleted ? <div className="mb-4"><Notice tone="info">Note deleted.</Notice></div> : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <Panel
          title="Entries"
          description={`${notes.length} total · ${pinned} pinned`}
          className="min-w-0"
          actions={
            <Link
              href="/notebook"
              className="inline-flex h-7 items-center rounded border border-[color:var(--color-line)] px-2 text-[10.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
            >
              Clear editor
            </Link>
          }
        >
          {notes.length === 0 ? (
            <EmptyState
              icon={<NotebookIcon size={22} />}
              title="The notebook is empty"
              description="Use it for market observations, rules you keep forgetting, or a pre-session checklist."
            />
          ) : (
            <ul className="divide-y divide-[color:var(--color-line-soft)]">
              {notes.map((note) => (
                <li
                  key={note.id}
                  className={`group px-1 py-3 first:pt-0 last:pb-0 ${editing?.id === note.id ? 'bg-[color:var(--color-line-soft)]' : ''}`}
                >
                  <div className="flex items-start gap-3 px-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {note.pinned ? <Pin size={11} className="shrink-0 text-[color:var(--color-blue-400)]" aria-label="Pinned" /> : null}
                        <Link
                          href={`/notebook?edit=${note.id}`}
                          className="truncate text-[12.5px] font-medium text-[color:var(--color-ink)] hover:text-[color:var(--color-blue-300)]"
                        >
                          {note.title || 'Untitled note'}
                        </Link>
                        {note.tags.map((tag) => (
                          <Badge key={tag} className="hidden sm:inline-flex">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                        {note.body || 'No content.'}
                      </p>
                      <p className="mt-1 text-[10px] text-[color:var(--color-muted-dim)]">
                        Updated {formatDateTime(note.updatedAt, user.timezone)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Link
                        href={`/notebook?edit=${note.id}`}
                        className="inline-flex h-7 items-center rounded px-2 text-[10.5px] text-[color:var(--color-blue-300)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
                      >
                        Edit
                      </Link>
                      <form action={deleteNoteAction}>
                        <input type="hidden" name="id" value={note.id} />
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-1.5 text-[color:var(--color-loss)]"
                          disabled={!entitlement.active}
                          aria-label={`Delete ${note.title || 'untitled note'}`}
                        >
                          <Trash2 size={12} />
                        </Button>
                      </form>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={editing ? 'Edit note' : 'New note'}
          description={editing ? 'Changes overwrite this entry.' : 'The editor stays focused on one note.'}
          className="xl:sticky xl:top-[72px]"
        >
          <form action={saveNoteAction} className="space-y-3">
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <Field label="Title" htmlFor="title">
              <Input id="title" name="title" defaultValue={editing?.title ?? ''} placeholder="Pre-session checklist" />
            </Field>
            <Field label="Body" htmlFor="body">
              <Textarea id="body" name="body" rows={14} defaultValue={editing?.body ?? ''} placeholder="Write freely — Markdown-style text is fine." />
            </Field>
            <Field label="Tags" htmlFor="tags" hint="comma separated">
              <Input id="tags" name="tags" defaultValue={(editing?.tags ?? []).join(', ')} />
            </Field>
            <label className="flex items-center gap-2 text-[11.5px] text-[color:var(--color-muted)]">
              <input
                type="checkbox"
                name="pinned"
                defaultChecked={editing?.pinned ?? false}
                className="h-4 w-4 rounded border-[color:var(--color-line)] bg-[color:var(--color-canvas)] accent-[color:var(--color-blue-500)]"
              />
              Pin to top
            </label>
            <div className="flex gap-2 pt-1">
              <Button type="submit" className="flex-1" disabled={!entitlement.active}>
                {editing ? 'Save note' : 'Create note'}
              </Button>
              {editing ? (
                <Link
                  href="/notebook"
                  className="inline-flex h-9 items-center rounded-md border border-[color:var(--color-line)] px-3 text-[12px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
                >
                  Cancel
                </Link>
              ) : null}
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
