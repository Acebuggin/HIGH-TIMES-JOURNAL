import * as React from 'react';
import type {
  Account,
  Bootstrap,
  DailyReview,
  Filters,
  Instrument,
  RangePreset,
  ReviewInput,
  Settings,
  Strategy,
  Trade,
  TradeImage,
  TradeInput,
  TradePatch,
} from '@/shared/types';
import { applyFilters, resolveRange } from '@/shared/analytics';
import { getApi, isElectron, type DesktopApi } from '@/lib/api';
import { friendlyError } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';

interface JournalContextValue {
  api: DesktopApi;
  ready: boolean;
  error: string | null;
  bootstrap: Bootstrap | null;
  settings: Settings;
  accounts: Account[];
  instruments: Instrument[];
  strategies: Strategy[];
  reviews: DailyReview[];
  mistakeCategories: string[];
  trades: Trade[];
  filteredTrades: Trade[];
  filters: Filters;
  setFilters: React.Dispatch<React.SetStateAction<Filters>>;
  setAccount: (accountId: string) => void;
  setRangePreset: (preset: RangePreset) => void;
  setCustomRange: (from: string, to: string) => void;
  clearFilters: () => void;
  refresh: () => Promise<void>;
  saveTrade: (input: TradeInput | TradePatch) => Promise<Trade>;
  deleteTrade: (id: string) => Promise<void>;
  duplicateTrade: (id: string) => Promise<Trade>;
  setReviewed: (ids: string[], reviewed: boolean) => Promise<void>;
  saveAccount: (input: Partial<Account> & { id?: string }) => Promise<Account>;
  deleteAccount: (id: string) => Promise<void>;
  saveStrategy: (input: Partial<Strategy> & { id?: string }) => Promise<Strategy>;
  deleteStrategy: (id: string) => Promise<void>;
  saveReview: (input: ReviewInput) => Promise<DailyReview>;
  deleteReview: (id: string) => Promise<void>;
  addImages: (tradeId: string, files: { path?: string; name: string; dataUrl?: string }[]) => Promise<TradeImage[]>;
  updateImage: (id: string, patch: Partial<Pick<TradeImage, 'caption' | 'category' | 'sortOrder'>>) => Promise<TradeImage>;
  deleteImage: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  saveInstrument: (instrument: Instrument) => Promise<void>;
  saveMistakeCategory: (name: string) => Promise<void>;
  tradeForm: { open: boolean; trade: Trade | null; accountId: string | null };
  openTradeForm: (trade?: Trade | null, accountId?: string | null) => void;
  closeTradeForm: () => void;
  detailId: string | null;
  openTradeDetail: (id: string) => void;
  closeTradeDetail: () => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  isDemo: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  timezone: 'America/New_York',
  currency: 'USD',
  dateFormat: 'MMM d, yyyy',
  defaultAccountId: null,
  defaultInstrument: 'NQ',
  defaultFees: 4.2,
  sessionStart: '18:00',
  sessionEnd: '17:00',
  firstDayOfWeek: 0,
  displayName: '',
  firmName: '',
  defaultRisk: 200,
};

const DEFAULT_FILTERS: Filters = {
  accountId: 'all',
  instrument: 'all',
  strategyId: 'all',
  range: { preset: '90d', from: null, to: null },
};

const JournalContext = React.createContext<JournalContextValue | null>(null);

