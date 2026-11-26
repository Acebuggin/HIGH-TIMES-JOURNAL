import * as React from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronRight as ChevronRightSmall,
  FileText,
  Search,
} from 'lucide-react';
import { applyFilters, calendarMonth, summarize, todayInTz, tradingDayInTz } from '@/shared/analytics';
import { useJournal } from '@/app/JournalProvider';
import { useRouter } from '@/app/router';
import { PageHeader, Panel, PanelHeader, EmptyState } from '@/components/common/page';
import { WorkspaceTabs } from '@/components/layout/WorkspaceTabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn, formatDate, money, pct, signedMoney } from '@/lib/utils';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function CalendarPage() {
  const { trades, reviews, settings, filters } = useJournal();
  const { navigate } = useRouter();
  const today = todayInTz(settings.timezone, settings.sessionEnd);
  const [cursor, setCursor] = React.useState(() => {
    const [year, month] = today.split('-').map(Number);
    return { year, month: month - 1 };
  });
  const [historySearch, setHistorySearch] = React.useState('');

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

  const days = React.useMemo(
    () => calendarMonth(scoped, cursor.year, cursor.month, settings.timezone, reviews, settings.sessionEnd),
    [scoped, cursor.year, cursor.month, settings.timezone, reviews, settings.sessionEnd]
  );

  const monthKey = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`;
  const monthTradesFiltered = React.useMemo(
    () =>
      scoped.filter(
        (trade) => tradingDayInTz(trade.exitTime, settings.timezone, settings.sessionEnd).slice(0, 7) === monthKey
      ),
    [scoped, settings.timezone, settings.sessionEnd, monthKey]
  );
  const summary = React.useMemo(
    () => summarize(monthTradesFiltered, settings.timezone, 0, settings.sessionEnd),
    [monthTradesFiltered, settings.timezone, settings.sessionEnd]
  );

  const tradedDays = days.filter((day) => day.trades > 0);
  const maxAbs = Math.max(...tradedDays.map((day) => Math.abs(day.netPnl)), 1);

  const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay();
  const leading = (firstWeekday - settings.firstDayOfWeek + 7) % 7;
  const weekdayLabels =
    settings.firstDayOfWeek === 1
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const cells: ({ day: (typeof days)[number] | null; date: string })[] = [
    ...Array.from({ length: leading }, () => ({ day: null, date: '' })),
    ...days.map((day) => ({ day, date: day.date })),
  ];
  while (cells.length % 7 !== 0) cells.push({ day: null, date: '' });
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));

  const shift = (delta: number) => {
    setCursor((current) => {
      const next = new Date(current.year, current.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const overview = summarize(scoped, settings.timezone, 0, settings.sessionEnd);
  const history = React.useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    return reviews
      .filter((review) => review.scope === 'daily')
      .filter((review) => (filters.accountId === 'all' ? true : review.accountId === filters.accountId || !review.accountId))
      .filter((review) =>
        query
          ? [review.date, review.wentWell, review.wentWrong, review.lessons, review.notes, review.nextSession]
              .join(' ')
              .toLowerCase()
              .includes(query)
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 12);
  }, [reviews, historySearch, filters.accountId]);

  return (
    <div className="page-enter">
      <PageHeader
        title="Trading Calendar"
        subtitle="Daily P&L, completed trades and structured reviews. Grouped by trading day using your session boundary and display timezone."
        actions={
          <>
            <span className="hidden text-[10.5px] text-[#71717A] sm:inline">
              {overview.tradingDays} trading days · lifetime
            </span>
            <Badge tone="outline">{settings.timezone}</Badge>
          </>
        }
      />

      <WorkspaceTabs active="calendar" />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Panel className="overflow-hidden xl:col-span-9">
          <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-4 py-3">
            <div className="flex items-center gap-1">
              <Button variant="secondary" size="icon-sm" onClick={() => shift(-1)} aria-label="Previous month">
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button variant="secondary" size="icon-sm" onClick={() => shift(1)} aria-label="Next month">
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
            <Select
              compact
              className="w-[128px]"
              value={String(cursor.month)}
              onValueChange={(value) => setCursor((current) => ({ ...current, month: Number(value) }))}
              options={MONTHS.map((month, index) => ({ value: String(index), label: month }))}
            />
            <Select
              compact
              className="w-[86px]"
              value={String(cursor.year)}
              onValueChange={(value) => setCursor((current) => ({ ...current, year: Number(value) }))}
              options={Array.from({ length: 11 }, (_, index) => cursor.year - 5 + index).map((year) => ({
                value: String(year),
                label: String(year),
              }))}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const [year, month] = today.split('-').map(Number);
                setCursor({ year, month: month - 1 });
              }}
            >
              Today
            </Button>
            <div className="ml-auto flex items-center gap-1.5 text-[10.5px]">
              <span className="text-[#71717A]">Monthly net</span>
              <span className={cn('num text-[13px] font-medium', summary.netPnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                {signedMoney(summary.netPnl, settings.currency)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-line-soft bg-[#0E1118]/60">
            {weekdayLabels.map((label) => (
              <div
                key={label}
                className="px-2.5 py-2 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#71717A]"
              >
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {cells.map((cell, index) => {
              if (!cell.day) {
                return (
                  <div
                    key={`blank-${index}`}
                    className="min-h-[104px] border-b border-r border-[#1B2029] bg-[#0B0D12] last:border-r-0"
                  />
                );
              }
              const day = cell.day;
              const intensity = Math.min(1, Math.abs(day.netPnl) / maxAbs);
              const positive = day.netPnl > 0;
              const negative = day.netPnl < 0;
              const isToday = day.date === today;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => navigate(`calendar/${day.date}`)}
                  className={cn(
                    'group relative min-h-[104px] border-b border-r border-[#1B2029] p-2 text-left transition-colors hover:bg-[#1A2130] focus-visible:z-10',
                    (index + 1) % 7 === 0 && 'border-r-0',
                    isToday && 'ring-1 ring-inset ring-[#3b82f6]/45'
                  )}
                  style={{
                    background: positive
                      ? `linear-gradient(160deg, rgba(34,197,94,${0.05 + intensity * 0.13}), rgba(34,197,94,0.02))`
                      : negative
                        ? `linear-gradient(160deg, rgba(239,68,68,${0.05 + intensity * 0.12}), rgba(239,68,68,0.02))`
                        : undefined,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'num text-[11px]',
                        isToday ? 'rounded-[4px] bg-[#1e4b7a] px-1 py-0.5 text-white' : day.trades > 0 ? 'text-[#b7c9dc]' : 'text-[#54677f]'
                      )}
                    >
                      {Number(day.date.slice(-2))}
                    </span>
                    <div className="flex items-center gap-1">
                      {day.screenshots > 0 ? (
                        <span className="flex items-center gap-0.5 text-[8.5px] text-[#6f8aa8]">
                          <Camera className="h-2.5 w-2.5" />
                          {day.screenshots}
                        </span>
                      ) : null}
                      {day.hasReview ? <span className="h-1 w-1 rounded-full bg-[#60a5fa]" title="Daily review saved" /> : null}
                    </div>
                  </div>

                  {day.trades > 0 ? (
                    <>
                      <p
                        className={cn(
                          'num mt-2 text-[14px] font-medium leading-none tracking-[-0.02em]',
                          positive ? 'text-[#72C784]' : negative ? 'text-[#f87171]' : 'text-[#F8FAFC]'
                        )}
                      >
                        {Math.abs(day.netPnl) >= 1000
                          ? `${day.netPnl < 0 ? '-' : '+'}${(Math.abs(day.netPnl) / 1000).toFixed(1)}k`
                          : `${day.netPnl < 0 ? '-' : '+'}${Math.round(Math.abs(day.netPnl))}`}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 text-[9px] text-[#A1A1AA]">
                        <span className="num">{day.trades}t</span>
                        <span className="h-[3px] w-[3px] rounded-full bg-[#3d5169]" />
                        <span className="num">{pct(day.winRate, 0)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-0.5">
                        {Array.from({ length: Math.min(6, day.trades) }).map((_, dot) => (
                          <span
                            key={dot}
                            className={cn(
                              'h-1 w-1 rounded-full',
                              dot < day.wins ? 'bg-[#72C784]' : dot < day.wins + day.losses ? 'bg-[#F87171]' : 'bg-[#71717A]'
                            )}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="mt-3 text-[9px] text-[#71717A] transition-colors group-hover:text-[#6f87a2]">
                      {day.hasReview ? 'Review saved' : 'No trades'}
                    </p>
                  )}
                  <ChevronRightSmall className="absolute bottom-2 right-2 h-3 w-3 text-[#3d5169] opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 px-4 py-2.5 text-[9.5px] text-[#71717A]">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-[#72C784]/30" /> Profitable day
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-[#F87171]/30" /> Losing day
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-[#72C784]" /> Winner
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-[#F87171]" /> Loser
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-[#60a5fa]" /> Review saved
            </span>
            <span className="ml-auto">Click any day to open the daily review</span>
          </div>
        </Panel>

        <div className="space-y-3 xl:col-span-3">
          <Panel>
            <PanelHeader title={formatDate(`${monthKey}-15T12:00:00`, settings.timezone, 'MMMM yyyy')} subtitle="Month summary" />
            <div className="space-y-3 px-4 py-4">
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#71717A]">Net P&L</p>
                <p className={cn('num mt-1 text-[26px] font-semibold tracking-[-0.03em]', summary.netPnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                  {signedMoney(summary.netPnl, settings.currency)}
                </p>
                <p className="mt-0.5 text-[10px] text-[#71717A]">
                  {money(summary.grossPnl)} gross · {money(summary.fees)} fees
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-line-soft pt-3">
                <div>
                  <p className="text-[9px] uppercase tracking-[0.07em] text-[#71717A]">Trading days</p>
                  <p className="num mt-0.5 text-[13px] text-[#F8FAFC]">{summary.tradingDays}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[0.07em] text-[#71717A]">Win rate</p>
                  <p className="num mt-0.5 text-[13px] text-[#F8FAFC]">{pct(summary.winRate, 1)}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[0.07em] text-[#71717A]">Trades</p>
                  <p className="num mt-0.5 text-[13px] text-[#F8FAFC]">{summary.count}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[0.07em] text-[#71717A]">Avg / day</p>
                  <p className="num mt-0.5 text-[13px] text-[#F8FAFC]">{signedMoney(summary.avgDaily, settings.currency)}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[0.07em] text-[#71717A]">Best day</p>
                  <p className="num mt-0.5 text-[12px] text-[#72C784]">
                    {summary.bestDay ? signedMoney(summary.bestDay.pnl, settings.currency) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[0.07em] text-[#71717A]">Worst day</p>
                  <p className="num mt-0.5 text-[12px] text-[#f87171]">
                    {summary.worstDay ? signedMoney(summary.worstDay.pnl, settings.currency) : '—'}
                  </p>
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Weekly results" subtitle="Within this month" />
            <div className="px-2 py-2">
              {weeks.map((week, index) => {
                const entries = week.filter((cell) => cell.day && cell.day.trades > 0).map((cell) => cell.day!);
                if (entries.length === 0) return null;
                const net = entries.reduce((sum, day) => sum + day.netPnl, 0);
                const tradeCount = entries.reduce((sum, day) => sum + day.trades, 0);
                const wins = entries.reduce((sum, day) => sum + day.wins, 0);
                return (
                  <div key={index} className="flex items-center justify-between rounded-[6px] px-2 py-1.5 hover:bg-[#131722]">
                    <div>
                      <p className="text-[10.5px] text-[#A1A1AA]">
                        Week {index + 1}
                        <span className="ml-1 text-[9px] text-[#71717A]">
                          {entries[0].date.slice(5)}–{entries[entries.length - 1].date.slice(5)}
                        </span>
                      </p>
                      <p className="text-[9px] text-[#71717A]">
                        {tradeCount} trades · {pct(tradeCount ? wins / tradeCount : null, 0)} win
                      </p>
                    </div>
                    <span className={cn('num text-[11px]', net >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                      {signedMoney(net, settings.currency)}
                    </span>
                  </div>
                );
              })}
              {weeks.every((week) => week.every((cell) => !cell.day || cell.day.trades === 0)) ? (
                <p className="px-2 py-4 text-[10.5px] text-[#71717A]">No trading days recorded this month.</p>
              ) : null}
            </div>
          </Panel>
        </div>
      </div>

      <Panel className="mt-3">
        <PanelHeader
          title="Daily review history"
          subtitle="Search your written reviews"
          actions={
            <div className="relative w-[220px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5b708a]" />
              <Input
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
                placeholder="Search reviews…"
                className="h-7 pl-8 text-[11px]"
              />
            </div>
          }
        />
        {history.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-4 w-4" />}
            title="No written reviews yet"
            description="Open any calendar day and capture what went well, what broke down and what you will do next."
          />
        ) : (
          <div className="grid grid-cols-1 gap-px bg-[#1B2029] sm:grid-cols-2 xl:grid-cols-3">
            {history.map((review) => (
              <button
                key={review.id}
                type="button"
                onClick={() => navigate(`calendar/${review.date}`)}
                className="bg-[#131722] px-4 py-3 text-left transition-colors hover:bg-[#1A2130]"
              >
                <div className="flex items-center justify-between">
                  <span className="num text-[10.5px] text-[#A1A1AA]">
                    {formatDate(`${review.date}T12:00:00`, settings.timezone, 'EEE, MMM d, yyyy')}
                  </span>
                  {review.planAdherence ? <Badge tone="outline">Plan {review.planAdherence}/5</Badge> : null}
                </div>
                <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-[#A1A1AA]">
                  {review.wentWell || review.lessons || review.wentWrong || 'Review saved without notes.'}
                </p>
              </button>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
