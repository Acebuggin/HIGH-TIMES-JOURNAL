import type { Metadata } from 'next';
import { Check, Minus } from 'lucide-react';
import { ButtonLink } from '@/components/ui';

export const metadata: Metadata = {
  title: 'About',
  description:
    'A browser-based trading journal built around explainable P&L, honest sample sizes and portable records.',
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
    body: 'Cancelling changes what you can create, not what you can read or export. Your data is never held hostage.',
  },
  {
    title: 'No invented social proof',
    body: 'You will not find fictional reviews, subscriber counts or profit screenshots on this site. If a claim appears here, we can point to how it was verified.',
  },
];

const NOT = [
  'Not a signal service, copy-trading platform or broker.',
  'Not a performance guarantee, and not financial advice.',
  'Not a place where your broker’s reported P&L is overwritten without showing you the difference.',
  'Not a system that silently uploads a local desktop journal — migration is explicit and previewed.',
];

const IS = [
  'A private, multi-market trading journal with a calculation engine you can audit.',
  'A place to review process: plan adherence, mistakes, playbooks and screenshots.',
  'A cloud application that works on desktop, tablet and phone without installation.',
  'A tool that costs $5 a month or $35 a year, with the same features in both plans.',
];

function List({
  items,
  icon: Icon,
  tone,
}: {
  items: string[];
  icon: typeof Check;
  tone: 'gain' | 'muted';
}) {
  return (
    <ul className="divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 py-2.5">
          <Icon
            size={13}
            className={`mt-1 shrink-0 ${
              tone === 'gain' ? 'text-[color:var(--color-gain)]' : 'text-[color:var(--color-muted-dim)]'
            }`}
          />
          <p className="text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{item}</p>
        </li>
      ))}
    </ul>
  );
}

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[880px] px-5 py-12">
      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[color:var(--color-blue-300)]">
        About
      </p>
      <h1 className="mt-2 max-w-2xl text-[30px] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-ink)]">
        A trading journal built for real numbers
      </h1>
      <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-[color:var(--color-muted)]">
        HIGH TIMES TRADINGS started as a desktop futures journal. We built our own P&amp;L engine after too many
        spreadsheets got micro contracts, commissions and overnight sessions wrong.
      </p>
      <p className="mt-2.5 max-w-2xl text-[13.5px] leading-relaxed text-[color:var(--color-muted)]">
        It is now a browser-based journal for futures, forex, CFDs, stocks, options and crypto. The desktop app is
        retired, but the accurate engine and fast importer stayed.
      </p>

      <section className="mt-10" aria-labelledby="principles">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="principles" className="text-[15px] font-semibold text-[color:var(--color-ink)]">
            What we optimise for
          </h2>
          <span className="font-mono text-[10px] text-[color:var(--color-muted-dim)]">01—04</span>
        </div>
        <div className="mt-3 grid gap-px overflow-hidden rounded border border-[color:var(--color-line)] bg-[color:var(--color-line)] sm:grid-cols-2">
          {PRINCIPLES.map((item, index) => (
            <article key={item.title} className="bg-[color:var(--color-panel)] p-4">
              <span className="font-mono text-[10px] text-[color:var(--color-muted-dim)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-1.5 text-[12.5px] font-medium text-[color:var(--color-ink)]">{item.title}</h3>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        <section aria-labelledby="not">
          <h2 id="not" className="text-[15px] font-semibold text-[color:var(--color-ink)]">
            What this is not
          </h2>
          <div className="mt-2">
            <List items={NOT} icon={Minus} tone="muted" />
          </div>
        </section>
        <section aria-labelledby="is">
          <h2 id="is" className="text-[15px] font-semibold text-[color:var(--color-ink)]">
            What it is
          </h2>
          <div className="mt-2">
            <List items={IS} icon={Check} tone="gain" />
          </div>
        </section>
      </div>

      <div className="mt-10 flex flex-wrap gap-2 border-t border-[color:var(--color-line-soft)] pt-6">
        <ButtonLink href="/register">Create an account</ButtonLink>
        <ButtonLink href="/contact" variant="secondary">
          Contact support
        </ButtonLink>
      </div>
    </div>
  );
}
