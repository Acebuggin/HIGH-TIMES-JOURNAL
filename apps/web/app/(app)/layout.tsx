import { redirect } from 'next/navigation';
import { TerminalShell } from '@/components/terminal/shell';
import { getSessionUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { getMaintenanceMode } from '@/lib/services/admin';
import { logoutAction } from '../(auth)/actions';
import { Notice } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const [entitlement, maintenance] = await Promise.all([
    getEntitlement(user),
    getMaintenanceMode().catch(() => false),
  ]);

  return (
    <TerminalShell
      user={{
        displayName: user.displayName,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
      }}
      readOnly={!entitlement.active}
      readOnlyMessage={entitlement.summary}
      logout={logoutAction}
    >
      {maintenance && user.role !== 'admin' ? (
        <div className="mb-4">
          <Notice tone="warn" title="Maintenance mode">
            The platform is in maintenance mode. Data may be temporarily out of date while an administrator
            completes work.
          </Notice>
        </div>
      ) : null}
      {user.suspended ? (
        <div className="mb-4">
          <Notice tone="danger" title="Account suspended">
            Write access is disabled while the account is suspended. Your records remain available to view and
            export, and support can restore access.
          </Notice>
        </div>
      ) : null}
      {children}
    </TerminalShell>
  );
}
