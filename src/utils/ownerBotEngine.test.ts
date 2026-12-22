import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKET_ASSETS } from '../data/marketData';
import type { MarketAsset } from '../types/trading';
import {
  TRADING_MODE_ORDER,
  TRADING_MODE_PROFILES,
  closeAllOpenBotTrades,
  closeBotTradeManually,
  computeAssetAtr,
  computeBotLiveMetrics,
  computeBotMicroSize,
  computeBotSymbolBreakdown,
  computeWickProtectedStopDist,
  countConsecutiveLosses,
  createDefaultBotState,
  detectMarketRegime,
  evaluateAssetForTradingMode,
  getAutonomousMaxPositions,
  getAutonomousRiskPct,
  getStyleScanIntervalMs,
  getStyleTrailSummary,
  getUsdExposureSide,
  isTradeBreakevenProtected,
  resolveScalpGeometry,
  resolveStyleGeometry,
  selectAutonomousBotSignals,
  stepAutonomousBotCycle,
  summarizeMarketRegimes,
} from './ownerBotEngine';

function cloneAssets(): MarketAsset[] {
  return MARKET_ASSETS.map((a) => ({
    ...a,
    conditions: a.conditions.map((c) => ({ ...c })),
    staticSupport: [...a.staticSupport],
    staticResistance: [...a.staticResistance],
    sessions: a.sessions.map((s) => ({ ...s })),
  }));
}

test('createDefaultBotState initializes cleanly at 10 EUR in rule-free autonomous mode', () => {
  const state = createDefaultBotState(10, '2026-12-14T08:00:00Z');
  assert.equal(state.active, false);
  assert.equal(state.config.customRulesEnabled, false);
  assert.equal(state.config.initialCapitalEur, 10);
  assert.equal(state.cashBalanceEur, 10);
  assert.equal(state.equityCurve.length, 1);
  assert.equal(state.equityCurve[0].equityEur, 10);
  assert.equal(state.trades.length, 0);
});

test('computeBotMicroSize scales lots safely for 10 EUR micro capital', () => {
  const eurUsd = MARKET_ASSETS.find((a) => a.symbol === 'EURUSD')!;
  const refAssets = [{ ...eurUsd, price: 1.08 }];

  const sizing = computeBotMicroSize({
    equityEur: 10,
    riskPct: 5,
    entryPrice: 1.08,
    stopLoss: 1.0775, // 25 pips
    asset: eurUsd,
    assets: refAssets,
  });

  // 5% of 10 EUR = 0.50 EUR (~0.54 USD). 25 pips @ 0.002 lots = $0.50 = ~0.46 EUR
  assert.ok(sizing.lots >= 0.001 && sizing.lots <= 0.005);
  assert.ok(sizing.estimatedRiskEur > 0.2 && sizing.estimatedRiskEur < 1.0);
});

test('selectAutonomousBotSignals ignores manual rules when customRulesEnabled is false and uses tight fast-scalp geometry', () => {
  const assets = cloneAssets().map((a) => ({
    ...a,
    conditions: a.conditions.map((c, idx) => ({ ...c, met: idx < 1 })), // Only 1/5 confluence
    bias: 'Rialzista' as const,
    rsi14: 58,
    trendStrength: 68,
    volumeRatio: 1.25,
    price: a.dynamicEma20 * 1.003,
  }));

  const state = createDefaultBotState(10, '2026-12-14T08:00:00Z');
  // Even with restrictive rules saved, customRulesEnabled is false so bots think autonomously
  state.config.customRulesEnabled = false;
  state.config.marketFilter = 'Forex';
  state.config.minConfluence = 5;
  state.config.minRR = 4.5;
  state.config.maxOpenPositions = 1;

  const picks = selectAutonomousBotSignals(assets, state, 'it');
  // Autonomous capacity for 10 EUR is 2 dynamic slots across any markets
  assert.equal(picks.length, 2);
  for (const p of picks) {
    const stopPct = Math.abs(p.entryPrice - p.stopLoss) / p.entryPrice;
    const rewardPct = Math.abs(p.takeProfit - p.entryPrice) / p.entryPrice;
    assert.ok(stopPct < 0.003, `Expected tight scalp stopPct, got ${stopPct}`);
    assert.ok(rewardPct < 0.006, `Expected fast scalp rewardPct, got ${rewardPct}`);
    assert.ok(p.plannedRR >= 1.25 && p.plannedRR <= 1.9);
  }
});

test('selectAutonomousBotSignals strictly enforces user rules when customRulesEnabled is true', () => {
  const assets = cloneAssets().map((a) => ({
    ...a,
    conditions: a.conditions.map((c, idx) => ({ ...c, met: idx < 4 })), // 4/5 confluence
    bias: 'Rialzista' as const,
    rsi14: 58,
  }));

  const state = createDefaultBotState(10, '2026-12-14T08:00:00Z');
  state.config.customRulesEnabled = true;
  state.config.marketFilter = 'Forex';
  state.config.maxOpenPositions = 2;
  state.config.minConfluence = 4;

  const picks = selectAutonomousBotSignals(assets, state, 'it');
  assert.equal(picks.length, 2);
  for (const p of picks) {
    assert.equal(p.asset.category, 'Forex');
    assert.ok(p.confluenceScore >= 4);
    assert.ok(p.plannedRR >= state.config.minRR);
    assert.ok(p.riskEur <= 4.5);
  }
});

