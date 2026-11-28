import { useRouter } from '@/app/router';
import { cn } from '@/lib/utils';

export function WorkspaceTabs({ active }: { active: 'performance' | 'calendar' }) {
  const { navigate } = useRouter();
  const tabs = [
    { key: 'performance', label: 'Performance', path: 'command' },
    { key: 'calendar', label: 'Calendar', path: 'calendar' },
  ] as const;

  return (
    <div className="mb-5 flex items-center gap-7 border-b border-line-soft">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => navigate(tab.path)}
          className={cn(
            '-mb-px h-10 border-b-2 px-0.5 text-[13px] font-medium tracking-[-0.01em] transition-colors',
            active === tab.key
              ? 'border-accent text-ink'
              : 'border-transparent text-muted hover:border-[#343B49] hover:text-ink'
          )}
          aria-current={active === tab.key ? 'page' : undefined}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
