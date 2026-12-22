import assert from 'node:assert/strict';
import test from 'node:test';
import type { Mt5BridgeStatus, Mt5SiteSymbolMapping } from '../types/trading';
import {
  buildPuPrimeJournalCsv,
  buildPuPrimeProofCsv,
  buildPuPrimeProofTable,
  closePuPrimeDemoPosition,
  createDefaultPuPrimeManualConfig,
  createDefaultPuPrimePaperState,
  evaluatePuPrimeOrder,
  floorLotsToBrokerStep,
  isLotAlignedToStep,
  markToMarketPuPrimePositions,
  openPuPrimeDemoPosition,
  resolvePuPrimeSymbolSpec,
  scanPuPrimeAutoSignals,
} from './puPrimeEngine';

function makeLiveMapping(overrides: Partial<Mt5SiteSymbolMapping> = {}): Mt5SiteSymbolMapping {
  return {
    appSymbol: 'XAUUSD',
    brokerSymbol: 'XAUUSD',
    status: 'VERIFIED_TRADABLE',
    statusLabel: 'Verificato Tradabile',
    quoteStatus: 'LIVE',
    tickAgeMs: 1200,
    presentOnBroker: true,
    inMarketWatch: true,
    isTradable: true,
    marketOpen: true,
    tradeMode: 'FULL',
    spread: 25,
    digits: 2,
    point: 0.01,
    contractSize: 100,
    tickSize: 0.01,
    tickValue: 0.9216,
    volumeMin: 0.01,
    volumeMax: 100,
    volumeStep: 0.01,
    stopsLevel: 20,
    marginInitial: 0,
    swapLong: -12.5,
    swapShort: 4.2,
    currencyBase: 'XAU',
    currencyProfit: 'USD',
    bid: 2650.0,
    ask: 2650.25,
    lastTickIso: '2026-12-21T14:00:00.000Z',
    ...overrides,
  };
}

function makeConnectedMt5Status(mappings: Mt5SiteSymbolMapping[]): Mt5BridgeStatus {
  return {
    config: {
      enabled: true,
      mode: 'ea_bridge',
      lotMultiplier: 1,
      minBrokerLots: 0.01,
      symbolSuffix: '',
      symbolAliases: {},
    },
    connected: true,
    tokenConfigured: true,
    tokenSource: 'generated',
    metaapiConfigured: false,
    capitalConfigured: false,
    account: {
      loginMasked: '***1234',
      server: 'PUPrime-Demo',
      company: 'PU Prime LLC',
      currency: 'EUR',
      balance: 300,
      equity: 300,
      margin: 0,
      freeMargin: 300,
      leverage: 500,
      profit: 0,
      tradeAllowed: true,
      isDemoAccount: true,
      openPositions: [],
      lastHeartbeatIso: '2026-12-21T14:00:00.000Z',
    },
    pendingCount: 0,
    recentCommands: [],
    lastError: '',
    symbolsSnapshot: {
      server: 'PUPrime-Demo',
      loginMasked: '***1234',
      timestampIso: '2026-12-21T14:00:00.000Z',
      symbolsCount: mappings.length,
      symbols: [],
      isStale: false,
      ageMs: 1000,
    },
    siteSymbolMappings: mappings,
  };
}

test('floorLotsToBrokerStep & isLotAlignedToStep prevent invalid fractional lots like 22.198', () => {
  assert.equal(floorLotsToBrokerStep(0.039, 0.01), 0.03);
  assert.equal(floorLotsToBrokerStep(22.198, 0.01), 22.19);
  assert.equal(floorLotsToBrokerStep(0.004, 0.01), 0);
  assert.equal(isLotAlignedToStep(0.05, 0.01), true);
  assert.equal(isLotAlignedToStep(22.198, 0.01), false);
  assert.equal(isLotAlignedToStep(22.679, 0.01), false);
});

test('before first real tick, resolvePuPrimeSymbolSpec returns OFFLINE and 0 bid/ask without fabricating prices', () => {
  const cfg = createDefaultPuPrimeManualConfig();
  const spec = resolvePuPrimeSymbolSpec('XAUUSD', cfg, null);
  assert.equal(spec.bid, 0);
  assert.equal(spec.ask, 0);
  assert.equal(spec.quoteStatus, 'OFFLINE');
  assert.match(spec.unavailableReason ?? '', /Caricamento dati reali PU Prime/i);
});