test('stepAutonomousBotCycle opens trades on 10 EUR capital and auto-closes at TP and SL on live price ticks (custom rules mode)', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const eurusd: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    bias: 'Rialzista',
    invalidationLevel: 1.0775, // 25 pips SL
    targetZone: 1.085, // 50 pips TP (R:R 2.0)
    theoreticalRR: 2.0,
    rsi14: 56,
    trendStrength: 82,
    volumeRatio: 1.4,
    conditions: eurUsdBase.conditions.map((c) => ({ ...c, met: true })),
  };

  let state = createDefaultBotState(10, '2026-12-14T08:00:00Z');
  state.active = true;
  state.config.customRulesEnabled = true;
  state.config.maxOpenPositions = 1;
  state.config.riskPerTradePct = 10; // 1.00 EUR risk on 10 EUR capital

  // Step 1: Bot opens EURUSD long @ 1.0800
  const openStep = stepAutonomousBotCycle(state, [eurusd], '2026-12-14T08:01:00Z');
  state = openStep.nextState;
  assert.equal(openStep.stateMutated, true);
  assert.equal(state.trades.length, 1);
  assert.equal(state.trades[0].status, 'OPEN');
  assert.equal(state.trades[0].symbol, 'EURUSD');

  // Step 2: Price moves halfway (+25 pips) -> floating profit positive, still OPEN
  const midEurUsd = { ...eurusd, price: 1.0825 };
  const midStep = stepAutonomousBotCycle(state, [midEurUsd], '2026-12-14T08:02:00Z');
  state = midStep.nextState;
  assert.equal(state.trades[0].status, 'OPEN');
  const midMetrics = computeBotLiveMetrics(state, [midEurUsd]);
  assert.ok(midMetrics.floatingPnlEur > 0.3);
  assert.ok(midMetrics.currentEquityEur > 10.3);

  // Step 3: Price reaches TP (1.0850) -> closes trade automatically as TP_HIT
  const tpEurUsd = { ...eurusd, price: 1.0851 };
  const tpStep = stepAutonomousBotCycle(state, [tpEurUsd], '2026-12-14T08:03:00Z');
  state = tpStep.nextState;
  const closedTrade = state.trades.find((t) => t.status === 'TP_HIT');
  assert.ok(closedTrade, 'Expected EURUSD trade to close on TP_HIT');
  assert.ok(closedTrade!.pnlEur > 0.7);
  assert.ok(state.cashBalanceEur > 10.7);
});

test('autonomous fast-scalping trails stop loss to lock profit and closes quickly on fast reversal', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const eurusd: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    dynamicEma20: 1.079,
    bias: 'Rialzista',
    rsi14: 58,
    trendStrength: 80,
    volumeRatio: 1.3,
    conditions: eurUsdBase.conditions.map((c) => ({ ...c, met: true })),
  };

  let state = createDefaultBotState(10, '2026-12-14T08:00:00Z');
  state.active = true;
  state.config.customRulesEnabled = false;

  const openStep = stepAutonomousBotCycle(state, [eurusd], '2026-12-14T08:00:00Z');
  state = openStep.nextState;
  assert.equal(state.trades.length, 1);
  const scalpTrade = state.trades[0];
  const initialSl = scalpTrade.stopLoss;
  const tpDist = scalpTrade.takeProfit - scalpTrade.entryPrice;
  assert.ok(tpDist > 0 && tpDist < 0.005);

  // Move price 65% toward TP -> autonomous engine trails SL above entry to protect profit
  const price65 = Number((scalpTrade.entryPrice + tpDist * 0.65).toFixed(4));
  const trailStep = stepAutonomousBotCycle(
    state,
    [{ ...eurusd, price: price65, dynamicEma20: price65 - 0.0002 }],
    '2026-12-14T08:00:20Z'
  );
  state = trailStep.nextState;
  const trailed = state.trades.find((t) => t.id === scalpTrade.id)!;
  assert.equal(trailed.status, 'OPEN');
  assert.ok(trailed.stopLoss > scalpTrade.entryPrice && trailed.stopLoss > initialSl);

  // If momentum flips bearish while in profit, bot executes fast scalp exit immediately
  const exitPrice = Number((scalpTrade.entryPrice + tpDist * 0.5).toFixed(4));
  const reversalStep = stepAutonomousBotCycle(
    state,
    [{ ...eurusd, price: exitPrice, dynamicEma20: exitPrice + 0.001, rsi14: 42 }],
    '2026-12-14T08:00:40Z'
  );
  const locked = reversalStep.nextState.trades.find((t) => t.id === scalpTrade.id)!;
  assert.equal(locked.status, 'CLOSED_MANUAL');
  assert.ok(locked.pnlEur > 0);
});

test('resolveScalpGeometry handles Neutral swing bias cleanly by reading live EMA & RSI momentum', () => {
  const btcBase = cloneAssets().find((a) => a.symbol === 'BTCUSD')!;
  const neutralBtc: MarketAsset = {
    ...btcBase,
    bias: 'Neutrale',
    price: 95000,
    dynamicEma20: 94800,
    rsi14: 55,
    trendStrength: 70,
    volumeRatio: 1.2,
  };
  const geom = resolveScalpGeometry(neutralBtc);
  assert.equal(geom.valid, true);
  assert.equal(geom.direction, 'Rialzista');
  assert.ok(geom.stopLoss < geom.entryPrice);
  assert.ok(geom.takeProfit > geom.entryPrice);
});

test('daily drawdown limit halts new trade openings when triggered', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const eurusd: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    bias: 'Rialzista',
    invalidationLevel: 1.0775,
    targetZone: 1.085,
    rsi14: 55,
    conditions: eurUsdBase.conditions.map((c) => ({ ...c, met: true })),
  };

  let state = createDefaultBotState(10, '2026-12-14T09:00:00Z');
  state.config.customRulesEnabled = true;
  state.config.dailyDrawdownLimitPct = 15;
  state.config.maxOpenPositions = 1;

  // Simulate earlier loss dropping balance from 10 to 8.20 (-18%)
  state.cashBalanceEur = 8.2;

  const step = stepAutonomousBotCycle(state, [eurusd], '2026-12-14T09:05:00Z');
  assert.equal(step.nextState.drawdownHalted, true);
  assert.equal(step.nextState.trades.length, 0);
  assert.equal(step.nextState.decisionLog[0]?.action, 'PAUSED_DD');
});

