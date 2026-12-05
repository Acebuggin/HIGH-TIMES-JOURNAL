import {
  BarChart3,
  CalendarDays,
  Camera,
  ClipboardList,
  Gauge,
  LayoutDashboard,
  Settings,
  Upload,
  Wallet,
} from 'lucide-react';
import { BrandMark } from '@/components/brand';

const RAIL = [LayoutDashboard, CalendarDays, ClipboardList, Gauge, Camera, Wallet, Upload, Settings];
const CALENDAR = [
  0, 128, -42, 0, 86, 0, 214, -18, 0, 44, 162, -64, 0, 38, 0, 96, -22, 0, 182, 54, 0,
];

export function TerminalPreview() {
  return (
    <div
      className="surface w-full min-w-0 overflow-hidden rounded-[10px] border border-[color:var(--color-line)] bg-[color:var(--color-panel)]"
      role="img"
      aria-label="Synthetic preview of the HIGH TIMES TRADINGS Command Center"
    >
      <div className="flex h-8 items-center justify-between border-b border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)] px-3">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-line-strong)]" />
          <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-line-strong)]" />
          <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-line-strong)]" />
        </div>
        <span className="font-mono text-[8.5px] text-[color:var(--color-muted-dim)]">
          hightimestradings.com/dashboard
        </span>
        <span className="rounded border border-[color:var(--color-line)] px-1.5 py-0.5 text-[7.5px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
          Synthetic
        </span>
      </div>

      <div className="flex h-[350px]">
        <div className="flex w-9 shrink-0 flex-col items-center border-r border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)] py-2">
          <BrandMark size={20} />
          <div className="mt-4 flex flex-col gap-1.5">
            {RAIL.map((Icon, index) => (
              <span
                key={index}
                className={`grid h-5 w-5 place-items-center rounded ${
                  index === 0
                    ? 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-blue-400)]'
                    : 'text-[color:var(--color-muted-dim)]'
                }`}
              >
                <Icon size={10} strokeWidth={1.8} />
              </span>
            ))}
          </div>
          <span className="mt-auto grid h-4 w-4 place-items-center rounded-full border border-[color:var(--color-line)] text-[6px] text-[color:var(--color-ink)]">
            AK
          </span>
        </div>

        <div className="hidden w-[116px] shrink-0 flex-col border-r border-[color:var(--color-line-soft)] bg-[color:var(--color-sidebar)] sm:flex">
          <div className="flex h-8 items-center border-b border-[color:var(--color-line-soft)] px-2.5">
            <span className="text-[8px] font-medium text-[color:var(--color-ink)]">Command</span>
          </div>
          <div className="space-y-0.5 px-1.5 py-2">
            {['Command Center', 'Trading Calendar', 'Trade Ledger'].map((item, index) => (
              <div
                key={item}
                className={`flex h-6 items-center gap-1.5 rounded px-1.5 text-[7.5px] ${
                  index === 0
                    ? 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-ink)]'
                    : 'text-[color:var(--color-muted)]'
                }`}
              >
                <span
                  className={`h-1 w-1 rounded-full ${
                    index === 0 ? 'bg-[color:var(--color-blue-400)]' : 'bg-transparent'
                  }`}
                />
                {item}
              </div>
            ))}
          </div>
          <div className="mx-1.5 border-t border-[color:var(--color-line-soft)] pt-2">
            <p className="px-1.5 text-[7px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">
              Analysis
            </p>
            {['Performance Lab', 'Review Room'].map((item) => (
              <div
                key={item}
                className="mt-0.5 flex h-6 items-center gap-1.5 px-1.5 text-[7.5px] text-[color:var(--color-muted)]"
              >
                <span className="h-1 w-1 rounded-full bg-transparent" />
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex h-9 items-center justify-between border-b border-[color:var(--color-line-soft)] px-3">
            <div className="flex items-center gap-2">
              <span className="text-[8px] text-[color:var(--color-muted)]">Command</span>
              <span className="text-[8px] text-[color:var(--color-muted-dim)]">/</span>
              <span className="text-[8px] text-[color:var(--color-ink)]">Command Center</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="hidden rounded border border-[color:var(--color-line)] px-2 py-1 text-[7px] text-[color:var(--color-muted)] sm:block">
                All accounts
              </span>
              <span className="rounded bg-[color:var(--color-blue-500)] px-2 py-1 text-[7px] font-medium text-white">
                Log a trade
              </span>
            </div>
          </div>

          <div className="p-3">
            <div className="mb-2 flex items-end justify-between">
              <div>
                <p className="text-[7px] uppercase tracking-[0.12em] text-[color:var(--color-muted)]">
                  Net realised P&amp;L
                </p>
                <p className="mt-0.5 font-mono text-[19px] font-semibold tracking-tight text-[color:var(--color-gain)]">
                  +$18,420.50
                </p>
              </div>
              <div className="flex gap-4 text-right">
                {[
                  ['Win rate', '58.4%'],
                  ['Profit factor', '1.84'],
                  ['Max DD', '-$2,310'],
                ].map(([label, value]) => (
                  <div key={label} className="hidden sm:block">
                    <p className="text-[7px] text-[color:var(--color-muted)]">{label}</p>
                    <p className="mt-0.5 font-mono text-[9px] text-[color:var(--color-ink)]">{value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="h-[92px] rounded border border-[color:var(--color-line)] bg-[color:var(--color-rail)] px-2 pt-2">
              <svg viewBox="0 0 520 90" className="h-full w-full" aria-hidden>
                {[22, 45, 68].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    y1={y}
                    x2="520"
                    y2={y}
                    stroke="var(--color-chart-grid)"
                    strokeWidth="1"
                    strokeDasharray="2 4"
                  />
                ))}
                <path
                  d="M0 76 L22 70 L44 73 L66 61 L88 65 L110 53 L132 58 L154 44 L176 50 L198 37 L220 43 L242 30 L264 36 L286 24 L308 31 L330 19 L352 26 L374 14 L396 21 L418 11 L440 17 L462 8 L484 13 L506 5 L520 9"
                  fill="none"
                  stroke="var(--color-blue-400)"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="mt-2 grid grid-cols-7 gap-1">
              {CALENDAR.map((value, index) => (
                <div
                  key={index}
                  className={`flex h-4 items-center justify-center rounded-[2px] border border-[color:var(--color-line-soft)] font-mono text-[6px] ${
                    value > 0
                      ? 'bg-[color:var(--color-gain)]/15 text-[color:var(--color-gain)]'
                      : value < 0
                        ? 'bg-[color:var(--color-loss)]/15 text-[color:var(--color-loss)]'
                        : 'bg-[color:var(--color-rail)] text-[color:var(--color-muted-dim)]'
                  }`}
                >
                  {value === 0 ? '·' : value > 0 ? `+${value}` : value}
                </div>
              ))}
            </div>

            <div className="mt-2 rounded border border-[color:var(--color-line)] bg-[color:var(--color-rail)]">
              <div className="grid grid-cols-[1fr_0.7fr_0.7fr_0.7fr] border-b border-[color:var(--color-line-soft)] px-2 py-1 text-[6.5px] uppercase tracking-[0.08em] text-[color:var(--color-muted)]">
                <span>Instrument</span>
                <span className="text-right">Side</span>
                <span className="text-right">R</span>
                <span className="text-right">Net</span>
              </div>
              {[
                ['NQ', 'Long', '2.4R', '+$860.00'],
                ['ES', 'Short', '1.1R', '+$275.00'],
                ['MNQ', 'Long', '-0.8R', '-$124.00'],
              ].map((row) => (
                <div
                  key={row[0]}
                  className="grid grid-cols-[1fr_0.7fr_0.7fr_0.7fr] border-b border-[color:var(--color-line-soft)] px-2 py-1 font-mono text-[7px] last:border-0"
                >
                  <span className="text-[color:var(--color-ink)]">{row[0]}</span>
                  <span className="text-right text-[color:var(--color-muted)]">{row[1]}</span>
                  <span className="text-right text-[color:var(--color-muted)]">{row[2]}</span>
                  <span
                    className={`text-right ${
                      row[3].startsWith('+') ? 'text-[color:var(--color-gain)]' : 'text-[color:var(--color-loss)]'
                    }`}
                  >
                    {row[3]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