test('missing symbol on connected PU Prime snapshot is flagged unavailable with zero fabricated price', () => {
  const cfg = createDefaultPuPrimeManualConfig();
  const status = makeConnectedMt5Status([
    makeLiveMapping({
      appSymbol: 'SOYBEAN',
      brokerSymbol: '',
      status: 'NOT_FOUND_ON_BROKER',
      presentOnBroker: false,
      marketOpen: false,
      bid: 0,
      ask: 0,
      quoteStatus: 'OFFLINE',
    }),
  ]);
  const spec = resolvePuPrimeSymbolSpec('SOYBEAN', cfg, status, Date.parse('2026-12-21T14:00:05.000Z'));
  assert.equal(spec.availableOnBroker, false);
  assert.equal(spec.bid, 0);
  assert.equal(spec.ask, 0);
});

test('XAUUSD 1:500 EUR 300 deposit computes exact margin, max openable lots, and rejects nonsensical lots (XRP 10000, SOYBEAN 22.198)', () => {
  const nowMs = Date.parse('2026-12-21T14:00:02.000Z');
  const cfg = {
    ...createDefaultPuPrimeManualConfig(),
    startingDeposit: 300,
    leverage: 500,
    accountCurrency: 'EUR' as const,
    sizingMode: 'FIXED_LOTS' as const,
    fixedLots: 0.1,
    slTpMode: 'PIPS' as const,
    slValue: 20,
    tpValue: 40,
  };
  const status = makeConnectedMt5Status([
    makeLiveMapping(),
    makeLiveMapping({
      appSymbol: 'XRPUSD',
      brokerSymbol: 'XRPUSD',
      digits: 4,
      point: 0.0001,
      contractSize: 100,
      tickSize: 0.0001,
      tickValue: 0.0092,
      volumeMin: 0.01,
      volumeMax: 50,
      volumeStep: 0.01,
      bid: 2.2,
      ask: 2.205,
    }),
    makeLiveMapping({
      appSymbol: 'SOYBEAN',
      brokerSymbol: 'SOYBEAN',
      digits: 2,
      point: 0.01,
      contractSize: 100,
      tickSize: 0.01,
      tickValue: 0.9216,
      volumeMin: 0.01,
      volumeMax: 50,
      volumeStep: 0.01,
      bid: 10.5,
      ask: 10.55,
    }),
  ]);

  const xauSpec = resolvePuPrimeSymbolSpec('XAUUSD', cfg, status, nowMs);
  const res = evaluatePuPrimeOrder({
    spec: xauSpec,
    config: cfg,
    direction: 'BUY',
    balance: 300,
    equity: 300,
    usedMargin: 0,
    openPositionsCount: 0,
    fxRates: { EURUSD: 1.085 },
    nowMs,
  });

  // BUY uses ASK (2650.25)
  assert.equal(res.executionPrice, 2650.25);
  assert.equal(res.canOpen, true);
  // 1 lot margin = (100 * 2650.25 / 1.085) / 500 = ~488.53 EUR
  assert.ok(res.marginPerOneLot > 480 && res.marginPerOneLot < 500);
  // 0.01 lot margin ~4.89 EUR
  assert.ok(res.marginPer001Lot > 4.8 && res.marginPer001Lot < 5.0);
  // Max lots on 300 EUR @ 1:500 = floor(300 / 488.53 / 0.01) * 0.01 = 0.61 lots
  assert.equal(res.maxOpenableLots, 0.61);

  // Reject XRP 10000 lots
  const xrpSpec = resolvePuPrimeSymbolSpec('XRPUSD', cfg, status, nowMs);
  const badXrp = evaluatePuPrimeOrder({
    spec: xrpSpec,
    config: { ...cfg, fixedLots: 10000 },
    direction: 'BUY',
    balance: 300,
    equity: 300,
    usedMargin: 0,
    openPositionsCount: 0,
    fxRates: { EURUSD: 1.085 },
    nowMs,
  });
  assert.equal(badXrp.canOpen, false);
  assert.ok(badXrp.blockingReasons.some((r) => r.includes('massimo PU Prime')));

  // Reject SOYBEAN 22.198 lots (off step)
  const soySpec = resolvePuPrimeSymbolSpec('SOYBEAN', cfg, status, nowMs);
  const badSoy = evaluatePuPrimeOrder({
    spec: soySpec,
    config: { ...cfg, fixedLots: 22.198 },
    direction: 'BUY',
    balance: 300,
    equity: 300,
    usedMargin: 0,
    openPositionsCount: 0,
    fxRates: { EURUSD: 1.085 },
    nowMs,
  });
  assert.equal(badSoy.canOpen, false);
  assert.ok(badSoy.blockingReasons.some((r) => r.includes('fuori step PU Prime')));
});