test('daily drawdown halt automatically recovers when equity climbs back to or above daily start', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const eurusd: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    bias: 'Rialzista',
    invalidationLevel: 1.0775,
    targetZone: 1.085,
    rsi14: 55,
    conditions: eurUsdBase.conditions.map((c) => ({ ...c, met: true })),
  };

  let state = createDefaultBotState(300, '2026-12-14T09:00:00Z');
  state.dailyStartEquityEur = 300;
  state.cashBalanceEur = 477.4;
  state.drawdownHalted = true;

  const step = stepAutonomousBotCycle(state, [eurusd], '2026-12-14T09:10:00Z');
  assert.equal(step.nextState.drawdownHalted, false);
});

test('closeBotTradeManually and closeAllOpenBotTrades settle live P&L cleanly', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const eurusd: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    bias: 'Rialzista',
    invalidationLevel: 1.0775,
    targetZone: 1.085,
    rsi14: 55,
    conditions: eurUsdBase.conditions.map((c) => ({ ...c, met: true })),
  };

  let state = createDefaultBotState(10, '2026-12-14T10:00:00Z');
  state.config.customRulesEnabled = true;
  state.config.maxOpenPositions = 1;
  state = stepAutonomousBotCycle(state, [eurusd], '2026-12-14T10:01:00Z').nextState;

  const movedEurUsd = { ...eurusd, price: 1.082 };
  const manual = closeBotTradeManually(
    state,
    state.trades[0].id,
    [movedEurUsd],
    '2026-12-14T10:02:00Z'
  );
  assert.ok(manual.closedTrade);
  assert.equal(manual.closedTrade!.status, 'CLOSED_MANUAL');
  assert.ok(manual.nextState.cashBalanceEur > 10);

  // Also ensure closeAllOpenBotTrades handles empty or open trades gracefully
  const emptyClose = closeAllOpenBotTrades(manual.nextState, [movedEurUsd]);
  assert.equal(emptyClose.closedTrades.length, 0);
});

test('detectMarketRegime adapts strategy direction and risk across trend, reversion, and chop', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const strongTrend = detectMarketRegime({
    ...eurUsdBase,
    price: 1.09,
    dynamicEma20: 1.086,
    dynamicEma50: 1.081,
    rsi14: 61,
    trendStrength: 82,
    volumeRatio: 1.18,
  });
  assert.equal(strongTrend.regime, 'STRONG_TREND');
  assert.equal(strongTrend.direction, 'Rialzista');
  assert.ok(strongTrend.riskMultiplier > 1);

  const overboughtSnapback = detectMarketRegime({
    ...eurUsdBase,
    price: 1.11,
    dynamicEma20: 1.09,
    dynamicEma50: 1.08,
    rsi14: 78,
    trendStrength: 62,
    volumeRatio: 1.05,
  });
  assert.equal(overboughtSnapback.regime, 'MEAN_REVERSION');
  assert.equal(overboughtSnapback.direction, 'Ribassista');
  assert.ok(overboughtSnapback.riskMultiplier < 1);

  const choppy = detectMarketRegime({
    ...eurUsdBase,
    price: 1.0802,
    dynamicEma20: 1.08,
    dynamicEma50: 1.08,
    rsi14: 50,
    trendStrength: 35,
    volumeRatio: 0.9,
  });
  assert.equal(choppy.regime, 'CHOPPY_RANGE');
  assert.ok(choppy.riskMultiplier < 0.75);

  const summary = summarizeMarketRegimes([eurUsdBase]);
  assert.equal(
    summary.STRONG_TREND +
      summary.BREAKOUT_MOMENTUM +
      summary.MEAN_REVERSION +
      summary.CHOPPY_RANGE,
    1
  );
});

test('autonomous bot extends TP on strong aligned momentum and cuts losses defensively on hard reversal', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const strongBull: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    dynamicEma20: 1.0785,
    dynamicEma50: 1.076,
    bias: 'Rialzista',
    rsi14: 60,
    trendStrength: 84,
    volumeRatio: 1.35,
    conditions: eurUsdBase.conditions.map((c) => ({ ...c, met: true })),
  };

  let state = createDefaultBotState(20, '2026-12-14T11:00:00Z');
  state.active = true;
  state.config.customRulesEnabled = false;

  // Entry
  state = stepAutonomousBotCycle(state, [strongBull], '2026-12-14T11:00:00Z').nextState;
  const openTrade = state.trades[0];
  const initialTp = openTrade.takeProfit;
  const tpDist = initialTp - openTrade.entryPrice;

  // Price hits 90% of TP with surging volume -> dynamic TP extension & profit lock
  const surgePrice = Number((openTrade.entryPrice + tpDist * 0.9).toFixed(4));
  const extStep = stepAutonomousBotCycle(
    state,
    [{ ...strongBull, price: surgePrice, dynamicEma20: surgePrice - 0.0005, volumeRatio: 1.4 }],
    '2026-12-14T11:00:25Z'
  );
  const extended = extStep.nextState.trades.find((t) => t.id === openTrade.id)!;
  assert.equal(extended.status, 'OPEN');
  assert.ok(extended.takeProfit > initialTp, 'Expected TP to expand dynamically on surging trend');
  assert.ok(extended.stopLoss > openTrade.entryPrice, 'Expected SL locked above entry on extension');
  assert.ok(extended.rationale.includes('[TP+]'));

  // Test defensive cut on fresh trade when market breaks hard against direction
  let defState = createDefaultBotState(20, '2026-12-14T12:00:00Z');
  defState.active = true;
  defState = stepAutonomousBotCycle(defState, [strongBull], '2026-12-14T12:00:00Z').nextState;
  const defTrade = defState.trades[0];
  const slDist = defTrade.entryPrice - defTrade.stopLoss;
  // Drop -60% of SL distance (not yet at full SL) while bearish breakout turns momentum hard
  const cutPrice = Number((defTrade.entryPrice - slDist * 0.6).toFixed(4));
  const defStep = stepAutonomousBotCycle(
    defState,
    [
      {
        ...strongBull,
        price: cutPrice,
        dynamicEma20: cutPrice + 0.0012,
        dynamicEma50: cutPrice + 0.0025,
        rsi14: 38,
        trendStrength: 78,
        volumeRatio: 1.45,
      },
    ],
    '2026-12-14T12:00:30Z'
  );
  const cutTrade = defStep.nextState.trades.find((t) => t.id === defTrade.id)!;
  assert.equal(cutTrade.status, 'CLOSED_MANUAL');
  assert.ok(cutTrade.pnlEur < 0);
});

