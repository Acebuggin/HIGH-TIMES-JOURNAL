'use client';

import * as React from 'react';
import {
  Calendar as CalendarIcon,
  Receipt,
  TrendingUp,
  ShieldCheck,
  FileText,
  Sparkles,
  Layers,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  SpatialDepthCard,
  ElasticSwitch,
  ElasticLoader,
  SpatialSegmentedControl,
  SpatialCheckbox,
  type SpatialCheckboxState,
} from '@/components/spatial/uiverse';
import { PullToRefresh } from '@/components/spatial/bencho/pull-to-refresh';
import {
  AccountBalance,
  type AccountBalancePoint,
  type AccountBalanceRange,
} from '@/components/spatial/bencho/account-balance';
import { SpatialDock, SpatialDockItem } from '@/components/spatial/spatial-dock';
import { cn } from '@/lib/utils';

const LAB_BALANCE_SERIES: AccountBalancePoint[] = [
  { date: '2026-09-08', balance: 50000, label: 'Initial' },
  { date: '2026-09-20', balance: 50680 },
  { date: '2026-10-02', balance: 51120 },
  { date: '2026-10-15', balance: 50890 },
  { date: '2026-10-28', balance: 51740 },
  { date: '2026-11-10', balance: 52310 },
  { date: '2026-11-22', balance: 52980 },
  { date: '2026-11-29', balance: 53420 },
  { date: '2026-12-01', balance: 53690 },
  { date: '2026-12-02', balance: 53510 },
  { date: '2026-12-03', balance: 54020 },
  { date: '2026-12-04', balance: 54360 },
  { date: '2026-12-05', balance: 54890 },
];

const GLASS_TIERS = [
  { name: 'Top Bar', cls: 'sl-topbar', desc: '44px OS strip · 16px blur' },
  { name: 'Active Window', cls: 'sl-win-primary sl-win-active', desc: 'Hero window · 24px blur' },
  { name: 'Secondary Window', cls: 'sl-win-secondary', desc: 'Supporting card · 20px blur' },
  { name: 'Inactive Window', cls: 'sl-win-inactive', desc: 'Recessed layer · 14px blur' },
  { name: 'Inspector', cls: 'sl-inspector', desc: 'Right rail · 18px blur' },
  { name: 'Dock', cls: 'sl-dock', desc: 'Floating dock · 22px blur' },
  { name: 'Pill Nav', cls: 'sl-pill-nav', desc: 'Window switcher · 16px blur' },
  { name: 'Popover', cls: 'sl-popover', desc: 'Tooltip / overlay · 24px blur' },
];

