import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISABLED_ASSET_REASONS,
  PriceFeedSanityTracker,
  checkSymbolReopenCooldown,
  clearLiveFxRateCache,
  getMarketHoursStatus,
  isAssetExplicitlyDisabled,
  updateLiveFxRateCache,
  validateAssetLiveFeedForExecution,
  validatePriceTick,
} from './marketGuard';
import {
  getLiveQuoteToEurRateStrict,
  getPipSize,
  getQuoteCurrency,
  getQuoteToEurRate,
} from './calculations';
import {
  createDefaultBotState,
  selectAutonomousBotSignals,
  stepAutonomousBotCycle,
} from './ownerBotEngine';
import {
  createDefaultGoldBotState,
  stepGoldCommitteeBotCycle,
} from './goldCommitteeBot';
import {
  deliberateTwelveAgentSquad,
  getTradingSessionContext,
} from './multiBotSquadEngine';
import { MARKET_ASSETS } from '../data/marketData';
import {
  DISABLED_TRADINGVIEW_SYMBOLS,
  TRADINGVIEW_LIVE_CFD_CHART_MAP,
  TRADINGVIEW_SYMBOL_MAP,
  getExpectedFeedQuoteCurrency,
  isCompatibleQuoteCurrency,
} from '../../server/tradingViewFeed';
import type { MarketAsset } from '../types/trading';

function makeStrongAsset(
  symbol: string,
  overrides: Partial<MarketAsset> = {}
): MarketAsset {
  const base = MARKET_ASSETS.find((a) => a.symbol === symbol)!;
  return {
    ...base,
    bias: 'Rialzista',
    rsi14: 64,
    trendStrength: 84,
    volumeRatio: 1.55,
    dynamicEma20: Number((base.price * 0.996).toFixed(base.decimals)),
    dynamicEma50: Number((base.price * 0.99).toFixed(base.decimals)),
    invalidationLevel: Number((base.price * 0.994).toFixed(base.decimals)),
    targetZone: Number((base.price * 1.015).toFixed(base.decimals)),
    theoreticalRR: 2.5,
    isLiveFeedValid: true,
    feedStatus: 'OK',
    conditions: base.conditions.map((c) => ({ ...c, met: true })),
    ...overrides,
  };
}

test('Requirement 1: MKRUSD is explicitly disabled (SKYUSD bug removed), SOYBEAN -> USD, NK225 -> JPY, currency mismatch rejected', () => {
  assert.equal(TRADINGVIEW_SYMBOL_MAP.MKRUSD, undefined);
  assert.ok(DISABLED_TRADINGVIEW_SYMBOLS.MKRUSD);
  assert.ok(DISABLED_ASSET_REASONS.MKRUSD);
  assert.ok(isAssetExplicitlyDisabled('MKRUSD'));

  const mkr = MARKET_ASSETS.find((a) => a.symbol === 'MKRUSD')!;
  assert.equal(mkr.feedStatus, 'DISABLED');
  assert.equal(mkr.isLiveFeedValid, false);
  assert.notEqual(mkr.tvSymbol, 'COINBASE:SKYUSD');

  // SOYBEAN uses pure USD live CFD instead of CBOT USX cents
  assert.equal(TRADINGVIEW_SYMBOL_MAP.SOYBEAN, 'OANDA:SOYBNUSD');
  assert.equal(getExpectedFeedQuoteCurrency('SOYBEAN'), 'USD');
  assert.equal(getQuoteCurrency('SOYBEAN'), 'USD');

  // COFFEE explicitly declares USX (US Cents) so EUR P&L scales by 0.01/EURUSD
  assert.equal(getQuoteCurrency('COFFEE'), 'USX');
  assert.equal(getExpectedFeedQuoteCurrency('COFFEE'), 'USX');

  // NK225 chart ticker aligned to JPY (OANDA:JP225YJPY), not USD
  assert.equal(TRADINGVIEW_LIVE_CFD_CHART_MAP.NK225, 'OANDA:JP225YJPY');
  assert.equal(getQuoteCurrency('NK225'), 'JPY');

  // Currency mismatch check blocks BTC-quoted feeds for *USD symbols
  assert.equal(isCompatibleQuoteCurrency('USD', 'USD'), true);
  assert.equal(isCompatibleQuoteCurrency('USD', 'USDT'), true);
  assert.equal(isCompatibleQuoteCurrency('USD', 'BTC'), false);
  assert.equal(isCompatibleQuoteCurrency('USD', 'USX'), false);
  assert.equal(isCompatibleQuoteCurrency('JPY', 'USD'), false);

  // Bot never opens a trade on MKRUSD even if strong bullish indicators are injected
  const state = createDefaultBotState(200, '2026-12-21T10:00:00Z');
  const fakeMkr = makeStrongAsset('MKRUSD', {
    price: 0.0443,
    isLiveFeedValid: true,
    feedStatus: 'OK',
  });
  const signals = selectAutonomousBotSignals(
    [fakeMkr],
    state,
    'it',
    undefined,
    '2026-12-21T10:01:00Z'
  );
  assert.equal(signals.length, 0);
});

