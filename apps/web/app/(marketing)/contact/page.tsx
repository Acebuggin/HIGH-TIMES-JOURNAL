import type { Metadata } from 'next';
import { Clock, Mail, ShieldCheck } from 'lucide-react';
import { Button, Field, Input, Notice, Textarea } from '@/components/ui';
import { contactAction } from './actions';

export const metadata: Metadata = {
  title: 'Contact and support',
  description: 'Contact HIGH TIMES TRADINGS support about your account, billing or the journal.',
};

const SIDEBAR = [
  {
    icon: Mail,
    title: 'Email',
    body: 'Support is handled through the form so every request is tracked. Billing questions include your subscription state automatically.',
  },
  {
    icon: Clock,
    title: 'Response time',
    body: 'We aim to reply within two business days. Account access and billing issues are prioritised.',
  },
  {
    icon: ShieldCheck,
    title: 'Never send secrets',
    body: 'Do not include passwords, card numbers or API keys in a support message. We will never ask for them.',
  },
];

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="mx-auto max-w-[960px] px-5 py-12">
      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[color:var(--color-blue-300)]">
        Support
      </p>
      <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-ink)]">
        Talk to a human
      </h1>
      <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">
        Send a message and it lands in the support queue with your account attached, so you do not have to repeat
        your details.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
        <section aria-labelledby="message-form" className="rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
          <h2 id="message-form" className="text-[14px] font-semibold text-[color:var(--color-ink)]">
            Send a message
          </h2>
          <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
            Required fields are marked by the browser. Nothing is sent until you choose Send message.
          </p>

          <div className="mt-4 space-y-3">
            {params.sent ? (
              <Notice tone="success" title="Message received">
                Your message is in the support queue. Keep an eye on the email address you used.
              </Notice>
            ) : null}
            {params.error === 'rate' ? (
              <Notice tone="warn" title="Too many messages">
                Please wait a little before sending another message.
              </Notice>
            ) : null}
            {params.error === 'invalid' ? (
              <Notice tone="danger" title="Check the form">
                Include a valid email address and at least a couple of sentences describing the issue.
              </Notice>
            ) : null}
          </div>

          <form action={contactAction} className="mt-4 space-y-3.5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Name" htmlFor="name">
                <Input id="name" name="name" autoComplete="name" placeholder="Your name" maxLength={120} />
              </Field>
              <Field label="Email" htmlFor="email">
                <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
              </Field>
            </div>
            <Field label="Subject" htmlFor="subject">
              <Input id="subject" name="subject" maxLength={160} placeholder="Billing, import, calculations…" />
            </Field>
            <Field label="Message" htmlFor="message">
              <Textarea id="message" name="message" required rows={7} maxLength={6000} placeholder="What is happening?" />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[color:var(--color-line-soft)] pt-4">
              <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                Never include a password or full card number.
              </p>
              <Button type="submit">Send message</Button>
            </div>
          </form>
        </section>

        <aside className="divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)] lg:border-t-0 lg:pt-1">
          {SIDEBAR.map((item) => (
            <div key={item.title} className="py-4 first:pt-0">
              <div className="flex items-center gap-2">
                <item.icon size={14} className="text-[color:var(--color-blue-300)]" />
                <h2 className="text-[12.5px] font-medium text-[color:var(--color-ink)]">{item.title}</h2>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}
