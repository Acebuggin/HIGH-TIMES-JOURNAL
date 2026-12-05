import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Badge, ButtonLink } from '@/components/ui';
import { MARKET_PAGES, marketBySlug } from '@/lib/markets';

export function generateStaticParams() {
  return MARKET_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = marketBySlug(slug);
  if (!page) return { title: 'Market not found' };
  return { title: page.title, description: page.description };
}

export default async function MarketDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = marketBySlug(slug);
  if (!page) notFound();

  const others = MARKET_PAGES.filter((item) => item.slug !== page.slug).slice(0, 3);

  return (
    <div className="mx-auto max-w-[1040px] px-5 py-10 sm:py-12">
      <Link
        href="/markets"
        className="inline-flex items-center gap-1.5 text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
      >
        <ArrowLeft size={12} /> All markets
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-5 border-b border-[color:var(--color-line-soft)] pb-6">
        <div>
          <Badge tone="info">{page.eyebrow}</Badge>
          <h1 className="mt-3 text-[30px] font-semibold tracking-tight text-[color:var(--color-ink)] sm:text-[36px]">{page.title}</h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">{page.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/register">
            Start free trial <ArrowRight size={14} />
          </ButtonLink>
          <ButtonLink href="/pricing" variant="secondary">
            See plans
          </ButtonLink>
        </div>
      </div>

      <section className="mt-7 grid gap-7 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
        <div>
          <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] pb-2">
            <h2 className="text-[15px] font-semibold text-[color:var(--color-ink)]">How the maths works</h2>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
              basis stored per trade
            </span>
          </div>
          <p className="mt-3 max-w-2xl text-[12px] leading-relaxed text-[color:var(--color-muted)]">{page.intro}</p>

          <div className="mt-4 overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
            <div className="hidden grid-cols-[110px_1fr_1.4fr] border-b border-[color:var(--color-line)] px-4 py-2 text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)] sm:grid">
              <span>Example</span>
              <span>Instrument</span>
              <span>Calculation</span>
            </div>
            {page.instrumentExamples.map((example) => (
              <div
                key={example.symbol}
                className="grid gap-1 border-b border-[color:var(--color-line-soft)] px-4 py-3 last:border-0 sm:grid-cols-[110px_1fr_1.4fr] sm:items-start sm:gap-4"
              >
                <span className="font-mono text-[11.5px] font-semibold text-[color:var(--color-ink)]">{example.symbol}</span>
                <span className="text-[11px] text-[color:var(--color-muted)]">{example.name}</span>
                <span className="font-mono text-[10.5px] leading-relaxed text-[color:var(--color-blue-300)]">
                  {example.basis}
                </span>
              </div>
            ))}
          </div>

          <p className="mt-2 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
            Seeded defaults are shown. You can override any specification; the values used for a trade are stored
            with that trade.
          </p>
        </div>

        <div>
          <div className="border-b border-[color:var(--color-line-soft)] pb-2">
            <h2 className="text-[15px] font-semibold text-[color:var(--color-ink)]">What you can track</h2>
          </div>
          <ul className="divide-y divide-[color:var(--color-line-soft)]">
            {page.capabilities.map((item) => (
              <li key={item} className="flex items-start gap-2 py-2.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                <Check size={12} className="mt-0.5 shrink-0 text-[color:var(--color-gain)]" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-8 border-y border-[color:var(--color-line-soft)] py-5">
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-300" />
          <div>
            <h2 className="text-[14px] font-semibold text-[color:var(--color-ink)]">Common mistakes it prevents</h2>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
              {page.pitfalls.map((item) => (
                <p key={item} className="border-t border-[color:var(--color-line)] pt-2 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
                  {item}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between gap-3 border-b border-[color:var(--color-line-soft)] pb-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[color:var(--color-ink)]">Other markets</h2>
            <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted)]">Same journal, different contract specs.</p>
          </div>
          <Link href="/markets" className="text-[11px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
            View all
          </Link>
        </div>
        <div className="grid gap-0 divide-y divide-[color:var(--color-line-soft)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {others.map((item) => (
            <Link
              key={item.slug}
              href={`/markets/${item.slug}`}
              className="group flex items-center justify-between py-3 sm:px-3 sm:first:pl-0 sm:last:pr-0"
            >
              <div>
                <p className="text-[12px] font-medium text-[color:var(--color-ink)] group-hover:text-[color:var(--color-blue-300)]">{item.nav}</p>
                <p className="mt-0.5 text-[10px] text-[color:var(--color-muted-dim)]">{item.eyebrow}</p>
              </div>
              <ArrowRight size={13} className="text-[color:var(--color-muted-dim)] group-hover:text-[color:var(--color-ink)]" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