test('Requirement 2: Decimals, pipSize across Crypto/Forex/JPY/Commodities, and live EUR FX cache (no silent hardcoded rates in strict mode)', () => {
  // 5-decimal low-price crypto uses 0.00001 pipSize
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'DOGEUSD')!), 0.00001);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'LRCUSD')!), 0.00001);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'BTCUSD')!), 1);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'ETHUSD')!), 0.1);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'EURUSD')!), 0.0001);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'USDJPY')!), 0.01);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'COCOA')!), 1);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'SOYBEAN')!), 0.001);

  // Strict live EUR conversion: fails when no live FX quotes exist, succeeds when live cache populated, expires after 60s
  clearLiveFxRateCache();
  const baseNow = Date.UTC(2026, 11, 21, 10, 0, 0);
  const missingRes = getLiveQuoteToEurRateStrict('XAUUSD', [], baseNow);
  assert.equal(missingRes.ok, false);
  assert.equal(missingRes.rate, null);
  assert.throws(() => getQuoteToEurRate('XAUUSD', [], { strict: true, nowMs: baseNow }));

  // Populate live FX cache with live EURUSD = 1.1000 & USDJPY = 150.00
  updateLiveFxRateCache(
    {
      EURUSD: { price: 1.1, fetchedAtIso: new Date(baseNow).toISOString() },
      USDJPY: { price: 150.0, fetchedAtIso: new Date(baseNow).toISOString() },
    },
    baseNow
  );

  const liveUsdToEur = getLiveQuoteToEurRateStrict('XAUUSD', [], baseNow + 10_000);
  assert.equal(liveUsdToEur.ok, true);
  assert.ok(Math.abs((liveUsdToEur.rate ?? 0) - 1 / 1.1) < 1e-6);

  // Triangulated JPY -> EUR via live EURUSD * USDJPY = 165
  const liveJpyToEur = getLiveQuoteToEurRateStrict('USDJPY', [], baseNow + 10_000);
  assert.equal(liveJpyToEur.ok, true);
  assert.ok(Math.abs((liveJpyToEur.rate ?? 0) - 1 / 165) < 1e-6);

  // COFFEE USX cents -> EUR = 0.01 / 1.10
  const coffeeUsxToEur = getLiveQuoteToEurRateStrict('COFFEE', [], baseNow + 10_000);
  assert.equal(coffeeUsxToEur.ok, true);
  assert.ok(Math.abs((coffeeUsxToEur.rate ?? 0) - 0.01 / 1.1) < 1e-7);

  // Expired after 61s -> strict resolver rejects stale cache!
  const expiredRes = getLiveQuoteToEurRateStrict('XAUUSD', [], baseNow + 61_000);
  assert.equal(expiredRes.ok, false);
});

