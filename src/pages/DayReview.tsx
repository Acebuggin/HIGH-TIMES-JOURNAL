import * as React from 'react';
import { addDays, format, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import {
  ArrowLeft,
  Camera,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  Save,
  Smile,
} from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { useRouter } from '@/app/router';
import { PageHeader, Panel, PanelHeader, EmptyState } from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Textarea, Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge, DirectionBadge } from '@/components/ui/badge';
import { ImageViewer } from '@/components/common/ImageViewer';
import { useToast } from '@/components/ui/toast';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { DailyReview, ReviewScope, TradeImage } from '@/shared/types';
import { applyFilters, summarize, todayInTz, tradingDayInTz } from '@/shared/analytics';
import { effectivePnl, formatDuration } from '@/shared/calc';
import {
  cn,
  formatDate,
  formatTime,
  friendlyError,
  money,
  pct,
  signedMoney,
} from '@/lib/utils';
import { EMOTIONS } from '@/shared/instruments';

interface ReviewDraft {
  wentWell: string;
  wentWrong: string;
  planAdherence: number | null;
  emotionalState: string;
  bestSetup: string;
  biggestMistake: string;
  lessons: string;
  nextSession: string;
  notes: string;
}

const EMPTY: ReviewDraft = {
  wentWell: '',
  wentWrong: '',
  planAdherence: null,
  emotionalState: '',
  bestSetup: '',
  biggestMistake: '',
  lessons: '',
  nextSession: '',
  notes: '',
};

function scopeDate(dateKey: string, scope: ReviewScope, weekStartsOn: 0 | 1): string {
  if (scope === 'daily') return dateKey;
  const date = parseISO(`${dateKey}T12:00:00`);
  if (scope === 'weekly') {
    return format(startOfWeek(date, { weekStartsOn }), 'yyyy-MM-dd');
  }
  return format(startOfMonth(date), 'yyyy-MM-dd');
}

