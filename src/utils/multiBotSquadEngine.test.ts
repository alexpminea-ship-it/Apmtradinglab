import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKET_ASSETS } from '../data/marketData';
import type { MarketAsset } from '../types/trading';
import { createDefaultBotState } from './ownerBotEngine';
import {
  ALL_SQUAD_ROLES,
  advanceProposalStage,
  createDefaultSafetyGovernance,
  createInitialParamProposals,
  createJournalEntryFromDecision,
  deliberateTwelveAgentSquad,
  generateWeeklySquadReport,
  runGoldBeforeAfterBacktest,
  scoreDebateHindsight,
} from './multiBotSquadEngine';

function buildStrongGoldMarket(): MarketAsset[] {
  return MARKET_ASSETS.map((a) => {
    if (a.symbol === 'XAUUSD') {
      return {
        ...a,
        price: 2685,
        dynamicEma20: 2678,
        dynamicEma50: 2670,
        bias: 'Rialzista',
        structure: 'Breakout con volume',
        changePct24h: 0.9,
        rsi14: 60,
        trendStrength: 84,
        volumeRatio: 1.45,
        theoreticalRR: 2.1,
        conditions: a.conditions.map((c) => ({ ...c, met: true })),
      };
    }
    return a;
  });
}

test('deliberateTwelveAgentSquad evaluates all 12 roles cleanly and approves strong XAUUSD setup during London/NY prime session', () => {
  const assets = buildStrongGoldMarket();
  const gold = assets.find((a) => a.symbol === 'XAUUSD')!;
  const state = createDefaultBotState(50, '2026-12-14T14:00:00Z');
  state.active = true;

  const decision = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: state,
    nowIso: '2026-12-14T14:00:00Z',
    lastQuoteUpdatedAtIso: '2026-12-14T13:59:50Z',
  });

  assert.equal(decision.agents.length, 12);
  const roleSet = new Set(decision.agents.map((a) => a.agentId));
  for (const r of ALL_SQUAD_ROLES) {
    assert.ok(roleSet.has(r), `Missing role ${r}`);
  }
  assert.equal(decision.action, 'OPERARE');
  assert.ok(decision.agreeingCount >= 9);
  assert.equal(decision.vetoedBy.length, 0);
  const slPct = Math.abs(decision.entryPrice - decision.stopLoss) / decision.entryPrice;
  assert.ok(slPct >= 0.0022, `Expected aligned Gold SL >= 0.22%, got ${slPct}`);
});

test('SECURITY_GUARDIAN vetoes execution on stale feed, offline critical bot, duplicate open trade, or active Kill Switch', () => {
  const assets = buildStrongGoldMarket();
  const gold = assets.find((a) => a.symbol === 'XAUUSD')!;
  const state = createDefaultBotState(50, '2026-12-14T14:00:00Z');

  // 1. Stale feed (> 90s old)
  const staleRes = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: state,
    nowIso: '2026-12-14T14:05:00Z',
    lastQuoteUpdatedAtIso: '2026-12-14T14:02:00Z',
  });
  assert.equal(staleRes.action, 'NON_OPERARE');
  assert.equal(staleRes.staleFeedBlocked, true);
  assert.ok(staleRes.vetoedBy.includes('SECURITY_GUARDIAN'));

  // 2. Offline critical bot (TECHNICAL paused)
  const offlineRes = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: state,
    nowIso: '2026-12-14T14:00:00Z',
    agentEnabledMap: { TECHNICAL: false },
  });
  assert.equal(offlineRes.action, 'NON_OPERARE');
  assert.equal(offlineRes.offlineBotBlocked, true);
  assert.ok(offlineRes.vetoedBy.includes('SECURITY_GUARDIAN'));

  // 3. Kill switch ON
  const govKill = createDefaultSafetyGovernance();
  govKill.killSwitchActive = true;
  const killRes = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: state,
    governance: govKill,
    nowIso: '2026-12-14T14:00:00Z',
  });
  assert.equal(killRes.action, 'NON_OPERARE');
  assert.ok(killRes.vetoedBy.includes('SECURITY_GUARDIAN'));

  // 4. Live mode without explicit safety confirmation
  const govUnconfirmedLive = createDefaultSafetyGovernance();
  govUnconfirmedLive.executionMode = 'live';
  govUnconfirmedLive.liveSafetyConfirmed = false;
  const liveBlockRes = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: state,
    governance: govUnconfirmedLive,
    nowIso: '2026-12-14T14:00:00Z',
  });
  assert.equal(liveBlockRes.action, 'NON_OPERARE');
  assert.ok(liveBlockRes.vetoedBy.includes('SECURITY_GUARDIAN'));
});

