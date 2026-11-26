import type { Instrument, Trade, TradeInput } from './types';
import { hashKey, round, roundMoney } from './utils';

export interface ComputedTrade {
  points: number;
  ticks: number;
  grossPnl: number;
  netPnl: number;
  riskAmount: number | null;
  rMultiple: number | null;
  dedupeKey: string;
}

/**
 * Computes futures metrics for a closed trade.
 * Gross = price move in points × point value × contracts.
 * Net = gross − commissions/fees (fees are never deducted twice).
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
    | 'pnlOverride'
  >,
  instrument: Instrument
): ComputedTrade {
  const perPoint = instrument.pointValue || instrument.tickValue / instrument.tickSize;
  const dir = input.direction === 'long' ? 1 : -1;
  const points = (input.exitPrice - input.entryPrice) * dir;
  const ticks = instrument.tickSize ? points / instrument.tickSize : 0;
  const grossPnl = roundMoney(points * perPoint * input.quantity);
  const fees = roundMoney(input.fees ?? 0);
  const netPnl = roundMoney(grossPnl - fees);

  let riskAmount: number | null = null;
  if (input.stopLoss != null && Number.isFinite(input.stopLoss)) {
    const riskPoints = Math.abs(input.entryPrice - input.stopLoss);
    if (riskPoints > 0) riskAmount = roundMoney(riskPoints * perPoint * input.quantity);
  }
  const realized = input.pnlOverride ?? netPnl;
  const rMultiple =
    riskAmount && riskAmount > 0 ? round(realized / riskAmount, 2) : null;

  return {
    points: round(points, 4),
    ticks: round(ticks, 2),
    grossPnl,
    netPnl,
    riskAmount,
    rMultiple,
    dedupeKey: tradeDedupeKey(input),
  };
}

export function tradeDedupeKey(
  input: Pick<
    TradeInput,
    'accountId' | 'symbol' | 'direction' | 'quantity' | 'entryPrice' | 'exitPrice' | 'entryTime' | 'exitTime'
  >
): string {
  return hashKey(
    [
      input.accountId,
      input.symbol,
      input.direction,
      round(input.quantity, 4),
      round(input.entryPrice, 6),
      round(input.exitPrice, 6),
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