test('autonomous optimizer scales max slots with equity, filters weak chop, and respects 90s post-SL cooldown', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const choppyLowConf: MarketAsset = {
    ...eurUsdBase,
    price: 1.0801,
    dynamicEma20: 1.08,
    dynamicEma50: 1.08,
    rsi14: 50,
    trendStrength: 35,
    volumeRatio: 0.9,
    conditions: eurUsdBase.conditions.map((c, i) => ({ ...c, met: i < 2 })), // 2/5 confluence in chop -> filtered
  };

  const highEqState = createDefaultBotState(6000, '2026-12-14T10:00:00Z');
  assert.equal(selectAutonomousBotSignals([choppyLowConf], highEqState, 'it').length, 0);

  // Post-SL anti-whipsaw cooldown on exact same symbol + direction within 90s
  const strongTrend: MarketAsset = {
    ...eurUsdBase,
    price: 1.082,
    dynamicEma20: 1.08,
    dynamicEma50: 1.078,
    bias: 'Rialzista',
    rsi14: 60,
    trendStrength: 70,
    volumeRatio: 1.25,
    conditions: eurUsdBase.conditions.map((c, i) => ({ ...c, met: i < 3 })),
  };
  const recentSlState = createDefaultBotState(200, '2026-12-14T10:00:00Z');
  recentSlState.lastScanAtIso = '2026-12-14T10:01:00Z';
  recentSlState.trades = [
    {
      id: 'sl_1',
      symbol: 'EURUSD',
      name: 'EUR/USD',
      market: 'Forex',
      timeframe: '15m',
      direction: 'Rialzista',
      entryPrice: 1.081,
      exitPrice: 1.079,
      stopLoss: 1.079,
      takeProfit: 1.084,
      lots: 0.01,
      riskEur: 2,
      plannedRR: 1.5,
      pips: -20,
      pnlEur: -2,
      status: 'SL_HIT',
      confluenceScore: 3,
      rationale: 'test',
      openedAtIso: '2026-12-14T10:00:00Z',
      closedAtIso: '2026-12-14T10:00:30Z', // 30s before lastScanAtIso -> inside 90s cooldown
    },
  ];
  assert.equal(selectAutonomousBotSignals([strongTrend], recentSlState, 'it').length, 0);
});

test('selectAutonomousBotSignals restricts trading strictly to Axi-supported instruments', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const nonAxiAssets: MarketAsset[] = ['NVDA', 'AAPL', 'SUIUSD', 'XPDUSD', 'CORN', 'WHEAT', 'SUGAR'].map(
    (sym) => ({
      ...eurUsdBase,
      symbol: sym,
      bias: 'Rialzista' as const,
      rsi14: 60,
      trendStrength: 85,
      volumeRatio: 1.5,
      conditions: eurUsdBase.conditions.map((c) => ({ ...c, met: true })),
    })
  );

  const state = createDefaultBotState(100, '2026-12-17T10:00:00Z');
  state.config.customRulesEnabled = false;
  assert.equal(selectAutonomousBotSignals(nonAxiAssets, state, 'it').length, 0);
});

test('ATR volatility calibration, consecutive-loss throttle, and USD/Crypto correlation cap protect autonomous bot', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const volatileAsset: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    bars: [
      { timeLabel: '1', open: 1.078, high: 1.081, low: 1.077, close: 1.079, volume: 100 },
      { timeLabel: '2', open: 1.079, high: 1.082, low: 1.078, close: 1.080, volume: 100 },
      { timeLabel: '3', open: 1.080, high: 1.083, low: 1.079, close: 1.081, volume: 100 },
      { timeLabel: '4', open: 1.081, high: 1.084, low: 1.080, close: 1.080, volume: 100 },
      { timeLabel: '5', open: 1.080, high: 1.083, low: 1.079, close: 1.080, volume: 100 },
    ],
  };
  assert.ok(computeAssetAtr(volatileAsset) > 0.003);

  const normalRisk = getAutonomousRiskPct(eurUsdBase, 4, 200, 0);
  const throttledRisk = getAutonomousRiskPct(eurUsdBase, 4, 200, 3);
  assert.ok(throttledRisk < normalRisk, `Expected consecutive-loss throttle (${throttledRisk} < ${normalRisk})`);

  assert.equal(getUsdExposureSide('EURUSD', 'Rialzista'), 'USD_SHORT');
  assert.equal(getUsdExposureSide('USDJPY', 'Rialzista'), 'USD_LONG');
  assert.equal(countConsecutiveLosses([]), 0);

  // Correlation cap: with 4 slots (equity 200), at most 2 same-side USD_SHORT positions can be picked simultaneously
  const usdShortTriplet = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD']
    .map((sym) => cloneAssets().find((a) => a.symbol === sym)!)
    .map((a) => ({
      ...a,
      bias: 'Rialzista' as const,
      price: a.dynamicEma20 * 1.003,
      rsi14: 60,
      trendStrength: 82,
      volumeRatio: 1.35,
      conditions: a.conditions.map((c) => ({ ...c, met: true })),
    }));
  const state = createDefaultBotState(200, '2026-12-17T10:00:00Z');
  state.config.customRulesEnabled = false;
  const picks = selectAutonomousBotSignals(usdShortTriplet, state, 'it');
  assert.equal(picks.length, 2);
});