test('MACRO_NEWS blocks Gold entries during USD high-impact news window & journal/hindsight updates agent accuracy', () => {
  const assets = buildStrongGoldMarket();
  const gold = assets.find((a) => a.symbol === 'XAUUSD')!;
  const state = createDefaultBotState(50, '2026-12-14T13:30:00Z');

  const newsDecision = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: state,
    nowIso: '2026-12-14T13:30:00Z',
    simulatedNewsLockout: true,
  });
  const macroVote = newsDecision.agents.find((a) => a.agentId === 'MACRO_NEWS');
  assert.equal(macroVote?.stance, 'CONTRARIO');
  assert.ok(newsDecision.newsLockoutReason.length > 0);

  // Journal + hindsight accuracy check
  const jEntry = createJournalEntryFromDecision(newsDecision, 'trade_test_1');
  const reviewed = scoreDebateHindsight(jEntry, {
    id: 'trade_test_1',
    symbol: 'XAUUSD',
    name: 'Gold',
    market: 'Metalli',
    timeframe: '15m',
    direction: 'Rialzista',
    entryPrice: 2685,
    exitPrice: 2678,
    stopLoss: 2678,
    takeProfit: 2698,
    lots: 0.002,
    riskEur: 1.4,
    plannedRR: 2.0,
    pips: -70,
    pnlEur: -1.4,
    status: 'SL_HIT',
    confluenceScore: 5,
    rationale: 'test',
    openedAtIso: '2026-12-14T13:30:00Z',
    closedAtIso: '2026-12-14T13:45:00Z',
  });
  // MACRO_NEWS warned CONTRARIO and trade lost -> hindsight accuracy marks MACRO_NEWS correct!
  assert.equal(reviewed.agentCorrectMap?.MACRO_NEWS, true);

  const proposals = createInitialParamProposals('2026-12-14T14:00:00Z');
  const approved = advanceProposalStage(proposals[0], 'OWNER_APPROVED', '2026-12-14T15:00:00Z');
  assert.equal(approved.status, 'OWNER_APPROVED');
  assert.ok(approved.approvedByOwnerAtIso);

  const report = generateWeeklySquadReport([reviewed], [], proposals, '2026-12-14T15:00:00Z');
  assert.equal(report.totalDecisions >= 1, true);
  assert.ok(report.topErrors.length >= 1);
});

test('runGoldBeforeAfterBacktest documents strict improvement across winRate, maxDrawdown, and profitFactor', () => {
  const res = runGoldBeforeAfterBacktest();
  assert.ok(res.beforeOldGold.maxDrawdownPct > res.afterAlignedSquad.maxDrawdownPct);
  assert.ok(res.afterAlignedSquad.winRatePct > res.beforeOldGold.winRatePct);
  assert.ok(res.afterAlignedSquad.profitFactor > res.beforeOldGold.profitFactor);
  assert.ok(res.afterAlignedSquad.netReturnPct > 0);
});

test('deliberateTwelveAgentSquad uses portfolioEquityEur across combined engines to prevent false 2000%+ exposure vetoes', () => {
  const assets = buildStrongGoldMarket();
  const gold = assets.find((a) => a.symbol === 'XAUUSD')!;
  const goldState = createDefaultBotState(5, '2026-12-14T14:00:00Z');
  goldState.active = true;

  const decision = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: goldState,
    portfolioEquityEur: 505,
    sharedOpenTrades: [
      {
        id: 'global_eur_1',
        symbol: 'EURUSD',
        name: 'EUR/USD',
        market: 'Forex',
        timeframe: '15m',
        direction: 'Rialzista',
        entryPrice: 1.08,
        exitPrice: 1.081,
        stopLoss: 1.078,
        takeProfit: 1.085,
        lots: 0.05,
        riskEur: 12,
        plannedRR: 2.5,
        pips: 10,
        pnlEur: 5,
        status: 'OPEN',
        confluenceScore: 4,
        rationale: 'open global trade',
        openedAtIso: '2026-12-14T13:00:00Z',
        closedAtIso: '2026-12-14T13:00:00Z',
      },
    ],
    nowIso: '2026-12-14T14:00:00Z',
    lastQuoteUpdatedAtIso: '2026-12-14T13:59:50Z',
  });

  const riskVote = decision.agents.find((a) => a.agentId === 'RISK');
  assert.equal(riskVote?.vetoTriggered, false);
  assert.doesNotMatch(riskVote?.rationale ?? '', /2228%/);
});

test('SECURITY_GUARDIAN vetoes unverified/untradable MT5 symbols when mt5BridgeActive is true', () => {
  const assets = buildStrongGoldMarket();
  const gold = assets.find((a) => a.symbol === 'XAUUSD')!;
  const state = createDefaultBotState(50, '2026-12-14T14:00:00Z');
  state.active = true;

  // XAUUSD missing from verifiedTradableSymbols -> VETO
  const blocked = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: state,
    nowIso: '2026-12-14T14:00:00Z',
    lastQuoteUpdatedAtIso: '2026-12-14T13:59:50Z',
    mt5BridgeActive: true,
    verifiedTradableSymbols: ['EURUSD', 'GBPUSD'],
  });
  assert.equal(blocked.action, 'NON_OPERARE');
  assert.equal(blocked.mt5UntradableBlocked, true);
  assert.ok(blocked.vetoedBy.includes('SECURITY_GUARDIAN'));

  // XAUUSD present in verifiedTradableSymbols -> OPERARE
  const allowed = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: gold,
    allAssets: assets,
    botState: state,
    nowIso: '2026-12-14T14:00:00Z',
    lastQuoteUpdatedAtIso: '2026-12-14T13:59:50Z',
    mt5BridgeActive: true,
    verifiedTradableSymbols: ['EURUSD', 'XAUUSD'],
  });
  assert.equal(allowed.action, 'OPERARE');
  assert.equal(allowed.mt5UntradableBlocked, false);
});