test('BUY opens at ASK and closes at BID; SELL opens at BID and closes at ASK; journal logs all mandatory fields', () => {
  const nowMs = Date.parse('2026-12-21T14:00:02.000Z');
  const cfg = {
    ...createDefaultPuPrimeManualConfig(),
    startingDeposit: 1000,
    leverage: 500,
    accountCurrency: 'EUR' as const,
    sizingMode: 'FIXED_LOTS' as const,
    fixedLots: 0.1,
    slTpMode: 'PIPS' as const,
    slValue: 30,
    tpValue: 60,
    breakEvenEnabled: true,
    breakEvenTrigger: 10,
  };
  const status = makeConnectedMt5Status([makeLiveMapping({ bid: 2650.0, ask: 2650.25 })]);
  const spec = resolvePuPrimeSymbolSpec('XAUUSD', cfg, status, nowMs);
  const validation = evaluatePuPrimeOrder({
    spec,
    config: cfg,
    direction: 'BUY',
    balance: 1000,
    equity: 1000,
    usedMargin: 0,
    openPositionsCount: 0,
    fxRates: { EURUSD: 1.085 },
    nowMs,
  });

  let paper = createDefaultPuPrimePaperState(1000);
  const opened = openPuPrimeDemoPosition(paper, validation, spec, cfg, '2026-12-21T14:00:01.000Z', '2026-12-21T14:00:02.000Z');
  assert.ok(opened.position);
  assert.equal(opened.position.entryPrice, 2650.25); // ASK
  assert.equal(opened.position.bidIn, 2650.0);
  assert.equal(opened.position.askIn, 2650.25);

  // Move price up +2.00 ($20 on 0.10 lot, ~18.43 EUR) -> triggers Break-Even
  const movedStatus = makeConnectedMt5Status([makeLiveMapping({ bid: 2652.25, ask: 2652.5 })]);
  const movedSpec = resolvePuPrimeSymbolSpec('XAUUSD', cfg, movedStatus, nowMs + 5000);
  paper = markToMarketPuPrimePositions(opened.state, { XAUUSD: movedSpec }, cfg, '2026-12-21T14:00:07.000Z');
  assert.equal(paper.openPositions[0]?.breakEvenApplied, true);
  assert.equal(paper.openPositions[0]?.stopLoss, 2650.25);

  // Close BUY manually -> must close at BID (2652.25)
  const closed = closePuPrimeDemoPosition(
    paper,
    opened.position.id,
    2652.25,
    2652.5,
    25,
    'CLOSED_MANUAL',
    '2026-12-21T14:00:10.000Z'
  );
  assert.ok(closed.closedTrade);
  assert.equal(closed.closedTrade.exitPrice, 2652.25); // BID
  assert.equal(closed.closedTrade.bidOut, 2652.25);
  assert.equal(closed.closedTrade.askOut, 2652.5);
  assert.equal(closed.closedTrade.requestedLots, 0.1);
  assert.equal(closed.closedTrade.finalLots, 0.1);
  assert.equal(closed.closedTrade.contractSize, 100);
  assert.equal(closed.closedTrade.leverageUsed, 500);
  assert.equal(closed.closedTrade.balanceBefore, 1000);
  assert.ok(closed.closedTrade.pnlAccountCurrency > 18 && closed.closedTrade.pnlAccountCurrency < 19);
  assert.equal(closed.closedTrade.balanceAfter, Number((1000 + closed.closedTrade.pnlAccountCurrency).toFixed(2)));
});

