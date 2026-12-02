import { z } from 'zod';

const isoDate = z.string().refine((value) => Number.isFinite(new Date(value).getTime()), {
  message: 'Enter a valid date and time.',
});

export const emailSchema = z
  .string()
  .trim()
  .min(3)
  .max(200)
  .email('Enter a valid email address.')
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(200, 'Password is too long.')
  .regex(/[a-zA-Z]/, 'Include at least one letter.')
  .regex(/[0-9]/, 'Include at least one number.');

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().max(80).optional().default(''),
  timezone: z.string().trim().max(64).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password.').max(200),
});

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z.object({
  token: z.string().min(10, 'This link is invalid.'),
  password: passwordSchema,
});

export const directionSchema = z.enum(['long', 'short']);

export const tradeSchema = z
  .object({
    accountId: z.string().uuid('Choose a trading account.'),
    symbol: z.string().trim().min(1, 'Choose an instrument.').max(20).transform((v) => v.toUpperCase()),
    direction: directionSchema,
    quantity: z.coerce.number().positive('Quantity must be greater than zero.'),
    entryPrice: z.coerce.number().finite('Enter the entry price.'),
    exitPrice: z.coerce.number().finite('Enter the exit price.'),
    entryTime: isoDate,
    exitTime: isoDate,
    stopLoss: z.coerce.number().finite().nullable().optional(),
    takeProfit: z.coerce.number().finite().nullable().optional(),
    fees: z.coerce.number().min(0).max(1_000_000).optional().default(0),
    financing: z.coerce.number().min(-1_000_000).max(1_000_000).optional().default(0),
    swap: z.coerce.number().min(-1_000_000).max(1_000_000).optional().default(0),
    funding: z.coerce.number().min(-1_000_000).max(1_000_000).optional().default(0),
    fxRate: z.coerce.number().positive().max(1000).optional().default(1),
    brokerPnl: z.coerce.number().finite().nullable().optional(),
    pnlOverride: z.coerce.number().finite().nullable().optional(),
    strategyId: z.string().uuid().nullable().optional(),
    session: z.string().max(40).nullable().optional(),
    setupQuality: z.coerce.number().int().min(1).max(5).nullable().optional(),
    grade: z.string().max(4).nullable().optional(),
    emotion: z.string().max(40).nullable().optional(),
    mistakes: z.array(z.string().max(80)).max(30).optional().default([]),
    lessons: z.string().max(8000).optional().default(''),
    tags: z.array(z.string().max(40)).max(30).optional().default([]),
    notes: z.string().max(20000).optional().default(''),
    reviewed: z.boolean().optional().default(false),
  })
  .refine((value) => new Date(value.exitTime) >= new Date(value.entryTime), {
    message: 'Exit time cannot be before entry time.',
    path: ['exitTime'],
  });

export const accountSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Account name is required.').max(120),
  firm: z.string().max(120).optional().default(''),
  externalAccountId: z.string().max(80).optional().default(''),
  type: z.enum(['evaluation', 'funded', 'personal', 'simulated', 'backtest']).optional().default('personal'),
  startingBalance: z.coerce.number().min(0).max(1_000_000_000).optional().default(0),
  profitTarget: z.coerce.number().nullable().optional(),
  maxLoss: z.coerce.number().nullable().optional(),
  dailyLossLimit: z.coerce.number().nullable().optional(),
  consistencyPct: z.coerce.number().min(0).max(100).nullable().optional(),
  status: z.enum(['active', 'passed', 'failed', 'archived']).optional().default('active'),
  currency: z.string().length(3).optional().default('USD'),
  notes: z.string().max(4000).optional().default(''),
});

export const instrumentSchema = z.object({
  symbol: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()),
  name: z.string().max(120).optional().default(''),
  assetClass: z
    .enum(['future', 'forex', 'cfd', 'equity', 'option', 'crypto-spot', 'crypto-perp', 'custom'])
    .optional()
    .default('custom'),
  tickSize: z.coerce.number().positive().optional().default(0.01),
  tickValue: z.coerce.number().nonnegative().optional().default(0.01),
  pointValue: z.coerce.number().positive().optional(),
  pipSize: z.coerce.number().positive().nullable().optional(),
  lotSize: z.coerce.number().positive().nullable().optional(),
  contractMultiplier: z.coerce.number().positive().nullable().optional(),
  currency: z.string().length(3).optional().default('USD'),
  defaultFees: z.coerce.number().min(0).optional().default(0),
  sector: z.string().max(60).optional().default(''),
  notes: z.string().max(2000).optional().default(''),
});

export const strategySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Strategy name is required.').max(120),
  description: z.string().max(4000).optional().default(''),
  entryRules: z.string().max(8000).optional().default(''),
  exitRules: z.string().max(8000).optional().default(''),
  riskManagement: z.string().max(8000).optional().default(''),
  confluences: z.string().max(8000).optional().default(''),
  sessions: z.array(z.string().max(40)).max(12).optional().default([]),
  instruments: z.array(z.string().max(20)).max(50).optional().default([]),
  checklist: z.array(z.string().max(200)).max(40).optional().default([]),
  notes: z.string().max(8000).optional().default(''),
});

export const reviewSchema = z.object({
  id: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date picker.'),
  scope: z.enum(['daily', 'weekly', 'monthly']).optional().default('daily'),
  accountId: z.string().uuid().nullable().optional(),
  wentWell: z.string().max(8000).optional().default(''),
  wentWrong: z.string().max(8000).optional().default(''),
  planAdherence: z.coerce.number().int().min(1).max(10).nullable().optional(),
  emotionalState: z.string().max(80).optional().default(''),
  bestSetup: z.string().max(2000).optional().default(''),
  biggestMistake: z.string().max(2000).optional().default(''),
  lessons: z.string().max(8000).optional().default(''),
  nextSession: z.string().max(4000).optional().default(''),
  notes: z.string().max(8000).optional().default(''),
});

export const noteSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().max(160).optional().default(''),
  body: z.string().max(40000).optional().default(''),
  tags: z.array(z.string().max(40)).max(20).optional().default([]),
  pinned: z.boolean().optional().default(false),
});

export const contactSchema = z.object({
  name: z.string().trim().max(120).optional().default(''),
  email: emailSchema,
  subject: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().min(20, 'Please describe your question in a little more detail.').max(6000),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type TradeFormInput = z.infer<typeof tradeSchema>;
export type AccountFormInput = z.infer<typeof accountSchema>;
export type StrategyFormInput = z.infer<typeof strategySchema>;
export type ReviewFormInput = z.infer<typeof reviewSchema>;
export type ContactFormInput = z.infer<typeof contactSchema>;