test('Requirement 3: Global Market Hours Guard blocks Forex/Metals/Indices on Sunday Dec 20 12:05 UTC while allowing Crypto 24/7', () => {
  const sundayNoonUtc = '2026-12-20T12:05:00.000Z'; // Sunday 12:05 UTC (exact incident timestamp!)
  const fridayLateUtc = '2026-12-18T22:05:00.000Z'; // Friday 22:05 UTC (after weekly close)
  const sundayOpenUtc = '2026-12-20T22:05:00.000Z'; // Sunday 22:05 UTC (Forex weekly open)
  const mondayLondonUtc = '2026-12-21T10:00:00.000Z'; // Monday 10:00 UTC

  // Sunday 12:05 UTC: Forex, Metals, Indices, Commodities ALL CLOSED; Crypto OPEN
  assert.equal(getMarketHoursStatus('EURUSD', sundayNoonUtc, 'Forex').open, false);
  assert.equal(getMarketHoursStatus('XAUUSD', sundayNoonUtc, 'Metalli').open, false);
  assert.equal(getMarketHoursStatus('NASDAQ', sundayNoonUtc, 'Azioni').open, false);
  assert.equal(getMarketHoursStatus('USOIL', sundayNoonUtc, 'Materie Prime').open, false);
  assert.equal(getMarketHoursStatus('BTCUSD', sundayNoonUtc, 'Crypto').open, true);

  // Friday 22:05 UTC: Forex CLOSED, Crypto OPEN
  assert.equal(getMarketHoursStatus('EURUSD', fridayLateUtc, 'Forex').open, false);
  assert.equal(getMarketHoursStatus('BTCUSD', fridayLateUtc, 'Crypto').open, true);

  // Sunday 22:05 UTC: Forex & Gold REOPENED, EU Index DAX40 still closed until Mon 07:00 UTC
  assert.equal(getMarketHoursStatus('EURUSD', sundayOpenUtc, 'Forex').open, true);
  assert.equal(getMarketHoursStatus('XAUUSD', sundayOpenUtc, 'Metalli').open, true);
  assert.equal(getMarketHoursStatus('DAX40', sundayOpenUtc, 'Azioni').open, false);

  // Monday 10:00 UTC: All markets OPEN
  assert.equal(getMarketHoursStatus('EURUSD', mondayLondonUtc, 'Forex').open, true);
  assert.equal(getMarketHoursStatus('DAX40', mondayLondonUtc, 'Azioni').open, true);
  assert.equal(getMarketHoursStatus('COFFEE', mondayLondonUtc, 'Materie Prime').open, true);

  // Weekend session context does NOT claim Overlap Londra + NY on Sunday!
  const sunSession = getTradingSessionContext(sundayNoonUtc);
  assert.equal(sunSession.isPrimeLiquidity, false);
  assert.ok(sunSession.label.toLowerCase().includes('weekend'));

  // Bot cycle on Sunday 12:05 UTC opens BTCUSD (Crypto) and BLOCKS EURUSD & XAUUSD!
  const eurStrong = makeStrongAsset('EURUSD', { quoteUpdatedAtIso: sundayNoonUtc });
  const xauStrong = makeStrongAsset('XAUUSD', { quoteUpdatedAtIso: sundayNoonUtc });
  const btcStrong = makeStrongAsset('BTCUSD', { quoteUpdatedAtIso: sundayNoonUtc });
  updateLiveFxRateCache({ EURUSD: { price: 1.07, fetchedAtIso: sundayNoonUtc } }, Date.parse(sundayNoonUtc));

  const state = createDefaultBotState(200, sundayNoonUtc);
  const sundayStep = stepAutonomousBotCycle(
    state,
    [eurStrong, xauStrong, btcStrong],
    sundayNoonUtc,
    'it'
  );
  const openedSymbols = sundayStep.nextState.trades.map((t) => t.symbol);
  assert.equal(openedSymbols.includes('EURUSD'), false);
  assert.equal(openedSymbols.includes('XAUUSD'), false);
  assert.equal(openedSymbols.includes('BTCUSD'), true);

  // Gold specialist & 12-agent squad also veto on Sunday 12:05 UTC
  const goldState = createDefaultGoldBotState(200, sundayNoonUtc);
  const goldStep = stepGoldCommitteeBotCycle(goldState, [xauStrong, eurStrong], sundayNoonUtc, 'it');
  assert.equal(goldStep.nextState.trades.length, 0);
  const squad = deliberateTwelveAgentSquad({
    scope: 'gold',
    asset: xauStrong,
    allAssets: [xauStrong, eurStrong],
    botState: goldState,
    nowIso: sundayNoonUtc,
  });
  assert.equal(squad.action, 'NON_OPERARE');
  assert.ok(squad.vetoedBy.includes('SECURITY_GUARDIAN'));
});

