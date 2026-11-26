import type { Trade, TradeInput } from '@/shared/types';

export function tradeToInput(trade: Trade): TradeInput {
  return {
    accountId: trade.accountId,
    symbol: trade.symbol,
    direction: trade.direction,
    quantity: trade.quantity,
    entryPrice: trade.entryPrice,
    exitPrice: trade.exitPrice,
    entryTime: trade.entryTime,
    exitTime: trade.exitTime,
    stopLoss: trade.stopLoss,
    takeProfit: trade.takeProfit,
    fees: trade.fees,
    brokerPnl: trade.brokerPnl,
    pnlOverride: trade.pnlOverride,
    strategyId: trade.strategyId,
    session: trade.session,
    setupQuality: trade.setupQuality,
    grade: trade.grade,
    emotion: trade.emotion,
    mistakes: trade.mistakes,
    lessons: trade.lessons,
    tags: trade.tags,
    notes: trade.notes,
    reviewed: trade.reviewed,
  };
}
