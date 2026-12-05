import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, Camera, CreditCard, ShieldCheck, Upload } from 'lucide-react';
import { Badge } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Help center',
  description: 'Guides for importing trades, managing screenshots, understanding calculations and billing.',
};

const TOPICS = [
  {
    icon: Upload,
    title: 'Importing trades',
    items: [
      {
        q: 'What CSV formats are supported?',
        a: 'Completed-trade exports (entry and exit price per row) and execution-level exports (individual fills) are both supported. The importer inspects headers to detect which one it is looking at, then maps columns automatically. You can override every mapping before importing.',
      },
      {
        q: 'How are partial fills reconstructed?',
        a: 'Execution rows are matched oldest-first per symbol using FIFO. Each closing fill is paired against the open lot on the opposite side, producing one closed trade per matched quantity. Anything left unmatched is reported as an open position rather than invented into a trade.',
      },
      {
        q: 'How does duplicate prevention work?',
        a: 'Each trade gets a deterministic dedupe key from account, symbol, direction, quantity, entry and exit price and both timestamps. The database enforces uniqueness per customer, so importing the same file twice cannot duplicate the history.',
      },
      {
        q: 'Can I undo an import?',
        a: 'Yes. Import history lists each batch with its trade count. Reversing a batch deletes only the trades created by that batch, leaving manual trades untouched.',
      },
    ],
  },
  {
    icon: CalendarDays,
    title: 'Calendar and reviews',
    items: [
      {
        q: 'Which day does an overnight trade belong to?',
        a: 'The trading day is based on the exit time in your configured timezone, with an optional session boundary. If your session ends at 17:00, a trade closed at 18:30 is grouped with the next session day.',
      },
      {
        q: 'How do I see a day’s screenshots?',
        a: 'Open the calendar and click any day. The panel shows that day’s trades with P&L, any review you have written and the screenshots attached to those trades.',
      },
    ],
  },
  {
    icon: Camera,
    title: 'Screenshots',
    items: [
      {
        q: 'What file types and sizes are allowed?',
        a: 'PNG, JPEG, WebP and AVIF up to 8 MB per image. The server verifies the real file signature, so a renamed file is rejected even if its extension says otherwise.',
      },
      {
        q: 'Are my screenshots public?',
        a: 'No. They are stored privately and served only through short-lived signed URLs tied to your account. There is no public bucket and no permanent link.',
      },
      {
        q: 'Is there a storage limit?',
        a: 'Yes — an allowance per account, shown in Settings, with the current usage. It exists to prevent abuse and applies equally to every plan.',
      },
    ],
  },
  {
    icon: CreditCard,
    title: 'Billing',
    items: [
      {
        q: 'How do I cancel?',
        a: 'Open Billing and use the billing portal. Cancellation takes effect at the end of the current period; access continues until then.',
      },
      {
        q: 'What happens after my period ends?',
        a: 'The journal becomes read-only. You can still open every trade, view analytics and export your data. Resubscribing restores write access immediately.',
      },
      {
        q: 'Do you offer refunds?',
        a: 'See the subscription policy for the current terms. Billing history is available from the billing portal.',
      },
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Account security',
    items: [
      {
        q: 'How do I revoke a device?',
        a: 'Settings → Active sessions lists every signed-in device with its last activity. Revoking one ends that session immediately.',
      },
      {
        q: 'What if I forget my password?',
        a: 'Use the password recovery link on the login page. Reset links expire after 60 minutes and can be used once.',
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-[880px] px-5 py-12">
      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[color:var(--color-blue-300)]">
        Help center
      </p>
      <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-ink)]">
        How the journal actually behaves
      </h1>
      <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">
        Specific answers about calculations, imports, screenshots and billing — written against the implementation,
        not marketing copy.
      </p>

      <div className="mt-8 border-t border-[color:var(--color-line)]">
        {TOPICS.map((topic) => (
          <section key={topic.title} className="border-b border-[color:var(--color-line-soft)] py-6">
            <div className="flex items-center gap-2">
              <topic.icon size={14} className="text-[color:var(--color-blue-300)]" />
              <h2 className="text-[13px] font-semibold text-[color:var(--color-ink)]">{topic.title}</h2>
            </div>
            <div className="mt-2 divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
              {topic.items.map((item) => (
                <div key={item.q} className="py-3">
                  <h3 className="text-[12px] font-medium text-[color:var(--color-ink)]">{item.q}</h3>
                  <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-line-soft)] pb-5">
        <div>
          <p className="text-[12.5px] font-medium text-[color:var(--color-ink)]">Still stuck?</p>
          <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
            Send a message and it lands in the support queue with your account attached.
          </p>
        </div>
        <Link href="/contact" className="text-[12px] font-medium text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
          Contact support →
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Badge>Version 2.0.0</Badge>
        <Link href="/changelog" className="text-[10.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
          Changelog
        </Link>
        <Link href="/status" className="text-[10.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
          System status
        </Link>
      </div>
    </div>
  );
}
