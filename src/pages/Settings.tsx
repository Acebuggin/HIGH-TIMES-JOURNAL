import * as React from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FolderOpen,
  HardDrive,
  Info,
  Plus,
  Power,
  RefreshCcw,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { PageHeader, Panel, PanelHeader } from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/ui/toast';
import { DEFAULT_SETTINGS, TIMEZONES } from '@/shared/instruments';
import type { DatabaseInfo, Instrument, Settings as SettingsType } from '@/shared/types';
import { bytes, cn, formatDate, friendlyError, money } from '@/lib/utils';

const DATE_FORMATS = [
  { value: 'MMM d, yyyy', label: 'Sep 24, 2026' },
  { value: 'MM/dd/yyyy', label: '09/24/2026' },
  { value: 'dd/MM/yyyy', label: '24/09/2026' },
  { value: 'yyyy-MM-dd', label: '2026-09-24' },
];

const EMPTY_INSTRUMENT: Instrument = {
  symbol: '',
  name: '',
  tickSize: 0.25,
  tickValue: 5,
  pointValue: 20,
  defaultFees: 4.2,
  sector: 'Custom',
  isCustom: true,
};

export function Settings() {
  const { api, bootstrap, settings, accounts, instruments, updateSettings, saveInstrument, refresh, isDemo } =
    useJournal();
  const { toast } = useToast();
  const [draft, setDraft] = React.useState<SettingsType>(settings);
  const [saving, setSaving] = React.useState(false);
  const [dbInfo, setDbInfo] = React.useState<DatabaseInfo | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [instrument, setInstrument] = React.useState<Instrument | null>(null);
  const [instrumentError, setInstrumentError] = React.useState<string | null>(null);
  const [deleteInstrument, setDeleteInstrument] = React.useState<Instrument | null>(null);
  const [wipeOpen, setWipeOpen] = React.useState(false);
  const [wipeText, setWipeText] = React.useState('');
  const [restoreConfirm, setRestoreConfirm] = React.useState(false);
  const [uninstallOpen, setUninstallOpen] = React.useState(false);
  const canUninstall = bootstrap?.platform === 'win32';

  React.useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const loadDbInfo = React.useCallback(async () => {
    try {
      setDbInfo(await api.dbInfo());
    } catch {
      setDbInfo(null);
    }
  }, [api]);

  React.useEffect(() => {
    void loadDbInfo();
  }, [loadDbInfo]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);

  const save = async () => {
    setSaving(true);
    try {
      await updateSettings(draft);
      toast({ title: 'Settings saved', tone: 'success' });
    } catch (error) {
      toast({ title: 'Could not save settings', description: friendlyError(error), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const saveInstrumentChanges = async () => {
    if (!instrument) return;
    if (!instrument.symbol.trim()) {
      setInstrumentError('Symbol is required.');
      return;
    }
    if (!(instrument.tickSize > 0) || !(instrument.pointValue > 0)) {
      setInstrumentError('Tick size and point value must be greater than zero.');
      return;
    }
    try {
      await saveInstrument(instrument);
      toast({ title: 'Instrument saved', tone: 'success' });
      setInstrument(null);
      setInstrumentError(null);
    } catch (error) {
      setInstrumentError(friendlyError(error));
    }
  };

  const runDataAction = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    try {
      await action();
      await loadDbInfo();
    } catch (error) {
      toast({ title: 'Action failed', description: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const exportCsv = () =>
    runDataAction('export', async () => {
      const result = await api.exportTradesCsv();
      if (result.ok) {
        toast({
          title: 'Trades exported',
          description: isDemo ? 'CSV downloaded from the preview.' : result.path,
          tone: 'success',
        });
      }
    });

  const createBackup = () =>
    runDataAction('backup', async () => {
      const result = await api.createBackup();
      if (result.ok) {
        toast({
          title: 'Backup created',
          description: result.path,
          tone: 'success',
        });
      }
    });

  const restoreBackup = () =>
    runDataAction('restore', async () => {
      const result = await api.restoreBackup();
      if (!result.ok) {
        toast({
          title: 'Restore not completed',
          description: result.error ?? 'No backup was selected.',
          tone: 'error',
        });
        return;
      }
      await refresh();
      toast({
        title: 'Journal restored',
        description: `${result.restored ?? 0} trades restored from the selected backup.`,
        tone: 'success',
      });
    });

  const wipe = () =>
    runDataAction('wipe', async () => {
      await api.wipeData();
      await refresh();
      setWipeOpen(false);
      setWipeText('');
      toast({ title: 'Journal data deleted', description: 'Accounts, strategies and settings were kept.', tone: 'success' });
    });

  return (
    <div className="page-enter">
      <PageHeader
        title="Settings"
        subtitle="Preferences, instrument specifications, local data and installation controls."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDraft(settings)} disabled={!dirty || saving}>
              Discard
            </Button>
            <Button variant="primary" size="md" onClick={save} loading={saving} disabled={!dirty}>
              <Save className="h-3.5 w-3.5" />
              Save changes
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <Panel>
            <PanelHeader title="General" subtitle="Identity, timezone and display formatting" />
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <div>
                <label className="field-label">Your name</label>
                <Input
                  value={draft.displayName}
                  onChange={(event) => setDraft({ ...draft, displayName: event.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="field-label">Firm / desk label</label>
                <Input
                  value={draft.firmName}
                  onChange={(event) => setDraft({ ...draft, firmName: event.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="field-label">Display timezone</label>
                <Select
                  value={draft.timezone}
                  onValueChange={(value) => setDraft({ ...draft, timezone: value })}
                  options={TIMEZONES.map((zone) => ({ value: zone, label: zone.replace('_', ' ') }))}
                />
                <p className="mt-1 text-[9.5px] text-[#71717A]">
                  Used for calendar grouping, trade times and DST-aware conversion.
                </p>
              </div>
              <div>
                <label className="field-label">Currency</label>
                <Select
                  value={draft.currency}
                  onValueChange={(value) => setDraft({ ...draft, currency: value })}
                  options={[
                    { value: 'USD', label: 'USD — US Dollar' },
                    { value: 'EUR', label: 'EUR — Euro' },
                    { value: 'GBP', label: 'GBP — British Pound' },
                  ]}
                />
              </div>
              <div>
                <label className="field-label">Date format</label>
                <Select
                  value={draft.dateFormat}
                  onValueChange={(value) => setDraft({ ...draft, dateFormat: value })}
                  options={DATE_FORMATS}
                />
              </div>
              <div>
                <label className="field-label">Week starts on</label>
                <Select
                  value={String(draft.firstDayOfWeek)}
                  onValueChange={(value) => setDraft({ ...draft, firstDayOfWeek: Number(value) as 0 | 1 })}
                  options={[
                    { value: '0', label: 'Sunday' },
                    { value: '1', label: 'Monday' },
                  ]}
                />
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Trading defaults" subtitle="Applied to new manual entries and imports" />
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <div>
                <label className="field-label">Default account</label>
                <Select
                  value={draft.defaultAccountId ?? ''}
                  onValueChange={(value) => setDraft({ ...draft, defaultAccountId: value || null })}
                  options={[{ value: '', label: 'No default' }, ...accounts.map((account) => ({ value: account.id, label: `${account.firm ? `${account.firm} · ` : ''}${account.name}` }))]}
                />
              </div>
              <div>
                <label className="field-label">Default instrument</label>
                <Select
                  value={draft.defaultInstrument}
                  onValueChange={(value) => setDraft({ ...draft, defaultInstrument: value })}
                  options={instruments.map((entry) => ({ value: entry.symbol, label: `${entry.symbol} · ${entry.name}` }))}
                />
              </div>
              <div>
                <label className="field-label">Default fees per contract</label>
                <Input
                  type="number"
                  step="0.01"
                  className="input-mono"
                  value={String(draft.defaultFees)}
                  onChange={(event) => setDraft({ ...draft, defaultFees: Number(event.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="field-label">Default risk per trade ($)</label>
                <Input
                  type="number"
                  step="1"
                  className="input-mono"
                  value={String(draft.defaultRisk)}
                  onChange={(event) => setDraft({ ...draft, defaultRisk: Number(event.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="field-label">Session start</label>
                <Input
                  type="time"
                  className="input-mono"
                  value={draft.sessionStart}
                  onChange={(event) => setDraft({ ...draft, sessionStart: event.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Session end</label>
                <Input
                  type="time"
                  className="input-mono"
                  value={draft.sessionEnd}
                  onChange={(event) => setDraft({ ...draft, sessionEnd: event.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-line-soft px-4 py-2.5">
              <p className="text-[9.5px] text-[#71717A]">
                Trades closed at or after the session end are assigned to the next trading day. Use 00:00 for calendar-day grouping.
              </p>
              <Button variant="ghost" size="sm" onClick={() => setDraft({ ...DEFAULT_SETTINGS, defaultAccountId: draft.defaultAccountId })}>
                Reset defaults
              </Button>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Instrument specifications"
              subtitle="Tick size, tick value and point value drive every P&L calculation"
              actions={
                <Button variant="secondary" size="sm" onClick={() => { setInstrument({ ...EMPTY_INSTRUMENT }); setInstrumentError(null); }}>
                  <Plus className="h-3 w-3" /> Add instrument
                </Button>
              }
            />
            <div className="scroll-thin max-h-[360px] overflow-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Symbol</th>
                    <th>Name</th>
                    <th className="text-right">Tick</th>
                    <th className="text-right">Tick value</th>
                    <th className="text-right">Point value</th>
                    <th className="text-right">Fees</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {instruments.map((entry) => (
                    <tr key={entry.symbol}>
                      <td className="font-mono text-[11px] font-semibold text-[#F8FAFC]">
                        {entry.symbol}
                        {entry.isCustom ? <Badge tone="violet" className="ml-1.5">Custom</Badge> : null}
                      </td>
                      <td className="max-w-[160px] truncate text-[10.5px] text-[#A1A1AA]">{entry.name}</td>
                      <td className="num text-right text-[10.5px]">{entry.tickSize}</td>
                      <td className="num text-right text-[10.5px]">{money(entry.tickValue)}</td>
                      <td className="num text-right text-[10.5px]">{money(entry.pointValue)}</td>
                      <td className="num text-right text-[10.5px] text-[#A1A1AA]">{money(entry.defaultFees)}</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setInstrument(entry);
                              setInstrumentError(null);
                            }}
                          >
                            Edit
                          </Button>
                          {entry.isCustom ? (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Delete ${entry.symbol}`}
                              onClick={() => setDeleteInstrument(entry)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line-soft px-4 py-2 text-[9.5px] leading-relaxed text-[#71717A]">
              Changes apply to new and edited trades. Existing saved trades keep the calculations they were stored
              with, so historical P&L does not change silently.
            </p>
          </Panel>
        </div>

        <div className="space-y-3 lg:col-span-5">
          <Panel>
            <PanelHeader title="Local data" subtitle="Everything stays on this device" />
            <div className="space-y-3 px-4 py-4">
              <div className="flex items-start gap-2 rounded-[8px] border border-[#242C3A] bg-[#0E1118] px-3 py-2.5">
                <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6f8aa8]" />
                <div className="min-w-0">
                  <p className="text-[10.5px] font-medium text-[#F8FAFC]">
                    {isDemo ? 'Browser preview store' : 'SQLite journal database'}
                  </p>
                  <p className="mt-0.5 break-all font-mono text-[9px] leading-relaxed text-[#617790]">
                    {dbInfo?.path ?? 'Loading…'}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-[9px] text-[#71717A]">
                    <span>{dbInfo ? bytes(dbInfo.sizeBytes) : '—'}</span>
                    <span>{dbInfo?.tradeCount ?? 0} trades</span>
                    <span>{dbInfo?.imageCount ?? 0} images</span>
                    <span>{dbInfo?.accountCount ?? 0} accounts</span>
                  </div>
                </div>
              </div>

              {!isDemo && dbInfo ? (
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => api.revealPath(dbInfo.path)}
                  >
                    <FolderOpen className="h-3 w-3" /> Data folder
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => api.revealPath(dbInfo.backupDir)}
                  >
                    <HardDrive className="h-3 w-3" /> Backups
                  </Button>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" size="md" onClick={exportCsv} loading={busy === 'export'}>
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </Button>
                <Button variant="secondary" size="md" onClick={createBackup} loading={busy === 'backup'}>
                  <UploadCloud className="h-3.5 w-3.5" /> Backup
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="col-span-2"
                  onClick={() => setRestoreConfirm(true)}
                  loading={busy === 'restore'}
                >
                  <Upload className="h-3.5 w-3.5" /> Restore from backup
                </Button>
              </div>
              <p className="text-[9.5px] leading-relaxed text-[#71717A]">
                A full backup contains the SQLite database and every original screenshot. Restore validates the
                backup, creates a safety backup of the current journal, then replaces the data.
              </p>
            </div>
          </Panel>

          <Panel className="border-[#3a2328]">
            <PanelHeader title="Danger zone" subtitle="Permanent, local data operations" />
            <div className="space-y-2.5 px-4 py-4">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f87171]" />
                <p className="text-[10px] leading-relaxed text-[#b28f92]">
                  Deleting journal data removes trades, reviews, import history and screenshots. Accounts, strategies,
                  instruments and settings are kept. This cannot be undone.
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={() => setWipeOpen(true)}>
                <Trash2 className="h-3 w-3" /> Delete journal data
              </Button>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="About & updates" subtitle="Build information" />
            <div className="space-y-2 px-4 py-4 text-[10.5px]">
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Application</span>
                <span className="text-[#F8FAFC]">HIGH TIMES TRADINGS JOURNAL</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Version</span>
                <span className="num text-[#F8FAFC]">{bootstrap?.appVersion ?? '1.0.1'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Runtime</span>
                <span className="text-[#F8FAFC]">
                  {isDemo ? 'Browser preview' : `Electron ${bootstrap?.electron ?? ''}`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Platform</span>
                <span className="text-[#F8FAFC]">{bootstrap?.platform ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Build</span>
                <span className="text-[#F8FAFC]">1.0.1 · stable</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Signed</span>
                <Badge tone="amber">Local unsigned build</Badge>
              </div>
              <div className="mt-2 rounded-[7px] border border-[#242C3A] bg-[#0E1118] px-2.5 py-2">
                <p className="flex items-center gap-1.5 text-[10px] font-medium text-[#D4D4D8]">
                  <Info className="h-3 w-3" /> Manual updates
                </p>
                <p className="mt-1 text-[9.5px] leading-relaxed text-[#617790]">
                  Close the app, run the newer installer and reopen. Windows upgrades the existing installation in
                  place; macOS replaces the app in Applications. Your journal lives in the per-user data folder and is
                  preserved across upgrades. There is no automatic updater and no connection is required.
                </p>
              </div>
            </div>
          </Panel>

          <Panel className="border-[#3a2328]">
            <PanelHeader title="Uninstall" subtitle="Remove this Windows installation" />
            <div className="space-y-2.5 px-4 py-4">
              <div className="flex items-start gap-2">
                <Power className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f87171]" />
                <p className="text-[10px] leading-relaxed text-[#b28f92]">
                  Removes the app and its shortcuts. Journal data, screenshots and backups stay in the local data
                  folder unless you delete them separately.
                </p>
              </div>
              <Button
                variant="danger"
                size="sm"
                className="w-full"
                disabled={!canUninstall}
                onClick={() => setUninstallOpen(true)}
              >
                <Power className="h-3 w-3" /> Uninstall app
              </Button>
              {!canUninstall ? (
                <p className="text-[9.5px] leading-relaxed text-[#71717A]">
                  Uninstall is available in the installed Windows app.
                  {isDemo ? ' This is the browser preview.' : ' On macOS, drag the app to Trash.'}
                </p>
              ) : null}
            </div>
          </Panel>
        </div>
      </div>

      <Dialog open={Boolean(instrument)} onOpenChange={(open) => (!open ? setInstrument(null) : undefined)}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader>
            <DialogTitle>{instrument?.isCustom ? 'Edit custom instrument' : 'Edit instrument specification'}</DialogTitle>
            <DialogDescription>Values are used for gross P&L, ticks, risk and R-multiple calculations.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            {instrument ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="field-label">Symbol</label>
                    <Input
                      value={instrument.symbol}
                      className="input-mono uppercase"
                      onChange={(event) => setInstrument({ ...instrument, symbol: event.target.value.toUpperCase() })}
                      placeholder="NQ"
                    />
                  </div>
                  <div>
                    <label className="field-label">Display name</label>
                    <Input
                      value={instrument.name}
                      onChange={(event) => setInstrument({ ...instrument, name: event.target.value })}
                      placeholder="E-mini Nasdaq-100"
                    />
                  </div>
                  <div>
                    <label className="field-label">Tick size</label>
                    <Input
                      type="number"
                      step="any"
                      className="input-mono"
                      value={instrument.tickSize}
                      onChange={(event) => setInstrument({ ...instrument, tickSize: Number(event.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Tick value ($)</label>
                    <Input
                      type="number"
                      step="any"
                      className="input-mono"
                      value={instrument.tickValue}
                      onChange={(event) => setInstrument({ ...instrument, tickValue: Number(event.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Point value ($)</label>
                    <Input
                      type="number"
                      step="any"
                      className="input-mono"
                      value={instrument.pointValue}
                      onChange={(event) => setInstrument({ ...instrument, pointValue: Number(event.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Default fees / contract</label>
                    <Input
                      type="number"
                      step="0.01"
                      className="input-mono"
                      value={instrument.defaultFees}
                      onChange={(event) => setInstrument({ ...instrument, defaultFees: Number(event.target.value) })}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="field-label">Sector</label>
                    <Input
                      value={instrument.sector}
                      onChange={(event) => setInstrument({ ...instrument, sector: event.target.value })}
                      placeholder="Equity Index, Energy, Metals…"
                    />
                  </div>
                </div>
                <p className="rounded-[7px] border border-[#242C3A] bg-[#0E1118] px-3 py-2 text-[9.5px] leading-relaxed text-[#71717A]">
                  Point value × price move × contracts = gross P&L. Tick value should equal tick size × point value.
                </p>
                {instrumentError ? (
                  <p className="rounded-[7px] border border-[#4A2229] bg-[#2A1416] px-3 py-2 text-[11px] text-[#F87171]">
                    {instrumentError}
                  </p>
                ) : null}
              </>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setInstrument(null)}>Cancel</Button>
            <Button variant="primary" onClick={saveInstrumentChanges}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Save instrument
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteInstrument)}
        onOpenChange={(next) => (!next ? setDeleteInstrument(null) : undefined)}
        title={`Remove ${deleteInstrument?.symbol ?? ''}?`}
        description="Custom instruments used by existing trades cannot be removed. Existing trades are never deleted by this action."
        confirmLabel="Remove instrument"
        onConfirm={async () => {
          if (!deleteInstrument) return;
          try {
            await api.deleteInstrument(deleteInstrument.symbol);
            await refresh();
            toast({ title: 'Instrument removed', tone: 'success' });
            setDeleteInstrument(null);
          } catch (error) {
            toast({ title: 'Could not remove instrument', description: friendlyError(error), tone: 'error' });
          }
        }}
      />

      <ConfirmDialog
        open={restoreConfirm}
        onOpenChange={setRestoreConfirm}
        title="Restore a journal backup?"
        description="Choose a backup folder next. HIGH TIMES TRADINGS JOURNAL validates the database, saves a safety backup of the current journal, then replaces the local data and attachments."
        confirmLabel="Choose backup"
        tone="primary"
        onConfirm={restoreBackup}
      />

      <ConfirmDialog
        open={uninstallOpen}
        onOpenChange={setUninstallOpen}
        title="Uninstall HIGH TIMES TRADINGS JOURNAL?"
        description="The app will close, then the Windows uninstaller removes the program files and shortcuts. Your journal data, screenshots and backups stay in the local data folder unless you delete them separately under Local data."
        confirmLabel="Uninstall app"
        onConfirm={async () => {
          try {
            const result = await api.uninstallApp();
            if (!result.ok) {
              toast({
                title: 'Uninstall not started',
                description: result.error ?? 'The uninstaller could not be opened.',
                tone: 'error',
              });
              return;
            }
            toast({
              title: 'Uninstalling',
              description: 'The app will close now. Journal data remains in Local data.',
              tone: 'success',
            });
          } catch (error) {
            toast({ title: 'Could not uninstall', description: friendlyError(error), tone: 'error' });
          }
        }}
      />

      <Dialog open={wipeOpen} onOpenChange={(open) => { setWipeOpen(open); if (!open) setWipeText(''); }}>
        <DialogContent className="max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Delete all journal data?</DialogTitle>
            <DialogDescription>
              Trades, screenshots, reviews and import history will be permanently removed. Accounts, strategies,
              instruments and settings remain. This is not reversible.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <label className="field-label">Type DELETE to confirm</label>
            <Input
              value={wipeText}
              onChange={(event) => setWipeText(event.target.value.toUpperCase())}
              placeholder="DELETE"
              className="input-mono"
              autoFocus
            />
            <p className="mt-2 text-[9.5px] text-[#b28f92]">
              {dbInfo?.tradeCount ?? 0} trades and {dbInfo?.imageCount ?? 0} screenshots will be removed.
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setWipeOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={wipeText !== 'DELETE'}
              loading={busy === 'wipe'}
              onClick={() => void wipe()}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete journal data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
