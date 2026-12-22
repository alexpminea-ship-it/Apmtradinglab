import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKET_ASSETS } from '../data/marketData';
import type { MarketAsset } from '../types/trading';
import {
  canOpenNewGoldSlot,
  createDefaultGoldBotState,
  evaluateGoldCommittee,
  findXauUsdAsset,
  stepGoldCommitteeBotCycle,
} from './goldCommitteeBot';
import { closeBotTradeManually } from './ownerBotEngine';

function cloneAssets(): MarketAsset[] {
  return MARKET_ASSETS.map((a) => ({
    ...a,
    conditions: a.conditions.map((c) => ({ ...c })),
    staticSupport: [...a.staticSupport],
    staticResistance: [...a.staticResistance],
    sessions: a.sessions.map((s) => ({ ...s })),
  }));
}

function buildBullishGoldSet(): MarketAsset[] {
  return cloneAssets().map((asset) => {
    if (asset.symbol === 'XAUUSD') {
      return {
        ...asset,
        price: 2680,
        dynamicEma20: 2675,
        dynamicEma50: 2668,
        bias: 'Rialzista',
        structure: 'Breakout con volume',
        changePct24h: 0.85,
        rsi14: 61,
        trendStrength: 82,
        volumeRatio: 1.42,
        theoreticalRR: 2.2,
        conditions: asset.conditions.map((c) => ({ ...c, met: true })),
      };
    }
    if (asset.symbol === 'EURUSD' || asset.symbol === 'GBPUSD' || asset.symbol === 'XAGUSD') {
      return { ...asset, changePct24h: 0.6 };
    }
    if (asset.symbol === 'USDJPY') {
      return { ...asset, changePct24h: -0.5 };
    }
    return {
      ...asset,
      bias: 'Rialzista',
      rsi14: 62,
      trendStrength: 85,
      volumeRatio: 1.5,
      conditions: asset.conditions.map((c) => ({ ...c, met: true })),
    };
  });
}

function buildBearishGoldSet(): MarketAsset[] {
  return cloneAssets().map((asset) => {
    if (asset.symbol === 'XAUUSD') {
      return {
        ...asset,
        price: 2640,
        dynamicEma20: 2646,
        dynamicEma50: 2655,
        bias: 'Ribassista',
        structure: 'Rottura struttura',
        changePct24h: -0.9,
        rsi14: 39,
        trendStrength: 80,
        volumeRatio: 1.38,
        theoreticalRR: 2.1,
        conditions: asset.conditions.map((c) => ({ ...c, met: true })),
      };
    }
    if (asset.symbol === 'EURUSD' || asset.symbol === 'GBPUSD' || asset.symbol === 'XAGUSD') {
      return { ...asset, changePct24h: -0.55 };
    }
    if (asset.symbol === 'USDJPY') {
      return { ...asset, changePct24h: 0.5 };
    }
    return asset;
  });
}

test('createDefaultGoldBotState initializes at 10 EUR locked to Metals / XAUUSD', () => {
  const state = createDefaultGoldBotState(10, '2026-12-14T08:00:00Z');
  assert.equal(state.active, false);
  assert.equal(state.cashBalanceEur, 10);
  assert.equal(state.config.initialCapitalEur, 10);
  assert.equal(state.config.customRulesEnabled, false);
  assert.equal(state.config.marketFilter, 'Metalli');
  assert.equal(state.equityCurve[0]?.label, 'Start XAUUSD');
});

test('stepGoldCommitteeBotCycle opens ONLY XAUUSD even when all other assets look bullish', () => {
  const assets = buildBullishGoldSet();
  let state = createDefaultGoldBotState(25, '2026-12-14T08:00:00Z');
  state.active = true;

  const cycle1 = stepGoldCommitteeBotCycle(state, assets, '2026-12-14T08:00:00Z', 'it');
  state = cycle1.nextState;

  assert.equal(cycle1.decision.canExecute, true);
  assert.ok(cycle1.decision.agreeingVotes >= 3);
  assert.equal(state.trades.length, 1);
  assert.equal(state.trades[0].symbol, 'XAUUSD');
  assert.equal(state.trades[0].direction, 'Rialzista');
  assert.ok(state.trades[0].rationale.includes('[4/4]') || state.trades[0].rationale.includes('[3/4]'));

  // Aligned discipline: NEVER opens a 2nd stacked XAUUSD trade while 1st is open
  const cycle2 = stepGoldCommitteeBotCycle(state, assets, '2026-12-14T08:00:35Z', 'it');
  state = cycle2.nextState;
  assert.equal(state.trades.length, 1);
  assert.equal(state.trades[0].symbol, 'XAUUSD');
  const stopPct = Math.abs(state.trades[0].entryPrice - state.trades[0].stopLoss) / state.trades[0].entryPrice;
  assert.ok(stopPct >= 0.002, `Expected aligned XAUUSD stop >= 0.20%, got ${stopPct}`);
});

