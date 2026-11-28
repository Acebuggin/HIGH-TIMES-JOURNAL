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
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useJournal } from '@/app/JournalProvider';
import { useRouter } from '@/app/router';
import { Monogram } from './Logo';
import { Tooltip } from '@/components/ui/tooltip';

type RailItem = { key: string; label: string; icon: LucideIcon };

const RAIL_ITEMS: RailItem[] = [
  { key: 'command', label: 'Command Center', icon: LayoutDashboard },
  { key: 'calendar', label: 'Trading Calendar', icon: CalendarDays },
  { key: 'ledger', label: 'Trade Ledger', icon: ListOrdered },
  { key: 'performance', label: 'Performance Lab', icon: ChartNoAxesCombined },
  { key: 'accounts', label: 'Firms & Accounts', icon: Wallet },
  { key: 'playbook', label: 'Playbook', icon: BookOpen },
  { key: 'review', label: 'Review Room', icon: ScanEye },
  { key: 'vault', label: 'Trade Vault', icon: ImageIcon },
  { key: 'import', label: 'Import Center', icon: Upload },
];

function RailButton({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip content={label} side="right">
      <button
        type="button"
        onClick={onClick}
        className={cn('rail-item', active && 'active')}
        aria-current={active ? 'page' : undefined}
        aria-label={label}
      >
        <Icon className="h-[17px] w-[17px]" strokeWidth={1.7} />
      </button>
    </Tooltip>
  );
}

export function Sidebar() {
  const { route, navigate } = useRouter();
  const { settings, isDemo } = useJournal();

  const activePage = route.page;
  const initials = (settings.displayName || 'HTT')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');

  return (
    <aside className="relative z-30 flex h-full w-[72px] shrink-0 flex-col border-r border-line-soft bg-rail">
      <div className="flex h-[60px] items-center justify-center border-b border-line-soft">
        <button
          type="button"
          onClick={() => navigate('command')}
          className="rounded-[9px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          aria-label="HIGH TIMES TRADINGS JOURNAL — Command Center"
        >
          <Monogram size={33} />
        </button>
      </div>

      <nav className="scroll-thin flex flex-1 flex-col items-center gap-1.5 overflow-y-auto py-5">
        {RAIL_ITEMS.map((item) => (
          <RailButton
            key={item.key}
            label={item.label}
            icon={item.icon}
            active={activePage === item.key}
            onClick={() => navigate(item.key)}
          />
        ))}
      </nav>

      <div className="flex flex-col items-center gap-1.5 border-t border-line-soft py-4">
        <Tooltip content={isDemo ? 'Browser preview' : 'Local journal'} side="right">
          <div className="flex h-8 w-8 items-center justify-center">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-pos opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-pos" />
            </span>
          </div>
        </Tooltip>
        <RailButton
          label="Settings"
          icon={Settings2}
          active={activePage === 'settings'}
          onClick={() => navigate('settings')}
        />
        <Tooltip content="Firms & Accounts" side="right">
          <button
            type="button"
            onClick={() => navigate('accounts')}
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-[#171C27] text-[10px] font-semibold tracking-[0.03em] text-ink transition-colors hover:border-[#3A414E]"
            aria-label="Firms and accounts"
          >
            {initials || 'HT'}
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}