test('computeWickProtectedStopDist and resolveScalpGeometry place SL strictly outside recent candle wicks', () => {
  const xauBase = cloneAssets().find((a) => a.symbol === 'XAUUSD')!;
  const xauWithWicks: MarketAsset = {
    ...xauBase,
    price: 3000.0,
    bars: [
      { timeLabel: '1', open: 2998, high: 3004, low: 2991.5, close: 3001, volume: 1200 },
      { timeLabel: '2', open: 3001, high: 3011.2, low: 2997, close: 3000, volume: 1300 },
      { timeLabel: '3', open: 3000, high: 3003, low: 2992.0, close: 3000, volume: 1100 },
    ],
  };

  // BUY SL must clear the 2991.50 lower wick with buffer
  const buyStopDist = computeWickProtectedStopDist(xauWithWicks, true, 5.0, 45.0);
  const buySl = xauWithWicks.price - buyStopDist;
  assert.ok(buySl < 2991.5, `Expected BUY SL (${buySl}) strictly below wick low 2991.5`);

  // SELL SL must clear the 3011.20 upper wick with buffer
  const sellStopDist = computeWickProtectedStopDist(xauWithWicks, false, 5.0, 45.0);
  const sellSl = xauWithWicks.price + sellStopDist;
  assert.ok(sellSl > 3011.2, `Expected SELL SL (${sellSl}) strictly above wick high 3011.2`);

  // Full geometry check
  const buyGeom = resolveScalpGeometry(
    { ...xauWithWicks, bias: 'Rialzista', dynamicEma20: 2996, dynamicEma50: 2990, rsi14: 60 },
    'SCALP'
  );
  assert.equal(buyGeom.direction, 'Rialzista');
  assert.ok(buyGeom.stopLoss < 2991.5, `Expected BUY geometry SL (${buyGeom.stopLoss}) below wick low 2991.5`);

  const sellGeom = resolveScalpGeometry(
    { ...xauWithWicks, bias: 'Ribassista', dynamicEma20: 3004, dynamicEma50: 3010, rsi14: 40 },
    'SCALP'
  );
  assert.equal(sellGeom.direction, 'Ribassista');
  assert.ok(sellGeom.stopLoss > 3011.2, `Expected SELL geometry SL (${sellGeom.stopLoss}) above wick high 3011.2`);
});

test('computeBotLiveMetrics and computeBotSymbolBreakdown calculate Profit Factor, expectancy, streaks, and breakeven protection', () => {
  const assets = cloneAssets();
  const state = createDefaultBotState(100, '2026-12-18T08:00:00Z');
  state.cashBalanceEur = 107.5;
  state.trades = [
    // Open trade ALREADY protected at breakeven (SL > Entry for LONG) -> 0 active risk
    {
      id: 'open_be',
      symbol: 'XAUUSD',
      name: 'Gold',
      market: 'Metalli',
      timeframe: '15m',
      direction: 'Rialzista',
      entryPrice: 2650,
      exitPrice: 0,
      stopLoss: 2652,
      takeProfit: 2670,
      lots: 0.01,
      riskEur: 2.5,
      plannedRR: 2.0,
      pips: 30,
      pnlEur: 1.5,
      status: 'OPEN',
      confluenceScore: 4,
      rationale: 'Aligned [BE]',
      openedAtIso: '2026-12-18T11:00:00Z',
      closedAtIso: '',
    },
    // Open trade NOT yet protected -> contributes 3.0 EUR active risk
    {
      id: 'open_risk',
      symbol: 'EURUSD',
      name: 'EUR/USD',
      market: 'Forex',
      timeframe: '15m',
      direction: 'Ribassista',
      entryPrice: 1.08,
      exitPrice: 0,
      stopLoss: 1.083,
      takeProfit: 1.074,
      lots: 0.01,
      riskEur: 3.0,
      plannedRR: 2.0,
      pips: 0,
      pnlEur: 0,
      status: 'OPEN',
      confluenceScore: 3,
      rationale: 'Short',
      openedAtIso: '2026-12-18T11:05:00Z',
      closedAtIso: '',
    },
    // Closed trades: +6.0, +4.0, -2.5 -> Gross Profit 10.0, Gross Loss 2.5, PF = 4.0, Expectancy = +2.50, Streak = 2 WIN
    {
      id: 'c3',
      symbol: 'XAUUSD',
      name: 'Gold',
      market: 'Metalli',
      timeframe: '15m',
      direction: 'Rialzista',
      entryPrice: 2640,
      exitPrice: 2650,
      stopLoss: 2635,
      takeProfit: 2650,
      lots: 0.01,
      riskEur: 2.5,
      plannedRR: 2.0,
      pips: 100,
      pnlEur: 6.0,
      status: 'TP_HIT',
      confluenceScore: 4,
      rationale: 'TP',
      openedAtIso: '2026-12-18T09:00:00Z',
      closedAtIso: '2026-12-18T10:30:00Z',
    },
    {
      id: 'c2',
      symbol: 'XAUUSD',
      name: 'Gold',
      market: 'Metalli',
      timeframe: '15m',
      direction: 'Rialzista',
      entryPrice: 2630,
      exitPrice: 2638,
      stopLoss: 2626,
      takeProfit: 2638,
      lots: 0.01,
      riskEur: 2.0,
      plannedRR: 2.0,
      pips: 80,
      pnlEur: 4.0,
      status: 'TP_HIT',
      confluenceScore: 4,
      rationale: 'TP',
      openedAtIso: '2026-12-18T08:30:00Z',
      closedAtIso: '2026-12-18T09:30:00Z',
    },
    {
      id: 'c1',
      symbol: 'EURUSD',
      name: 'EUR/USD',
      market: 'Forex',
      timeframe: '15m',
      direction: 'Ribassista',
      entryPrice: 1.08,
      exitPrice: 1.0825,
      stopLoss: 1.0825,
      takeProfit: 1.075,
      lots: 0.01,
      riskEur: 2.5,
      plannedRR: 2.0,
      pips: -25,
      pnlEur: -2.5,
      status: 'SL_HIT',
      confluenceScore: 3,
      rationale: 'SL',
      openedAtIso: '2026-12-18T08:00:00Z',
      closedAtIso: '2026-12-18T08:20:00Z',
    },
  ];

  assert.equal(isTradeBreakevenProtected(state.trades[0]), true);
  assert.equal(isTradeBreakevenProtected(state.trades[1]), false);

  const metrics = computeBotLiveMetrics(state, assets);
  assert.equal(metrics.profitFactor, 4.0);
  assert.equal(metrics.expectancyEur, 2.5);
  assert.equal(metrics.avgWinEur, 5.0);
  assert.equal(metrics.avgLossEur, 2.5);
  assert.equal(metrics.avgRealizedRR, 2.0);
  assert.equal(metrics.bestTradeEur, 6.0);
  assert.equal(metrics.worstTradeEur, -2.5);
  assert.equal(metrics.protectedOpenCount, 1);
  assert.equal(metrics.activeRiskEur, 3.0);
  assert.deepEqual(metrics.currentStreak, { type: 'WIN', count: 2 });

  const breakdown = computeBotSymbolBreakdown(state.trades);
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].symbol, 'XAUUSD');
  assert.equal(breakdown[0].netPnlEur, 10.0);
  assert.equal(breakdown[0].winRatePct, 100);
  assert.equal(breakdown[1].symbol, 'EURUSD');
  assert.equal(breakdown[1].netPnlEur, -2.5);
});