test('evaluateGoldCommittee executes bearish XAUUSD automatically when >= 3/4 agents agree short', () => {
  const assets = buildBearishGoldSet();
  const state = createDefaultGoldBotState(25, '2026-12-14T08:00:00Z');
  state.active = true;

  const decision = evaluateGoldCommittee(assets, state, 'it');
  assert.equal(decision.canExecute, true);
  assert.equal(decision.direction, 'Ribassista');
  assert.ok(decision.agreeingVotes >= 3);
  assert.ok(decision.stopLoss > decision.entryPrice);
  assert.ok(decision.takeProfit < decision.entryPrice);

  const cycle = stepGoldCommitteeBotCycle(state, assets, '2026-12-14T08:01:00Z', 'it');
  assert.equal(cycle.nextState.trades.length, 1);
  assert.equal(cycle.nextState.trades[0].symbol, 'XAUUSD');
  assert.equal(cycle.nextState.trades[0].direction, 'Ribassista');
});

test('committee blocks entry when fewer than 3/4 agents agree (2/4 split or choppy gold)', () => {
  const baseAssets = cloneAssets().map((asset) => {
    if (asset.symbol !== 'XAUUSD') return asset;
    return {
      ...asset,
      price: 2650,
      dynamicEma20: 2650.2,
      dynamicEma50: 2650.5,
      bias: 'Neutrale' as const,
      structure: 'Pullback su EMA/Supporto' as const,
      changePct24h: 0.22,
      rsi14: 50,
      trendStrength: 34, // choppy range
      volumeRatio: 0.92,
      conditions: asset.conditions.map((c, idx) => ({ ...c, met: idx === 0 })), // 1/5 confluence
    };
  });

  const state = createDefaultGoldBotState(25, '2026-12-14T08:00:00Z');
  state.active = true;

  const decision = evaluateGoldCommittee(baseAssets, state, 'it');
  assert.ok(decision.agreeingVotes < 3, `Expected <3 agreeing votes, got ${decision.agreeingVotes}`);
  assert.equal(decision.canExecute, false);

  const cycle = stepGoldCommitteeBotCycle(state, baseAssets, '2026-12-14T08:01:00Z', 'it');
  assert.equal(cycle.nextState.trades.length, 0);
  assert.equal(cycle.nextState.decisionLog[0]?.action, 'HOLD');
});

test('RISK_GUARD veto blocks execution even if 3 technical/macro bots lean one way', () => {
  const assets = buildBullishGoldSet();
  const state = createDefaultGoldBotState(25, '2026-12-14T08:00:00Z');
  state.active = true;
  state.drawdownHalted = true;

  const decision = evaluateGoldCommittee(assets, state, 'it');
  const riskAgent = decision.agents.find((a) => a.agentId === 'RISK_GUARD');
  assert.equal(riskAgent?.vote, 'VETO');
  assert.equal(decision.canExecute, false);
});

test('canOpenNewGoldSlot enforces strict max 1 open XAUUSD position to prevent martingale/stacking blowups', () => {
  const baseTrade = {
    id: 'gold_1',
    symbol: 'XAUUSD',
    name: 'Gold / US Dollar',
    market: 'Metalli' as const,
    timeframe: '15m' as const,
    direction: 'Rialzista' as const,
    entryPrice: 2680,
    exitPrice: 0,
    stopLoss: 2673,
    takeProfit: 2694,
    lots: 0.002,
    riskEur: 0.9,
    plannedRR: 2.0,
    pips: 0,
    pnlEur: 0,
    status: 'OPEN' as const,
    confluenceScore: 5,
    rationale: '[4/4]',
    openedAtIso: '2026-12-14T08:00:00Z',
    closedAtIso: '',
  };

  assert.equal(canOpenNewGoldSlot([], 1, 2680.0, '2026-12-14T08:00:00Z'), true);
  assert.equal(canOpenNewGoldSlot([baseTrade], 3, 2680.1, '2026-12-14T08:00:05Z'), false);
  assert.equal(canOpenNewGoldSlot([baseTrade], 3, 2680.1, '2026-12-14T08:00:30Z'), false);
  assert.equal(canOpenNewGoldSlot([baseTrade], 3, 2683.0, '2026-12-14T08:00:05Z'), false);
  assert.equal(canOpenNewGoldSlot([baseTrade], 1, 2685.0, '2026-12-14T08:01:00Z'), false);
});