test('Requirement 4: Post-close symbol cooldown prevents same-millisecond / same-cycle re-open after TP, SL, or Manual close', () => {
  const tOpen = '2026-12-21T10:00:00.000Z';
  const tClose = '2026-12-21T10:02:00.000Z';
  const tTooSoon = '2026-12-21T10:02:25.000Z'; // +25s (< 60s default cooldown)
  const tAllowed = '2026-12-21T10:03:05.000Z'; // +65s (> 60s cooldown)

  const eurAsset = makeStrongAsset('EURUSD', { price: 1.085, quoteUpdatedAtIso: tOpen });
  let state = createDefaultBotState(200, tOpen);

  // Step 1: Open EURUSD
  const step1 = stepAutonomousBotCycle(state, [eurAsset], tOpen, 'it');
  assert.equal(step1.nextState.trades.length, 1);
  const openedTrade = step1.nextState.trades[0];
  assert.equal(openedTrade.status, 'OPEN');

  // Step 2: Price jumps to TP -> closes in this cycle. MUST NOT re-open EURUSD in the same millisecond/cycle!
  const tpAsset = makeStrongAsset('EURUSD', {
    price: openedTrade.takeProfit + 0.0005,
    quoteUpdatedAtIso: tClose,
  });
  const step2 = stepAutonomousBotCycle(step1.nextState, [tpAsset], tClose, 'it');
  assert.equal(step2.nextState.trades.length, 1, 'Must NOT open a new trade on EURUSD in the same cycle it closed');
  assert.equal(step2.nextState.trades[0].status, 'TP_HIT');
  assert.equal(step2.nextState.trades[0].closedAtIso, tClose);

  // Step 3: 25s later (still inside 60s cooldown) -> STILL BLOCKED
  const step3 = stepAutonomousBotCycle(
    step2.nextState,
    [makeStrongAsset('EURUSD', { price: openedTrade.takeProfit + 0.0006, quoteUpdatedAtIso: tTooSoon })],
    tTooSoon,
    'it'
  );
  assert.equal(step3.nextState.trades.length, 1, 'Must stay blocked inside 60s post-close cooldown');

  // Step 4: 65s after close -> cooldown expired, allowed to open fresh trade!
  const step4 = stepAutonomousBotCycle(
    step3.nextState,
    [makeStrongAsset('EURUSD', { price: openedTrade.takeProfit + 0.0007, quoteUpdatedAtIso: tAllowed })],
    tAllowed,
    'it'
  );
  assert.equal(step4.nextState.trades.length, 2, 'Should allow opening after 60s cooldown expires');
  assert.equal(step4.nextState.trades[0].status, 'OPEN');

  // Direct cooldown helper checks minimum 30s floor even if caller passes 0
  const floorCheck = checkSymbolReopenCooldown({
    symbol: 'EURUSD',
    trades: [{ symbol: 'EURUSD', status: 'CLOSED_MANUAL', openedAtIso: tOpen, closedAtIso: tClose }],
    nowIso: '2026-12-21T10:02:10.000Z',
    cooldownSec: 0,
  });
  assert.equal(floorCheck.blocked, true);
  assert.ok(floorCheck.remainingSec >= 20);
});

