import type { Metadata } from 'next';
import { Check, Minus } from 'lucide-react';
import { Badge, ButtonLink, Card, SectionHeading } from '@/components/ui';

export const metadata: Metadata = {
  title: 'About',
  description:
    'Why HIGH TIMES TRADINGS exists: instrument-aware P&L, honest analytics and a journal that does not pretend to be a signal service.',
};

const PRINCIPLES = [
  {
    title: 'The number has to be explainable',
    body: 'Every P&L figure can be traced to a price difference, a contract specification, a quantity and a fee. If we cannot explain it, we do not show it.',
  },
  {
    title: 'Small samples are not findings',
    body: 'Breakdowns state their trade count. We would rather show an empty state than a confident conclusion from four trades.',
  },
  {
    title: 'Your records outlive your subscription',
    body: 'Cancelling changes what you can create, not what you can read or export. Journal data is never held hostage.',
  },
  {
    title: 'No invented social proof',
    body: 'You will not find fictional reviews, subscriber counts or profit screenshots on this site. If a claim appears here, we can point to how it was verified.',
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-16">
      <Badge tone="info">About</Badge>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
        A journal built by people who got tired of wrong P&amp;L
      </h1>
      <p className="mt-4 text-[15px] leading-relaxed text-[color:var(--color-muted)]">
        HIGH TIMES TRADINGS started as a desktop futures journal. The calculation engine was written because
        every spreadsheet we tried made the same mistakes: it treated micro contracts like full-size ones, ignored
        commissions in one report and double-counted them in another, and grouped an overnight session into the
        wrong day.
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-[color:var(--color-muted)]">
        The journal is now a browser-based platform covering futures, forex, CFDs, equities, options and crypto.
        The desktop version has been retired. What carried over is the part that mattered: an instrument-aware
        engine, an execution-level importer and a refusal to invent numbers.
      </p>

      <div className="mt-12 grid gap-4 sm:grid-cols-2">
        {PRINCIPLES.map((item) => (
          <Card key={item.title} className="p-5">
            <h2 className="text-[14px] font-semibold text-white">{item.title}</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
          </Card>
        ))}
      </div>

      <div className="mt-14">
        <SectionHeading title="What this is not" />
        <div className="mt-5 space-y-2.5">
          {[
            'Not a signal service, copy-trading platform or broker.',
            'Not a performance guarantee, and not financial advice.',
            'Not a place where your broker’s reported P&L is overwritten without showing you the difference.',
            'Not a system that silently uploads a local desktop journal — migration is explicit and previewed.',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2.5">
              <Minus size={14} className="mt-1 shrink-0 text-[color:var(--color-muted-dim)]" />
              <p className="text-[13px] leading-relaxed text-[color:var(--color-muted)]">{item}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-14">
        <SectionHeading title="What it is" />
        <div className="mt-5 space-y-2.5">
          {[
            'A private, multi-market trading journal with a calculation engine you can audit.',
            'A place to review process: plan adherence, mistakes, playbooks and screenshots.',
            'A cloud application that works on desktop, tablet and phone without installation.',
            'A tool that costs $5 a month or $35 a year, with the same features in both plans.',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2.5">
              <Check size={14} className="mt-1 shrink-0 text-[color:var(--color-gain)]" />
              <p className="text-[13px] leading-relaxed text-[color:var(--color-muted)]">{item}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-14 flex flex-wrap gap-3">
        <ButtonLink href="/register">Create an account</ButtonLink>
        <ButtonLink href="/contact" variant="secondary">
          Contact support
        </ButtonLink>
      </div>
    </div>
  );
}
