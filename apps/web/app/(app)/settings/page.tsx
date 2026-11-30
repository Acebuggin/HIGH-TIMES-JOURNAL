import type { Metadata } from 'next';
import Link from 'next/link';
import { Download, ShieldCheck } from 'lucide-react';
import { Badge, Button, ButtonLink, Card, Field, Input, Notice, Select } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { getMfaState, readRecoveryCodesCookie } from '@/lib/auth/mfa';
import { listInstruments } from '@/lib/services/instruments';
import { storageUsage } from '@/lib/services/images';
import { changePasswordAction } from '@/app/(auth)/actions';
import {
  beginMfaAction,
  cancelMfaAction,
  confirmMfaAction,
  deleteMyAccountAction,
  disableMfaAction,
  dismissRecoveryCodesAction,
  resendVerificationAction,
  saveInstrumentAction,
  saveSettingsAction,
} from '@/app/(app)/actions';
import { TIMEZONES, ASSET_CLASSES, pointValueOf } from '@htt/engine';
import { bytes, money } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Settings' };

const SECTIONS = [
  { key: 'preferences', label: 'Preferences' },
  { key: 'instruments', label: 'Instruments' },
  { key: 'security', label: 'Security' },
  { key: 'danger', label: 'Danger zone' },
] as const;

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    section?: string;
    saved?: string;
    updated?: string;
    error?: string;
    mfa?: string;
    verification?: string;
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const section = SECTIONS.find((item) => item.key === params.section)?.key ?? 'preferences';

  const [instruments, usage, entitlement, mfa, recoveryCodes] = await Promise.all([
    listInstruments(user.id),
    storageUsage(user.id),
    getEntitlement(user),
    getMfaState(user.id, user.email),
    readRecoveryCodesCookie(),
  ]);
  const mfaRequired = params.mfa === 'required';

  return (
    <div>
      <PageHeader title="Settings" description="Preferences, instrument specifications, security and account removal." />

      {params.saved ? <div className="mb-4"><Notice tone="success">Settings saved.</Notice></div> : null}
      {params.updated === 'password' ? <div className="mb-4"><Notice tone="success">Password updated.</Notice></div> : null}
      {params.error === 'credentials_invalid' ? <div className="mb-4"><Notice tone="danger">Current password is incorrect.</Notice></div> : null}
      {params.error === 'password_weak' ? <div className="mb-4"><Notice tone="danger">Choose a stronger password: 10+ characters with a letter and a number.</Notice></div> : null}
      {params.error === 'invalid' ? <div className="mb-4"><Notice tone="danger">Check the values and try again.</Notice></div> : null}
      {params.error === 'confirm' ? <div className="mb-4"><Notice tone="danger">Type your email exactly to confirm deletion.</Notice></div> : null}

      <div className="mb-4 flex flex-wrap gap-1">
        {SECTIONS.map((item) => (
          <Link
            key={item.key}
            href={`/settings?section=${item.key}`}
            className={`rounded-lg border px-3 py-1.5 text-[11.5px] ${
              section === item.key
                ? 'border-[color:var(--color-blue-500)]/50 bg-[color:var(--color-blue-500)]/10 text-white'
                : 'border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:text-white'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {section === 'preferences' ? (
        <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
          <Panel title="Preferences" description="Applied to new trades, the calendar and every report.">
            <form action={saveSettingsAction} className="space-y-3">
              <Field label="Display name" htmlFor="displayName">
                <Input id="displayName" name="displayName" defaultValue={user.displayName} maxLength={80} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Timezone" htmlFor="timezone">
                  <Select id="timezone" name="timezone" defaultValue={user.timezone}>
                    {TIMEZONES.map((timezone) => (
                      <option key={timezone} value={timezone}>
                        {timezone}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Account currency" htmlFor="currency">
                  <Input id="currency" name="currency" defaultValue={user.currency} maxLength={3} className="uppercase" />
                </Field>
                <Field label="Session start" htmlFor="sessionStart" hint="HH:MM">
                  <Input id="sessionStart" name="sessionStart" defaultValue={user.sessionStart} placeholder="18:00" />
                </Field>
                <Field label="Session end" htmlFor="sessionEnd" hint="splits the trading day">
                  <Input id="sessionEnd" name="sessionEnd" defaultValue={user.sessionEnd} placeholder="17:00" />
                </Field>
              </div>
              <Button type="submit">Save preferences</Button>
            </form>
          </Panel>

          <div className="space-y-4">
            <Card className="p-5">
              <h2 className="text-[13px] font-semibold text-white">Membership</h2>
              <div className="mt-2 flex items-center gap-2">
                <Badge tone={entitlement.active ? 'gain' : 'warn'}>{entitlement.state}</Badge>
                {entitlement.plan ? <Badge tone="info">{entitlement.plan}</Badge> : null}
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{entitlement.summary}</p>
              <Link href="/billing" className="mt-3 inline-block text-[11.5px] text-[color:var(--color-blue-300)] hover:text-white">
                Manage billing →
              </Link>
            </Card>

            <Card className="p-5">
              <h2 className="text-[13px] font-semibold text-white">Storage</h2>
              <p className="mt-1 font-mono text-[12px] text-white">
                {bytes(usage.usedBytes)} / {bytes(usage.allowanceBytes)}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full bg-[color:var(--color-blue-500)]"
                  style={{ width: `${Math.min(100, (usage.usedBytes / Math.max(1, usage.allowanceBytes)) * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
                Screenshots count toward the allowance. The limit exists to prevent abuse, not to gate features.
              </p>
            </Card>

            <Card className="p-5">
              <h2 className="text-[13px] font-semibold text-white">Export</h2>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                Download every record as JSON, or the trade ledger as CSV. Both work after cancellation.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <ButtonLink href="/api/export?format=json" size="sm" variant="secondary" external>
                  <Download size={13} /> Export all data
                </ButtonLink>
                <ButtonLink href="/api/export" size="sm" variant="ghost" external>
                  <Download size={13} /> Trades CSV
                </ButtonLink>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {section === 'instruments' ? (
        <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <Panel title="Instrument catalogue" description={`${instruments.length} instruments · editable per account`}>
            <div className="max-h-[560px] overflow-y-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 border-b border-[color:var(--color-line-soft)] bg-[#0a0e19] text-[9px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                  <tr>
                    <th className="py-2 pr-2 font-medium">Symbol</th>
                    <th className="py-2 pr-2 font-medium">Class</th>
                    <th className="py-2 pr-2 text-right font-medium">Tick</th>
                    <th className="py-2 pr-2 text-right font-medium">Point value</th>
                    <th className="py-2 text-right font-medium">Fees</th>
                  </tr>
                </thead>
                <tbody>
                  {instruments.map((instrument) => (
                    <tr key={instrument.symbol} className="border-b border-white/[0.04] last:border-0">
                      <td className="py-1.5 pr-2 font-mono text-white">{instrument.symbol}</td>
                      <td className="py-1.5 pr-2 text-[color:var(--color-muted)]">{instrument.assetClass}</td>
                      <td className="py-1.5 pr-2 text-right font-mono text-[color:var(--color-muted)]">{instrument.tickSize}</td>
                      <td className="py-1.5 pr-2 text-right font-mono text-[color:var(--color-muted)]">
                        {money(pointValueOf(instrument), instrument.currency)}
                      </td>
                      <td className="py-1.5 text-right font-mono text-[color:var(--color-muted)]">
                        {money(instrument.defaultFees, instrument.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Add or override" description="Custom specifications are private to your account.">
            <form action={saveInstrumentAction} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Symbol" htmlFor="symbol">
                  <Input id="symbol" name="symbol" required placeholder="MES" className="font-mono uppercase" />
                </Field>
                <Field label="Name" htmlFor="name">
                  <Input id="name" name="name" placeholder="Micro E-mini S&P 500" />
                </Field>
                <Field label="Asset class" htmlFor="assetClass">
                  <Select id="assetClass" name="assetClass" defaultValue="custom">
                    {ASSET_CLASSES.map((assetClass) => (
                      <option key={assetClass.value} value={assetClass.value}>
                        {assetClass.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Currency" htmlFor="currency">
                  <Input id="currency" name="currency" defaultValue="USD" maxLength={3} className="uppercase" />
                </Field>
                <Field label="Tick size" htmlFor="tickSize">
                  <Input id="tickSize" name="tickSize" type="number" step="any" defaultValue="0.25" />
                </Field>
                <Field label="Tick value" htmlFor="tickValue">
                  <Input id="tickValue" name="tickValue" type="number" step="any" defaultValue="1.25" />
                </Field>
                <Field label="Point value" htmlFor="pointValue" hint="optional override">
                  <Input id="pointValue" name="pointValue" type="number" step="any" placeholder="5" />
                </Field>
                <Field label="Contract multiplier" htmlFor="contractMultiplier" hint="options">
                  <Input id="contractMultiplier" name="contractMultiplier" type="number" step="any" placeholder="100" />
                </Field>
                <Field label="Pip size" htmlFor="pipSize" hint="forex">
                  <Input id="pipSize" name="pipSize" type="number" step="any" placeholder="0.0001" />
                </Field>
                <Field label="Lot size" htmlFor="lotSize" hint="forex">
                  <Input id="lotSize" name="lotSize" type="number" step="any" placeholder="100000" />
                </Field>
              </div>
              <Field label="Default fees" htmlFor="defaultFees">
                <Input id="defaultFees" name="defaultFees" type="number" step="any" min="0" defaultValue="0" />
              </Field>
              <Button type="submit" disabled={!entitlement.active} className="w-full">
                Save instrument
              </Button>
            </form>
          </Panel>
        </div>
      ) : null}

      {section === 'security' ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {mfaRequired ? (
            <div className="xl:col-span-2">
              <Notice tone="danger" title="Two-factor authentication is required">
                The owner console only opens for accounts with an authenticator app enrolled. Set it up below to
                continue.
              </Notice>
            </div>
          ) : null}
          {params.mfa === 'reset' ? (
            <div className="xl:col-span-2">
              <Notice tone="warn" title="Recovery code used">
                Two-factor authentication was switched off so you can sign in. Enrol again now to protect the account.
              </Notice>
            </div>
          ) : null}
          {params.mfa === 'enabled' || params.mfa === 'disabled' ? (
            <div className="xl:col-span-2">
              <Notice tone="success">
                {params.mfa === 'enabled' ? 'Two-factor authentication is now on.' : 'Two-factor authentication is off.'}
              </Notice>
            </div>
          ) : null}
          {params.mfa === 'invalid' ? (
            <div className="xl:col-span-2">
              <Notice tone="danger">That code did not match. Check the time on your device and try again.</Notice>
            </div>
          ) : null}
          {params.mfa === 'disable_failed' ? (
            <div className="xl:col-span-2">
              <Notice tone="danger">Password or code was incorrect. Two-factor authentication is still on.</Notice>
            </div>
          ) : null}

          <div className="space-y-4 xl:col-span-2">
            <Panel
              title="Two-factor authentication"
              description="TOTP codes from any authenticator app, with single-use recovery codes."
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={mfa.enabled ? 'gain' : 'warn'}>{mfa.enabled ? 'Enabled' : 'Not enabled'}</Badge>
                {mfa.enabled ? (
                  <span className="text-[11px] text-[color:var(--color-muted)]">
                    {mfa.recoveryCodesRemaining} recovery code{mfa.recoveryCodesRemaining === 1 ? '' : 's'} remaining
                  </span>
                ) : null}
              </div>

              {mfa.enabled ? (
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-3">
                    <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                      Your password alone no longer opens this account. Recovery codes still work once each and
                      switch two-factor off so you can re-enrol.
                    </p>
                  </div>
                  <form action={disableMfaAction} className="space-y-2">
                    <p className="text-[11px] text-[color:var(--color-muted)]">
                      Turn off two-factor authentication. Requires your password and a current code.
                    </p>
                    <Input name="password" type="password" placeholder="Current password" autoComplete="current-password" required />
                    <Input name="code" placeholder="123456 or recovery code" autoComplete="one-time-code" required className="font-mono" />
                    <Button type="submit" variant="danger" size="sm">
                      Disable two-factor
                    </Button>
                  </form>
                </div>
              ) : mfa.pendingSecret ? (
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div>
                    <p className="text-[11.5px] text-[color:var(--color-muted)]">
                      Add this secret to your authenticator app — manually or by the setup link — then confirm the
                      six-digit code it shows.
                    </p>
                    <p className="mt-2 break-all rounded-lg border border-[color:var(--color-line-soft)] bg-black/30 p-2 font-mono text-[11.5px] text-white">
                      {mfa.pendingSecret}
                    </p>
                    {mfa.otpauth ? (
                      <a
                        href={mfa.otpauth}
                        className="mt-2 block break-all text-[10px] text-[color:var(--color-blue-300)] hover:text-white"
                      >
                        {mfa.otpauth}
                      </a>
                    ) : null}
                    <form action={cancelMfaAction} className="mt-3">
                      <Button type="submit" variant="ghost" size="sm">
                        Cancel setup
                      </Button>
                    </form>
                  </div>
                  <form action={confirmMfaAction} className="space-y-2">
                    <Field label="Code from the app" htmlFor="mfaCode" hint="Six digits">
                      <Input
                        id="mfaCode"
                        name="code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        required
                        placeholder="123456"
                        className="font-mono tracking-[0.3em]"
                      />
                    </Field>
                    <Button type="submit" className="w-full">
                      Confirm and enable
                    </Button>
                  </form>
                </div>
              ) : (
                <div className="mt-3">
                  <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                    Protect the account with a time-based code from an authenticator app. Recovery codes let you back
                    in if the device is lost.
                  </p>
                  <form action={beginMfaAction} className="mt-3">
                    <Button type="submit">Set up two-factor</Button>
                  </form>
                </div>
              )}

              {recoveryCodes && recoveryCodes.length > 0 ? (
                <div className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/[0.06] p-3">
                  <p className="text-[11.5px] font-medium text-amber-200">
                    Save these recovery codes now. They are shown only once.
                  </p>
                  <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-[11.5px] text-white sm:grid-cols-4">
                    {recoveryCodes.map((code) => (
                      <li key={code}>{code}</li>
                    ))}
                  </ul>
                  <form action={dismissRecoveryCodesAction} className="mt-3">
                    <Button type="submit" size="sm" variant="secondary">
                      I have saved them
                    </Button>
                  </form>
                </div>
              ) : null}
            </Panel>
          </div>

          <Panel title="Change password" description="Minimum 10 characters with a letter and a number.">
            <form action={changePasswordAction} className="space-y-3">
              <Field label="Current password" htmlFor="currentPassword">
                <Input id="currentPassword" name="currentPassword" type="password" required autoComplete="current-password" />
              </Field>
              <Field label="New password" htmlFor="newPassword">
                <Input id="newPassword" name="newPassword" type="password" required autoComplete="new-password" />
              </Field>
              <Button type="submit">Update password</Button>
            </form>
          </Panel>

          <div className="space-y-4">
            <Card className="p-5">
              <ShieldCheck size={16} className="text-[color:var(--color-blue-400)]" />
              <h2 className="mt-2 text-[13px] font-semibold text-white">Active sessions</h2>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                Review every device signed in to this account and revoke anything unfamiliar.
              </p>
              <div className="mt-3">
                <ButtonLink href="/sessions" size="sm" variant="secondary">
                  Manage sessions
                </ButtonLink>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-[13px] font-semibold text-white">Email verification</h2>
              <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
                {user.emailVerified
                  ? 'Your email address is verified.'
                  : 'Confirm your address to prove you can receive account mail. Verification is not required to use the journal.'}
              </p>
              <Badge tone={user.emailVerified ? 'gain' : 'warn'}>{user.emailVerified ? 'Verified' : 'Unverified'}</Badge>
              {params.verification === 'sent' ? (
                <p className="mt-2 text-[11px] text-[color:var(--color-gain)]">
                  A new verification link is on its way. It expires in 24 hours.
                </p>
              ) : null}
              {params.verification === 'rate' ? (
                <p className="mt-2 text-[11px] text-[color:var(--color-loss)]">
                  Too many requests. Wait an hour before requesting another link.
                </p>
              ) : null}
              {params.verification === 'error' ? (
                <p className="mt-2 text-[11px] text-[color:var(--color-loss)]">
                  A new link could not be sent. If the address is already verified, no further link is needed.
                </p>
              ) : null}
              {!user.emailVerified ? (
                <form action={resendVerificationAction} className="mt-3">
                  <Button type="submit" size="sm" variant="secondary">
                    Send verification link
                  </Button>
                </form>
              ) : null}
            </Card>
          </div>
        </div>
      ) : null}

      {section === 'danger' ? (
        <div className="max-w-2xl">
          <Panel title="Delete account" description="Irreversible. Export your data first.">
            <Notice tone="danger" title="This removes your journal">
              Deleting the account revokes every session and marks the account closed. Trade records, reviews,
              strategies and screenshots are removed from the production database and object storage. Backups age out
              on the documented retention schedule.
            </Notice>
            <form action={deleteMyAccountAction} className="mt-4 space-y-3">
              <Field label="Type your email to confirm" htmlFor="confirm">
                <Input id="confirm" name="confirm" placeholder={user.email} autoComplete="off" />
              </Field>
              <Button type="submit" variant="danger">
                Delete my account permanently
              </Button>
            </form>
            <p className="mt-3 text-[10.5px] text-[color:var(--color-muted-dim)]">
              Prefer a copy first? <Link href="/api/export?format=json" className="underline hover:text-white">Export all data</Link>.
            </p>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