test('Requirement 5: Automatic Price Feed Sanity Middleware blocks <=0/NaN, stale >60s, >5% Crypto jump, >1% Forex jump, and guards SL/TP', () => {
  const nowMs = Date.UTC(2026, 11, 21, 10, 5, 0);

  // 1. <= 0, NaN, null rejected
  assert.equal(validatePriceTick({ symbol: 'EURUSD', category: 'Forex', price: 0, timestampMs: nowMs, nowMs }).valid, false);
  assert.equal(validatePriceTick({ symbol: 'EURUSD', category: 'Forex', price: -1.05, timestampMs: nowMs, nowMs }).valid, false);
  assert.equal(validatePriceTick({ symbol: 'EURUSD', category: 'Forex', price: Number.NaN, timestampMs: nowMs, nowMs }).valid, false);
  assert.equal(validatePriceTick({ symbol: 'EURUSD', category: 'Forex', price: null, timestampMs: nowMs, nowMs }).valid, false);

  // 2. Stale data > 60s rejected
  const staleRes = validatePriceTick({
    symbol: 'EURUSD',
    category: 'Forex',
    price: 1.075,
    timestampMs: nowMs - 65_000,
    nowMs,
  });
  assert.equal(staleRes.valid, false);
  assert.equal(staleRes.status, 'STALE');

  // 3. Stateful tracker rejects >1% jump in Forex within seconds, allows <=1%
  const tracker = new PriceFeedSanityTracker();
  assert.equal(
    tracker.validateAndRecord({ symbol: 'EURUSD', category: 'Forex', price: 1.07, timestampMs: nowMs, nowMs }).valid,
    true
  );
  const fxSpike = tracker.validateAndRecord({
    symbol: 'EURUSD',
    category: 'Forex',
    price: 1.09, // +1.87% jump in 5s (> 1% Forex threshold)
    timestampMs: nowMs + 5_000,
    nowMs: nowMs + 5_000,
  });
  assert.equal(fxSpike.valid, false);
  assert.equal(fxSpike.status, 'ANOMALY');

  // 4. Stateful tracker rejects >5% jump in Crypto within seconds, allows 3%
  assert.equal(
    tracker.validateAndRecord({ symbol: 'BTCUSD', category: 'Crypto', price: 45000, timestampMs: nowMs, nowMs }).valid,
    true
  );
  assert.equal(
    tracker.validateAndRecord({
      symbol: 'BTCUSD',
      category: 'Crypto',
      price: 46000, // +2.22% (<= 5% allowed)
      timestampMs: nowMs + 5_000,
      nowMs: nowMs + 5_000,
    }).valid,
    true
  );
  const cryptoSpike = tracker.validateAndRecord({
    symbol: 'BTCUSD',
    category: 'Crypto',
    price: 49500, // +7.6% in 5s (> 5% Crypto threshold)
    timestampMs: nowMs + 10_000,
    nowMs: nowMs + 10_000,
  });
  assert.equal(cryptoSpike.valid, false);
  assert.equal(cryptoSpike.status, 'ANOMALY');

  // 5. Corrupted / stale tick does NOT trigger false SL/TP close on an open trade!
  const tOpen = '2026-12-21T10:00:00.000Z';
  const tLater = '2026-12-21T10:03:00.000Z';
  const validEur = makeStrongAsset('EURUSD', { price: 1.08, quoteUpdatedAtIso: tOpen });
  const openRes = stepAutonomousBotCycle(createDefaultBotState(200, tOpen), [validEur], tOpen, 'it');
  assert.equal(openRes.nextState.trades.length, 1);

  // Feed a corrupted price = 0.0001 flagged ANOMALY or stale (>60s old)
  const corruptedEur = makeStrongAsset('EURUSD', {
    price: 0,
    quoteUpdatedAtIso: tLater,
    feedStatus: 'ANOMALY',
  });
  const staleEur = makeStrongAsset('EURUSD', {
    price: 0.9, // far below SL, but timestamp is 2 minutes stale!
    quoteUpdatedAtIso: '2026-12-21T10:00:30.000Z',
  });
  assert.equal(validateAssetLiveFeedForExecution(staleEur, tLater).valid, false);

  const afterCorrupted = stepAutonomousBotCycle(openRes.nextState, [corruptedEur], tLater, 'it');
  assert.equal(afterCorrupted.nextState.trades[0].status, 'OPEN', 'Corrupted tick must NOT trigger SL');

  const afterStale = stepAutonomousBotCycle(openRes.nextState, [staleEur], tLater, 'it');
  assert.equal(afterStale.nextState.trades[0].status, 'OPEN', 'Stale tick (>60s) must NOT trigger SL');
});
