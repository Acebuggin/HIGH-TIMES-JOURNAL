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
    <div className="mx-auto max-w-3xl px-5 py-16">
      <Badge tone="warn">Draft — pending legal review</Badge>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white">{entry.title}</h1>
      <p className="mt-2 text-[12px] text-[color:var(--color-muted-dim)]">Last updated {entry.updated}</p>
      <p className="mt-4 text-[14px] leading-relaxed text-[color:var(--color-muted)]">{entry.summary}</p>

      <div className="mt-6">
        <Notice tone="warn" title="Not legal advice">
          This document is a working draft produced with the platform build. It must be reviewed and finalised by
          a qualified adviser in the operator’s jurisdiction before it governs a commercial relationship.
        </Notice>
      </div>

      <div className="mt-10 space-y-8">
        {entry.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-[15px] font-semibold text-white">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-[13px] leading-relaxed text-[color:var(--color-muted)]">
                {paragraph}
              </p>
            ))}
            {section.bullets ? (
              <ul className="mt-3 space-y-1.5">
                {section.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2 text-[13px] leading-relaxed text-[color:var(--color-muted)]">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[color:var(--color-blue-400)]" />
                    {bullet}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap gap-4 border-t border-white/[0.06] pt-6">
        {LEGAL_DOCS.filter((item) => item.slug !== entry.slug).map((item) => (
          <Link
            key={item.slug}
            href={`/legal/${item.slug}`}
            className="text-[12.5px] text-[color:var(--color-blue-300)] hover:text-white"
          >
            {item.title}
          </Link>
        ))}
      </div>
    </div>
  );
}