test('buildPuPrimeProofTable produces exact metrics for all 6 required symbols at 1:500', () => {
  const cfg = {
    ...createDefaultPuPrimeManualConfig(),
    startingDeposit: 300,
    leverage: 500,
    accountCurrency: 'EUR' as const,
  };
  const rows = buildPuPrimeProofTable({
    config: cfg,
    mt5Status: null,
    balance: 300,
    referencePrices: {
      XAUUSD: 2650,
      EURUSD: 1.085,
      BTCUSD: 95000,
      USOIL: 70,
      XRPUSD: 2.2,
      SOYBEAN: 10.5,
    },
    fxRates: { EURUSD: 1.085 },
  });

  assert.equal(rows.length, 6);
  const bySym = Object.fromEntries(rows.map((r) => [r.appSymbol, r]));

  assert.equal(bySym.XAUUSD.contractSize, 100);
  assert.equal(bySym.EURUSD.contractSize, 100000);
  assert.equal(bySym.EURUSD.marginFor001Lot, 2); // 100,000 EUR / 500 * 0.01 = 2.00 EUR
  assert.equal(bySym.EURUSD.maxOpenableLots, 1.5); // 300 EUR / 200 EUR per lot = 1.50 lots
  assert.equal(bySym.BTCUSD.contractSize, 1);
  assert.equal(bySym.USOIL.contractSize, 1000);
  assert.equal(bySym.XRPUSD.contractSize, 100);
  assert.equal(bySym.SOYBEAN.contractSize, 100);
  assert.ok(bySym.XRPUSD.maxOpenableLots <= bySym.XRPUSD.volumeMax);
  assert.ok(bySym.SOYBEAN.maxOpenableLots <= bySym.SOYBEAN.volumeMax);

  const csv = buildPuPrimeProofCsv(rows, 300, 500);
  assert.ok(csv.startsWith('APM_Symbol,PU_Prime_Symbol,Available'));
  assert.ok(csv.includes('XAUUSD,XAUUSD,YES'));
  assert.ok(csv.includes('USOIL,USOUSD,YES'));
});

