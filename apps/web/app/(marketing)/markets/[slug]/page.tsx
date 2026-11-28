import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowRight, Check } from 'lucide-react';
import { Badge, ButtonLink, Card, SectionHeading } from '@/components/ui';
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
    <div className="mx-auto max-w-5xl px-5 py-16">
      <Badge tone="info">{page.eyebrow}</Badge>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{page.title}</h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[color:var(--color-muted)]">{page.description}</p>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="p-6">
          <h2 className="text-[14px] font-semibold text-white">How the maths works</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[color:var(--color-muted)]">{page.intro}</p>
          <div className="mt-5 space-y-2">
            {page.instrumentExamples.map((example) => (
              <div key={example.symbol} className="rounded-xl border border-[color:var(--color-line-soft)] bg-black/25 p-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12px] font-semibold text-white">{example.symbol}</span>
                  <span className="text-[11px] text-[color:var(--color-muted-dim)]">{example.name}</span>
                </div>
                <p className="mt-1 font-mono text-[11px] leading-relaxed text-[color:var(--color-blue-300)]">
                  {example.basis}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-[color:var(--color-muted-dim)]">
            Specification values shown are the seeded defaults. You can override any of them, and the values used
            for a trade are stored with that trade.
          </p>
        </Card>

        <div className="space-y-4">
          <Card className="p-6">
            <h2 className="text-[14px] font-semibold text-white">What the journal handles</h2>
            <ul className="mt-3 space-y-2">
              {page.capabilities.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
                  <Check size={13} className="mt-0.5 shrink-0 text-[color:var(--color-gain)]" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-[14px] font-semibold text-white">
              <AlertTriangle size={14} className="text-amber-300" />
              Common mistakes it prevents
            </h2>
            <ul className="mt-3 space-y-2">
              {page.pitfalls.map((item) => (
                <li key={item} className="text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
                  · {item}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <ButtonLink href="/register">
          Start a journal <ArrowRight size={15} />
        </ButtonLink>
        <ButtonLink href="/pricing" variant="secondary">
          See plans and start free
        </ButtonLink>
      </div>

      <div className="mt-14 border-t border-white/[0.06] pt-8">
        <SectionHeading title="Other markets" description="The same ledger, the same maths, different contract specs." />
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {others.map((item) => (
            <Link key={item.slug} href={`/markets/${item.slug}`}>
              <Card className="p-4 transition-colors hover:border-[color:var(--color-blue-500)]/40">
                <p className="text-[13px] font-medium text-white">{item.title}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{item.eyebrow}</p>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
