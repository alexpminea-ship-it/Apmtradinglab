import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReconciledEquity,
  dedupeBotTradesById,
  reconcileBotStateIntegrity,
} from './botStateIntegrity.ts';
import type { OwnerBotState, OwnerBotTrade } from '../types/trading.ts';

function makeTrade(overrides: Partial<OwnerBotTrade>): OwnerBotTrade {
  return {
    id: 't1',
    symbol: 'EURUSD',
    name: 'EUR/USD',
    market: 'Forex',
    timeframe: '1H',
    direction: 'Rialzista',
    entryPrice: 1.08,
    exitPrice: 0,
    stopLoss: 1.075,
    takeProfit: 1.09,
    lots: 0.1,
    riskEur: 5,
    plannedRR: 2,
    pips: 0,
    pnlEur: 0,
    status: 'OPEN',
    confluenceScore: 3,
    rationale: 'test',
    openedAtIso: '2026-12-20T10:00:00.000Z',
    closedAtIso: '',
    ...overrides,
  };
}

function makeBotState(trades: OwnerBotTrade[], totalScans = 10, cash = 300): OwnerBotState {
  return {
    active: true,
    config: {
      customRulesEnabled: false,
      tradingStyle: 'SCALP',
      initialCapitalEur: 300,
      riskPerTradePct: 5,
      maxOpenPositions: 3,
      minConfluence: 3,
      minRR: 1.8,
      dailyDrawdownLimitPct: 20,
      marketFilter: 'Tutti',
      timeframeFilter: 'Tutti',
      targetSymbol: '',
      selectedSymbols: [],
      scalpAggressiveness: 'AGGRESSIVE',
      reopenCooldownSec: 60,
    },
    cashBalanceEur: cash,
    peakEquityEur: cash,
    dailyStartEquityEur: cash,
    dailyAnchorDate: '2026-12-20',
    drawdownHalted: false,
    totalScans,
    lastScanAtIso: '2026-12-20T10:05:00.000Z',
    trades,
    equityCurve: [],
    decisionLog: [],
  };
}

describe('botStateIntegrity', () => {
  it('deduplicates identical trade IDs preferring closed status over OPEN', () => {
    const openCopy = makeTrade({ id: 'same_1', status: 'OPEN', pnlEur: 2 });
    const closedCopy = makeTrade({
      id: 'same_1',
      status: 'TP_HIT',
      pnlEur: 10,
      exitPrice: 1.09,
      closedAtIso: '2026-12-20T10:10:00.000Z',
    });
    const out = dedupeBotTradesById([openCopy, closedCopy]);
    assert.equal(out.length, 1);
    assert.equal(out[0].status, 'TP_HIT');
    assert.equal(out[0].pnlEur, 10);
  });

  it('prevents duplicate OPEN rows for the exact same symbol', () => {
    const older = makeTrade({
      id: 'open_old',
      symbol: 'XAUUSD',
      status: 'OPEN',
      openedAtIso: '2026-12-20T10:00:00.000Z',
    });
    const newer = makeTrade({
      id: 'open_new',
      symbol: 'XAUUSD',
      status: 'OPEN',
      openedAtIso: '2026-12-20T10:02:00.000Z',
    });
    const out = dedupeBotTradesById([older, newer]);
    assert.equal(out.length, 1);
    assert.equal(out[0].id, 'open_new');
  });

  it('preserves closed journal rows across partial updates unless explicitly reset', () => {
    const closed = makeTrade({
      id: 'closed_1',
      status: 'SL_HIT',
      pnlEur: -5,
      closedAtIso: '2026-12-20T09:50:00.000Z',
    });
    const open = makeTrade({ id: 'open_1', symbol: 'GBPUSD', status: 'OPEN' });
    const prev = makeBotState([open, closed], 12, 295);
    const partialIncoming = makeBotState([open], 13, 295);

    const reconciled = reconcileBotStateIntegrity(partialIncoming, prev);
    assert.equal(reconciled.trades.length, 2);
    assert.ok(reconciled.trades.some((t) => t.id === 'closed_1'));

    const explicitReset = reconcileBotStateIntegrity(makeBotState([], 0, 300), prev, {
      allowEmptyReset: true,
    });
    assert.equal(explicitReset.trades.length, 0);
  });

  it('enforces equity = cashBalance + sum(open floating P&L)', () => {
    const res = computeReconciledEquity(295.5, [
      { floatingPnlEur: 4.25 },
      { floatingPnlEur: -1.1 },
    ]);
    assert.equal(res.balanceEur, 295.5);
    assert.equal(res.floatingPnlEur, 3.15);
    assert.equal(res.equityEur, 298.65);
  });
});
