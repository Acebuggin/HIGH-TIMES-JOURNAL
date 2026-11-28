export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDoc {
  slug: string;
  title: string;
  updated: string;
  summary: string;
  sections: LegalSection[];
}

const EFFECTIVE = '28 November 2026';

export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: 'privacy',
    title: 'Privacy policy',
    updated: EFFECTIVE,
    summary:
      'What we collect, why we collect it, where it is stored and how you can export or delete it. Draft for legal review.',
    sections: [
      {
        heading: '1. Who we are',
        paragraphs: [
          'HIGH TIMES TRADINGS ("we", "us") operates a browser-based trading journal. This policy describes the personal data processed when you create an account, subscribe and use the journal.',
          'This is a working draft prepared alongside the platform build. It must be reviewed by a qualified adviser in your operating jurisdiction before it is relied on commercially.',
        ],
      },
      {
        heading: '2. Data we process',
        paragraphs: ['We limit processing to what the product needs:'],
        bullets: [
          'Account data: email address, display name, hashed password, account preferences (timezone, currency, session boundary).',
          'Authentication data: session identifiers (stored hashed), device label, IP address, timestamps, and security events such as failed sign-ins.',
          'Journal data you enter: trading accounts, trades, executions, strategies, reviews, notes, tags and screenshots.',
          'Billing data: subscription plan and status, period dates and provider identifiers. Card details are handled by the payment processor and never reach our servers.',
          'Support messages you send us.',
          'Operational logs: application errors, request metadata and audit records of administrative actions.',
        ],
      },
      {
        heading: '3. Why we process it',
        paragraphs: [
          'To provide the journal and its calculations; to authenticate you and protect the account; to determine subscription entitlement; to provide support; to detect abuse and secure the service; and to meet accounting and legal obligations.',
        ],
      },
      {
        heading: '4. Where data is stored',
        paragraphs: [
          'Journal data is stored in a PostgreSQL database on infrastructure controlled by the operator. Screenshots are stored in private object storage and served only through short-lived signed URLs. Neither the database nor the object store is publicly reachable.',
          'Backups are encrypted and stored separately from the application server. Backups are retained for a limited recovery window and then deleted on a rolling basis.',
        ],
      },
      {
        heading: '5. Sharing',
        paragraphs: [
          'We do not sell personal data and we do not share journal content with advertisers. Data is shared only with service providers necessary to run the product — payment processing, transactional email and infrastructure hosting — and only to the extent required.',
        ],
      },
      {
        heading: '6. Retention and deletion',
        paragraphs: [
          'Journal data is retained while your account exists. If you cancel, your data remains available to read and export. You can delete your account from Settings, which removes your journal records and attachments from the production database and object storage, subject to short-lived backup retention.',
        ],
      },
      {
        heading: '7. Your rights',
        paragraphs: [
          'Depending on where you live you may have rights to access, correct, export, restrict or delete your personal data, and to object to certain processing. The product provides self-service export and deletion. Requests that cannot be handled in-product can be sent through the support form.',
        ],
      },
      {
        heading: '8. Security',
        paragraphs: [
          'Passwords are hashed with scrypt and never stored in plaintext. Sessions use HTTP-only, SameSite cookies and can be revoked individually. Access to customer records is scoped per account in application queries and enforced again by database row-level security.',
          'No system is perfectly secure. If you believe your account has been compromised, revoke sessions from Settings and contact support immediately.',
        ],
      },
      {
        heading: '9. Contact',
        paragraphs: ['Privacy questions can be sent through the contact form on this site.'],
      },
    ],
  },
  {
    slug: 'terms',
    title: 'Terms of service',
    updated: EFFECTIVE,
    summary:
      'The agreement covering your use of the platform, acceptable use, availability and liability. Draft for legal review.',
    sections: [
      {
        heading: '1. The service',
        paragraphs: [
          'HIGH TIMES TRADINGS provides a browser-based trading journal, analytics and record-keeping tool. It is not a broker, exchange, investment adviser or signal provider.',
          'This is a working draft and requires review by a qualified adviser before commercial reliance.',
        ],
      },
      {
        heading: '2. Accounts',
        paragraphs: [
          'You must provide accurate registration information, keep your credentials secure and be responsible for activity under your account. One membership is for one person; sharing credentials is not permitted.',
          'You must be old enough to form a binding contract in your jurisdiction.',
        ],
      },
      {
        heading: '3. Subscriptions and payment',
        paragraphs: [
          'Access requires an active subscription at $5 per month or $35 per year, billed in advance through the payment provider. Subscriptions renew automatically until cancelled. Cancellation and refund terms are set out in the subscription and cancellation policy.',
        ],
      },
      {
        heading: '4. Acceptable use',
        paragraphs: ['You agree not to:'],
        bullets: [
          'Attempt to access another customer’s records or attachments.',
          'Upload malware, unlawful content, or files that are not images where images are expected.',
          'Probe, scan or load-test the service without written permission.',
          'Resell, sublicense or redistribute access to the platform.',
          'Use the service to break the law or the rules of a broker or prop firm.',
        ],
      },
      {
        heading: '5. Your content',
        paragraphs: [
          'You retain ownership of the trading records, notes and screenshots you upload. You grant us the limited licence needed to store, process and display that content back to you and to produce backups.',
          'You are responsible for having the right to upload any screenshot or note you add.',
        ],
      },
      {
        heading: '6. Availability and changes',
        paragraphs: [
          'We aim to keep the service available and to deploy updates centrally. Maintenance, provider outages and security incidents can interrupt access. Material changes to these terms will be announced in the changelog or by email before they take effect where practicable.',
        ],
      },
      {
        heading: '7. No financial advice; risk',
        paragraphs: [
          'Trading involves substantial risk of loss. The platform records and analyses your activity; it does not tell you what to trade. Statistics shown are descriptive of the data you entered and are not predictions or performance claims.',
        ],
      },
      {
        heading: '8. Limitation of liability',
        paragraphs: [
          'To the maximum extent permitted by law, we are not liable for trading losses, lost profits or indirect damages arising from use of the service. Where liability cannot be excluded, it is limited to the amount you paid in the twelve months before the claim.',
          'Nothing in these terms excludes liability that cannot lawfully be excluded.',
        ],
      },
      {
        heading: '9. Termination',
        paragraphs: [
          'You may stop using the service and delete your account at any time. We may suspend or terminate access for material breach, non-payment, abuse or where required by law. Where an account is suspended, records remain exportable unless a legal restriction applies.',
        ],
      },
      {
        heading: '10. Governing law',
        paragraphs: [
          'These terms are governed by the laws of the operator’s jurisdiction. The final governing-law clause must be completed by the operator before launch.',
        ],
      },
    ],
  },
  {
    slug: 'subscription-policy',
    title: 'Subscription and cancellation policy',
    updated: EFFECTIVE,
    summary:
      'Exactly what happens when you subscribe, renew, cancel, fail a payment or ask for a refund. Draft for legal review.',
    sections: [
      {
        heading: '1. Plans',
        paragraphs: [
          'Two plans are offered: monthly at $5 USD and annual at $35 USD. Both include the complete platform and every supported market. There are no feature-locked tiers and no per-market add-ons.',
        ],
      },
      {
        heading: '2. Billing and renewal',
        paragraphs: [
          'Subscriptions are billed in advance and renew automatically at the end of each period until cancelled. The renewal amount and date are shown in the billing portal. Prices are charged in US dollars; the payment provider may add applicable taxes.',
        ],
      },
      {
        heading: '3. Cancellation',
        paragraphs: [
          'You can cancel at any time from the billing portal. Cancellation stops future renewals and takes effect at the end of the period you have already paid for. Access continues, at full capability, until that date.',
          'We do not delete your journal when you cancel.',
        ],
      },
      {
        heading: '4. After a subscription ends',
        paragraphs: [
          'When the paid period ends without renewal, the account becomes read-only: you can sign in, browse every trade, view analytics and export your records, but cannot create or edit trades or upload screenshots. Resubscribing restores write access immediately, with all data intact.',
        ],
      },
      {
        heading: '5. Failed payments',
        paragraphs: [
          'If a renewal payment fails, the payment provider retries according to its schedule. During a grace period you keep full access while the period remains paid. If payment is not recovered, the account moves to read-only until a successful payment is made.',
        ],
      },
      {
        heading: '6. Refunds',
        paragraphs: [
          'Refund eligibility is assessed case by case. Contact support with the email address on the account. Where a refund is approved, it is issued through the original payment method and the subscription ends.',
          'Nothing in this section limits statutory rights that apply in your jurisdiction.',
        ],
      },
      {
        heading: '7. Plan changes',
        paragraphs: [
          'You can switch between monthly and annual in the billing portal. The payment provider prorates the change according to its standard rules, and the resulting period is shown before you confirm.',
        ],
      },
      {
        heading: '8. Price changes',
        paragraphs: [
          'If prices change, existing subscribers are notified before the change applies to their renewal and may cancel before it takes effect.',
        ],
      },
      {
        heading: '9. Test-mode billing',
        paragraphs: [
          'While the deployment is running without live payment credentials, checkout operates in a clearly labelled test mode. No card is charged and the resulting membership is marked as a test subscription. Test memberships are not evidence of a commercial transaction.',
        ],
      },
    ],
  },
];

export function legalBySlug(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((doc) => doc.slug === slug);
}