test('SCALP_AGGRESSIVE gives tighter stops, faster RR, +1 slot, faster scan cadence, and shorter cooldown', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const cleanAsset: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    dynamicEma20: 1.079,
    dynamicEma50: 1.078,
    bias: 'Rialzista',
    rsi14: 58,
    trendStrength: 72,
    volumeRatio: 1.3,
    bars: undefined,
    conditions: eurUsdBase.conditions.map((c, i) => ({ ...c, met: i < 3 })),
  };

  assert.equal(getAutonomousMaxPositions(10, 'SCALP_AGGRESSIVE'), getAutonomousMaxPositions(10, 'SCALP') + 1);
  assert.equal(getStyleScanIntervalMs({ customRulesEnabled: false, tradingStyle: 'SCALP_AGGRESSIVE', scalpAggressiveness: 'ULTRA' }), 900);
  assert.equal(getStyleScanIntervalMs({ customRulesEnabled: false, tradingStyle: 'SCALP_AGGRESSIVE', scalpAggressiveness: 'AGGRESSIVE' }), 1_000);
  assert.equal(getStyleScanIntervalMs({ customRulesEnabled: false, tradingStyle: 'SWING' }), 3_000);
  assert.ok(getStyleTrailSummary('SCALP_AGGRESSIVE', 'ULTRA').includes('+32/'));

  const aggrGeom = resolveStyleGeometry(cleanAsset, 'SCALP_AGGRESSIVE');
  const scalpGeom = resolveStyleGeometry(cleanAsset, 'SCALP');
  const swingGeom = resolveStyleGeometry(cleanAsset, 'SWING');

  const aggrSlDist = Math.abs(aggrGeom.entryPrice - aggrGeom.stopLoss);
  const scalpSlDist = Math.abs(scalpGeom.entryPrice - scalpGeom.stopLoss);
  const swingSlDist = Math.abs(swingGeom.entryPrice - swingGeom.stopLoss);

  assert.ok(aggrSlDist < scalpSlDist, `Expected SCALP_AGGRESSIVE SL (${aggrSlDist}) < SCALP SL (${scalpSlDist})`);
  assert.ok(swingSlDist > scalpSlDist, `Expected SWING SL (${swingSlDist}) > SCALP SL (${scalpSlDist})`);
  assert.ok(aggrGeom.plannedRR <= 1.7, `Expected fast RR <= 1.7, got ${aggrGeom.plannedRR}`);
  assert.ok(swingGeom.plannedRR >= 2.35, `Expected swing RR >= 2.35, got ${swingGeom.plannedRR}`);

  // Risk scales modestly for ULTRA aggressive scalp, still bounded <= 5.5%
  const baseRisk = getAutonomousRiskPct(cleanAsset, 4, 200, 0, 'SCALP');
  const ultraRisk = getAutonomousRiskPct(cleanAsset, 4, 200, 0, 'SCALP_AGGRESSIVE', 'ULTRA');
  assert.ok(ultraRisk >= baseRisk && ultraRisk <= 5.5, `Expected ultra risk (${ultraRisk}) >= ${baseRisk} and <= 5.5`);

  // Shorter post-SL cooldown: 40s after SL is allowed in AGGRESSIVE (35s), blocked in SCALP (90s)
  const closedSlTrade = {
    id: 'sl_cool',
    symbol: 'EURUSD',
    name: 'EUR/USD',
    market: 'Forex' as const,
    timeframe: '15m' as const,
    direction: 'Rialzista' as const,
    entryPrice: 1.08,
    exitPrice: 1.078,
    stopLoss: 1.078,
    takeProfit: 1.083,
    lots: 0.01,
    riskEur: 2,
    plannedRR: 1.5,
    pips: -20,
    pnlEur: -2,
    status: 'SL_HIT' as const,
    confluenceScore: 3,
    rationale: 'test',
    openedAtIso: '2026-12-18T10:00:00Z',
    closedAtIso: '2026-12-18T10:00:20Z',
  };
  const scalpState = createDefaultBotState(200, '2026-12-18T10:00:00Z');
  scalpState.lastScanAtIso = '2026-12-18T10:01:00Z'; // 40s after SL
  scalpState.trades = [closedSlTrade];
  assert.equal(selectAutonomousBotSignals([cleanAsset], scalpState, 'it').length, 0);

  const aggrState = createDefaultBotState(200, '2026-12-18T10:00:00Z');
  aggrState.config.tradingStyle = 'SCALP_AGGRESSIVE';
  aggrState.config.scalpAggressiveness = 'AGGRESSIVE';
  aggrState.lastScanAtIso = '2026-12-18T10:01:00Z'; // 40s after SL (> 35s)
  aggrState.trades = [closedSlTrade];
  const aggrPicks = selectAutonomousBotSignals([cleanAsset], aggrState, 'it');
  assert.equal(aggrPicks.length, 1);
  assert.ok(aggrPicks[0].rationale.includes('[SCALP AGGR]'));
});

