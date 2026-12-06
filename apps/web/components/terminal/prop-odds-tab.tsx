'use client';

import * as React from 'react';
import { Dices, ShieldCheck, Skull, TrendingUp } from 'lucide-react';
import { GlassSelect } from '@/components/terminal/glass-select';
import { cn, money } from '@/lib/utils';

type RulePreset = {
  id: string;
  label: string;
  target: number;
  maxDd: number;
  dll: number;
};

const PRESETS: RulePreset[] = [
  { id: 'eval-50k', label: '50K Eval (Trailing $2,000)', target: 3000, maxDd: 2000, dll: 1000 },
  { id: 'eval-100k', label: '100K Eval (Trailing $3,000)', target: 6000, maxDd: 3000, dll: 1500 },
  { id: 'eval-150k', label: '150K Eval (Trailing $5,000)', target: 9000, maxDd: 5000, dll: 2500 },
  { id: 'funded-50k', label: '50K Funded Buffer', target: 5000, maxDd: 2000, dll: 1000 },
];

export function PropOddsTab({
  dailyPnls,
  currency,
  accentColor,
}: {
  dailyPnls: number[];
  currency: string;
  accentColor: string;
}) {
  const [presetId, setPresetId] = React.useState('eval-50k');
  const [target, setTarget] = React.useState(3000);
  const [maxDd, setMaxDd] = React.useState(2000);
  const [dll, setDll] = React.useState(1000);
  const [paths, setPaths] = React.useState('1000');
  const [horizonDays, setHorizonDays] = React.useState('60');
  const [sizeMult, setSizeMult] = React.useState('1');
  const [seed, setSeed] = React.useState(1);

  const handlePresetChange = (id: string) => {
    setPresetId(id);
    const found = PRESETS.find((p) => p.id === id);
    if (found) {
      setTarget(found.target);
      setMaxDd(found.maxDd);
      setDll(found.dll);
    }
  };

  const sim = React.useMemo(() => {
    if (dailyPnls.length === 0) return null;
    const numPaths = Math.min(5000, Math.max(100, Number(paths) || 1000));
    const days = Math.min(250, Math.max(5, Number(horizonDays) || 60));
    const mult = Math.max(0.1, Number(sizeMult) || 1);

    // Deterministic LCG seeded by `seed` so clicking "Run Simulation" produces fresh repeatable draws
    let state = (seed * 1664525 + 1013904223) >>> 0;
    const rand = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };

    let passed = 0;
    let busted = 0;
    const passDays: number[] = [];
    const finals: number[] = [];

    for (let p = 0; p < numPaths; p++) {
      let equity = 0;
      let peak = 0;
      let outcome: 'pass' | 'bust' | 'open' = 'open';

      for (let d = 1; d <= days; d++) {
        const raw = dailyPnls[Math.floor(rand() * dailyPnls.length)] ?? 0;
        const dayPnl = Math.max(-dll, raw * mult);
        equity += dayPnl;
        if (equity > peak) peak = equity;

        if (peak - equity >= maxDd) {
          outcome = 'bust';
          busted += 1;
          break;
        }
        if (equity >= target) {
          outcome = 'pass';
          passed += 1;
          passDays.push(d);
          break;
        }
      }
      finals.push(equity);
    }

    finals.sort((a, b) => a - b);
    passDays.sort((a, b) => a - b);
    const passPct = (passed / numPaths) * 100;
    const bustPct = (busted / numPaths) * 100;
    const openPct = Math.max(0, 100 - passPct - bustPct);
    const medianPassDays =
      passDays.length > 0 ? passDays[Math.floor(passDays.length / 2)] : null;
    const p10 = finals[Math.floor(finals.length * 0.1)] ?? 0;
    const p50 = finals[Math.floor(finals.length * 0.5)] ?? 0;
    const p90 = finals[Math.floor(finals.length * 0.9)] ?? 0;

    return {
      numPaths,
      days,
      passPct,
      bustPct,
      openPct,
      medianPassDays,
      p10,
      p50,
      p90,
    };
  }, [dailyPnls, target, maxDd, dll, paths, horizonDays, sizeMult, seed]);

  return (
    <div className="space-y-4">
      <div className="sl-win-secondary rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-[14px] font-semibold">
              <Dices className="h-4 w-4 opacity-75" />
              Prop Evaluation Odds (Monte Carlo Simulator)
            </h2>
            <p className="mt-0.5 text-[11.5px] opacity-65">
              Resamples your actual closed trading days thousands of times against prop firm drawdown and daily loss limits.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            style={{ backgroundColor: accentColor }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-[11.5px] font-semibold text-white shadow-sm transition hover:opacity-95"
          >
            <Dices className="h-3.5 w-3.5" />
            Run Simulation
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <span className="mb-1 block text-[11px] font-medium opacity-70">Rule set</span>
            <GlassSelect
              ariaLabel="Prop rule set"
              variant="field"
              value={presetId}
              onChange={handlePresetChange}
              options={PRESETS.map((p) => ({ value: p.id, label: p.label }))}
            />
          </div>
          <label className="text-[11px]">
            <span className="mb-1 block font-medium opacity-70">Profit Target ($)</span>
            <input
              type="number"
              value={target}
              onChange={(e) => setTarget(Number(e.target.value) || 0)}
              className="h-9 w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 font-mono text-[12px]"
            />
          </label>
          <label className="text-[11px]">
            <span className="mb-1 block font-medium opacity-70">Max Drawdown ($)</span>
            <input
              type="number"
              value={maxDd}
              onChange={(e) => setMaxDd(Number(e.target.value) || 0)}
              className="h-9 w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 font-mono text-[12px]"
            />
          </label>
          <label className="text-[11px]">
            <span className="mb-1 block font-medium opacity-70">Daily Loss Limit ($)</span>
            <input
              type="number"
              value={dll}
              onChange={(e) => setDll(Number(e.target.value) || 0)}
              className="h-9 w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 font-mono text-[12px]"
            />
          </label>
          <div>
            <span className="mb-1 block text-[11px] font-medium opacity-70">Size Multiplier</span>
            <GlassSelect
              ariaLabel="Size multiplier"
              variant="field"
              value={sizeMult}
              onChange={setSizeMult}
              options={[
                { value: '0.5', label: '0.5x (Half size)' },
                { value: '1', label: '1.0x (Your ledger)' },
                { value: '1.5', label: '1.5x' },
                { value: '2', label: '2.0x (Double)' },
              ]}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] opacity-75">
          <label className="flex items-center gap-2">
            <span>Paths:</span>
            <input
              type="number"
              min={100}
              max={5000}
              step={100}
              value={paths}
              onChange={(e) => setPaths(e.target.value)}
              className="h-7 w-20 rounded-lg border border-current/15 bg-current/[0.04] px-2 font-mono text-[11px]"
            />
          </label>
          <label className="flex items-center gap-2">
            <span>Trading Days Horizon:</span>
            <input
              type="number"
              min={5}
              max={250}
              value={horizonDays}
              onChange={(e) => setHorizonDays(e.target.value)}
              className="h-7 w-16 rounded-lg border border-current/15 bg-current/[0.04] px-2 font-mono text-[11px]"
            />
          </label>
          <span className="font-mono">Sample pool: {dailyPnls.length} closed trading days</span>
        </div>
      </div>

      {!sim ? (
        <div className="sl-win-secondary rounded-2xl p-8 text-center text-[12.5px] opacity-70">
          Log or import closed trades first to run Monte Carlo pass-rate simulations on your real trading edge.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sl-win-secondary rounded-2xl p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-500">
              <span>Pass Probability</span>
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-emerald-500">
              {sim.passPct.toFixed(1)}%
            </div>
            <p className="mt-1 text-[11px] opacity-65">
              {sim.medianPassDays != null
                ? `Median ${sim.medianPassDays} trading days to pass`
                : 'Did not reach target in sample'}
            </p>
          </div>

          <div className="sl-win-secondary rounded-2xl p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-rose-500">
              <span>Bust / Rule Break</span>
              <Skull className="h-4 w-4" />
            </div>
            <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-rose-500">
              {sim.bustPct.toFixed(1)}%
            </div>
            <p className="mt-1 text-[11px] opacity-65">
              Hit ${maxDd.toLocaleString()} max trailing drawdown
            </p>
          </div>

          <div className="sl-win-secondary rounded-2xl p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider opacity-65">
              <span>Median Outcome</span>
              <TrendingUp className="h-4 w-4" />
            </div>
            <div
              className={cn(
                'mt-2 font-mono text-3xl font-bold tabular-nums',
                sim.p50 >= 0 ? 'text-emerald-500' : 'text-rose-500'
              )}
            >
              {money(sim.p50, currency, true)}
            </div>
            <p className="mt-1 text-[11px] opacity-65">
              Across {sim.numPaths.toLocaleString()} simulated paths
            </p>
          </div>

          <div className="sl-win-secondary rounded-2xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider opacity-65">
              10th – 90th Percentile
            </div>
            <div className="mt-2 space-y-1 font-mono text-[12.5px]">
              <div className="flex justify-between">
                <span className="opacity-65">90th (Best)</span>
                <span className="font-semibold text-emerald-500">{money(sim.p90, currency, true)}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">10th (Worst)</span>
                <span className={sim.p10 >= 0 ? 'font-semibold text-emerald-500' : 'font-semibold text-rose-500'}>
                  {money(sim.p10, currency, true)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">Still Open</span>
                <span>{sim.openPct.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
