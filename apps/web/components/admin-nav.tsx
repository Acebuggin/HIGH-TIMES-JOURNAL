'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, LayoutDashboard, MessageSquare, Users } from 'lucide-react';
import { BrandMark } from '@/components/brand';
import { ThemeToggle } from '@/components/theme-provider';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/customers', label: 'Customers', icon: Users, exact: false },
  { href: '/admin/support', label: 'Support', icon: MessageSquare, exact: false },
  { href: '/admin/ops', label: 'Operations', icon: Activity, exact: false },
];

function isActive(pathname: string, href: string, exact: boolean): boolean {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav() {
  const pathname = usePathname();

  return (
    <>
      <aside
        aria-label="Administration navigation"
        className="sticky top-0 hidden h-screen w-[52px] shrink-0 flex-col items-center border-r border-[color:var(--color-line)] bg-[color:var(--color-rail)] backdrop-blur-xl lg:flex"
      >
        <Link
          href="/admin"
          aria-label="Administration overview"
          className="grid h-14 w-full place-items-center"
        >
          <BrandMark size={27} />
        </Link>

        <nav className="mt-1 flex flex-col items-center gap-1.5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative grid h-9 w-9 place-items-center rounded-md transition-colors',
                  active
                    ? 'bg-[color:var(--color-line-soft)] text-[color:var(--color-ink)]'
                    : 'text-[color:var(--color-muted-dim)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]'
                )}
              >
                {active ? (
                  <span className="absolute -left-[7px] h-5 w-[2px] rounded-full bg-[color:var(--color-blue-400)]" />
                ) : null}
                <item.icon size={17} />
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pb-3">
          <ThemeToggle compact />
        </div>
      </aside>

      <nav
        aria-label="Administration navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[color:var(--color-line)] bg-[color:var(--color-rail)] backdrop-blur-xl lg:hidden"
      >
        {NAV.map((item) => {
          const active = isActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[10px]',
                active
                  ? 'border-t-2 border-[color:var(--color-blue-400)] text-[color:var(--color-ink)]'
                  : 'text-[color:var(--color-muted-dim)]'
              )}
            >
              <item.icon size={15} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
