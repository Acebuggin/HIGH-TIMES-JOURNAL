import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Monitor, ShieldCheck, Smartphone } from 'lucide-react';
import { Badge, Button, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser, listSessions, SESSION_COOKIE, hashToken } from '@/lib/auth/session';
import { revokeOtherSessionsAction, revokeSessionAction } from '@/app/(app)/actions';
import { formatDateTime, relativeTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Active sessions' };

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ revoked?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [sessions, store] = await Promise.all([listSessions(user.id), cookies()]);
  const currentHash = store.get(SESSION_COOKIE)?.value ? hashToken(store.get(SESSION_COOKIE)!.value) : '';

  return (
    <div>
      <PageHeader
        title="Active sessions"
        description="Every device currently signed in to this account. Revoke anything you do not recognise."
      />

      {params.revoked ? <div className="mb-4"><Notice tone="success">Session revoked.</Notice></div> : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Devices" description={`${sessions.length} active session${sessions.length === 1 ? '' : 's'}`}>
          <ul className="divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
            {sessions.map((session) => {
              const isCurrent = session.tokenHash === currentHash;
              const mobile = /iphone|ipad|android/i.test(session.userAgent);
              return (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded border border-[color:var(--color-line)] bg-[color:var(--color-canvas)]">
                      {mobile ? (
                        <Smartphone size={14} className="text-[color:var(--color-blue-300)]" />
                      ) : (
                        <Monitor size={14} className="text-[color:var(--color-blue-300)]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-[12.5px] text-[color:var(--color-ink)]">
                        <span className="truncate">{session.deviceLabel || 'Unknown device'}</span>
                        {isCurrent ? <Badge tone="info">This device</Badge> : null}
                      </p>
                      <p className="mt-0.5 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
                        {session.ipAddress || 'IP unavailable'} · last active {relativeTime(session.lastSeenAt)} · signed in{' '}
                        {formatDateTime(session.createdAt, user.timezone)}
                      </p>
                    </div>
                  </div>
                  {!isCurrent ? (
                    <form action={revokeSessionAction}>
                      <input type="hidden" name="id" value={session.id} />
                      <Button type="submit" variant="danger" size="sm">
                        Revoke
                      </Button>
                    </form>
                  ) : (
                    <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">Current session</span>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>

        <div className="space-y-4">
          <Panel title="Session security" description="How this account stays protected.">
            <ShieldCheck size={15} className="text-[color:var(--color-blue-300)]" />
            <ul className="mt-2 divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)] text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              <li className="py-2">Session tokens are stored hashed; the raw value exists only in your cookie.</li>
              <li className="py-2">Cookies are HTTP-only and SameSite=Lax, and Secure in production.</li>
              <li className="py-2">Sessions expire after 30 days of inactivity.</li>
              <li className="py-2">Changing your password does not silently sign out other devices — revoke them here.</li>
            </ul>
          </Panel>

          <Panel title="Sign out everywhere" description="Every active session is ended.">
            <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Ends every session on every device, including this one. You will need to sign in again.
            </p>
            <form action={revokeOtherSessionsAction} className="mt-3">
              <Button type="submit" variant="danger" size="sm" className="w-full">
                Sign out everywhere
              </Button>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  );
}
