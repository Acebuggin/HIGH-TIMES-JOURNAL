import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { Camera, Info } from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { cn, formatTime, friendlyError, money, toZonedInput } from '@/lib/utils';
import { computeTradeMetrics } from '@/shared/calc';
import { EMOTIONS, GRADES, IMAGE_CATEGORIES, SESSIONS } from '@/shared/instruments';
import type { Trade, TradeInput } from '@/shared/types';
import { InfoHint } from '@/components/ui/tooltip';

const optionalNumber = z.preprocess(
  (value) =>
    value === '' || value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value))
      ? null
      : Number(value),
  z.number().nullable()
);

const schema = z.object({
  accountId: z.string().min(1, 'Select an account'),
  symbol: z.string().min(1, 'Select an instrument'),
  direction: z.enum(['long', 'short']),
  quantity: z.number({ invalid_type_error: 'Enter a quantity' }).gt(0, 'Quantity must be greater than zero'),
  entryPrice: z.number({ invalid_type_error: 'Enter the entry price' }).positive('Entry price must be greater than zero'),
  exitPrice: z.number({ invalid_type_error: 'Enter the exit price' }).positive('Exit price must be greater than zero'),
  entryLocal: z.string().min(1, 'Entry time is required'),
  exitLocal: z.string().min(1, 'Exit time is required'),
  fees: z.number({ invalid_type_error: 'Enter fees' }).min(0, 'Fees cannot be negative'),
  stopLoss: optionalNumber,
  takeProfit: optionalNumber,
  pnlOverride: optionalNumber,
  strategyId: z.string(),
  session: z.string(),
  setupQuality: optionalNumber,
  grade: z.string(),
  emotion: z.string(),
  mistakes: z.array(z.string()),
  tagsText: z.string(),
  notes: z.string(),
  lessons: z.string(),
  reviewed: z.boolean(),
}).refine((values) => values.exitLocal >= values.entryLocal, {
  path: ['exitLocal'],
  message: 'Exit time cannot be before entry time',
});

type FormValues = z.infer<typeof schema>;

function localNow(timezone: string): string {
  return formatInTimeZone(new Date(), timezone, "yyyy-MM-dd'T'HH:mm");
}

function localMinutesAgo(timezone: string, minutes: number): string {
  return formatInTimeZone(new Date(Date.now() - minutes * 60_000), timezone, "yyyy-MM-dd'T'HH:mm");
}

function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-2.5 flex items-center gap-1.5">
      <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#71717A]">{children}</h3>
      {hint ? <InfoHint text={hint} /> : null}
    </div>
  );
}

function Field({
  label,
  error,
  children,
  className,
  hint,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
  hint?: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-center gap-1.5">
        <label className="field-label">{label}</label>
        {hint ? <InfoHint text={hint} className="mb-1.5" /> : null}
      </div>
      {children}
      {error ? <p className="mt-1 text-[10.5px] text-[#f87171]">{error}</p> : null}
    </div>
  );
}