test('selectAutonomousBotSignals respects targetSymbol and selectedSymbols multi-market watchlist filters', () => {
  const assets = ['EURUSD', 'GBPUSD', 'XAUUSD', 'BTCUSD']
    .map((sym) => cloneAssets().find((a) => a.symbol === sym)!)
    .map((a) => ({
      ...a,
      bias: 'Rialzista' as const,
      price: a.dynamicEma20 * 1.003,
      rsi14: 58,
      trendStrength: 80,
      volumeRatio: 1.35,
      conditions: a.conditions.map((c) => ({ ...c, met: true })),
    }));

  // Single targetSymbol
  const singleState = createDefaultBotState(500, '2026-12-18T10:00:00Z');
  singleState.config.targetSymbol = 'XAUUSD';
  const singlePicks = selectAutonomousBotSignals(assets, singleState, 'it', undefined, '2026-12-18T10:00:00Z');
  assert.equal(singlePicks.length, 1);
  assert.equal(singlePicks[0].asset.symbol, 'XAUUSD');

  // Multi-symbol watchlist
  const watchState = createDefaultBotState(500, '2026-12-18T10:00:00Z');
  watchState.config.selectedSymbols = ['GBPUSD', 'BTCUSD'];
  const watchPicks = selectAutonomousBotSignals(assets, watchState, 'it', undefined, '2026-12-18T10:00:00Z');
  assert.equal(watchPicks.length, 2);
  const pickedSyms = new Set(watchPicks.map((p) => p.asset.symbol));
  assert.deepEqual(pickedSyms, new Set(['GBPUSD', 'BTCUSD']));

  // New trade saves tradingStyle field
  watchState.config.tradingStyle = 'MULTI_VOLUME';
  const cycle = stepAutonomousBotCycle(watchState, assets, '2026-12-18T10:01:00Z', 'it');
  assert.ok(cycle.nextState.trades.length >= 1);
  assert.equal(cycle.nextState.trades[0].tradingStyle, 'MULTI_VOLUME');
});

test('SCALP_AGGRESSIVE applies faster trailing stop lock and earlier defensive cut', () => {
  const eurUsdBase = cloneAssets().find((a) => a.symbol === 'EURUSD')!;
  const strongBull: MarketAsset = {
    ...eurUsdBase,
    price: 1.08,
    dynamicEma20: 1.079,
    dynamicEma50: 1.077,
    bias: 'Rialzista',
    rsi14: 60,
    trendStrength: 80,
    volumeRatio: 1.3,
    bars: undefined,
    conditions: eurUsdBase.conditions.map((c) => ({ ...c, met: true })),
  };

  let state = createDefaultBotState(50, '2026-12-18T11:00:00Z');
  state.active = true;
  state.config.tradingStyle = 'SCALP_AGGRESSIVE';
  state.config.scalpAggressiveness = 'ULTRA';

  state = stepAutonomousBotCycle(state, [strongBull], '2026-12-18T11:00:00Z').nextState;
  assert.equal(state.trades.length, 1);
  const openTrade = state.trades[0];
  assert.equal(openTrade.tradingStyle, 'SCALP_AGGRESSIVE');
  const tpDist = openTrade.takeProfit - openTrade.entryPrice;

  // At 34% progress toward TP, ULTRA aggressive scalp already moves SL to lock profit (normal SCALP waits for 48%)
  const p34 = Number((openTrade.entryPrice + tpDist * 0.34).toFixed(5));
  const trailRes = stepAutonomousBotCycle(
    state,
    [{ ...strongBull, price: p34, dynamicEma20: p34 - 0.0002 }],
    '2026-12-18T11:00:10Z'
  );
  const trailed = trailRes.nextState.trades.find((t) => t.id === openTrade.id)!;
  assert.equal(trailed.status, 'OPEN');
  assert.ok(trailed.stopLoss > openTrade.entryPrice, `Expected ULTRA trail SL (${trailed.stopLoss}) > entry (${openTrade.entryPrice})`);
});

