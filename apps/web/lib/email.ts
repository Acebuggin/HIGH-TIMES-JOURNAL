import 'server-only';
import { mkdir, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { appOrigin } from '@/lib/env';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendResult {
  delivered: boolean;
  provider: 'resend' | 'outbox';
  note?: string;
}

/**
 * Transactional email.
 *
 * RESEND_API_KEY enables real delivery. Without it (local development, CI,
 * staging before credentials exist) messages are appended to
 * .data/outbox/emails.log so verification and reset links remain testable.
 * The outbox is never served publicly and lives outside the repository.
 */
export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? 'HIGH TIMES TRADINGS <no-reply@hightimestradings.com>';

  if (apiKey) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      return { delivered: false, provider: 'resend', note: detail.slice(0, 300) };
    }
    return { delivered: true, provider: 'resend' };
  }

  const dir = path.join(process.cwd(), '.data', 'outbox');
  await mkdir(dir, { recursive: true });
  await appendFile(
    path.join(dir, 'emails.log'),
    [
      `--- ${new Date().toISOString()} ---`,
      `To: ${message.to}`,
      `Subject: ${message.subject}`,
      message.text,
      '',
    ].join('\n'),
    'utf8'
  );
  return { delivered: false, provider: 'outbox', note: 'No RESEND_API_KEY configured; written to .data/outbox.' };
}

export function verificationEmail(name: string, token: string): EmailMessage {
  const link = `${appOrigin()}/verify-email?token=${encodeURIComponent(token)}`;
  return {
    to: '',
    subject: 'Verify your HIGH TIMES TRADINGS email',
    text: `Welcome${name ? `, ${name}` : ''}.\n\nConfirm your email address to finish setting up your account:\n${link}\n\nThis link expires in 24 hours.`,
  };
}

export function trialEndingEmail(name: string, hasEnded: boolean): EmailMessage {
  const link = `${appOrigin()}/pricing`;
  const subject = hasEnded ? 'Your free trial has ended' : 'Your free trial is about to end';
  return {
    to: '',
    subject: `HIGH TIMES TRADINGS — ${subject}`,
    text: [
      `Hi${name ? ` ${name}` : ''},`,
      '',
      hasEnded
        ? 'Your 14-day free trial has ended. If you enjoyed using the journal, choose a plan to keep full access.'
        : 'Your 14-day free trial is about to end. If you enjoyed using the journal, choose a plan to keep full access.',
      '',
      `Choose a plan: ${link}`,
      '',
      'If you do nothing, your journal becomes read-only but stays visible and exportable — nothing is deleted.',
    ].join('\n'),
  };
}

export function resetEmail(token: string): EmailMessage {
  const link = `${appOrigin()}/reset-password?token=${encodeURIComponent(token)}`;
  return {
    to: '',
    subject: 'Reset your HIGH TIMES TRADINGS password',
    text: `Use this link to choose a new password:\n${link}\n\nThis link expires in 60 minutes. If you did not request it, you can ignore this email.`,
  };
}
