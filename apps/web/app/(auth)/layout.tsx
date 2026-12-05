import Link from 'next/link';
import { BrandLink } from '@/components/brand';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--color-canvas)]">
      <header className="flex h-14 items-center justify-between border-b border-[color:var(--color-line-soft)] px-5">
        <BrandLink />
        <Link
          href="/"
          className="text-[12px] text-[color:var(--color-muted)] transition-colors hover:text-[color:var(--color-ink)]"
        >
          Back to site
        </Link>
      </header>

      <main id="main-content" className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>

      <footer className="px-6 py-5 text-center text-[10.5px] text-[color:var(--color-muted-dim)]">
        Trading involves substantial risk. HIGH TIMES TRADINGS is a journal, not financial advice.
      </footer>
    </div>
  );
}