test('Gold scalping bot extends TP, trails SL, settles TP_HIT, and settles exact manual close PnL', () => {
  const assets = buildBullishGoldSet();
  const gold = findXauUsdAsset(assets)!;
  let state = createDefaultGoldBotState(50, '2026-12-14T09:00:00Z');
  state.active = true;

  // 1. Open XAUUSD scalp
  state = stepGoldCommitteeBotCycle(state, assets, '2026-12-14T09:00:00Z', 'it').nextState;
  assert.equal(state.trades.length, 1);
  const openTrade = state.trades[0];
  const initialTp = openTrade.takeProfit;
  const tpDist = initialTp - openTrade.entryPrice;

  // 2. Surge 90% to TP on high volume -> [TP+] expansion + trailing SL lock above entry
  const surgePrice = Number((openTrade.entryPrice + tpDist * 0.9).toFixed(2));
  const surgeAssets = assets.map((a) =>
    a.symbol === 'XAUUSD'
      ? { ...gold, price: surgePrice, dynamicEma20: surgePrice - 0.8, volumeRatio: 1.45 }
      : a
  );
  state = stepGoldCommitteeBotCycle(state, surgeAssets, '2026-12-14T09:00:10Z', 'it').nextState;
  const extended = state.trades.find((t) => t.id === openTrade.id)!;
  assert.equal(extended.status, 'OPEN');
  assert.ok(extended.takeProfit > initialTp);
  assert.ok(extended.stopLoss > openTrade.entryPrice);
  assert.ok(extended.rationale.includes('[TP+]'));

  // 3. Reach expanded TP -> closes automatically as TP_HIT and credits cashBalanceEur
  const hitAssets = assets.map((a) =>
    a.symbol === 'XAUUSD' ? { ...gold, price: extended.takeProfit + 0.5 } : a
  );
  state = stepGoldCommitteeBotCycle(state, hitAssets, '2026-12-14T09:00:20Z', 'it').nextState;
  const closedTp = state.trades.find((t) => t.id === openTrade.id)!;
  assert.equal(closedTp.status, 'TP_HIT');
  assert.ok(closedTp.pnlEur > 0);
  assert.ok(state.cashBalanceEur > 50);

  // 4. Open another trade and manually close it -> verifies real PnL calculation (never hardcoded 15)
  let manualState = createDefaultGoldBotState(50, '2026-12-14T10:00:00Z');
  manualState.active = true;
  manualState = stepGoldCommitteeBotCycle(manualState, assets, '2026-12-14T10:00:00Z', 'it').nextState;
  const t2 = manualState.trades[0];
  const movedPrice = Number((t2.entryPrice + 2.5).toFixed(2));
  const movedAssets = assets.map((a) =>
    a.symbol === 'XAUUSD' ? { ...gold, price: movedPrice } : a
  );
  const manualClose = closeBotTradeManually(
    manualState,
    t2.id,
    movedAssets,
    '2026-12-14T10:00:15Z'
  );
  assert.ok(manualClose.closedTrade);
  assert.equal(manualClose.closedTrade!.status, 'CLOSED_MANUAL');
  assert.notEqual(manualClose.closedTrade!.pnlEur, 15);
  assert.ok(manualClose.closedTrade!.pnlEur > 0);
  assert.ok(manualClose.nextState.cashBalanceEur > 50);
});