test('scanPuPrimeAutoSignals honors PAUSED/STOPPED, OFFLINE, AUTO_DEMO, SEMI_AUTO, maxConcurrentPositions, and allowedDirection', () => {
  const nowIso = '2026-12-21T14:00:05.000Z';
  const nowMs = Date.parse(nowIso);
  const baseCfg = {
    ...createDefaultPuPrimeManualConfig(),
    startingDeposit: 500,
    leverage: 500,
    accountCurrency: 'EUR' as const,
    sizingMode: 'FIXED_LOTS' as const,
    fixedLots: 0.05,
    maxConcurrentPositions: 1,
    maxSpreadPoints: 50,
  };
  const status = makeConnectedMt5Status([
    makeLiveMapping({ appSymbol: 'XAUUSD', brokerSymbol: 'XAUUSD', bid: 2650.0, ask: 2650.25, spread: 25 }),
    makeLiveMapping({
      appSymbol: 'EURUSD',
      brokerSymbol: 'EURUSD',
      digits: 5,
      point: 0.00001,
      contractSize: 100000,
      tickSize: 0.00001,
      tickValue: 0.9216,
      bid: 1.085,
      ask: 1.08512,
      spread: 12,
      currencyBase: 'EUR',
      currencyProfit: 'USD',
    }),
  ]);
  const specsBySymbol = {
    XAUUSD: resolvePuPrimeSymbolSpec('XAUUSD', baseCfg, status, nowMs),
    EURUSD: resolvePuPrimeSymbolSpec('EURUSD', baseCfg, status, nowMs),
    BTCUSD: resolvePuPrimeSymbolSpec('BTCUSD', baseCfg, null, nowMs), // OFFLINE
  };
  const assets = [
    { symbol: 'XAUUSD', bias: 'Rialzista' as const, trendStrength: 80, quoteUpdatedAtIso: nowIso },
    { symbol: 'EURUSD', bias: 'Ribassista' as const, trendStrength: 75, quoteUpdatedAtIso: nowIso },
    { symbol: 'BTCUSD', bias: 'Rialzista' as const, trendStrength: 85, quoteUpdatedAtIso: nowIso },
  ];
  const paper0 = createDefaultPuPrimePaperState(500);

  // 1. PAUSED engine never opens trades
  const pausedRes = scanPuPrimeAutoSignals({
    assets,
    specsBySymbol,
    config: { ...baseCfg, executionMode: 'AUTO_DEMO', engineStatus: 'PAUSED' },
    paperState: paper0,
    accountMetrics: { balance: 500, equity: 500, usedMargin: 0 },
    fxRates: { EURUSD: 1.085 },
    nowMs,
    nowIso,
  });
  assert.equal(pausedRes.openedPositions.length, 0);

  // 2. AUTO_DEMO + RUNNING opens XAUUSD at exact ASK (2650.25) and stops at maxConcurrentPositions=1
  const autoRes = scanPuPrimeAutoSignals({
    assets,
    specsBySymbol,
    config: { ...baseCfg, executionMode: 'AUTO_DEMO', engineStatus: 'RUNNING' },
    paperState: paper0,
    accountMetrics: { balance: 500, equity: 500, usedMargin: 0 },
    fxRates: { EURUSD: 1.085 },
    nowMs,
    nowIso,
  });
  assert.equal(autoRes.openedPositions.length, 1);
  assert.equal(autoRes.openedPositions[0].appSymbol, 'XAUUSD');
  assert.equal(autoRes.openedPositions[0].direction, 'BUY');
  assert.equal(autoRes.openedPositions[0].entryPrice, 2650.25);
  assert.equal(autoRes.openedPositions[0].finalLots, 0.05);

  // 3. SELL_ONLY skips XAUUSD BUY and opens EURUSD SELL at exact BID (1.085)
  const sellOnlyRes = scanPuPrimeAutoSignals({
    assets,
    specsBySymbol,
    config: { ...baseCfg, allowedDirection: 'SELL_ONLY', executionMode: 'AUTO_DEMO', engineStatus: 'RUNNING' },
    paperState: paper0,
    accountMetrics: { balance: 500, equity: 500, usedMargin: 0 },
    fxRates: { EURUSD: 1.085 },
    nowMs,
    nowIso,
  });
  assert.equal(sellOnlyRes.openedPositions.length, 1);
  assert.equal(sellOnlyRes.openedPositions[0].appSymbol, 'EURUSD');
  assert.equal(sellOnlyRes.openedPositions[0].direction, 'SELL');
  assert.equal(sellOnlyRes.openedPositions[0].entryPrice, 1.085);

  // 4. SEMI_AUTO queues pending confirmations without opening positions and skips OFFLINE BTCUSD
  const semiRes = scanPuPrimeAutoSignals({
    assets,
    specsBySymbol,
    config: { ...baseCfg, maxConcurrentPositions: 5, executionMode: 'SEMI_AUTO', engineStatus: 'RUNNING' },
    paperState: paper0,
    accountMetrics: { balance: 500, equity: 500, usedMargin: 0 },
    fxRates: { EURUSD: 1.085 },
    nowMs,
    nowIso,
  });
  assert.equal(semiRes.openedPositions.length, 0);
  assert.equal(semiRes.newPendingConfirmations.length, 2);
  assert.equal(semiRes.nextState.pendingConfirmations.length, 2);
  assert.ok(semiRes.skipped.some((s) => s.appSymbol === 'BTCUSD'));

  // 5. Journal CSV builder produces valid header + closed trade row
  const closed = closePuPrimeDemoPosition(
    autoRes.nextState,
    autoRes.openedPositions[0].id,
    2651.0,
    2651.25,
    25,
    'CLOSED_MANUAL',
    nowIso
  );
  const journalCsv = buildPuPrimeJournalCsv(closed.state.journal);
  assert.ok(journalCsv.startsWith('Trade_ID,APM_Symbol,PU_Prime_Symbol'));
  assert.ok(journalCsv.includes('XAUUSD,XAUUSD,BUY,CLOSED_MANUAL'));
});

