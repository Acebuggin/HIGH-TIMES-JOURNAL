import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, Notice, Textarea } from '@/components/ui';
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-white">Support inbox</h1>
        <div className="flex gap-1">
          {FILTERS.map((item) => (
            <Link
              key={item.value}
              href={`/admin/support?status=${item.value}`}
              className={`rounded-lg border px-3 py-1.5 text-[11.5px] ${
                status === item.value
                  ? 'border-[color:var(--color-blue-500)]/50 bg-[color:var(--color-blue-500)]/10 text-white'
                  : 'border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      {params.replied ? (
        <div className="mb-4">
          <Notice tone="success">
            {params.replied === 'delivered'
              ? 'Reply sent and the message is resolved.'
              : 'Reply saved. No email provider is configured locally, so the message was written to the outbox.'}
          </Notice>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-4">
          <Notice tone="danger">
            {params.error === 'reply' ? 'The reply could not be sent. Check the message and try again.' : 'That status change failed.'}
          </Notice>
        </div>
      ) : null}

      {messages.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-[13px] text-white">Nothing here</p>
          <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
            {status === 'open' ? 'No open messages. The queue is clear.' : 'No messages match this filter.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {messages.map((message) => (
            <Card key={message.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-white">
                    {message.subject || 'No subject'}{' '}
                    <span className="font-normal text-[color:var(--color-muted)]">from {message.name || 'unnamed'}</span>
                  </p>
                  <p className="mt-0.5 break-all text-[10.5px] text-[color:var(--color-muted-dim)]">
                    {message.email} · {formatDateTime(message.createdAt)} · {message.userId ? `account ${message.userId.slice(0, 8)}` : 'not signed in'}
                  </p>
                </div>
                <Badge tone={message.status === 'open' ? 'warn' : 'gain'}>{message.status}</Badge>
              </div>

              <p className="mt-3 whitespace-pre-wrap rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-3 text-[12px] leading-relaxed text-[color:var(--color-muted)]">
                {message.message}
              </p>

              {message.adminReply ? (
                <div className="mt-3 rounded-lg border border-[color:var(--color-blue-500)]/25 bg-[color:var(--color-blue-500)]/[0.06] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-[color:var(--color-blue-300)]">
                    Replied {message.repliedAt ? formatDateTime(message.repliedAt) : ''}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-white">{message.adminReply}</p>
                </div>
              ) : null}

              <form action={replySupportAction} className="mt-3 space-y-2">
                <input type="hidden" name="messageId" value={message.id} />
                <Textarea
                  name="reply"
                  rows={3}
                  maxLength={6000}
                  required
                  placeholder={`Reply to ${message.email} — this is emailed and resolves the message.`}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" size="sm">
                    Send reply
                  </Button>
                  <Link
                    href={`mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent(`Re: ${message.subject || 'Support request'}`)}`}
                    className="text-[11px] text-[color:var(--color-blue-300)] hover:text-white"
                  >
                    Open in mail client
                  </Link>
                </div>
              </form>

              <form action={supportStatusAction} className="mt-2">
                <input type="hidden" name="messageId" value={message.id} />
                <input type="hidden" name="status" value={message.status === 'open' ? 'resolved' : 'open'} />
                <Button type="submit" size="sm" variant="ghost">
                  {message.status === 'open' ? 'Mark resolved without reply' : 'Reopen message'}
                </Button>
              </form>
            </Card>
          ))}
        </div>
      )}

      <p className="mt-4 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
        Replies are sent to the address supplied in the contact form. The customer&apos;s journal content is not
        available here, so support never reads private trades or screenshots.
      </p>
    </div>
  );
}
