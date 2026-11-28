import * as React from 'react';
import {
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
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

const CALENDAR_GRID = 'grid-cols-[repeat(7,minmax(0,1fr))_118px]';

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
  const monthLabel = formatDate(`${monthKey}-15T12:00:00`, settings.timezone, 'MMMM yyyy');
  const monthName = formatDate(`${monthKey}-15T12:00:00`, settings.timezone, 'MMMM');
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
  const reviewedTradingDays = tradedDays.filter((day) => day.hasReview).length;
  const reviewCoverage = tradedDays.length ? Math.round((reviewedTradingDays / tradedDays.length) * 100) : 0;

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

  const weekStats = weeks.map((week, index) => {
    const entries = week.filter((cell) => Boolean(cell.day && cell.day.trades > 0)).map((cell) => cell.day!);
    const tradeCount = entries.reduce((sum, day) => sum + day.trades, 0);
    const wins = entries.reduce((sum, day) => sum + day.wins, 0);
    return {
      index,
      trades: tradeCount,
      net: entries.reduce((sum, day) => sum + day.netPnl, 0),
      winRate: tradeCount ? wins / tradeCount : null,
    };
  });

  const shift = (delta: number) => {
    setCursor((current) => {
      const next = new Date(current.year, current.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const goToday = () => {
    const [year, month] = today.split('-').map(Number);
    setCursor({ year, month: month - 1 });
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
        subtitle="A calm month view of your executed edge. Each cell is a session-aligned trading day; the weekly rail shows how the month actually stacked up."
        actions={
          <>
            <span className="hidden text-[10.5px] text-faint sm:inline">
              {overview.tradingDays} trading days · lifetime
            </span>
            <Badge tone="outline">{settings.timezone}</Badge>
          </>
        }
      />

      <WorkspaceTabs active="calendar" />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Panel className="overflow-hidden xl:col-span-9">
          <div className="relative overflow-hidden border-b border-line-soft bg-[radial-gradient(520px_170px_at_0%_0%,rgba(91,130,255,0.10),transparent_72%)] px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-accent-soft">
                  <CalendarDays className="h-3 w-3" />
                  Performance calendar
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <Button variant="ghost" size="icon-sm" onClick={() => shift(-1)} aria-label="Previous month">
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <h2 className="min-w-[190px] text-[25px] font-semibold leading-none tracking-[-0.045em] text-ink">
                    {monthName} <span className="font-normal text-faint">{cursor.year}</span>
                  </h2>
                  <Button variant="ghost" size="icon-sm" onClick={() => shift(1)} aria-label="Next month">
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <p className="mt-2 text-[10.5px] text-muted">
                  Session boundary {settings.sessionEnd} · {settings.timezone.replace('_', ' ')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="rounded-[10px] border border-line bg-panel-2/80 px-3 py-2">
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-faint">Monthly net</p>
                  <p
                    className={cn(
                      'num mt-0.5 text-[18px] font-semibold leading-none tracking-[-0.03em]',
                      summary.netPnl >= 0 ? 'text-pos' : 'text-neg'
                    )}
                  >
                    {signedMoney(summary.netPnl, settings.currency)}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={goToday}>
                  Today
                </Button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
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
              <span className="ml-1 text-[9.5px] text-faint">
                {summary.tradingDays} traded days · {summary.count} trades
              </span>
              <span className="ml-auto hidden text-[9.5px] text-faint sm:inline">Click a day to open its review</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[860px]">
              <div className={cn('grid border-b border-line bg-[#0A0D13]/80', CALENDAR_GRID)}>
                {weekdayLabels.map((label) => (
                  <div
                    key={label}
                    className="border-r border-line-soft px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint"
                  >
                    {label}
                  </div>
                ))}
                <div className="border-l border-line-soft px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                  Week
                </div>
              </div>

              {weeks.map((week, weekIndex) => {
                const stats = weekStats[weekIndex];
                return (
                  <div key={`week-${weekIndex}`} className={cn('grid', CALENDAR_GRID)}>
                    {week.map((cell, dayIndex) => {
                      if (!cell.day) {
                        return (
                          <div
                            key={`blank-${weekIndex}-${dayIndex}`}
                            className="min-h-[112px] border-b border-r border-line-soft bg-[#080A0F]/55"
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
                          aria-label={`Open ${day.date} review`}
                          className={cn(
                            'group relative min-h-[112px] border-b border-r border-line-soft p-3 text-left transition-colors hover:bg-[#192131] focus-visible:z-10',
                            isToday && 'ring-1 ring-inset ring-accent/55'
                          )}
                          style={{
                            background: positive
                              ? `linear-gradient(155deg, rgba(92,214,149,${0.06 + intensity * 0.13}), rgba(92,214,149,0.015))`
                              : negative
                                ? `linear-gradient(155deg, rgba(255,122,133,${0.06 + intensity * 0.12}), rgba(255,122,133,0.015))`
                                : undefined,
                          }}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span
                              className={cn(
                                'num flex h-6 min-w-6 items-center justify-center rounded-full text-[10.5px] font-medium',
                                isToday
                                  ? 'bg-accent text-white shadow-[0_0_0_3px_rgba(91,130,255,0.14)]'
                                  : day.trades > 0
                                    ? 'text-ink'
                                    : 'text-faint'
                              )}
                            >
                              {Number(day.date.slice(-2))}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {day.screenshots > 0 ? (
                                <span className="flex items-center gap-0.5 text-[8px] text-[#7d93ad]">
                                  <Camera className="h-2.5 w-2.5" />
                                  {day.screenshots}
                                </span>
                              ) : null}
                              {day.hasReview ? (
                                <span className="h-1.5 w-1.5 rounded-full bg-accent-soft" title="Daily review saved" />
                              ) : null}
                            </div>
                          </div>

                          {day.trades > 0 ? (
                            <div className="mt-4">
                              <p
                                className={cn(
                                  'num text-[15px] font-semibold leading-none tracking-[-0.03em]',
                                  positive ? 'text-pos' : negative ? 'text-neg' : 'text-ink'
                                )}
                              >
                                {signedMoney(day.netPnl, settings.currency)}
                              </p>
                              <div className="mt-2 flex items-center gap-1.5 text-[8.5px] text-muted">
                                <span className="num">{day.trades}t</span>
                                <span className="h-[3px] w-[3px] rounded-full bg-faint" />
                                <span className="num">{pct(day.winRate, 0)} win</span>
                              </div>
                              <div className="mt-2 flex items-center gap-0.5">
                                {Array.from({ length: Math.min(6, day.trades) }).map((_, dot) => (
                                  <span
                                    key={dot}
                                    className={cn(
                                      'h-1 w-1 rounded-full',
                                      dot < day.wins ? 'bg-pos' : dot < day.wins + day.losses ? 'bg-neg' : 'bg-faint'
                                    )}
                                  />
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="mt-4 text-[9px] text-faint transition-colors group-hover:text-muted">
                              {day.hasReview ? 'Review saved' : 'No trades'}
                            </p>
                          )}
                          <ChevronRight className="absolute bottom-3 right-3 h-3 w-3 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                        </button>
                      );
                    })}

                    <div
                      className={cn(
                        'flex min-h-[112px] flex-col justify-between border-b border-l border-line-soft bg-[#0B0E14]/85 p-3',
                        stats.net > 0 ? 'shadow-[inset_2px_0_0_rgba(92,214,149,0.55)]' : stats.net < 0 ? 'shadow-[inset_2px_0_0_rgba(255,122,133,0.5)]' : ''
                      )}
                    >
                      <div>
                        <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-faint">
                          Week {String(stats.index + 1).padStart(2, '0')}
                        </p>
                        <p
                          className={cn(
                            'num mt-2 text-[13px] font-semibold leading-none',
                            stats.net > 0 ? 'text-pos' : stats.net < 0 ? 'text-neg' : 'text-muted'
                          )}
                        >
                          {stats.trades > 0 ? signedMoney(stats.net, settings.currency) : '—'}
                        </p>
                      </div>
                      <div className="mt-3">
                        <p className="text-[8.5px] text-muted">
                          {stats.trades > 0 ? `${stats.trades} trades` : 'No trades'}
                        </p>
                        <p className="mt-0.5 text-[8.5px] text-faint">
                          {stats.trades > 0 ? `${pct(stats.winRate, 0)} win` : '—'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-[9px] text-faint">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-pos/30" /> Profitable day
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-neg/30" /> Losing day
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-pos" /> Winner
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-neg" /> Loser
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-accent-soft" /> Review saved
            </span>
          </div>
        </Panel>

        <div className="space-y-3 xl:col-span-3">
          <Panel>
            <PanelHeader title={monthLabel} subtitle="Month summary" />
            <div className="space-y-3 px-4 py-4">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">Net P&L</p>
                <p className={cn('num mt-1 text-[27px] font-semibold tracking-[-0.04em]', summary.netPnl >= 0 ? 'text-pos' : 'text-neg')}>
                  {signedMoney(summary.netPnl, settings.currency)}
                </p>
                <p className="mt-0.5 text-[9.5px] text-faint">
                  {money(summary.grossPnl)} gross · {money(summary.fees)} fees
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-3 border-t border-line-soft pt-3">
                <div>
                  <p className="text-[8.5px] uppercase tracking-[0.08em] text-faint">Trading days</p>
                  <p className="num mt-0.5 text-[13px] text-ink">{summary.tradingDays}</p>
                </div>
                <div>
                  <p className="text-[8.5px] uppercase tracking-[0.08em] text-faint">Win rate</p>
                  <p className="num mt-0.5 text-[13px] text-ink">{pct(summary.winRate, 1)}</p>
                </div>
                <div>
                  <p className="text-[8.5px] uppercase tracking-[0.08em] text-faint">Trades</p>
                  <p className="num mt-0.5 text-[13px] text-ink">{summary.count}</p>
                </div>
                <div>
                  <p className="text-[8.5px] uppercase tracking-[0.08em] text-faint">Avg / day</p>
                  <p className="num mt-0.5 text-[13px] text-ink">{signedMoney(summary.avgDaily, settings.currency)}</p>
                </div>
                <div>
                  <p className="text-[8.5px] uppercase tracking-[0.08em] text-faint">Best day</p>
                  <p className="num mt-0.5 text-[12px] text-pos">
                    {summary.bestDay ? signedMoney(summary.bestDay.pnl, settings.currency) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[8.5px] uppercase tracking-[0.08em] text-faint">Worst day</p>
                  <p className="num mt-0.5 text-[12px] text-neg">
                    {summary.worstDay ? signedMoney(summary.worstDay.pnl, settings.currency) : '—'}
                  </p>
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Review coverage" subtitle="Trading days with written notes" />
            <div className="space-y-3 px-4 py-4">
              <div className="flex items-end justify-between gap-2">
                <p className="num text-[26px] font-semibold leading-none tracking-[-0.04em] text-ink">
                  {reviewCoverage}%
                </p>
                <p className="text-right text-[9px] leading-relaxed text-faint">
                  {reviewedTradingDays} of {tradedDays.length}
                  <br />
                  trading days
                </p>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#1A2130]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent-strong to-accent-soft transition-[width] duration-500"
                  style={{ width: `${reviewCoverage}%` }}
                />
              </div>
              <p className="text-[9.5px] leading-relaxed text-faint">
                Close the loop while the session is fresh. A short note beats a perfect memory.
              </p>
              <Button variant="secondary" size="sm" className="w-full" onClick={() => navigate('review')}>
                Open review room
              </Button>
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
          <div className="grid grid-cols-1 gap-px bg-line-soft sm:grid-cols-2 xl:grid-cols-3">
            {history.map((review) => (
              <button
                key={review.id}
                type="button"
                onClick={() => navigate(`calendar/${review.date}`)}
                className="bg-panel px-4 py-3 text-left transition-colors hover:bg-[#192131]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="num text-[10.5px] text-muted">
                    {formatDate(`${review.date}T12:00:00`, settings.timezone, 'EEE, MMM d, yyyy')}
                  </span>
                  {review.planAdherence ? <Badge tone="outline">Plan {review.planAdherence}/5</Badge> : null}
                </div>
                <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-muted">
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