export function DayReviewPage() {
  const { route, navigate } = useRouter();
  const {
    trades,
    reviews,
    settings,
    filters,
    accounts,
    strategies,
    saveReview,
    openTradeDetail,
  } = useJournal();
  const { toast } = useToast();
  const dateKey = route.params[0] || todayInTz(settings.timezone, settings.sessionEnd);
  const [scope, setScope] = React.useState<ReviewScope>('daily');
  const [draft, setDraft] = React.useState<ReviewDraft>(EMPTY);
  const [saving, setSaving] = React.useState(false);
  const [viewer, setViewer] = React.useState<{ images: TradeImage[]; index: number } | null>(null);
  const [dayImages, setDayImages] = React.useState<TradeImage[]>([]);

  const scoped = React.useMemo(
    () =>
      applyFilters(
        trades,
        { ...filters, range: { preset: 'all', from: null, to: null } },
        settings.timezone,
        settings.sessionEnd
      ),
    [trades, filters, settings.timezone, settings.sessionEnd]
  );

  const dayTrades = React.useMemo(
    () =>
      scoped
        .filter(
          (trade) => tradingDayInTz(trade.exitTime, settings.timezone, settings.sessionEnd) === dateKey
        )
        .sort((a, b) => new Date(a.exitTime).getTime() - new Date(b.exitTime).getTime()),
    [scoped, settings.timezone, settings.sessionEnd, dateKey]
  );

  const openedToday = React.useMemo(
    () =>
      scoped.filter(
        (trade) => tradingDayInTz(trade.entryTime, settings.timezone, settings.sessionEnd) === dateKey
      ),
    [scoped, settings.timezone, settings.sessionEnd, dateKey]
  );

  const summary = React.useMemo(
    () => summarize(dayTrades, settings.timezone, 0, settings.sessionEnd),
    [dayTrades, settings.timezone, settings.sessionEnd]
  );

  const reviewKey = scopeDate(dateKey, scope, settings.firstDayOfWeek);
  const accountId = filters.accountId === 'all' ? null : filters.accountId;
  const existing = React.useMemo(
    () =>
      reviews.find(
        (review) =>
          review.scope === scope &&
          review.date === reviewKey &&
          (review.accountId ?? null) === accountId
      ),
    [reviews, scope, reviewKey, accountId]
  );

  React.useEffect(() => {
    setDraft(
      existing
        ? {
            wentWell: existing.wentWell,
            wentWrong: existing.wentWrong,
            planAdherence: existing.planAdherence,
            emotionalState: existing.emotionalState,
            bestSetup: existing.bestSetup,
            biggestMistake: existing.biggestMistake,
            lessons: existing.lessons,
            nextSession: existing.nextSession,
            notes: existing.notes,
          }
        : EMPTY
    );
  }, [existing, scope, reviewKey]);

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const apiClient = await import('@/lib/api').then((module) => module.getApi());
        const all = await apiClient.listImages();
        if (!active) return;
        const tradeIds = new Set(dayTrades.map((trade) => trade.id));
        setDayImages(all.filter((image) => tradeIds.has(image.tradeId)));
      } catch {
        if (active) setDayImages([]);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [dayTrades]);

  const shiftDay = (delta: number) => {
    const next = addDays(parseISO(`${dateKey}T12:00:00`), delta);
    navigate(`calendar/${format(next, 'yyyy-MM-dd')}`);
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveReview({
        id: existing?.id,
        date: reviewKey,
        scope,
        accountId,
        ...draft,
      });
      toast({ title: 'Review saved', description: 'Your structured review is stored locally.', tone: 'success' });
    } catch (error) {
      toast({ title: 'Could not save review', description: friendlyError(error), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const periodLabel =
    scope === 'daily'
      ? formatDate(`${dateKey}T12:00:00`, settings.timezone, 'EEEE, MMMM d, yyyy')
      : scope === 'weekly'
        ? `Week of ${formatDate(`${reviewKey}T12:00:00`, settings.timezone, 'MMM d, yyyy')}`
        : `Month of ${formatDate(`${reviewKey}T12:00:00`, settings.timezone, 'MMMM yyyy')}`;

  return (
    <div className="page-enter">
      <PageHeader
        title={formatDate(`${dateKey}T12:00:00`, settings.timezone, 'EEEE, MMMM d')}
        subtitle={`Daily review · ${filters.accountId === 'all' ? 'all accounts' : accounts.find((a) => a.id === filters.accountId)?.name} · trading-day grouping in ${settings.timezone} (session ends ${settings.sessionEnd})`}
        actions={
          <>
            <Button variant="secondary" size="icon" onClick={() => shiftDay(-1)} aria-label="Previous day">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="icon" onClick={() => shiftDay(1)} aria-label="Next day">
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="md" onClick={() => navigate('calendar')}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Calendar
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Day P&L', value: signedMoney(summary.netPnl, settings.currency), tone: summary.netPnl >= 0 ? 'pos' : 'neg' },
          { label: 'Closed trades', value: String(dayTrades.length), tone: '' },
          { label: 'Win rate', value: pct(summary.winRate, 1), tone: '' },
          { label: 'Profit factor', value: summary.profitFactor == null ? '—' : summary.profitFactor.toFixed(2), tone: '' },
          { label: 'Fees', value: money(summary.fees), tone: '' },
          { label: 'Screenshots', value: String(dayImages.length), tone: '' },
        ].map((item) => (
          <Panel key={item.label} flat className="px-3.5 py-2.5">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#71717A]">{item.label}</p>
            <p
              className={cn(
                'num mt-1 text-[16px] font-medium',
                item.tone === 'pos' ? 'text-[#72C784]' : item.tone === 'neg' ? 'text-[#f87171]' : 'text-[#F8FAFC]'
              )}
            >
              {item.value}
            </p>
          </Panel>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 2xl:grid-cols-12">
        <div className="space-y-3 2xl:col-span-8">
          <Panel>
            <PanelHeader
              title="Trades closed this day"
              subtitle={`${openedToday.length} opened on this trading day. Overnight trades count when closed, not when opened.`}
              actions={
                <div className="flex items-center gap-1.5">
                  <Badge tone="outline">{dayTrades.length} closed</Badge>
                  <Badge tone="blue">{openedToday.length} opened</Badge>
                </div>
              }
            />
            {dayTrades.length === 0 ? (
              <EmptyState
                icon={<ImageIcon className="h-4 w-4" />}
                title="No trades closed on this day"
                description={`You can still write a daily review. Trades are grouped by trading day using the ${settings.sessionEnd} session boundary in the display timezone.`}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Exit</th>
                      <th>Instrument</th>
                      <th>Side</th>
                      <th className="text-right">Qty</th>
                      <th className="text-right">Entry</th>
                      <th className="text-right">Exit</th>
                      <th className="text-right">Net P&L</th>
                      <th>Strategy</th>
                      <th>Charts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dayTrades.map((trade) => {
                      const strategy = strategies.find((entry) => entry.id === trade.strategyId);
                      const pnl = effectivePnl(trade);
                      return (
                        <tr key={trade.id} className="cursor-pointer" onClick={() => openTradeDetail(trade.id)}>
                          <td className="num text-[10.5px] text-[#A1A1AA]">{formatTime(trade.exitTime, settings.timezone)}</td>
                          <td className="font-mono text-[11.5px] font-medium text-[#F8FAFC]">{trade.symbol}</td>
                          <td><DirectionBadge direction={trade.direction} /></td>
                          <td className="num text-right">{trade.quantity}</td>
                          <td className="num text-right text-[#A1A1AA]">{trade.entryPrice}</td>
                          <td className="num text-right text-[#A1A1AA]">{trade.exitPrice}</td>
                          <td className={cn('num text-right font-medium', pnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                            {signedMoney(pnl, settings.currency)}
                          </td>
                          <td className="max-w-[130px] truncate text-[10.5px] text-[#A1A1AA]">{strategy?.name ?? '—'}</td>
                          <td className="text-[10.5px] text-[#A1A1AA]">{trade.imageCount ?? 0}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="Screenshots from the day"
              subtitle="Charts attached to this day's trades"
              actions={<Badge tone="outline">{dayImages.length}</Badge>}
            />
            {dayImages.length === 0 ? (
              <EmptyState
                icon={<Camera className="h-4 w-4" />}
                title="No screenshots for this day"
                description="Open a trade and attach charts to build a visual record of the session."
              />
            ) : (
              <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3">
                {dayImages.map((image, index) => (
                  <button
                    key={image.id}
                    type="button"
                    onClick={() => setViewer({ images: dayImages, index })}
                    className="group overflow-hidden rounded-[8px] border border-[#213148] bg-[#0E1118] text-left"
                  >
                    <img
                      src={image.thumbUrl}
                      alt={image.caption || 'Trade screenshot'}
                      className="h-[112px] w-full object-cover transition-opacity group-hover:opacity-85"
                    />
                    <div className="flex items-center justify-between px-2 py-1.5">
                      <span className="text-[9.5px] text-[#A1A1AA]">{image.caption || image.category}</span>
                      <span className="font-mono text-[9px] text-[#71717A]">{image.symbol}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <Panel className="2xl:col-span-4">
          <div className="sticky top-0">
            <PanelHeader
              title="Structured review"
              subtitle="Written observations, not automated conclusions"
              actions={
                <Button size="sm" variant="primary" onClick={save} loading={saving}>
                  <Save className="h-3 w-3" />
                  Save
                </Button>
              }
            />
            <div className="border-b border-line-soft px-3 py-2">
              <Tabs value={scope} onValueChange={(value) => setScope(value as ReviewScope)}>
                <TabsList className="border-0">
                  <TabsTrigger value="daily">Daily</TabsTrigger>
                  <TabsTrigger value="weekly">Weekly</TabsTrigger>
                  <TabsTrigger value="monthly">Monthly</TabsTrigger>
                </TabsList>
              </Tabs>
              <p className="mt-1 px-1 text-[10px] text-[#71717A]">{periodLabel}</p>
            </div>

            <div className="scroll-thin max-h-[calc(100vh-330px)] space-y-3 overflow-y-auto px-4 py-4">
              <div>
                <label className="field-label">What went well</label>
                <Textarea
                  rows={2}
                  value={draft.wentWell}
                  onChange={(event) => setDraft({ ...draft, wentWell: event.target.value })}
                  placeholder="Execution, patience, risk…"
                />
              </div>
              <div>
                <label className="field-label">What went wrong</label>
                <Textarea
                  rows={2}
                  value={draft.wentWrong}
                  onChange={(event) => setDraft({ ...draft, wentWrong: event.target.value })}
                  placeholder="Process breaks, distractions…"
                />
              </div>
              <div>
                <label className="field-label">Trading-plan adherence</label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setDraft({ ...draft, planAdherence: draft.planAdherence === value ? null : value })}
                      className={cn(
                        'h-7 flex-1 rounded-[6px] border text-[11px] transition-colors',
                        draft.planAdherence === value
                          ? 'border-[#24405F] bg-[#1A2130] text-[#60A5FA]'
                          : 'border-[#242C3A] bg-[#0E1118] text-[#71717A] hover:border-[#3A4354]'
                      )}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="field-label">Emotional state</label>
                <Select
                  value={draft.emotionalState}
                  onValueChange={(value) => setDraft({ ...draft, emotionalState: value })}
                  options={[{ value: '', label: 'Not recorded' }, ...EMOTIONS.map((emotion) => ({ value: emotion, label: emotion }))]}
                />
              </div>
              <div>
                <label className="field-label">Best setup</label>
                <Input
                  value={draft.bestSetup}
                  onChange={(event) => setDraft({ ...draft, bestSetup: event.target.value })}
                  placeholder="Setup that deserved the most size"
                />
              </div>
              <div>
                <label className="field-label">Biggest mistake</label>
                <Input
                  value={draft.biggestMistake}
                  onChange={(event) => setDraft({ ...draft, biggestMistake: event.target.value })}
                  placeholder="One honest observation"
                />
              </div>
              <div>
                <label className="field-label">Lessons learned</label>
                <Textarea
                  rows={2}
                  value={draft.lessons}
                  onChange={(event) => setDraft({ ...draft, lessons: event.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Next-session improvements</label>
                <Textarea
                  rows={2}
                  value={draft.nextSession}
                  onChange={(event) => setDraft({ ...draft, nextSession: event.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Additional notes</label>
                <Textarea
                  rows={2}
                  value={draft.notes}
                  onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                />
              </div>

              <div className="flex items-center gap-1.5 rounded-[7px] border border-[#242C3A] bg-[#0E1118] px-2.5 py-2 text-[9.5px] leading-relaxed text-[#71717A]">
                <Smile className="h-3 w-3 shrink-0" />
                Reviews are your own observations. HTT keeps them separate from calculated statistics.
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {viewer ? (
        <ImageViewer
          images={viewer.images}
          initialIndex={viewer.index}
          onClose={() => setViewer(null)}
          onOpenTrade={openTradeDetail}
        />
      ) : null}
    </div>
  );
}
