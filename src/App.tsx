import * as React from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { useRouter } from '@/app/router';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { Monogram } from '@/components/layout/Logo';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { TradeFormDialog } from '@/components/trades/TradeForm';
import { TradeDetailDialog } from '@/components/trades/TradeDetail';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { friendlyError } from '@/lib/utils';
import { CommandCenter } from '@/pages/CommandCenter';
import { CalendarPage } from '@/pages/CalendarPage';
import { DayReviewPage } from '@/pages/DayReview';
import { Ledger } from '@/pages/Ledger';
import { Performance } from '@/pages/Performance';
import { Accounts } from '@/pages/Accounts';
import { Playbook } from '@/pages/Playbook';
import { ReviewRoom } from '@/pages/ReviewRoom';
import { Vault } from '@/pages/Vault';
import { ImportCenter } from '@/pages/ImportCenter';
import { Settings } from '@/pages/Settings';

function Splash() {
  return (
    <div className="app-bg flex h-screen flex-col items-center justify-center">
      <div className="flex flex-col items-center">
        <div className="relative">
          <div className="absolute inset-0 rounded-[16px] bg-accent/20 blur-2xl" />
          <Monogram size={58} className="relative" />
        </div>
        <h1 className="mt-4 text-center text-[13px] font-semibold tracking-[0.12em] text-ink">
          HIGH TIMES TRADINGS <span className="text-accent-soft">JOURNAL</span>
        </h1>
        <p className="mt-1 text-[11px] tracking-[0.01em] text-faint">Professional futures journal</p>
        <div className="mt-6 h-[3px] w-36 overflow-hidden rounded-full bg-[#171C27]">
          <div className="h-full w-1/3 animate-[shimmer_1.2s_ease_infinite] rounded-full bg-accent" />
        </div>
        <p className="mt-3 text-[10px] text-faint">Opening local journal…</p>
      </div>
    </div>
  );
}

function Page() {
  const { route } = useRouter();
  switch (route.page) {
    case 'calendar':
      return route.params[0] ? <DayReviewPage /> : <CalendarPage />;
    case 'ledger':
      return <Ledger />;
    case 'performance':
      return <Performance />;
    case 'accounts':
      return <Accounts />;
    case 'playbook':
      return <Playbook />;
    case 'review':
      return <ReviewRoom />;
    case 'vault':
      return <Vault />;
    case 'import':
      return <ImportCenter />;
    case 'settings':
      return <Settings />;
    case 'command':
    default:
      return <CommandCenter />;
  }
}

export default function App() {
  const { ready, error, bootstrap, api, refresh, openTradeForm } = useJournal();
  const { navigate } = useRouter();
  const { toast } = useToast();
  const [retrying, setRetrying] = React.useState(false);

  React.useEffect(() => {
    if (!ready || !bootstrap) return;
    const dispose = api.onMenuAction(async (action) => {
      if (action === 'new-trade') openTradeForm(null);
      else if (action === 'import') navigate('import');
      else if (action === 'settings' || action === 'about') navigate('settings');
      else if (action === 'export') {
        try {
          const result = await api.exportTradesCsv();
          if (result.ok) toast({ title: 'Trades exported', description: result.path, tone: 'success' });
        } catch (exportError) {
          toast({ title: 'Export failed', description: friendlyError(exportError), tone: 'error' });
        }
      } else if (action === 'backup') {
        try {
          const result = await api.createBackup();
          if (result.ok) toast({ title: 'Backup created', description: result.path, tone: 'success' });
        } catch (backupError) {
          toast({ title: 'Backup failed', description: friendlyError(backupError), tone: 'error' });
        }
      }
    });
    return () => dispose();
  }, [api, bootstrap, navigate, openTradeForm, ready, toast]);

  if (!ready) return <Splash />;

  if (error || !bootstrap) {
    return (
      <div className="app-bg flex h-screen items-center justify-center px-6">
        <div className="panel max-w-[480px] px-8 py-8 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#241417] text-neg">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <h1 className="text-[15px] font-semibold text-ink">The journal could not open</h1>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            {error ?? 'The local database is not available.'}
          </p>
          <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
            Your data has not been deleted. Restart the application, or restore a backup from the data folder if the
            problem persists.
          </p>
          <Button
            variant="primary"
            className="mt-4"
            loading={retrying}
            onClick={async () => {
              setRetrying(true);
              try {
                await refresh();
              } finally {
                setRetrying(false);
              }
            }}
          >
            <RefreshCcw className="h-3.5 w-3.5" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-bg flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="page-scroll" className="scroll-thin min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1600px] px-6 py-7 sm:px-7 xl:px-9">
            <Page />
            <div className="mt-12 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pb-5 pt-5 text-[10px] text-faint">
              <span>HIGH TIMES TRADINGS JOURNAL · Track your trades. Master your edge.</span>
              <span className="num">
                Local-first · {bootstrap.accounts.length} accounts · {bootstrap.tradeCount} trades · v
                {bootstrap.appVersion}
              </span>
            </div>
          </div>
        </main>
      </div>

      <TradeFormDialog />
      <TradeDetailDialog />
      <CommandPalette />
    </div>
  );
}
