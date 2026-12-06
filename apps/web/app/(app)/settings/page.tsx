import type { Metadata } from 'next';
import Link from 'next/link';
import { Download, ShieldCheck } from 'lucide-react';
import { Badge, Button, ButtonLink, Field, Input, Notice, Select } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { SettingsAppearanceCard } from '@/components/design/settings-appearance-card';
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
  resetJournalAction,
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
    reset?: string;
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
    <div className="mx-auto max-w-[900px]">
      <PageHeader title="Settings" description="Preferences, instrument specifications, security and account removal." />

      <div className="grid gap-6 lg:grid-cols-[172px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-20 lg:self-start">
          <p className="mb-2 px-2 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">
            Settings
          </p>
          <div className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {SECTIONS.map((item) => {
              const active = section === item.key;
              return (
                <Link
                  key={item.key}
                  href={`/settings?section=${item.key}`}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex h-8 shrink-0 items-center rounded-md px-2.5 text-[12px] transition-colors lg:w-full ${
                    active
                      ? 'bg-[color:var(--color-line-soft)] text-[color:var(--color-ink)]'
                      : 'text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]'
                  }`}
                >
                  {active ? (
                    <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-[color:var(--color-blue-400)]" />
                  ) : null}
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="min-w-0 space-y-4">
          {mfaRequired ? (
            <Notice tone="danger" title="Two-factor authentication is required">
              Administrator access requires TOTP two-factor authentication to be enabled first.{' '}
              {section === 'security' ? (
                'Set it up below to continue.'
              ) : (
                <Link href="/settings?section=security&mfa=required" className="underline">
                  Open Security settings
                </Link>
              )}
            </Notice>
          ) : null}
          {params.saved ? <Notice tone="success">Settings saved.</Notice> : null}
          {params.reset === '1' ? <Notice tone="success">Journal reset complete. All trades, screenshots, reviews, and notes have been cleared.</Notice> : null}
          {params.updated === 'password' ? <Notice tone="success">Password updated.</Notice> : null}
          {params.error === 'credentials_invalid' ? <Notice tone="danger">Current password is incorrect.</Notice> : null}
          {params.error === 'password_weak' ? <Notice tone="danger">Choose a stronger password: 10+ characters with a letter and a number.</Notice> : null}
          {params.error === 'invalid' ? <Notice tone="danger">Check the values and try again.</Notice> : null}
          {params.error === 'confirm' ? <Notice tone="danger">Type your email exactly to confirm deletion.</Notice> : null}
          {params.error === 'reset_confirm' ? <Notice tone="danger">Type RESET in all caps to confirm resetting your journal.</Notice> : null}

      {section === 'preferences' ? (
        <div className="space-y-4">
          <Panel title="Appearance" description="Customize your workspace theme, frosted glass, corner radius, and accent color.">
            <SettingsAppearanceCard />
          </Panel>
          <Panel title="Preferences" description="Applied to new trades, the calendar and every report.">
            <form action={saveSettingsAction}>
              <div className="divide-y divide-[color:var(--color-line-soft)] border-t border-[color:var(--color-line-soft)]">
                <div className="grid gap-2 py-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center">
                  <label htmlFor="displayName" className="text-[12px] text-[color:var(--color-muted)]">
                    Display name
                  </label>
                  <Input id="displayName" name="displayName" defaultValue={user.displayName} maxLength={80} />
                </div>
                <div className="grid gap-2 py-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center">
                  <label htmlFor="timezone" className="text-[12px] text-[color:var(--color-muted)]">
                    Timezone
                  </label>
                  <Select id="timezone" name="timezone" defaultValue={user.timezone}>
                    {TIMEZONES.map((timezone) => (
                      <option key={timezone} value={timezone}>
                        {timezone}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid gap-2 py-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center">
                  <label htmlFor="currency" className="text-[12px] text-[color:var(--color-muted)]">
                    Account currency
                  </label>
                  <Input id="currency" name="currency" defaultValue={user.currency} maxLength={3} className="uppercase" />
                </div>
                <div className="grid gap-2 py-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center">
                  <label htmlFor="sessionStart" className="text-[12px] text-[color:var(--color-muted)]">
                    Session start <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">(HH:MM)</span>
                  </label>
                  <Input id="sessionStart" name="sessionStart" defaultValue={user.sessionStart} placeholder="18:00" />
                </div>
                <div className="grid gap-2 py-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center">
                  <label htmlFor="sessionEnd" className="text-[12px] text-[color:var(--color-muted)]">
                    Session end <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">(splits the trading day)</span>
                  </label>
                  <Input id="sessionEnd" name="sessionEnd" defaultValue={user.sessionEnd} placeholder="17:00" />
                </div>
              </div>
              <div className="mt-4 flex justify-end border-t border-[color:var(--color-line-soft)] pt-4">
                <Button type="submit">Save preferences</Button>
              </div>
            </form>
          </Panel>

          <div className="grid gap-4 sm:grid-cols-2">
            <Panel title="Membership" description="Plan and access state.">
              <div className="flex items-center gap-2">
                <Badge tone={entitlement.active ? 'gain' : 'warn'}>{entitlement.state}</Badge>
                {entitlement.plan ? <Badge tone="info">{entitlement.plan}</Badge> : null}
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{entitlement.summary}</p>
              <Link href="/billing" className="mt-3 inline-block text-[11.5px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
                Manage billing →
              </Link>
            </Panel>

            <Panel title="Storage" description="Private screenshot allowance.">
              <p className="font-mono text-[13px] text-[color:var(--color-ink)]">
                {bytes(usage.usedBytes)} / {bytes(usage.allowanceBytes)}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[color:var(--color-line-soft)]">
                <div
                  className="h-full bg-[color:var(--color-blue-500)]"
                  style={{ width: `${Math.min(100, (usage.usedBytes / Math.max(1, usage.allowanceBytes)) * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
                Screenshots count toward the allowance. The limit prevents abuse; it does not gate features.
              </p>
            </Panel>

            <Panel title="Export" description="Available after cancellation too." className="sm:col-span-2">
              <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                Download every record and your private screenshots in one portable ZIP, or the trade ledger as CSV.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <ButtonLink href="/api/export?format=archive" size="sm" variant="secondary" external>
                  <Download size={13} /> Export all data + screenshots
                </ButtonLink>
                <ButtonLink href="/api/export?format=json" size="sm" variant="ghost" external>
                  <Download size={13} /> JSON only
                </ButtonLink>
                <ButtonLink href="/api/export" size="sm" variant="ghost" external>
                  <Download size={13} /> Trades CSV
                </ButtonLink>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}

      {section === 'instruments' ? (
        <div className="space-y-4">
          <Panel title="Instrument catalogue" description={`${instruments.length} instruments · editable per account`}>
            <div className="max-h-[560px] overflow-y-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="sticky top-0 border-b border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[10px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">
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
                    <tr key={instrument.symbol} className="border-b border-[color:var(--color-line-soft)] last:border-0">
                      <td className="py-1.5 pr-2 font-mono text-[color:var(--color-ink)]">{instrument.symbol}</td>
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
        <div className="space-y-4">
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
                  <div className="rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] p-3">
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
                    <p className="mt-2 break-all rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] p-2 font-mono text-[11.5px] text-[color:var(--color-ink)]">
                      {mfa.pendingSecret}
                    </p>
                    {mfa.otpauth ? (
                      <a
                        href={mfa.otpauth}
                        className="mt-2 block break-all text-[10px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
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
                  <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-[11.5px] text-[color:var(--color-ink)] sm:grid-cols-4">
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

          <div className="grid gap-4 sm:grid-cols-2">
            <Panel title="Active sessions" description="Devices signed in to this account.">
              <ShieldCheck size={15} className="text-[color:var(--color-blue-400)]" />
              <p className="mt-2 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                Review every device and revoke anything unfamiliar.
              </p>
              <div className="mt-3">
                <ButtonLink href="/sessions" size="sm" variant="secondary">
                  Manage sessions
                </ButtonLink>
              </div>
            </Panel>

            <Panel title="Email verification" description="Prove you can receive account mail.">
              <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                {user.emailVerified
                  ? 'Your email address is verified.'
                  : 'Confirm your address to prove you can receive account mail. Verification is not required to use the journal.'}
              </p>
              <div className="mt-2">
                <Badge tone={user.emailVerified ? 'gain' : 'warn'}>{user.emailVerified ? 'Verified' : 'Unverified'}</Badge>
              </div>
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
            </Panel>
          </div>
        </div>
      ) : null}

      {section === 'danger' ? (
        <div className="space-y-4">
          <Panel
            title="Reset journal"
            description="Start fresh with a clean slate while keeping your account and subscription."
            className="border-amber-500/30"
          >
            <Notice tone="warn" title="Clears all journal history">
              Resetting your journal permanently deletes all logged trades, chart screenshots, daily/weekly reviews,
              notebook entries, and import history. Your login, settings, and trading accounts remain intact.
            </Notice>
            <form action={resetJournalAction} className="mt-4 space-y-3">
              <Field label="Type RESET to confirm" htmlFor="confirmReset">
                <Input id="confirmReset" name="confirmReset" placeholder="RESET" autoComplete="off" />
              </Field>
              <Button type="submit" variant="danger">
                Reset journal
              </Button>
            </form>
          </Panel>

          <Panel
            title="Delete account"
            description="Irreversible access change. Export your data first."
            className="border-[color:var(--color-loss)]/25"
          >
            <Notice tone="danger" title="This deletes and closes your account">
              Deleting your account revokes every session and anonymises sign-in. Your journal records are retained in the
              production database under the documented retention policy and are not shown after deletion. This is not an
              immediate erasure of backups; export first and contact support if you need a deletion request recorded.
            </Notice>
            <form action={deleteMyAccountAction} className="mt-4 space-y-3">
              <Field label="Type your email to confirm" htmlFor="confirm">
                <Input id="confirm" name="confirm" placeholder={user.email} autoComplete="off" />
              </Field>
              <Button type="submit" variant="danger">
                Delete my account
              </Button>
            </form>
            <p className="mt-3 text-[10.5px] text-[color:var(--color-muted-dim)]">
              Prefer a copy first? <Link href="/api/export?format=archive" className="underline hover:text-[color:var(--color-ink)]">Export all data</Link>.
            </p>
          </Panel>
        </div>
      ) : null}
        </div>
      </div>
    </div>
  );
}
