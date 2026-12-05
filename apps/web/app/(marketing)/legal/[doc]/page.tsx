import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, Notice } from '@/components/ui';
import { LEGAL_DOCS, legalBySlug } from '@/lib/legal';

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ doc: doc.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  const entry = legalBySlug(doc);
  if (!entry) return { title: 'Not found' };
  return { title: entry.title, description: entry.summary };
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const entry = legalBySlug(doc);
  if (!entry) notFound();

  return (
    <div className="mx-auto max-w-[800px] px-5 py-12">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="warn">Draft — pending legal review</Badge>
        <span className="font-mono text-[10px] text-[color:var(--color-muted-dim)]">Updated {entry.updated}</span>
      </div>
      <h1 className="mt-4 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-ink)]">{entry.title}</h1>
      <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">{entry.summary}</p>

      <div className="mt-5">
        <Notice tone="warn" title="Not legal advice">
          This document is a working draft produced with the platform build. It must be reviewed and finalised by
          a qualified adviser in the operator’s jurisdiction before it governs a commercial relationship.
        </Notice>
      </div>

      <div className="mt-8 border-t border-[color:var(--color-line)]">
        {entry.sections.map((section, index) => (
          <section
            key={section.heading}
            className="grid gap-3 border-b border-[color:var(--color-line-soft)] py-5 sm:grid-cols-[34px_1fr] sm:gap-5"
          >
            <span className="hidden font-mono text-[10px] text-[color:var(--color-muted-dim)] sm:block">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div>
              <h2 className="text-[13px] font-semibold leading-snug text-[color:var(--color-ink)]">{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-2 text-[12px] leading-relaxed text-[color:var(--color-muted)]">
                  {paragraph}
                </p>
              ))}
              {section.bullets ? (
                <ul className="mt-3 space-y-1.5">
                  {section.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-start gap-2 text-[12px] leading-relaxed text-[color:var(--color-muted)]"
                    >
                      <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[color:var(--color-blue-400)]" />
                      {bullet}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 border-t border-[color:var(--color-line-soft)] pt-5">
        <span className="text-[10px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">
          Other documents
        </span>
        {LEGAL_DOCS.filter((item) => item.slug !== entry.slug).map((item) => (
          <Link
            key={item.slug}
            href={`/legal/${item.slug}`}
            className="text-[11.5px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
          >
            {item.title}
          </Link>
        ))}
      </div>
    </div>
  );
}