export function SpatialComponentLab({
  dark,
  onToggleDark,
}: {
  dark: boolean;
  onToggleDark: (next: boolean) => void;
}) {
  const [switchOn, setSwitchOn] = React.useState(true);
  const [switchOff, setSwitchOff] = React.useState(false);
  const [loaderActive, setLoaderActive] = React.useState(true);
  const [segmentValue, setSegmentValue] = React.useState<'overview' | 'ledger' | 'analytics'>(
    'overview',
  );
  const [chkChecked, setChkChecked] = React.useState<SpatialCheckboxState>(true);
  const [chkUnchecked, setChkUnchecked] = React.useState<SpatialCheckboxState>(false);
  const [chkMixed, setChkMixed] = React.useState<SpatialCheckboxState>('indeterminate');

  const [simulatePtrError, setSimulatePtrError] = React.useState(false);
  const [ptrSyncCount, setPtrSyncCount] = React.useState(0);
  const [balanceRange, setBalanceRange] = React.useState<AccountBalanceRange>('30D');
  const [balanceSeries, setBalanceSeries] = React.useState<AccountBalancePoint[]>(LAB_BALANCE_SERIES);
  const [activeDockId, setActiveDockId] = React.useState<string>('calendar');

  const handleLabPullRefresh = React.useCallback(async () => {
    await new Promise((resolve) => setTimeout(resolve, 650));
    if (simulatePtrError) {
      throw new Error('Simulated network timeout');
    }
    setPtrSyncCount((c) => c + 1);
  }, [simulatePtrError]);

  const handleBalanceRefresh = React.useCallback(async () => {
    await new Promise((resolve) => setTimeout(resolve, 650));
    setBalanceSeries((prev) => {
      const last = prev[prev.length - 1];
      if (!last) return prev;
      const delta = prev.length % 2 === 0 ? 85 : -40;
      return [
        ...prev.slice(0, -1),
        { ...last, balance: last.balance + delta },
      ];
    });
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-5 pt-5 pb-20">
      {/* Lab Header */}
      <section className="sl-win-primary sl-win-active flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="text-[10.5px] font-semibold tracking-[0.08em] uppercase opacity-55">
            HTT Spatial Design System · Component Engineering Lab
          </div>
          <h1 className="mt-1 text-[18px] font-semibold tracking-tight">
            Interactive Primitives, Bencho Blocks &amp; Glass Hierarchy
          </h1>
          <p className="mt-1 max-w-2xl text-[12.5px] opacity-75">
            MIT-licensed Uiverse, Bencho, and Magic UI primitives adapted to Geist typography,
            monochromatic silver-glass tokens, and reduced-motion accessibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <ElasticSwitch
            checked={dark}
            onCheckedChange={onToggleDark}
            label={dark ? 'Midnight (Dark)' : 'Glacier (Light)'}
          />
        </div>
      </section>

      {/* Primary Interactive Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {/* 1. SpatialDepthCard */}
        <section className="sl-win-secondary flex flex-col gap-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">1. SpatialDepthCard</h2>
            <span className="font-mono text-[10px] opacity-60">Uiverse · MIT</span>
          </div>
          <div className="grid grid-cols-1 gap-3">
            <SpatialDepthCard elevation="md" interactive className="p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium opacity-70">Interactive 3D Elevation</span>
                <Sparkles className="h-3.5 w-3.5 opacity-60" strokeWidth={1.75} />
              </div>
              <div className="mt-1.5 font-mono text-[20px] font-semibold tabular-nums">
                +$2,480.00
              </div>
              <div className="mt-1 text-[11px] opacity-65">
                Hover or focus for subtle specular depth
              </div>
            </SpatialDepthCard>
            <SpatialDepthCard elevation="sm" interactive={false} className="p-3">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="opacity-70">Static Elevation (sm)</span>
                <span className="font-mono font-medium tabular-nums">68.4% Win</span>
              </div>
            </SpatialDepthCard>
          </div>
        </section>

        {/* 2. ElasticSwitch */}
        <section className="sl-win-secondary flex flex-col gap-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">2. ElasticSwitch</h2>
            <span className="font-mono text-[10px] opacity-60">Uiverse · MIT</span>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-3.5 rounded-xl border border-current/10 bg-current/[0.02] p-4">
            <ElasticSwitch
              checked={switchOn}
              onCheckedChange={setSwitchOn}
              label={`Auto-sync fills (${switchOn ? 'On' : 'Off'})`}
            />
            <ElasticSwitch
              checked={switchOff}
              onCheckedChange={setSwitchOff}
              label={`Strict prop guard (${switchOff ? 'On' : 'Off'})`}
            />
            <ElasticSwitch
              checked={true}
              onCheckedChange={() => {}}
              disabled
              label="Locked audit trail (Disabled)"
            />
          </div>
        </section>

        {/* 3. ElasticLoader */}
        <section className="sl-win-secondary flex flex-col gap-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">3. ElasticLoader</h2>
            <span className="font-mono text-[10px] opacity-60">Uiverse · MIT</span>
          </div>
          <div className="flex flex-1 flex-col justify-between gap-3 rounded-xl border border-current/10 bg-current/[0.02] p-4">
            <div className="flex items-center justify-between">
              <ElasticLoader active={loaderActive} size="md" label="Syncing broker ledger..." />
              <ElasticSwitch
                checked={loaderActive}
                onCheckedChange={setLoaderActive}
                label="Active"
              />
            </div>
            <div className="border-t border-current/10 pt-3">
              <ElasticLoader active={loaderActive} size="sm" label="Compact sm variant" />
            </div>
            <p className="text-[11px] opacity-60">
              Respects <code className="font-mono">prefers-reduced-motion: reduce</code> with a
              static indicator.
            </p>
          </div>
        </section>

        {/* 4. SpatialSegmentedControl */}
        <section className="sl-win-secondary flex flex-col gap-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">4. SpatialSegmentedControl</h2>
            <span className="font-mono text-[10px] opacity-60">Uiverse · MIT</span>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-3 rounded-xl border border-current/10 bg-current/[0.02] p-4">
            <div className="w-fit max-w-full">
              <SpatialSegmentedControl
                ariaLabel="Lab module preview"
                value={segmentValue}
                onValueChange={(v) => setSegmentValue(v as 'overview' | 'ledger' | 'analytics')}
                options={[
                  { value: 'overview', label: 'Overview' },
                  { value: 'ledger', label: 'Ledger' },
                  { value: 'analytics', label: 'Analytics' },
                ]}
              />
            </div>
            <div className="flex items-center justify-between text-[11.5px] opacity-75">
              <span>Selected segment:</span>
              <span className="font-mono font-semibold uppercase">{segmentValue}</span>
            </div>
          </div>
        </section>

        {/* 5. SpatialCheckbox */}
        <section className="sl-win-secondary flex flex-col gap-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">5. SpatialCheckbox</h2>
            <span className="font-mono text-[10px] opacity-60">Uiverse · MIT</span>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-3 rounded-xl border border-current/10 bg-current/[0.02] p-4">
            <SpatialCheckbox
              checked={chkChecked}
              onCheckedChange={setChkChecked}
              label="Daily drawdown within limit (Checked)"
            />
            <SpatialCheckbox
              checked={chkMixed}
              onCheckedChange={setChkMixed}
              label="Partial execution review (Indeterminate)"
            />
            <SpatialCheckbox
              checked={chkUnchecked}
              onCheckedChange={setChkUnchecked}
              label="Attach pre-market chart (Unchecked)"
            />
            <SpatialCheckbox
              checked={true}
              onCheckedChange={() => {}}
              disabled
              label="Immutable compliance lock (Disabled)"
            />
          </div>
        </section>

        {/* 6. Bencho PullToRefresh */}
        <section className="sl-win-secondary flex flex-col gap-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">6. PullToRefresh (Bencho)</h2>
            <span className="font-mono text-[10px] opacity-60">MIT</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="opacity-70">Synced count: {ptrSyncCount}</span>
            <button
              type="button"
              onClick={() => setSimulatePtrError((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-medium transition',
                simulatePtrError
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  : 'border-current/15 opacity-75 hover:opacity-100',
              )}
            >
              <AlertTriangle className="h-3 w-3" />
              {simulatePtrError ? 'Error Mode On' : 'Simulate Error'}
            </button>
          </div>
          <PullToRefresh
            onRefresh={handleLabPullRefresh}
            refreshLabel="Refresh sync status"
            className="rounded-xl border border-current/10 bg-current/[0.02] p-3.5"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[12px] font-medium">Drag down or click Refresh</div>
                <div className="mt-0.5 text-[11px] opacity-65">
                  Pointer-capture safe · keyboard fallback
                </div>
              </div>
              <CheckCircle2 className="h-4 w-4 opacity-60" />
            </div>
          </PullToRefresh>
        </section>
      </div>

      {/* 7. Bencho AccountBalance & 8. Magic UI SpatialDock */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="sl-win-secondary flex flex-col gap-3 rounded-2xl p-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">
              7. AccountBalance (Bencho · Scrubbable Linear Chart)
            </h2>
            <span className="font-mono text-[10px] opacity-60">MIT</span>
          </div>
          <AccountBalance
            series={balanceSeries}
            onRefresh={handleBalanceRefresh}
            accountLabel="Apex 50K Evaluation"
            range={balanceRange}
            onRangeChange={setBalanceRange}
          />
        </section>

        <section className="sl-win-secondary flex flex-col justify-between gap-4 rounded-2xl p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">8. SpatialDock (Magic UI)</h2>
            <span className="font-mono text-[10px] opacity-60">MIT</span>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-current/10 bg-current/[0.02] p-5">
            <SpatialDock ariaLabel="Component lab dock preview">
              {[
                { id: 'calendar', label: 'Trading Calendar', icon: <CalendarIcon className="h-4 w-4" strokeWidth={1.75} /> },
                { id: 'receipt', label: 'Daily Receipt', icon: <Receipt className="h-4 w-4" strokeWidth={1.75} /> },
                { id: 'performance', label: 'Performance Lab', icon: <TrendingUp className="h-4 w-4" strokeWidth={1.75} /> },
                { id: 'prop', label: 'Prop Account', icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.75} /> },
                { id: 'trade', label: 'Selected Trade', icon: <FileText className="h-4 w-4" strokeWidth={1.75} /> },
              ].map((item) => (
                <SpatialDockItem
                  key={item.id}
                  label={item.label}
                  icon={item.icon}
                  open={true}
                  active={activeDockId === item.id}
                  onClick={() => setActiveDockId(item.id)}
                />
              ))}
            </SpatialDock>
            <div className="text-[11.5px] opacity-70">
              Active dock item: <span className="font-mono font-semibold">{activeDockId}</span>
            </div>
          </div>
          <p className="text-[11px] opacity-65">
            Monochromatic Lucide icons with <code className="font-mono">useMotionValue</code> +{' '}
            <code className="font-mono">useSpring</code> magnification and 3px active indicator dot.
          </p>
        </section>
      </div>

      {/* 9. Glass Material Hierarchy + 10. Typography */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="sl-win-secondary flex flex-col gap-3 rounded-2xl p-4 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Layers className="h-3.5 w-3.5 opacity-70" />
              9. Translucent Glass Material Hierarchy
            </h2>
            <span className="font-mono text-[10px] opacity-60">8-Tier Specular System</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {GLASS_TIERS.map((tier) => (
              <div
                key={tier.name}
                style={{ height: 'auto', minHeight: 76 }}
                className={cn(tier.cls, 'flex flex-col justify-between rounded-xl p-3')}
              >
                <div className="text-[11.5px] font-semibold">{tier.name}</div>
                <div className="mt-2 font-mono text-[10px] opacity-65">{tier.desc}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="sl-win-secondary flex flex-col justify-between gap-3 rounded-2xl p-4 lg:col-span-4">
          <h2 className="text-[13px] font-semibold">10. Typography &amp; Tabular Numerals</h2>
          <div className="space-y-2.5 rounded-xl border border-current/10 bg-current/[0.02] p-3.5">
            <div className="text-[10.5px] font-semibold tracking-[0.08em] uppercase opacity-55">
              Geist Sans · Geist Mono
            </div>
            <div className="font-mono text-[24px] font-semibold tracking-tight tabular-nums">
              $54,890.00
            </div>
            <div className="flex items-center justify-between font-mono text-[12px] tabular-nums">
              <span className="opacity-70">Net Realized</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                +$4,890.00
              </span>
            </div>
            <div className="flex items-center justify-between font-mono text-[12px] tabular-nums">
              <span className="opacity-70">Max Drawdown</span>
              <span className="font-semibold text-rose-600 dark:text-rose-400">-$410.00</span>
            </div>
          </div>
          <p className="text-[11px] opacity-65">
            All numeric columns enforce <code className="font-mono">tabular-nums</code> for
            zero-jitter alignment during scrubbing and live updates.
          </p>
        </section>
      </div>
    </div>
  );
}
