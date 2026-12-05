import { ButtonLink } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-16">
      <div className="surface max-w-md p-6 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[color:var(--color-muted-dim)]">404</p>
        <h1 className="mt-2 text-[22px] font-semibold tracking-tight text-[color:var(--color-ink)]">Page not found</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[color:var(--color-muted)]">
          The route you requested does not exist or has moved.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <ButtonLink href="/" variant="secondary" size="sm">
            Home
          </ButtonLink>
          <ButtonLink href="/dashboard" size="sm">
            Command Center
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
