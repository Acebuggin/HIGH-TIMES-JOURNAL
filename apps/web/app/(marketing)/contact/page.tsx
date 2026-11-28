import type { Metadata } from 'next';
import { Mail, ShieldCheck, Clock } from 'lucide-react';
import { Button, Card, Field, Input, Notice, SectionHeading, Textarea } from '@/components/ui';
import { contactAction } from './actions';

export const metadata: Metadata = {
  title: 'Contact and support',
  description: 'Contact HIGH TIMES TRADINGS support about your account, billing or the journal.',
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="mx-auto max-w-4xl px-5 py-16">
      <SectionHeading
        eyebrow="Support"
        title="Talk to a human"
        description="Send a message and it lands in the support queue with your account attached, so you do not have to explain which journal you mean."
      />

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="p-6">
          {params.sent ? (
            <div className="mb-5">
              <Notice tone="success" title="Message received">
                Your message is in the support queue. Keep an eye on the email address you used.
              </Notice>
            </div>
          ) : null}
          {params.error === 'rate' ? (
            <div className="mb-5">
              <Notice tone="warn" title="Too many messages">
                Please wait a little before sending another message.
              </Notice>
            </div>
          ) : null}
          {params.error === 'invalid' ? (
            <div className="mb-5">
              <Notice tone="danger" title="Check the form">
                Include a valid email address and at least a couple of sentences describing the issue.
              </Notice>
            </div>
          ) : null}

          <form action={contactAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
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
            <Button type="submit" className="w-full sm:w-auto">
              Send message
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <Mail size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13.5px] font-semibold text-white">Email</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
              Support is handled through the form so every request is tracked. Billing questions include your
              subscription state automatically.
            </p>
          </Card>
          <Card className="p-5">
            <Clock size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13.5px] font-semibold text-white">Response time</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
              We aim to reply within two business days. Account access and billing issues are prioritised.
            </p>
          </Card>
          <Card className="p-5">
            <ShieldCheck size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13.5px] font-semibold text-white">Never send secrets</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
              Do not include passwords, card numbers or API keys in a support message. We will never ask for them.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
