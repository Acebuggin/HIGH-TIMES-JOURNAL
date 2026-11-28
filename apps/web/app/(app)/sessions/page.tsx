import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Monitor, ShieldCheck, Smartphone } from 'lucide-react';
import { Badge, Button, Card, Notice } from '@/components/ui';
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
          <ul className="space-y-2">
            {sessions.map((session) => {
              const isCurrent = session.tokenHash === currentHash;
              const mobile = /iphone|ipad|android/i.test(session.userAgent);
              return (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--color-line-soft)] bg-black/20 px-3 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    {mobile ? <Smartphone size={15} className="text-[color:var(--color-blue-400)]" /> : <Monitor size={15} className="text-[color:var(--color-blue-400)]" />}
                    <div>
                      <p className="flex items-center gap-2 text-[12px] text-white">
                        {session.deviceLabel || 'Unknown device'}
                        {isCurrent ? <Badge tone="info">This device</Badge> : null}
                      </p>
                      <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">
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
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Panel>

        <div className="space-y-4">
          <Card className="p-5">
            <ShieldCheck size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13px] font-semibold text-white">Session security</h2>
            <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              <li>· Session tokens are stored hashed; the raw value exists only in your cookie.</li>
              <li>· Cookies are HTTP-only and SameSite=Lax, and Secure in production.</li>
              <li>· Sessions expire after 30 days of inactivity.</li>
              <li>· Changing your password does not silently sign out other devices — revoke them here.</li>
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="text-[13px] font-semibold text-white">Revoke everything else</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Ends every session on every device, including this one. You will need to sign in again.
            </p>
            <form action={revokeOtherSessionsAction} className="mt-3">
              <Button type="submit" variant="danger" size="sm" className="w-full">
                Sign out everywhere
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
