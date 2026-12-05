import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Notice, Textarea } from '@/components/ui';
import { PageHeader } from '@/components/terminal/widgets';
import { listSupportMessages } from '@/lib/services/support';
import { formatDateTime } from '@/lib/utils';
import { requireAdmin } from '@/lib/auth/session';
import { replySupportAction, supportStatusAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin support inbox' };

const FILTERS = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
] as const;

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; replied?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const status = FILTERS.find((item) => item.value === params.status)?.value ?? 'open';
  const messages = await listSupportMessages(status);

  return (
    <div>
      <PageHeader
        title="Support inbox"
        description="Contact messages only. Journal content is never available from this console."
        actions={
          <nav aria-label="Support status filter" className="flex items-center gap-1">
            {FILTERS.map((item) => (
              <Link
                key={item.value}
                href={`/admin/support?status=${item.value}`}
                aria-current={status === item.value ? 'page' : undefined}
                className={`flex h-8 items-center rounded-md border px-2.5 text-[11.5px] ${
                  status === item.value
                    ? 'border-[color:var(--color-blue-500)]/50 bg-[color:var(--color-blue-500)]/10 text-[color:var(--color-ink)]'
                    : 'border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        }
      />

      {params.replied ? (
        <div className="mb-3">
          <Notice tone="success">
            {params.replied === 'delivered'
              ? 'Reply sent and the message is resolved.'
              : 'Reply saved. No email provider is configured locally, so the message was written to the outbox.'}
          </Notice>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-3">
          <Notice tone="danger">
            {params.error === 'reply'
              ? 'The reply could not be sent. Check the message and try again.'
              : 'That status change failed.'}
          </Notice>
        </div>
      ) : null}

      {messages.length === 0 ? (
        <div className="surface px-6 py-10 text-center">
          <p className="text-[13px] font-medium text-[color:var(--color-ink)]">Nothing here</p>
          <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
            {status === 'open' ? 'No open messages. The queue is clear.' : 'No messages match this filter.'}
          </p>
        </div>
      ) : (
        <div className="surface overflow-hidden p-0">
          {messages.map((message) => (
            <article
              key={message.id}
              className="border-b border-[color:var(--color-line-soft)] p-4 last:border-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-[color:var(--color-ink)]">
                    {message.subject || 'No subject'}{' '}
                    <span className="font-normal text-[color:var(--color-muted)]">
                      from {message.name || 'unnamed'}
                    </span>
                  </p>
                  <p className="mt-0.5 break-all text-[10px] text-[color:var(--color-muted-dim)]">
                    {message.email} · {formatDateTime(message.createdAt)} ·{' '}
                    {message.userId ? `account ${message.userId.slice(0, 8)}` : 'not signed in'}
                  </p>
                </div>
                <Badge tone={message.status === 'open' ? 'warn' : 'gain'}>{message.status}</Badge>
              </div>

              <p className="mt-2.5 whitespace-pre-wrap rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] p-3 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                {message.message}
              </p>

              {message.adminReply ? (
                <div className="mt-2.5 rounded border border-[color:var(--color-blue-500)]/25 bg-[color:var(--color-blue-500)]/[0.05] p-3">
                  <p className="text-[9.5px] uppercase tracking-[0.1em] text-[color:var(--color-blue-300)]">
                    Replied {message.repliedAt ? formatDateTime(message.repliedAt) : ''}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-[11.5px] leading-relaxed text-[color:var(--color-ink)]">
                    {message.adminReply}
                  </p>
                </div>
              ) : null}

              <form action={replySupportAction} className="mt-2.5 space-y-2">
                <input type="hidden" name="messageId" value={message.id} />
                <Textarea
                  name="reply"
                  rows={3}
                  maxLength={6000}
                  required
                  aria-label={`Reply to ${message.email}`}
                  placeholder={`Reply to ${message.email} — this is emailed and resolves the message.`}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" size="sm">
                    Send reply
                  </Button>
                  <Link
                    href={`mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent(`Re: ${message.subject || 'Support request'}`)}`}
                    className="text-[10.5px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
                  >
                    Open in mail client
                  </Link>
                </div>
              </form>

              <form action={supportStatusAction} className="mt-1.5">
                <input type="hidden" name="messageId" value={message.id} />
                <input type="hidden" name="status" value={message.status === 'open' ? 'resolved' : 'open'} />
                <Button type="submit" size="sm" variant="ghost">
                  {message.status === 'open' ? 'Mark resolved without reply' : 'Reopen message'}
                </Button>
              </form>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