export function JournalProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [api, setApi] = React.useState<DesktopApi | null>(null);
  const [bootstrap, setBootstrap] = React.useState<Bootstrap | null>(null);
  const [trades, setTrades] = React.useState<Trade[]>([]);
  const [ready, setReady] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [filters, setFilters] = React.useState<Filters>(DEFAULT_FILTERS);
  const [tradeForm, setTradeForm] = React.useState<{
    open: boolean;
    trade: Trade | null;
    accountId: string | null;
  }>({
    open: false,
    trade: null,
    accountId: null,
  });
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const [commandOpen, setCommandOpen] = React.useState(false);

  const load = React.useCallback(async (client: DesktopApi, showSpinner: boolean) => {
    if (showSpinner) setReady(false);
    try {
      const [boot, list] = await Promise.all([client.bootstrap(), client.listTrades()]);
      setBootstrap(boot);
      setTrades(list);
      setError(null);
      setFilters((current) => {
        if (current.accountId === 'all') return current;
        return boot.accounts.some((account) => account.id === current.accountId)
          ? current
          : { ...current, accountId: 'all' };
      });
    } catch (loadError) {
      setError(friendlyError(loadError));
    } finally {
      setReady(true);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    getApi().then((client) => {
      if (!active) return;
      setApi(client);
      void load(client, true);
    });
    return () => {
      active = false;
    };
  }, [load]);

  const refresh = React.useCallback(async () => {
    if (!api) return;
    await load(api, false);
  }, [api, load]);

  const settings = bootstrap?.settings ?? DEFAULT_SETTINGS;
  const filteredTrades = React.useMemo(
    () => applyFilters(trades, filters, settings.timezone, settings.sessionEnd),
    [trades, filters, settings.timezone, settings.sessionEnd]
  );

  const withApi = React.useCallback(
    async <T,>(action: (client: DesktopApi) => Promise<T>): Promise<T> => {
      if (!api) throw new Error('The journal is still loading.');
      const result = await action(api);
      await refresh();
      return result;
    },
    [api, refresh]
  );

  const value = React.useMemo<JournalContextValue>(() => {
    const range = resolveRange(
      filters.range.preset,
      settings.timezone,
      filters.range.from,
      filters.range.to
    );

    return {
      api: api ?? ({} as DesktopApi),
      ready,
      error,
      bootstrap,
      settings,
      accounts: bootstrap?.accounts ?? [],
      instruments: bootstrap?.instruments ?? [],
      strategies: bootstrap?.strategies ?? [],
      reviews: bootstrap?.reviews ?? [],
      mistakeCategories: bootstrap?.mistakeCategories ?? [],
      trades,
      filteredTrades,
      filters,
      setFilters,
      setAccount: (accountId) => setFilters((current) => ({ ...current, accountId })),
      setRangePreset: (preset) =>
        setFilters((current) => ({ ...current, range: { preset, ...range, from: null, to: null } })),
      setCustomRange: (from, to) =>
        setFilters((current) => ({ ...current, range: { preset: 'custom', from, to } })),
      clearFilters: () => setFilters(DEFAULT_FILTERS),
      refresh,
      saveTrade: (input) => withApi((client) => client.saveTrade(input)),
      deleteTrade: (id) => withApi((client) => client.deleteTrade(id)),
      duplicateTrade: (id) => withApi((client) => client.duplicateTrade(id)),
      setReviewed: (ids, reviewed) => withApi((client) => client.setReviewed(ids, reviewed)),
      saveAccount: (input) => withApi((client) => client.saveAccount(input)),
      deleteAccount: (id) => withApi((client) => client.deleteAccount(id)),
      saveStrategy: (input) => withApi((client) => client.saveStrategy(input)),
      deleteStrategy: (id) => withApi((client) => client.deleteStrategy(id)),
      saveReview: (input) => withApi((client) => client.saveReview(input)),
      deleteReview: (id) => withApi((client) => client.deleteReview(id)),
      addImages: (tradeId, files) => withApi((client) => client.addImages(tradeId, files)),
      updateImage: (id, patch) => withApi((client) => client.updateImage(id, patch)),
      deleteImage: (id) => withApi((client) => client.deleteImage(id)),
      updateSettings: async (patch) => {
        await withApi((client) => client.updateSettings(patch));
      },
      saveInstrument: async (instrument) => {
        await withApi((client) => client.saveInstrument(instrument));
      },
      saveMistakeCategory: async (name) => {
        await withApi((client) => client.saveMistakeCategory(name));
      },
      tradeForm,
      openTradeForm: (trade = null, accountId = null) => setTradeForm({ open: true, trade, accountId }),
      closeTradeForm: () => setTradeForm({ open: false, trade: null, accountId: null }),
      detailId,
      openTradeDetail: (id) => setDetailId(id),
      closeTradeDetail: () => setDetailId(null),
      commandOpen,
      setCommandOpen,
      isDemo: !isElectron,
    };
  }, [
    api,
    ready,
    error,
    bootstrap,
    settings,
    trades,
    filteredTrades,
    filters,
    refresh,
    withApi,
    tradeForm,
    detailId,
    commandOpen,
  ]);

  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>;
}

export function useJournal(): JournalContextValue {
  const context = React.useContext(JournalContext);
  if (!context) throw new Error('useJournal must be used inside JournalProvider');
  return context;
}