test('Specialist Committee Bot switches cleanly to any Axi asset (e.g. EURUSD) via targetSymbol', () => {
  const assets = cloneAssets().map((asset) => {
    if (asset.symbol === 'EURUSD') {
      return {
        ...asset,
        price: 1.0920,
        dynamicEma20: 1.0890,
        dynamicEma50: 1.0850,
        bias: 'Rialzista' as const,
        structure: 'Breakout con volume' as const,
        changePct24h: 0.72,
        rsi14: 61,
        trendStrength: 84,
        volumeRatio: 1.45,
        theoreticalRR: 2.3,
        conditions: asset.conditions.map((c) => ({ ...c, met: true })),
      };
    }
    if (asset.symbol === 'GBPUSD' || asset.symbol === 'XAUUSD') {
      return { ...asset, changePct24h: 0.55 };
    }
    if (asset.symbol === 'USDJPY') {
      return { ...asset, changePct24h: -0.45 };
    }
    return asset;
  });

  const state = createDefaultGoldBotState(50, '2026-12-14T11:00:00Z');
  state.active = true;
  state.config.targetSymbol = 'EURUSD';
  state.config.marketFilter = 'Forex';

  const cycle = stepGoldCommitteeBotCycle(state, assets, '2026-12-14T11:00:00Z', 'it');
  assert.equal(cycle.decision.canExecute, true);
  assert.equal(cycle.nextState.trades.length, 1);
  assert.equal(cycle.nextState.trades[0].symbol, 'EURUSD');
  assert.equal(cycle.nextState.trades[0].market, 'Forex');
});

test('Specialist Committee Bot scales SL, TP, and R:R when switching tradingStyle from SCALP to SWING', () => {
  const assets = buildBullishGoldSet();
  const scalpState = createDefaultGoldBotState(50, '2026-12-14T11:00:00Z');
  scalpState.active = true;
  scalpState.config.tradingStyle = 'SCALP';

  const swingState = createDefaultGoldBotState(50, '2026-12-14T11:00:00Z');
  swingState.active = true;
  swingState.config.tradingStyle = 'SWING';

  const scalpDecision = evaluateGoldCommittee(assets, scalpState, 'it');
  const swingDecision = evaluateGoldCommittee(assets, swingState, 'it');

  assert.equal(scalpDecision.canExecute, true);
  assert.equal(swingDecision.canExecute, true);
  const scalpSlDist = Math.abs(scalpDecision.entryPrice - scalpDecision.stopLoss);
  const swingSlDist = Math.abs(swingDecision.entryPrice - swingDecision.stopLoss);
  const scalpTpDist = Math.abs(scalpDecision.takeProfit - scalpDecision.entryPrice);
  const swingTpDist = Math.abs(swingDecision.takeProfit - swingDecision.entryPrice);

  assert.ok(swingSlDist > scalpSlDist, `Expected SWING SL (${swingSlDist}) > SCALP SL (${scalpSlDist})`);
  assert.ok(swingTpDist > scalpTpDist, `Expected SWING TP (${swingTpDist}) > SCALP TP (${scalpTpDist})`);
  assert.ok(swingDecision.plannedRR >= 2.3, `Expected SWING R:R >= 2.3, got ${swingDecision.plannedRR}`);
});

test('Specialist Committee Bot supports SCALP_AGGRESSIVE with tighter stops and persists tradingStyle', () => {
  const assets = buildBullishGoldSet();
  const aggrState = createDefaultGoldBotState(50, '2026-12-14T11:00:00Z');
  aggrState.active = true;
  aggrState.config.tradingStyle = 'SCALP_AGGRESSIVE';
  aggrState.config.scalpAggressiveness = 'ULTRA';

  const scalpState = createDefaultGoldBotState(50, '2026-12-14T11:00:00Z');
  scalpState.active = true;
  scalpState.config.tradingStyle = 'SCALP';

  const aggrDecision = evaluateGoldCommittee(assets, aggrState, 'it');
  const scalpDecision = evaluateGoldCommittee(assets, scalpState, 'it');

  assert.equal(aggrDecision.canExecute, true);
  assert.ok(aggrDecision.summaryRationale.includes('[SCALP AGGR]'));
  const aggrSlDist = Math.abs(aggrDecision.entryPrice - aggrDecision.stopLoss);
  const scalpSlDist = Math.abs(scalpDecision.entryPrice - scalpDecision.stopLoss);
  assert.ok(aggrSlDist < scalpSlDist, `Expected SCALP_AGGRESSIVE SL (${aggrSlDist}) < SCALP SL (${scalpSlDist})`);

  const cycle = stepGoldCommitteeBotCycle(aggrState, assets, '2026-12-14T11:00:05Z', 'it');
  assert.equal(cycle.nextState.trades.length, 1);
  assert.equal(cycle.nextState.trades[0].tradingStyle, 'SCALP_AGGRESSIVE');
});
