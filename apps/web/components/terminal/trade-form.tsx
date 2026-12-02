import { Button, Field, Input, Select, Textarea } from '@/components/ui';
import { formatInTimeZone } from 'date-fns-tz';
import { EMOTIONS, GRADES, SESSIONS, type Account, type Instrument, type Strategy, type Trade } from '@htt/engine';
import { createTradeAction, updateTradeAction } from '@/app/(app)/actions';

function localInput(iso: string, timezone: string): string {
  try {
    return formatInTimeZone(new Date(iso), timezone, "yyyy-MM-dd'T'HH:mm");
  } catch {
    return '';
  }
}

export function TradeForm({
  accounts,
  instruments,
  strategies,
  timezone,
  currency,
  trade,
  readOnly,
}: {
  accounts: Account[];
  instruments: Instrument[];
  strategies: Strategy[];
  timezone: string;
  currency: string;
  trade?: Trade;
  readOnly: boolean;
}) {
  const now = new Date();
  const defaultEntry = trade ? localInput(trade.entryTime, timezone) : formatInTimeZone(now, timezone, "yyyy-MM-dd'T'HH:mm");
  const defaultExit = trade ? localInput(trade.exitTime, timezone) : formatInTimeZone(now, timezone, "yyyy-MM-dd'T'HH:mm");
  const defaultAccount = trade?.accountId ?? accounts[0]?.id ?? '';

  return (
    <form action={trade ? updateTradeAction : createTradeAction} className="space-y-5">
      {trade ? <input type="hidden" name="id" value={trade.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Account" htmlFor="accountId">
          <Select id="accountId" name="accountId" defaultValue={defaultAccount} required disabled={readOnly}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Instrument" htmlFor="symbol">
          <Input
            id="symbol"
            name="symbol"
            list="instrument-list"
            defaultValue={trade?.symbol ?? instruments[0]?.symbol ?? 'NQ'}
            required
            disabled={readOnly}
            className="font-mono uppercase"
          />
          <datalist id="instrument-list">
            {instruments.map((instrument) => (
              <option key={instrument.symbol} value={instrument.symbol}>
                {instrument.name}
              </option>
            ))}
          </datalist>
        </Field>

        <Field label="Direction" htmlFor="direction">
          <Select id="direction" name="direction" defaultValue={trade?.direction ?? 'long'} disabled={readOnly}>
            <option value="long">Long</option>
            <option value="short">Short</option>
          </Select>
        </Field>

        <Field label="Quantity" htmlFor="quantity">
          <Input
            id="quantity"
            name="quantity"
            type="number"
            step="any"
            min="0"
            defaultValue={trade?.quantity ?? 1}
            required
            disabled={readOnly}
          />
        </Field>

        <Field label="Entry price" htmlFor="entryPrice">
          <Input
            id="entryPrice"
            name="entryPrice"
            type="number"
            step="any"
            defaultValue={trade?.entryPrice ?? ''}
            required
            disabled={readOnly}
          />
        </Field>

        <Field label="Exit price" htmlFor="exitPrice">
          <Input
            id="exitPrice"
            name="exitPrice"
            type="number"
            step="any"
            defaultValue={trade?.exitPrice ?? ''}
            required
            disabled={readOnly}
          />
        </Field>

        <Field label="Entry time" htmlFor="entryTime" hint={timezone}>
          <Input id="entryTime" name="entryTime" type="datetime-local" defaultValue={defaultEntry} required disabled={readOnly} />
        </Field>

        <Field label="Exit time" htmlFor="exitTime">
          <Input id="exitTime" name="exitTime" type="datetime-local" defaultValue={defaultExit} required disabled={readOnly} />
        </Field>

        <Field label="Stop loss" htmlFor="stopLoss" hint="optional">
          <Input id="stopLoss" name="stopLoss" type="number" step="any" defaultValue={trade?.stopLoss ?? ''} disabled={readOnly} />
        </Field>

        <Field label="Take profit" htmlFor="takeProfit" hint="optional">
          <Input id="takeProfit" name="takeProfit" type="number" step="any" defaultValue={trade?.takeProfit ?? ''} disabled={readOnly} />
        </Field>

        <Field label="Fees" htmlFor="fees" hint={currency}>
          <Input id="fees" name="fees" type="number" step="any" min="0" defaultValue={trade?.fees ?? 0} disabled={readOnly} />
        </Field>

        <Field label="Financing" htmlFor="financing" hint={"cost (+), credit (−), " + currency}>
          <Input id="financing" name="financing" type="number" step="any" defaultValue={trade?.financing ?? 0} disabled={readOnly} />
        </Field>

        <Field label="Swap" htmlFor="swap" hint={"cost (+), credit (−), " + currency}>
          <Input id="swap" name="swap" type="number" step="any" defaultValue={trade?.swap ?? 0} disabled={readOnly} />
        </Field>

        <Field label="Funding" htmlFor="funding" hint={"cost (+), credit (−), " + currency}>
          <Input id="funding" name="funding" type="number" step="any" defaultValue={trade?.funding ?? 0} disabled={readOnly} />
        </Field>

        <Field label="FX rate" htmlFor="fxRate" hint="1 for same currency">
          <Input id="fxRate" name="fxRate" type="number" step="any" min="0" defaultValue={trade?.fxRate ?? 1} disabled={readOnly} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Strategy" htmlFor="strategyId">
          <Select id="strategyId" name="strategyId" defaultValue={trade?.strategyId ?? ''} disabled={readOnly}>
            <option value="">Unassigned</option>
            {strategies.map((strategy) => (
              <option key={strategy.id} value={strategy.id}>
                {strategy.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Session" htmlFor="session">
          <Select id="session" name="session" defaultValue={trade?.session ?? ''} disabled={readOnly}>
            <option value="">Unassigned</option>
            {SESSIONS.map((session) => (
              <option key={session} value={session}>
                {session}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Grade" htmlFor="grade">
          <Select id="grade" name="grade" defaultValue={trade?.grade ?? ''} disabled={readOnly}>
            <option value="">Ungraded</option>
            {GRADES.map((grade) => (
              <option key={grade} value={grade}>
                {grade}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Emotion" htmlFor="emotion">
          <Select id="emotion" name="emotion" defaultValue={trade?.emotion ?? ''} disabled={readOnly}>
            <option value="">Unrecorded</option>
            {EMOTIONS.map((emotion) => (
              <option key={emotion} value={emotion}>
                {emotion}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Setup quality" htmlFor="setupQuality" hint="1–5">
          <Input id="setupQuality" name="setupQuality" type="number" min="1" max="5" defaultValue={trade?.setupQuality ?? ''} disabled={readOnly} />
        </Field>

        <Field label="Broker P&L" htmlFor="brokerPnl" hint="optional, from import">
          <Input id="brokerPnl" name="brokerPnl" type="number" step="any" defaultValue={trade?.brokerPnl ?? ''} disabled={readOnly} />
        </Field>

        <Field label="P&L override" htmlFor="pnlOverride" hint="optional">
          <Input id="pnlOverride" name="pnlOverride" type="number" step="any" defaultValue={trade?.pnlOverride ?? ''} disabled={readOnly} />
        </Field>

        <Field label="Mistakes" htmlFor="mistakes" hint="comma separated">
          <Input id="mistakes" name="mistakes" defaultValue={(trade?.mistakes ?? []).join(', ')} disabled={readOnly} />
        </Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Tags" htmlFor="tags" hint="comma separated">
          <Input id="tags" name="tags" defaultValue={(trade?.tags ?? []).join(', ')} disabled={readOnly} />
        </Field>
        <Field label="Lessons" htmlFor="lessons">
          <Input id="lessons" name="lessons" defaultValue={trade?.lessons ?? ''} disabled={readOnly} />
        </Field>
      </div>

      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" name="notes" rows={4} defaultValue={trade?.notes ?? ''} disabled={readOnly} />
      </Field>

      <label className="flex items-center gap-2 text-[12px] text-[color:var(--color-muted)]">
        <input type="checkbox" name="reviewed" defaultChecked={trade?.reviewed ?? false} disabled={readOnly} className="h-4 w-4 rounded border-[color:var(--color-line)] bg-[#070b14]" />
        Marked as reviewed
      </label>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={readOnly}>
          {trade ? 'Save changes' : 'Save trade'}
        </Button>
        <a
          href={trade ? `/ledger/${trade.id}` : '/ledger'}
          className="inline-flex h-10 items-center rounded-xl border border-[color:var(--color-line)] px-4 text-[13px] text-[color:var(--color-muted)] hover:text-white"
        >
          Cancel
        </a>
      </div>

      {readOnly ? (
        <p className="text-[11.5px] text-amber-300">
          Read-only mode: saving is disabled until the membership is active.
        </p>
      ) : null}
    </form>
  );
}
