import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ImageIcon,
  LayoutDashboard,
  ListOrdered,
  ScanEye,
  Settings2,
  Upload,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useJournal } from '@/app/JournalProvider';
import { useRouter } from '@/app/router';
import { Monogram } from './Logo';
import { Tooltip } from '@/components/ui/tooltip';

const ICONS = {
  dashboard: LayoutDashboard,
  calendar: CalendarDays,
  list: ListOrdered,
  chart: ChartNoAxesCombined,
  wallet: Wallet,
  book: BookOpen,
  eye: ScanEye,
  image: ImageIcon,
  upload: Upload,
} as const;

const RAIL_ITEMS: { key: string; label: string; icon: keyof typeof ICONS }[] = [
  { key: 'command', label: 'Command Center', icon: 'dashboard' },
  { key: 'calendar', label: 'Trading Calendar', icon: 'calendar' },
  { key: 'ledger', label: 'Trade Ledger', icon: 'list' },
  { key: 'performance', label: 'Performance Lab', icon: 'chart' },
  { key: 'accounts', label: 'Firms & Accounts', icon: 'wallet' },
  { key: 'playbook', label: 'Playbook', icon: 'book' },
  { key: 'review', label: 'Review Room', icon: 'eye' },
  { key: 'vault', label: 'Trade Vault', icon: 'image' },
  { key: 'import', label: 'Import Center', icon: 'upload' },
];

export function Sidebar() {
  const { route, navigate } = useRouter();
  const { settings, isDemo } = useJournal();

  const active = route.page;
  const initials = (settings.displayName || 'HTT')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');

  return (
    <aside className="relative z-30 flex h-full w-[64px] shrink-0 flex-col border-r border-line-soft bg-rail">
      <div className="flex h-16 items-center justify-center border-b border-line-soft">
        <button
          type="button"
          onClick={() => navigate('command')}
          className="rounded-[9px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          aria-label="HIGH TIMES TRADINGS — Command Center"
        >
          <Monogram size={32} />
        </button>
      </div>

      <nav className="scroll-thin flex flex-1 flex-col items-center gap-1 overflow-y-auto py-4">
        {RAIL_ITEMS.map((item) => {
          const Icon = ICONS[item.icon];
          const isActive = active === item.key;
          return (
            <Tooltip key={item.key} content={item.label} side="right">
              <button
                type="button"
                onClick={() => navigate(item.key)}
                className={cn('rail-item', isActive && 'active')}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
              >
                <Icon className="h-[17px] w-[17px]" strokeWidth={1.7} />
              </button>
            </Tooltip>
          );
        })}
      </nav>

      <div className="flex flex-col items-center gap-1 border-t border-line-soft py-3">
        <Tooltip content={isDemo ? 'Browser preview' : 'Local journal'} side="right">
          <div className="flex h-8 w-8 items-center justify-center">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-pos opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-pos" />
            </span>
          </div>
        </Tooltip>
        <Tooltip content="Control Panel" side="right">
          <button
            type="button"
            onClick={() => navigate('settings')}
            className={cn('rail-item', active === 'settings' && 'active')}
            aria-label="Control Panel"
          >
            <Settings2 className="h-[17px] w-[17px]" strokeWidth={1.7} />
          </button>
        </Tooltip>
        <Tooltip content="Firms & Accounts" side="right">
          <button
            type="button"
            onClick={() => navigate('accounts')}
            className="mt-1 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-[#1A2130] text-[9.5px] font-semibold tracking-[0.04em] text-ink transition-colors hover:border-[#3A4354]"
            aria-label="Firms and accounts"
          >
            {initials || 'HT'}
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}
