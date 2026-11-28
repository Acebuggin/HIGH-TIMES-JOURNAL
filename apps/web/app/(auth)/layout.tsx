import Link from 'next/link';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#04060b]">
      <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-70" aria-hidden />
      <header className="relative z-10 flex items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[color:var(--color-blue-500)] text-[13px] font-bold text-white">
            HT
          </span>
          <span className="text-[12px] font-semibold tracking-[0.16em] text-white">HIGH TIMES</span>
        </Link>
        <Link href="/" className="text-[12px] text-[color:var(--color-muted)] hover:text-white">
          Back to site
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <footer className="relative z-10 px-6 py-6 text-center text-[11px] text-[color:var(--color-muted-dim)]">
        Trading involves substantial risk. HIGH TIMES TRADINGS is a journal, not financial advice.
      </footer>
    </div>
  );
}
