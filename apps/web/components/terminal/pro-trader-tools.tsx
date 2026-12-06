'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  Clock,
  Brain,
  Calculator,
  Share2,
  GitCompare,
  Zap,
  Download,
  EyeOff,
  Eye,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { cn, money } from '@/lib/utils';
import {
  POSITION_PRESETS,
  computeNewsDayComparison,
  computePlaybookComparison,
  computeSessionBreakdown,
  detectTiltTrades,
  type IntelligenceTrade,
  type PropRiskSnapshot,
} from '@/lib/journal-intelligence';

type ToolTab = 'sessions' | 'tilt' | 'playbook' | 'calc' | 'share';

const EMOTION_TAGS = [
  'A+ Setup',
  'Patient',
  'FOMO',
  'Revenge',
  'Early Exit',
  'Oversized',
] as const;

const TRADE_TAGS_KEY = 'htt.tradeTags.v1';

export function PropRiskGuardBanner({
  snapshot,
  currency,
  accentColor,
}: {
  snapshot: PropRiskSnapshot | null;
  currency: string;
  accentColor: string;
}) {
  if (!snapshot) return null;

  return (
    <section className="sl-win-secondary rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/10 pb-2.5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 opacity-75" />
          <span className="text-[12.5px] font-semibold">
            Prop Risk &amp; Consistency Guard · {snapshot.accountName}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono font-medium',
              snapshot.consistencyViolation
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
            )}
          >
            {snapshot.consistencyViolation ? (
              <AlertTriangle className="h-3 w-3" />
            ) : (
              <CheckCircle2 className="h-3 w-3" />
            )}
            Consistency: {snapshot.bestDaySharePct}% / {snapshot.consistencyLimitPct}% max day
          </span>
          <span className="rounded-full border border-current/15 px-2.5 py-0.5 font-mono">
            Readiness: {snapshot.passReadinessPct}%
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="opacity-70">Daily Loss Limit (DLL)</span>
            <span className="font-mono font-semibold tabular-nums">
              {snapshot.dllLimit != null && snapshot.dllRemaining != null
                ? `${money(snapshot.dllRemaining, currency)} left`
                : 'No DLL set'}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/10">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                snapshot.dllUsedPct >= 75 ? 'bg-rose-500' : 'bg-emerald-500',
              )}
              style={{ width: `${snapshot.dllLimit ? Math.max(4, snapshot.dllUsedPct) : 0}%` }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="opacity-70">Max Drawdown Buffer</span>
            <span className="font-mono font-semibold tabular-nums">
              {snapshot.maxLossLimit != null && snapshot.maxLossRemaining != null
                ? `${money(snapshot.maxLossRemaining, currency)} left`
                : 'No Max DD set'}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/10">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width:
                  snapshot.maxLossLimit && snapshot.maxLossRemaining != null
                    ? `${Math.max(5, Math.round((snapshot.maxLossRemaining / snapshot.maxLossLimit) * 100))}%`
                    : '0%',
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="opacity-70">Profit Target Progress</span>
            <span className="font-mono font-semibold tabular-nums">
              {snapshot.profitTarget != null
                ? `${money(snapshot.netPnl, currency, true)} / ${money(snapshot.profitTarget, currency)}`
                : money(snapshot.netPnl, currency, true)}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/10">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${snapshot.targetProgressPct}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProTraderTools({
  trades,
  currency,
  timezone,
  accentColor,
  kpis,
}: {
  trades: IntelligenceTrade[];
  currency: string;
  timezone: string;
  accentColor: string;
  kpis: {
    netPnl: number;
    winRate: number;
    profitFactor: number;
    total: number;
  };
}) {
  const [tab, setTab] = React.useState<ToolTab>('sessions');
  const [tradeTags, setTradeTags] = React.useState<Record<string, string>>({});

  // Position Calculator state
  const [calcRisk, setCalcRisk] = React.useState('300');
  const [calcStopPts, setCalcStopPts] = React.useState('15');
  const [calcPresetId, setCalcPresetId] = React.useState('MNQ');

  // Playbook A/B state
  const playbooks = React.useMemo(() => computePlaybookComparison(trades), [trades]);
  const [setupA, setSetupA] = React.useState<string>('');
  const [setupB, setSetupB] = React.useState<string>('');

  // Share Card state
  const [hideBalance, setHideBalance] = React.useState(true);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TRADE_TAGS_KEY);
      if (saved) setTradeTags(JSON.parse(saved) as Record<string, string>);
    } catch {
      // ignore
    }
  }, []);

  const assignTag = (tradeId: string, tag: string) => {
    setTradeTags((prev) => {
      const next = { ...prev, [tradeId]: tag };
      try {
        window.localStorage.setItem(TRADE_TAGS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const sessions = React.useMemo(
    () => computeSessionBreakdown(trades, timezone),
    [trades, timezone],
  );
  const newsComparison = React.useMemo(() => computeNewsDayComparison(trades), [trades]);
  const tilt = React.useMemo(() => detectTiltTrades(trades), [trades]);

  const tagSummary = React.useMemo(() => {
    const map = new Map<string, { count: number; netPnl: number }>();
    for (const t of trades) {
      const tag = tradeTags[t.id];
      if (!tag) continue;
      const cur = map.get(tag) ?? { count: 0, netPnl: 0 };
      cur.count += 1;
      cur.netPnl += t.netPnl;
      map.set(tag, cur);
    }
    return Array.from(map.entries()).map(([tag, data]) => ({ tag, ...data }));
  }, [trades, tradeTags]);

  const preset = POSITION_PRESETS.find((p) => p.id === calcPresetId) ?? POSITION_PRESETS[0];
  const riskUsd = Math.max(0, Number(calcRisk) || 0);
  const stopPts = Math.max(0.25, Number(calcStopPts) || 1);
  const riskPerContract = stopPts * preset.dollarPerPoint;
  const contracts = Math.max(0, Math.floor(riskUsd / riskPerContract));
  const exactRisk = contracts * riskPerContract;

  const pbA = playbooks.find((p) => p.name === (setupA || playbooks[0]?.name)) ?? playbooks[0];
  const pbB =
    playbooks.find((p) => p.name === (setupB || playbooks[1]?.name || playbooks[0]?.name)) ??
    playbooks[1] ??
    playbooks[0];

  const handleDownloadShareCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 900, 460);
    grad.addColorStop(0, '#dfe6f2');
    grad.addColorStop(0.5, '#f6f8fc');
    grad.addColorStop(1, '#cfd7e6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 460);

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.roundRect(40, 40, 820, 380, 28);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('HIGH TIMES TRADINGS · PERFORMANCE RECAP', 76, 98);

    ctx.fillStyle = kpis.netPnl >= 0 ? '#059669' : '#e11d48';
    ctx.font = 'bold 56px monospace';
    ctx.fillText(
      hideBalance ? `${kpis.netPnl >= 0 ? '+' : '-'}$•••• (Private)` : money(kpis.netPnl, currency, true),
      76,
      192,
    );

    ctx.fillStyle = '#334155';
    ctx.font = '24px monospace';
    ctx.fillText(`Win Rate: ${kpis.winRate}%   ·   Profit Factor: ${kpis.profitFactor.toFixed(2)}   ·   Trades: ${kpis.total}`, 76, 272);

    ctx.fillStyle = '#64748b';
    ctx.font = '16px sans-serif';
    ctx.fillText('Verified Trading Journal · hightimestradings.com', 76, 372);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'high-times-recap.png';
    a.click();
  };

  const TABS: { id: ToolTab; label: string; icon: React.ReactNode }[] = [
    { id: 'sessions', label: 'Sessions & News', icon: <Clock className="h-3.5 w-3.5" /> },
    { id: 'tilt', label: 'Tilt & Mistakes', icon: <Brain className="h-3.5 w-3.5" /> },
    { id: 'playbook', label: 'Playbook A/B', icon: <GitCompare className="h-3.5 w-3.5" /> },
    { id: 'calc', label: 'Position Calc', icon: <Calculator className="h-3.5 w-3.5" /> },
    { id: 'share', label: 'Share Card', icon: <Share2 className="h-3.5 w-3.5" /> },
  ];

  return (
    <section className="sl-win-secondary rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-current/10 pb-3">
        <div>
          <h2 className="text-[14px] font-semibold">Pro Trader Intelligence</h2>
          <p className="text-[11px] opacity-65">
            Session timing, macro news impact, tilt detection, playbook splits &amp; position sizing
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                tab === t.id
                  ? 'border-current/30 bg-current/12 opacity-100'
                  : 'border-current/10 opacity-70 hover:opacity-100',
              )}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 1. Sessions & High-Impact News Comparison */}
      {tab === 'sessions' ? (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {sessions.map((s) => (
              <div key={s.key} className="rounded-xl border border-current/10 bg-current/[0.03] p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold">{s.label}</span>
                  <span className="font-mono text-[10px] opacity-60">{s.hours}</span>
                </div>
                <div
                  className={cn(
                    'mt-1.5 font-mono text-[16px] font-semibold tabular-nums',
                    s.netPnl >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400',
                  )}
                >
                  {money(s.netPnl, currency, true)}
                </div>
                <div className="mt-1 font-mono text-[10.5px] opacity-65 tabular-nums">
                  {s.trades} trades · {s.winRate}% win
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-current/10 bg-current/[0.03] p-3.5">
            <div className="flex items-center gap-2.5">
              <Zap className="h-4 w-4 text-amber-500" />
              <div className="text-[12px]">
                <span className="font-semibold">Macro News Days (CPI / FOMC / NFP): </span>
                <span className="font-mono">
                  {money(newsComparison.newsPnl, currency, true)} ({newsComparison.newsTrades} trades ·{' '}
                  {newsComparison.newsWinRate}% win)
                </span>
                <span className="mx-2 opacity-40">|</span>
                <span className="opacity-75">Normal Days: </span>
                <span className="font-mono">
                  {money(newsComparison.normalPnl, currency, true)} ({newsComparison.normalTrades} trades)
                </span>
              </div>
            </div>
            <Link
              href="/economic-calendar"
              className="rounded-lg border border-current/15 px-3 py-1 text-[11px] font-medium hover:bg-current/10"
            >
              Open Economic Calendar →
            </Link>
          </div>
        </div>
      ) : null}

      {/* 2. Tilt & Mistake Cost Tracker */}
      {tab === 'tilt' ? (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-current/10 bg-current/[0.03] p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[12.5px] font-semibold">Tilt &amp; Revenge-Trade Detector</h3>
              <span className="font-mono text-[11px] opacity-75">
                {tilt.flags.length} flagged · {money(tilt.tiltCost, currency, true)}
              </span>
            </div>
            {tilt.flags.length > 0 ? (
              <ul className="mt-2.5 space-y-1.5">
                {tilt.flags.slice(0, 5).map((f) => (
                  <li
                    key={f.tradeId}
                    className="flex items-center justify-between rounded-lg border border-current/10 px-2.5 py-1.5 text-[11px]"
                  >
                    <div>
                      <span className="font-mono font-semibold">{f.symbol}</span> · {f.reason}
                    </div>
                    <span
                      className={cn(
                        'font-mono font-semibold',
                        f.netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500',
                      )}
                    >
                      {money(f.netPnl, currency, true)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[11.5px] opacity-70">
                Clean discipline — zero rapid revenge re-entries or post-loss oversizing detected.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-current/10 bg-current/[0.03] p-3.5">
            <h3 className="text-[12.5px] font-semibold">Mistake &amp; Emotion Cost Tagging</h3>
            <div className="mt-2 space-y-1.5">
              {trades.slice(0, 4).map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono">
                    {t.symbol} ({money(t.netPnl, currency, true)})
                  </span>
                  <select
                    aria-label={`Tag for ${t.symbol}`}
                    value={tradeTags[t.id] ?? ''}
                    onChange={(e) => assignTag(t.id, e.target.value)}
                    className="rounded-lg border border-current/15 bg-current/[0.04] px-2 py-1 text-[11px]"
                  >
                    <option value="">Select tag...</option>
                    {EMOTION_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            {tagSummary.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-current/10 pt-2">
                {tagSummary.map((s) => (
                  <span
                    key={s.tag}
                    className="rounded-full border border-current/15 px-2 py-0.5 font-mono text-[10px]"
                  >
                    {s.tag}: {money(s.netPnl, currency, true)} ({s.count})
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* 3. Playbook A/B Comparison */}
      {tab === 'playbook' ? (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            { label: 'Strategy A', val: pbA, setter: setSetupA },
            { label: 'Strategy B', val: pbB, setter: setSetupB },
          ].map((col) => (
            <div key={col.label} className="rounded-xl border border-current/10 bg-current/[0.03] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase opacity-60">{col.label}</span>
                <select
                  value={col.val?.name ?? ''}
                  onChange={(e) => col.setter(e.target.value)}
                  className="rounded-lg border border-current/15 bg-current/[0.04] px-2 py-1 text-[11.5px]"
                >
                  {playbooks.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              {col.val ? (
                <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[12px]">
                  <div>
                    <div className="text-[10px] opacity-60">Net P&amp;L</div>
                    <div className={col.val.netPnl >= 0 ? 'text-emerald-500 font-semibold' : 'text-rose-500 font-semibold'}>
                      {money(col.val.netPnl, currency, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] opacity-60">Win Rate</div>
                    <div>{col.val.winRate}% ({col.val.trades}T)</div>
                  </div>
                  <div>
                    <div className="text-[10px] opacity-60">Profit Factor</div>
                    <div>{col.val.profitFactor.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] opacity-60">Avg R</div>
                    <div>{col.val.avgR.toFixed(2)}R</div>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-[11.5px] opacity-65">No strategy data yet.</p>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {/* 4. Position Size Calculator */}
      {tab === 'calc' ? (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <label className="text-[11px]">
            <span className="mb-1 block font-medium opacity-70">Risk per trade ($)</span>
            <input
              type="number"
              value={calcRisk}
              onChange={(e) => setCalcRisk(e.target.value)}
              className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 font-mono text-[12px]"
            />
          </label>
          <label className="text-[11px]">
            <span className="mb-1 block font-medium opacity-70">Instrument</span>
            <select
              value={calcPresetId}
              onChange={(e) => setCalcPresetId(e.target.value)}
              className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-2.5 py-2 text-[12px]"
            >
              {POSITION_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px]">
            <span className="mb-1 block font-medium opacity-70">Stop distance (pts)</span>
            <input
              type="number"
              step="0.25"
              value={calcStopPts}
              onChange={(e) => setCalcStopPts(e.target.value)}
              className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 font-mono text-[12px]"
            />
          </label>
          <div className="flex flex-col justify-center rounded-xl border border-current/15 bg-current/[0.04] px-3.5 py-2">
            <div className="text-[10px] uppercase opacity-60">Max Contracts</div>
            <div className="font-mono text-[20px] font-semibold" style={{ color: accentColor }}>
              {contracts} {preset.id}
            </div>
            <div className="font-mono text-[10px] opacity-65">
              Actual risk: {money(exactRisk, currency)}
            </div>
          </div>
        </div>
      ) : null}

      {/* 5. Shareable Recap Card Export */}
      {tab === 'share' ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-current/10 bg-current/[0.03] p-4">
          <div>
            <div className="text-[13px] font-semibold">Export Silver Glass P&amp;L Recap Card</div>
            <p className="mt-0.5 text-[11.5px] opacity-65">
              Generates a crisp PNG summary card with optional balance privacy masking.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setHideBalance((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-current/15 px-3 py-1.5 text-[11.5px] font-medium hover:bg-current/10"
            >
              {hideBalance ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {hideBalance ? 'Balance Hidden' : 'Balance Visible'}
            </button>
            <button
              type="button"
              onClick={handleDownloadShareCard}
              style={{ backgroundColor: accentColor }}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[11.5px] font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Download PNG Card
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