export function TradeFormDialog() {
  const {
    tradeForm,
    closeTradeForm,
    accounts,
    instruments,
    strategies,
    mistakeCategories,
    settings,
    saveTrade,
    openTradeDetail,
  } = useJournal();
  const { toast } = useToast();
  const editing: Trade | null = tradeForm.trade;
  const [submitting, setSubmitting] = React.useState(false);
  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const feesTouched = React.useRef(false);

  const defaultAccount = settings.defaultAccountId ?? accounts[0]?.id ?? '';
  const defaultInstrument = instruments.find((i) => i.symbol === settings.defaultInstrument) ?? instruments[0];

  const defaults = React.useMemo<FormValues>(
    () => ({
      accountId: editing?.accountId ?? tradeForm.accountId ?? defaultAccount,
      symbol: editing?.symbol ?? defaultInstrument?.symbol ?? 'NQ',
      direction: editing?.direction ?? 'long',
      quantity: editing?.quantity ?? 1,
      entryPrice: editing?.entryPrice ?? 0,
      exitPrice: editing?.exitPrice ?? 0,
      entryLocal: editing ? toZonedInput(editing.entryTime, settings.timezone) : localMinutesAgo(settings.timezone, 45),
      exitLocal: editing ? toZonedInput(editing.exitTime, settings.timezone) : localNow(settings.timezone),
      fees: editing?.fees ?? (defaultInstrument?.defaultFees ?? 0),
      stopLoss: editing?.stopLoss ?? null,
      takeProfit: editing?.takeProfit ?? null,
      pnlOverride: editing?.pnlOverride ?? null,
      strategyId: editing?.strategyId ?? '',
      session: editing?.session ?? SESSIONS[2],
      setupQuality: editing?.setupQuality ?? null,
      grade: editing?.grade ?? '',
      emotion: editing?.emotion ?? '',
      mistakes: editing?.mistakes ?? [],
      tagsText: editing?.tags.join(', ') ?? '',
      notes: editing?.notes ?? '',
      lessons: editing?.lessons ?? '',
      reviewed: editing?.reviewed ?? false,
    }),
    [editing, defaultAccount, defaultInstrument, settings.timezone, tradeForm.accountId]
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  React.useEffect(() => {
    form.reset(defaults);
    feesTouched.current = false;
    setGeneralError(null);
  }, [defaults, form]);

  const values = form.watch();
  const instrument = instruments.find((i) => i.symbol === values.symbol) ?? defaultInstrument;
  const computed = React.useMemo(() => {
    if (!instrument) return null;
    return computeTradeMetrics(
      {
        accountId: values.accountId,
        symbol: values.symbol,
        direction: values.direction,
        quantity: Number(values.quantity) || 0,
        entryPrice: Number(values.entryPrice) || 0,
        exitPrice: Number(values.exitPrice) || 0,
        entryTime: values.entryLocal,
        exitTime: values.exitLocal,
        stopLoss: values.stopLoss,
        fees: Number(values.fees) || 0,
        pnlOverride: values.pnlOverride,
      },
      instrument
    );
  }, [instrument, values]);

  React.useEffect(() => {
    if (!instrument || editing) return;
    if (!feesTouched.current) {
      form.setValue('fees', Math.round(instrument.defaultFees * (Number(values.quantity) || 1) * 100) / 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instrument?.symbol, values.quantity]);

  const onSubmit = async (data: FormValues) => {
    setSubmitting(true);
    setGeneralError(null);
    try {
      const input: TradeInput = {
        accountId: data.accountId,
        symbol: data.symbol,
        direction: data.direction,
        quantity: data.quantity,
        entryPrice: data.entryPrice,
        exitPrice: data.exitPrice,
        entryTime: fromZonedTime(data.entryLocal, settings.timezone).toISOString(),
        exitTime: fromZonedTime(data.exitLocal, settings.timezone).toISOString(),
        stopLoss: data.stopLoss,
        takeProfit: data.takeProfit,
        fees: data.fees,
        pnlOverride: data.pnlOverride,
        strategyId: data.strategyId || null,
        session: data.session || null,
        setupQuality: data.setupQuality,
        grade: data.grade || null,
        emotion: data.emotion || null,
        mistakes: data.mistakes,
        tags: data.tagsText.split(',').map((tag) => tag.trim()).filter(Boolean),
        notes: data.notes,
        lessons: data.lessons,
        reviewed: data.reviewed,
      };
      const saved = await saveTrade(editing ? { ...input, id: editing.id } : input);
      toast({
        title: editing ? 'Trade updated' : 'Trade saved',
        description: editing
          ? 'Your changes are stored in the local journal.'
          : 'Calculated P&L is ready — attach screenshots from the trade detail.',
        tone: 'success',
      });
      closeTradeForm();
      openTradeDetail(saved.id);
    } catch (error) {
      setGeneralError(friendlyError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const errors = form.formState.errors;

  return (
    <Dialog open={tradeForm.open} onOpenChange={(open) => (!open ? closeTradeForm() : undefined)}>
      <DialogContent wide className="max-w-[900px]">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit trade' : 'Add trade'}</DialogTitle>
          <DialogDescription>
            {editing
              ? 'Update the execution, context or review notes. P&L is recalculated automatically.'
              : 'Log a completed futures trade. Only the essentials are required; everything else can be added later.'}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="px-6 py-5">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" id="trade-form">
            <section>
              <SectionTitle>Execution</SectionTitle>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Account" error={errors.accountId?.message}>
                  <Select
                    value={form.watch('accountId')}
                    onValueChange={(value) => form.setValue('accountId', value, { shouldValidate: true })}
                    options={accounts.map((account) => ({
                      value: account.id,
                      label: `${account.firm ? `${account.firm} · ` : ''}${account.name}${
                        account.externalAccountId ? ` · ${account.externalAccountId}` : ''
                      }`,
                    }))}
                    placeholder="Select account"
                  />
                </Field>
                <Field label="Instrument" error={errors.symbol?.message}>
                  <Select
                    value={form.watch('symbol')}
                    onValueChange={(value) => form.setValue('symbol', value, { shouldValidate: true })}
                    options={instruments.map((entry) => ({
                      value: entry.symbol,
                      label: `${entry.symbol} · ${entry.name}`,
                    }))}
                  />
                </Field>
                <Field label="Direction">
                  <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-[#242C3A] bg-[#0E1118] p-1">
                    {(['long', 'short'] as const).map((direction) => (
                      <button
                        key={direction}
                        type="button"
                        onClick={() => form.setValue('direction', direction)}
                        className={cn(
                          'h-[26px] rounded-[5px] text-[11.5px] font-medium capitalize transition-colors',
                          form.watch('direction') === direction
                            ? direction === 'long'
                              ? 'bg-[#11241B] text-[#72C784]'
                              : 'bg-[#2A1416] text-[#f87171]'
                            : 'text-[#A1A1AA] hover:text-ink'
                        )}
                      >
                        {direction}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Contracts" error={errors.quantity?.message}>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input-mono"
                    {...form.register('quantity', { valueAsNumber: true })}
                  />
                </Field>

                <Field label="Entry price" error={errors.entryPrice?.message}>
                  <Input
                    type="number"
                    step="any"
                    className="input-mono"
                    placeholder="0.00"
                    {...form.register('entryPrice', { valueAsNumber: true })}
                  />
                </Field>
                <Field label="Exit price" error={errors.exitPrice?.message}>
                  <Input
                    type="number"
                    step="any"
                    className="input-mono"
                    placeholder="0.00"
                    {...form.register('exitPrice', { valueAsNumber: true })}
                  />
                </Field>
                <Field label="Entry time" error={errors.entryLocal?.message} hint={`Times are interpreted in ${settings.timezone}.`}>
                  <Input type="datetime-local" className="input-mono text-[11.5px]" {...form.register('entryLocal')} />
                </Field>
                <Field label="Exit time" error={errors.exitLocal?.message}>
                  <Input type="datetime-local" className="input-mono text-[11.5px]" {...form.register('exitLocal')} />
                </Field>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[9px] border border-[#242C3A] bg-[#242C3A] sm:grid-cols-5">
                {[
                  { label: 'Points', value: computed ? computed.points.toFixed(2) : '—' },
                  { label: 'Ticks', value: computed ? computed.ticks.toFixed(1) : '—' },
                  { label: 'Gross P&L', value: money(computed?.grossPnl ?? 0) },
                  { label: 'Fees', value: money(values.fees ?? 0) },
                  { label: 'Net P&L', value: money(values.pnlOverride ?? computed?.netPnl ?? 0), strong: true },
                ].map((item) => (
                  <div key={item.label} className="bg-[#131722] px-3 py-2">
                    <p className="text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#71717A]">{item.label}</p>
                    <p
                      className={cn(
                        'num mt-0.5 text-[12.5px] font-medium',
                        item.strong
                          ? (values.pnlOverride ?? computed?.netPnl ?? 0) >= 0
                            ? 'text-[#72C784]'
                            : 'text-[#f87171]'
                          : 'text-[#F8FAFC]'
                      )}
                    >
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <div className="h-px bg-line-soft" />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section>
                <SectionTitle hint="Stop loss and target are optional but unlock risk and R-multiple analytics.">
                  Risk & costs
                </SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Stop loss" error={errors.stopLoss?.message as string | undefined}>
                    <Input type="number" step="any" className="input-mono" placeholder="Optional" {...form.register('stopLoss')} />
                  </Field>
                  <Field label="Take profit" error={errors.takeProfit?.message as string | undefined}>
                    <Input type="number" step="any" className="input-mono" placeholder="Optional" {...form.register('takeProfit')} />
                  </Field>
                  <Field label="Commission & fees" error={errors.fees?.message}>
                    <Input
                      type="number"
                      step="0.01"
                      className="input-mono"
                      {...form.register('fees', {
                        valueAsNumber: true,
                        onChange: () => {
                          feesTouched.current = true;
                        },
                      })}
                    />
                  </Field>
                  <Field
                    label="Manual P&L override"
                    error={errors.pnlOverride?.message as string | undefined}
                    hint="Use only when the broker statement differs. The calculated P&L is still stored and shown."
                  >
                    <Input type="number" step="0.01" className="input-mono" placeholder="Calculated" {...form.register('pnlOverride')} />
                  </Field>
                </div>
                {computed?.riskAmount ? (
                  <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-[#A1A1AA]">
                    <Info className="h-3 w-3" />
                    Risk {money(computed.riskAmount)} · R multiple{' '}
                    <span className="num text-[#D4D4D8]">
                      {((values.pnlOverride ?? computed.netPnl) / computed.riskAmount).toFixed(2)}R
                    </span>
                  </p>
                ) : null}
              </section>

              <section>
                <SectionTitle>Context</SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Strategy">
                    <Select
                      value={form.watch('strategyId')}
                      onValueChange={(value) => form.setValue('strategyId', value)}
                      options={[
                        { value: '', label: 'Unassigned' },
                        ...strategies.map((strategy) => ({ value: strategy.id, label: strategy.name })),
                      ]}
                    />
                  </Field>
                  <Field label="Session">
                    <Select
                      value={form.watch('session')}
                      onValueChange={(value) => form.setValue('session', value)}
                      options={[{ value: '', label: 'Unspecified' }, ...SESSIONS.map((s) => ({ value: s, label: s }))]}
                    />
                  </Field>
                  <Field label="Grade">
                    <Select
                      value={form.watch('grade')}
                      onValueChange={(value) => form.setValue('grade', value)}
                      options={[{ value: '', label: 'Ungraded' }, ...GRADES.map((g) => ({ value: g, label: g }))]}
                    />
                  </Field>
                  <Field label="Emotional state">
                    <Select
                      value={form.watch('emotion')}
                      onValueChange={(value) => form.setValue('emotion', value)}
                      options={[{ value: '', label: 'Not recorded' }, ...EMOTIONS.map((e) => ({ value: e, label: e }))]}
                    />
                  </Field>
                </div>
                <div className="mt-3">
                  <label className="field-label">Setup quality</label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((quality) => (
                      <button
                        key={quality}
                        type="button"
                        onClick={() =>
                          form.setValue('setupQuality', form.watch('setupQuality') === quality ? null : quality)
                        }
                        className={cn(
                          'h-7 flex-1 rounded-[6px] border text-[11px] transition-colors',
                          form.watch('setupQuality') === quality
                            ? 'border-[#24405F] bg-[#1A2130] text-[#60A5FA]'
                            : 'border-[#242C3A] bg-[#0E1118] text-[#71717A] hover:border-[#3A4354]'
                        )}
                      >
                        {quality}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </div>

            <div className="h-px bg-line-soft" />

            <section>
              <SectionTitle hint="Mistakes are trader-recorded observations and drive the Review Room analysis.">
                Review & notes
              </SectionTitle>
              <div className="space-y-3">
                <div>
                  <label className="field-label">Mistakes</label>
                  <div className="flex flex-wrap gap-1.5">
                    {mistakeCategories.map((mistake) => {
                      const active = form.watch('mistakes').includes(mistake);
                      return (
                        <button
                          key={mistake}
                          type="button"
                          onClick={() =>
                            form.setValue(
                              'mistakes',
                              active
                                ? form.watch('mistakes').filter((entry) => entry !== mistake)
                                : [...form.watch('mistakes'), mistake]
                            )
                          }
                          className={cn(
                            'rounded-[6px] border px-2 py-1 text-[10.5px] transition-colors',
                            active
                              ? 'border-[#4A2229] bg-[#2A1416] text-[#F87171]'
                              : 'border-[#242C3A] bg-[#131722] text-[#A1A1AA] hover:border-[#3A4354] hover:text-[#D4D4D8]'
                          )}
                        >
                          {mistake}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Tags" hint="Comma separated. Example: A+ setup, red folder, HTF aligned.">
                    <Input placeholder="A+ setup, news day" {...form.register('tagsText')} />
                  </Field>
                  <Field label="Reviewed?">
                    <button
                      type="button"
                      onClick={() => form.setValue('reviewed', !form.watch('reviewed'))}
                      className={cn(
                        'flex h-9 w-full items-center justify-between rounded-[8px] border px-3 text-[12px] transition-colors',
                        form.watch('reviewed')
                          ? 'border-[#1F3A2B] bg-[#11241B] text-[#72C784]'
                          : 'border-[#242C3A] bg-[#0E1118] text-[#A1A1AA]'
                      )}
                    >
                      {form.watch('reviewed') ? 'Marked as reviewed' : 'Not reviewed yet'}
                      <span
                        className={cn(
                          'h-3.5 w-6 rounded-full border p-[1px]',
                          form.watch('reviewed') ? 'border-[#72C784] bg-[#72C784]/20' : 'border-[#3A4354] bg-[#1B2029]'
                        )}
                      >
                        <span
                          className={cn(
                            'block h-full w-1/2 rounded-full transition-transform',
                            form.watch('reviewed') ? 'translate-x-[9px] bg-[#72C784]' : 'bg-[#A1A1AA]'
                          )}
                        />
                      </span>
                    </button>
                  </Field>
                </div>

                <Field label="Notes">
                  <Textarea rows={2} placeholder="What did you see? How did you execute?" {...form.register('notes')} />
                </Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Lessons">
                    <Textarea rows={2} placeholder="What will you repeat or avoid?" {...form.register('lessons')} />
                  </Field>
                  <div className="rounded-[9px] border border-dashed border-[#2A3140] bg-[#0E1118]/60 px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#8ba0b8]">
                      <Camera className="h-3.5 w-3.5" />
                      Screenshots
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-[#637992]">
                      Save the trade to attach charts. Paste from the clipboard, drag files in, or browse. Categories:{' '}
                      {IMAGE_CATEGORIES.slice(0, 3).map((c) => c.label).join(', ')} and more.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {generalError ? (
              <div className="rounded-[8px] border border-[#4A2229] bg-[#2A1416] px-3 py-2 text-[11.5px] text-[#F87171]">
                {generalError}
              </div>
            ) : null}
          </form>
        </DialogBody>

        <DialogFooter>
          <div className="mr-auto hidden items-center gap-1.5 text-[10.5px] text-[#71717A] sm:flex">
            <InfoHint text={`Display times are shown in ${settings.timezone}. Values are stored in UTC.`} />
            {formatTime(new Date(), settings.timezone)} local
          </div>
          <Button variant="ghost" onClick={closeTradeForm} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="trade-form" variant="primary" loading={submitting}>
            {editing ? 'Save changes' : 'Save trade'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
