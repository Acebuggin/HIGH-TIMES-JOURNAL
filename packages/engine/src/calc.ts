import type { Instrument, Trade, TradeInput } from './types';
import { CALCULATOR_VERSION } from './types';
import { hashKey, round, roundMoney } from './utils';

export interface ComputedTrade {
  points: number;
  ticks: number;
  grossPnl: number;
  netPnl: number;
  riskAmount: number | null;
  rMultiple: number | null;
  dedupeKey: string;
  calculatorVersion: string;
  /** How the monetary value was derived, shown in the UI for auditability. */
  basis: {
    pointValue: number;
    fxRate: number;
    quantity: number;
    assetClass: Instrument['assetClass'];
  };
}

/**
 * Account-currency value of a 1.0 price move for one unit of quantity.
 *
 * Futures: tick value divided by tick size, or an explicit point value.
 * Forex: pip value per lot divided by pip size (1 lot EURUSD = $10/pip, so
 *        10 / 0.0001 = $100,000 per 1.0000 move).
 * Options: the contract multiplier (normally 100 shares per contract).
 * Equities / spot crypto / perps: 1 unit of quote currency per unit held.
 */
export function pointValueOf(instrument: Instrument): number {
  if (instrument.pointValue > 0) return instrument.pointValue;
  if (instrument.tickSize > 0 && instrument.tickValue > 0) {
    return instrument.tickValue / instrument.tickSize;
  }
  if (instrument.contractMultiplier && instrument.contractMultiplier > 0) {
    return instrument.contractMultiplier;
  }
  return 1;
}

export function pipValueOf(instrument: Instrument): number | null {
  if (!instrument.pipSize || instrument.pipSize <= 0) return null;
  return round(pointValueOf(instrument) * instrument.pipSize, 6);
}

/**
 * Computes closed-trade metrics for every supported asset class.
 *
 * Gross = price move × point value × quantity × fxRate
 * Net   = gross − fees − financing − swap − funding.
 * Every cost is quoted in the account currency and kept as its own line so a
 * broker statement can be reconciled without folding one cost into another.
 *
 * `fxRate` converts an instrument's profit currency into the account currency.
 * It defaults to 1 and is always recorded so an imported figure can be
 * reconciled against the calculation later.
 */
export function computeTradeMetrics(
  input: Pick<
    TradeInput,
    | 'accountId'
    | 'symbol'
    | 'direction'
    | 'quantity'
    | 'entryPrice'
    | 'exitPrice'
    | 'entryTime'
    | 'exitTime'
    | 'stopLoss'
    | 'fees'
    | 'financing'
    | 'swap'
    | 'funding'
    | 'pnlOverride'
    | 'fxRate'
  >,
  instrument: Instrument
): ComputedTrade {
  const perPoint = pointValueOf(instrument);
  const dir = input.direction === 'long' ? 1 : -1;
  const fxRate = Number.isFinite(input.fxRate) && (input.fxRate ?? 0) > 0 ? (input.fxRate as number) : 1;
  const points = (input.exitPrice - input.entryPrice) * dir;
  const ticks = instrument.tickSize ? points / instrument.tickSize : 0;
  const grossPnl = roundMoney(points * perPoint * input.quantity * fxRate);
  const fees = roundMoney(input.fees ?? 0);
  const financing = roundMoney(input.financing ?? 0);
  const swap = roundMoney(input.swap ?? 0);
  const funding = roundMoney(input.funding ?? 0);
  const netPnl = roundMoney(grossPnl - fees - financing - swap - funding);

  let riskAmount: number | null = null;
  if (input.stopLoss != null && Number.isFinite(input.stopLoss)) {
    const riskPoints = Math.abs(input.entryPrice - input.stopLoss);
    if (riskPoints > 0) {
      riskAmount = roundMoney(riskPoints * perPoint * input.quantity * fxRate);
    }
  }
  const realized = input.pnlOverride ?? netPnl;
  const rMultiple = riskAmount && riskAmount > 0 ? round(realized / riskAmount, 2) : null;

  return {
    points: round(points, 6),
    ticks: round(ticks, 2),
    grossPnl,
    netPnl,
    riskAmount,
    rMultiple,
    dedupeKey: tradeDedupeKey(input),
    calculatorVersion: CALCULATOR_VERSION,
    basis: {
      pointValue: perPoint,
      fxRate,
      quantity: input.quantity,
      assetClass: instrument.assetClass,
    },
  };
}

export function tradeDedupeKey(
  input: Pick<
    TradeInput,
    | 'accountId'
    | 'symbol'
    | 'direction'
    | 'quantity'
    | 'entryPrice'
    | 'exitPrice'
    | 'entryTime'
    | 'exitTime'
  >
): string {
  return hashKey(
    [
      input.accountId,
      input.symbol,
      input.direction,
      round(input.quantity, 6),
      round(input.entryPrice, 8),
      round(input.exitPrice, 8),
      input.entryTime,
      input.exitTime,
    ].join('|')
  );
}

export function effectivePnl(trade: Pick<Trade, 'netPnl' | 'pnlOverride'>): number {
  return trade.pnlOverride ?? trade.netPnl;
}

export function durationMs(trade: Pick<Trade, 'entryTime' | 'exitTime'>): number {
  const ms = new Date(trade.exitTime).getTime() - new Date(trade.entryTime).getTime();
  return Number.isFinite(ms) && ms >= 0 ? ms : 0;
}

export function formatDuration(ms: number | null): string {
  if (ms == null) return '—';
  if (ms <= 0) return '0m';
  const totalMinutes = Math.floor(ms / 60000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours ? `${days}d ${remHours}h` : `${days}d`;
}

export function tradeRiskReward(trade: Trade): number | null {
  if (!trade.riskAmount || trade.riskAmount <= 0) return null;
  return round(effectivePnl(trade) / trade.riskAmount, 2);
}

export function tradeResult(trade: Trade): 'win' | 'loss' | 'breakeven' {
  const pnl = effectivePnl(trade);
  if (pnl > 0.004) return 'win';
  if (pnl < -0.004) return 'loss';
  return 'breakeven';
}

/**
 * Reconciles an imported broker figure against our own calculation.
 * Returns null when there is nothing to compare. Differences are always shown
 * rather than silently overwriting either number.
 */
export function reconcilePnl(
  calculated: number,
  broker: number | null | undefined,
  tolerance = 0.01
): { broker: number; calculated: number; difference: number; matches: boolean } | null {
  if (broker == null || !Number.isFinite(broker)) return null;
  const difference = roundMoney(broker - calculated);
  return {
    broker: roundMoney(broker),
    calculated: roundMoney(calculated),
    difference,
    matches: Math.abs(difference) <= tolerance,
  };
}

/** Position notional in the instrument's profit currency, used for exposure views. */
export function notionalOf(
  input: Pick<TradeInput, 'quantity' | 'entryPrice'>,
  instrument: Instrument
): number {
  return roundMoney(input.quantity * input.entryPrice * pointValueOf(instrument));
}
