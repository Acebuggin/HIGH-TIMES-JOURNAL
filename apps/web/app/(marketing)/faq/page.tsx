import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'FAQ',
  description: 'Answers about the platform, pricing, data ownership, calculations and supported markets.',
};

const GROUPS = [
  {
    title: 'Product',
    items: [
      {
        q: 'Is there a desktop app?',
        a: 'No. The desktop application has been retired. HIGH TIMES TRADINGS is a browser-based platform that works on Windows, macOS, Linux, iOS and Android. Nothing needs to be installed and there are no installer updates.',
      },
      {
        q: 'Do I need a license key?',
        a: 'No. Access is tied to your account and an active membership. There is no hardware fingerprinting and no one-computer activation — sign in on any device and revoke sessions you do not recognise.',
      },
      {
        q: 'Does it work on a phone?',
        a: 'Yes. The terminal is desktop-first but every page has a responsive layout, and the navigation collapses into a drawer on small screens.',
      },
      {
        q: 'Can I use it offline?',
        a: 'No. The cloud platform requires a connection because the journal, screenshots and analytics all live on the server. Local offline-only operation was a desktop feature and is no longer part of the product.',
      },
    ],
  },
  {
    title: 'Calculations',
    items: [
      {
        q: 'How is P&L calculated?',
        a: 'Gross P&L = (exit − entry) × direction × quantity × point value × FX rate. Net P&L = gross − fees − financing − swap − funding. Positive financing, swap and funding values are charges that reduce net P&L; negative values are credits that increase it. Fees remain charges only. The point value comes from the instrument: tick value ÷ tick size for futures, pip value ÷ pip size for forex, the contract multiplier for options, and 1 for equities and spot crypto.',
      },
      {
        q: 'What if my broker reports a different number?',
        a: 'Both are kept. The trade detail shows the imported figure, the calculated figure and the difference, so you can decide which to trust. Neither is silently overwritten.',
      },
      {
        q: 'Do you show MAE/MFE?',
        a: 'Not currently. Market excursion statistics require intra-trade price data we do not have. Rather than estimate them from entry and exit prices, the platform leaves them out.',
      },
      {
        q: 'How are commissions and carry adjustments handled?',
        a: 'Fees, financing, swap and funding are stored per trade and applied once in the net calculation. Reports show gross P&L, fees, signed adjustments and net P&L separately, so nothing is double-counted.',
      },
    ],
  },
  {
    title: 'Data and privacy',
    items: [
      {
        q: 'Who owns the data I enter?',
        a: 'You do. You can export every trade as CSV at any time, including after cancelling. Account deletion removes your records and attachments.',
      },
      {
        q: 'Can other customers see my journal?',
        a: 'No. Every query is scoped to the signed-in account, and the database enforces row-level ownership as a second boundary. Attachments are served through signed links that expire.',
      },
      {
        q: 'Can the administrator read my trades?',
        a: 'The administration terminal shows billing state, account metadata and aggregate counts — not trade content or screenshots. Support access to customer content is not part of the current build.',
      },
      {
        q: 'Will you import my old desktop journal automatically?',
        a: 'No. Nothing is uploaded without your explicit action. The migration path is a CSV export from the desktop app followed by a previewed import, so you see exactly what will be created first.',
      },
    ],
  },
  {
    title: 'Billing',
    items: [
      {
        q: 'What do the plans cost?',
        a: '$5 per month or $35 per year, in US dollars. Both include every feature and every supported market.',
      },
      {
        q: 'Is there a free trial?',
        a: 'Yes. Every new account gets 14 days of full access with no card. When the trial ends, choose the $5 monthly or $35 annual plan to keep writing.',
      },
      {
        q: 'What happens when I cancel?',
        a: 'You keep full access until the paid period ends. After that the journal is read-only and exportable. Your records are not deleted.',
      },
      {
        q: 'Can I change plan?',
        a: 'Yes — use the billing portal to switch between monthly and annual. Changes are prorated by the payment provider.',
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-[880px] px-5 py-12">
      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[color:var(--color-blue-300)]">
        FAQ
      </p>
      <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-ink)]">
        Questions, answered directly
      </h1>
      <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">
        If an answer here conflicts with the product, the product is wrong and we want to know.
      </p>

      <div className="mt-8 border-t border-[color:var(--color-line)]">
        {GROUPS.map((group) => (
          <section key={group.title} className="border-b border-[color:var(--color-line-soft)] py-6">
            <div className="grid gap-3 sm:grid-cols-[150px_1fr] sm:gap-8">
              <div>
                <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.13em] text-[color:var(--color-blue-300)]">
                  {group.title}
                </h2>
                <p className="mt-1 font-mono text-[10px] text-[color:var(--color-muted-dim)]">
                  {String(group.items.length).padStart(2, '0')} answers
                </p>
              </div>
              <div className="divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
                {group.items.map((item) => (
                  <details key={item.q} className="group py-3">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[12.5px] font-medium text-[color:var(--color-ink)] marker:hidden">
                      {item.q}
                      <span className="mt-0.5 text-[color:var(--color-muted-dim)] transition-transform group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className="mt-2 max-w-2xl text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>

      <p className="mt-5 text-[11.5px] text-[color:var(--color-muted)]">
        Something missing?{' '}
        <Link href="/contact" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
          Ask support
        </Link>
        .
      </p>
    </div>
  );
}