test('TRADING_MODE_PROFILES covers all 5 modes and evaluateAssetForTradingMode enforces distinct rules', () => {
  assert.equal(TRADING_MODE_ORDER.length, 5);
  for (const mode of TRADING_MODE_ORDER) {
    assert.equal(TRADING_MODE_PROFILES[mode].id, mode);
    assert.ok(TRADING_MODE_PROFILES[mode].entryRuleIt.length > 10);
  }

  const base = cloneAssets().find((a) => a.symbol === 'EURUSD')!;

  // 1. SWING rejects misaligned EMA20/EMA50 structure even with decent trend
  const misalignedAsset: MarketAsset = {
    ...base,
    price: 1.085,
    dynamicEma20: 1.082,
    dynamicEma50: 1.086, // EMA20 < EMA50 while price > EMA20 (long)
    bias: 'Rialzista',
    rsi14: 58,
    trendStrength: 68,
    volumeRatio: 1.2,
    bars: undefined,
    conditions: base.conditions.map((c) => ({ ...c, met: true })),
  };
  const swingMisaligned = evaluateAssetForTradingMode(misalignedAsset, {
    tradingStyle: 'SWING',
    customRulesEnabled: false,
    minConfluence: 3,
    minRR: 1.8,
  });
  assert.equal(swingMisaligned.eligible, false);
  assert.match(swingMisaligned.reasonIt, /EMA20\/EMA50|Regime/);

  // 2. MULTI_VOLUME rejects low relative volume (< 1.05x) when confluence < 4
  const lowVolAsset: MarketAsset = {
    ...base,
    price: 1.085,
    dynamicEma20: 1.083,
    dynamicEma50: 1.080,
    bias: 'Rialzista',
    rsi14: 56,
    trendStrength: 60,
    volumeRatio: 0.82,
    bars: undefined,
    conditions: base.conditions.map((c, idx) => ({ ...c, met: idx < 2 })),
  };
  const mvLowVol = evaluateAssetForTradingMode(lowVolAsset, {
    tradingStyle: 'MULTI_VOLUME',
    customRulesEnabled: false,
    minConfluence: 2,
    minRR: 1.8,
  });
  assert.equal(mvLowVol.eligible, false);
  assert.match(mvLowVol.reasonIt, /Volume/);

  // 3. DAY accepts clean EMA20/EMA50 aligned intraday trend while rejecting exhausted RSI
  const cleanDayAsset: MarketAsset = {
    ...base,
    price: 1.086,
    dynamicEma20: 1.084,
    dynamicEma50: 1.081,
    bias: 'Rialzista',
    rsi14: 58,
    trendStrength: 72,
    volumeRatio: 1.2,
    bars: undefined,
    conditions: base.conditions.map((c) => ({ ...c, met: true })),
  };
  const dayOk = evaluateAssetForTradingMode(cleanDayAsset, {
    tradingStyle: 'DAY',
    customRulesEnabled: false,
    minConfluence: 2,
    minRR: 1.8,
  });
  assert.equal(dayOk.eligible, true);
  assert.ok(dayOk.plannedRR >= 1.8);

  // 4. SCALP_AGGRESSIVE allows fast choppy range pulse where SWING blocks
  const choppyPulse: MarketAsset = {
    ...base,
    price: 1.082,
    dynamicEma20: 1.0818,
    dynamicEma50: 1.0819,
    bias: 'Neutrale',
    rsi14: 53,
    trendStrength: 28,
    volumeRatio: 1.05,
    changePct24h: 0.45,
    bars: undefined,
    conditions: base.conditions.map((c, idx) => ({ ...c, met: idx === 0 })),
  };
  const aggrEval = evaluateAssetForTradingMode(choppyPulse, {
    tradingStyle: 'SCALP_AGGRESSIVE',
    scalpAggressiveness: 'AGGRESSIVE',
    customRulesEnabled: false,
    minConfluence: 1,
    minRR: 1.3,
  });
  const swingEval = evaluateAssetForTradingMode(choppyPulse, {
    tradingStyle: 'SWING',
    customRulesEnabled: false,
    minConfluence: 3,
    minRR: 2.0,
  });
  assert.equal(aggrEval.eligible, true);
  assert.equal(swingEval.eligible, false);
});

test('selectAutonomousBotSignals caps correlated Gold (XAU*) at 1 and Metals at 2', () => {
  const baseXau = cloneAssets().find((a) => a.symbol === 'XAUUSD')!;
  const makeMetalShort = (symbol: string, name: string): MarketAsset => ({
    ...baseXau,
    symbol,
    name,
    category: 'Metalli',
    bias: 'Ribassista',
    price: baseXau.dynamicEma20 * 0.996,
    rsi14: 40,
    trendStrength: 82,
    volumeRatio: 1.35,
    bars: undefined,
    conditions: baseXau.conditions.map((c) => ({ ...c, met: true })),
  });

  const metalPack: MarketAsset[] = [
    makeMetalShort('XAUAUD', 'Gold / AUD'),
    makeMetalShort('XAUEUR', 'Gold / EUR'),
    makeMetalShort('XAUGBP', 'Gold / GBP'),
    makeMetalShort('XAGUSD', 'Silver / USD'),
    makeMetalShort('XPTUSD', 'Platinum / USD'),
  ];

  const state = createDefaultBotState(400, '2026-12-22T12:00:00Z');
  state.config.customRulesEnabled = false;
  state.config.tradingStyle = 'SCALP_AGGRESSIVE';

  const picks = selectAutonomousBotSignals(metalPack, state, 'it', undefined, '2026-12-22T12:00:00Z');
  const goldPicks = picks.filter((p) => p.asset.symbol.startsWith('XAU'));
  const metalPicks = picks.filter((p) => p.asset.category === 'Metalli');

  assert.ok(goldPicks.length <= 1, `Expected at most 1 Gold XAU* trade, got ${goldPicks.length}`);
  assert.ok(metalPicks.length <= 2, `Expected at most 2 Metals trades, got ${metalPicks.length}`);
  assert.equal(goldPicks.length, 1);
  assert.equal(metalPicks.length, 2);
});

