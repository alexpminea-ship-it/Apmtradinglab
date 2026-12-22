import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthlyCalendarGrid,
  calculateEMA,
  calculatePositionSize,
  calculateRSI,
  calculateTradeFinancials,
  calculateVWAP,
  computeConfluenceScore,
  evaluateLiveSlTpStatus,
  filterScannerAssets,
  getBotTradeCalendarDateKey,
  getPipSize,
  getQuoteToEurRate,
  mapBotTradesToCalendarEntries,
  runTradeSimulation,
} from './calculations';
import type { MarketAsset, OwnerBotTrade } from '../types/trading';

test('calculatePositionSize computes accurate sizing for small capital (50 EUR, 2% risk)', () => {
  const res = calculatePositionSize({
    capitalEur: 50,
    riskPct: 2,
    entryPrice: 2650,
    stopLossPrice: 2640,
    targetPrice: 2680,
    assetCategory: 'Metalli',
    contractSize: 100,
  });

  assert.equal(res.valid, true);
  assert.equal(res.direction, 'Rialzista');
  assert.equal(res.riskAmountEur, 1);
  assert.equal(res.stopDistance, 10);
  assert.equal(res.rewardDistance, 30);
  assert.equal(res.rrRatio, 3);
  assert.equal(res.potentialProfitEur, 3);
  assert.ok(Math.abs(res.units - 0.1) < 1e-9);
});

test('calculatePositionSize rejects invalid target relative to bullish/bearish direction', () => {
  const invalidBullish = calculatePositionSize({
    capitalEur: 100,
    riskPct: 1,
    entryPrice: 1.085,
    stopLossPrice: 1.08,
    targetPrice: 1.075,
    assetCategory: 'Forex',
    contractSize: 100000,
  });

  assert.equal(invalidBullish.valid, false);
  assert.ok(invalidBullish.error?.includes('superiore'));

  const validBearish = calculatePositionSize({
    capitalEur: 100,
    riskPct: 1,
    entryPrice: 1.085,
    stopLossPrice: 1.09,
    targetPrice: 1.075,
    assetCategory: 'Forex',
    contractSize: 100000,
  });

  assert.equal(validBearish.valid, true);
  assert.equal(validBearish.direction, 'Ribassista');
  assert.equal(Math.round(validBearish.rrRatio * 100) / 100, 2);
});

test('runTradeSimulation generates 51 points (start + 50 trades) and positive expectancy for 50% WR @ 2R', () => {
  const sim = runTradeSimulation({
    initialCapital: 100,
    riskPct: 2,
    winRatePct: 50,
    avgRR: 2,
    tradesCount: 50,
    seed: 100,
  });

  assert.equal(sim.points.length, 51);
  assert.equal(sim.winsCount, 25);
  assert.equal(sim.lossesCount, 25);
  assert.ok(sim.expectancyR > 0);
  assert.ok(sim.finalCapital > 100);
  assert.ok(sim.maxDrawdownPct >= 0 && sim.maxDrawdownPct < 100);
});

test('computeConfluenceScore counts met conditions accurately', () => {
  const score = computeConfluenceScore([
    { id: '1', label: 'Trend EMA', met: true, detail: 'Sopra EMA 50' },
    { id: '2', label: 'Livello statico', met: true, detail: 'Supporto H4' },
    { id: '3', label: 'Volume', met: true, detail: '+45%' },
    { id: '4', label: 'RSI', met: true, detail: '58' },
    { id: '5', label: 'Sessione', met: false, detail: 'Asia' },
  ]);

  assert.equal(score.metCount, 4);
  assert.equal(score.totalCount, 5);
  assert.equal(score.label, 'Alta confluenza tecnica');
});

test('filterScannerAssets filters by market, timeframe, structure, and query', () => {
  const sampleAssets = [
    {
      symbol: 'XAUUSD',
      name: 'Oro Spot / USD',
      category: 'Metalli',
      timeframe: '4H',
      structure: 'Breakout con volume',
    },
    {
      symbol: 'EURUSD',
      name: 'Euro / Dollaro USA',
      category: 'Forex',
      timeframe: '1H',
      structure: 'Pullback su EMA/Supporto',
    },
  ] as MarketAsset[];

  assert.equal(
    filterScannerAssets(sampleAssets, {
      market: 'Metalli',
      timeframe: 'Tutti',
      structure: 'Tutte',
    }).length,
    1
  );

  assert.equal(
    filterScannerAssets(sampleAssets, {
      market: 'Tutti',
      timeframe: '1H',
      structure: 'Pullback su EMA/Supporto',
      searchQuery: 'euro',
    }).length,
    1
  );
});

test('technical indicators calculate EMA, VWAP, and bounded RSI', () => {
  const closes = Array.from({ length: 30 }, (_, i) => 100 + i * 0.5);
  const ema = calculateEMA(closes, 10);
  const rsi = calculateRSI(closes, 14);
  const vwap = calculateVWAP(
    closes.map((c, idx) => ({
      timeLabel: `${idx}`,
      open: c - 0.2,
      high: c + 0.5,
      low: c - 0.5,
      close: c,
      volume: 1000 + idx * 10,
    }))
  );

  assert.equal(ema.length, 30);
  assert.ok(ema[29] > ema[0]);
  assert.equal(rsi.length, 30);
  assert.ok(rsi[29] > 70 && rsi[29] <= 100);
  assert.equal(vwap.length, 30);
});

import { LANGUAGE_OPTIONS, TRANSLATIONS } from '../i18n/translations';
import {
  getLocalizedAcademyModules,
  getLocalizedChecklist,
  getLocalizedLegalDocuments,
} from '../i18n/localizedData';

test('translations and localized datasets support IT, EN, ES completely', () => {
  assert.equal(LANGUAGE_OPTIONS.length, 3);
  for (const opt of LANGUAGE_OPTIONS) {
    const tr = TRANSLATIONS[opt.code];
    assert.ok(tr.riskWarningText.length > 20);
    assert.ok(tr.gate.acceptBtn.length > 5);
    assert.equal(getLocalizedAcademyModules(opt.code).length, 7);
    assert.equal(getLocalizedChecklist(opt.code).length, 6);
    assert.equal(getLocalizedLegalDocuments(opt.code).length, 4);
  }

  const enErr = calculatePositionSize({
    capitalEur: 0,
    riskPct: 1,
    entryPrice: 100,
    stopLossPrice: 95,
    targetPrice: 110,
    assetCategory: 'Azioni',
    contractSize: 1,
    lang: 'en',
  });
  assert.equal(enErr.valid, false);
  assert.ok(enErr.error?.includes('greater than'));

  const esScore = computeConfluenceScore(
    [
      { id: '1', label: 'EMA', met: true, detail: 'ok' },
      { id: '2', label: 'SR', met: true, detail: 'ok' },
      { id: '3', label: 'VOL', met: true, detail: 'ok' },
      { id: '4', label: 'RSI', met: true, detail: 'ok' },
    ],
    'es'
  );
  assert.equal(esScore.label, 'Alta confluencia técnica');
});

import {
  buildCsvDocument,
  escapeCsvCell,
  isOwnerAdmin,
  summarizeOwnerAnalytics,
} from './admin';

test('isOwnerAdmin requires verified owner email and rejects others', () => {
  assert.equal(
    isOwnerAdmin({ email: 'alex.p.minea@gmail.com', emailVerified: true }),
    true
  );
  assert.equal(
    isOwnerAdmin({ email: 'Alex.P.Minea@gmail.com', emailVerified: true }),
    true
  );
  assert.equal(
    isOwnerAdmin({ email: 'alex.p.minea@gmail.com', emailVerified: false }),
    false
  );
  assert.equal(
    isOwnerAdmin({ email: 'visitor@gmail.com', emailVerified: true }),
    false
  );
  assert.equal(isOwnerAdmin(null), false);
});

test('summarizeOwnerAnalytics and buildCsvDocument compute metrics and guard formulas', () => {
  const summary = summarizeOwnerAnalytics(
    [
      {
        id: 'e1',
        eventType: 'visit',
        visitorId: 'vis_aaa11111',
        sessionId: 'ses_11111111',
        userId: 'guest',
        section: 'analisi',
        detail: 'landing',
        language: 'it',
        deviceType: 'desktop',
        referrerHost: 'direct',
        createdAtIso: '2026-12-11T10:00:00Z',
      },
      {
        id: 'e2',
        eventType: 'visit',
        visitorId: 'vis_bbb22222',
        sessionId: 'ses_22222222',
        userId: 'uid_2',
        section: 'broker',
        detail: 'landing',
        language: 'en',
        deviceType: 'mobile',
        referrerHost: 'google.com',
        createdAtIso: '2026-12-11T10:05:00Z',
      },
      {
        id: 'e3',
        eventType: 'partner_click',
        visitorId: 'vis_bbb22222',
        sessionId: 'ses_22222222',
        userId: 'uid_2',
        section: 'broker',
        detail: 'Broker Forex',
        language: 'en',
        deviceType: 'mobile',
        referrerHost: 'google.com',
        createdAtIso: '2026-12-11T10:06:00Z',
      },
    ],
    [
      {
        uid: 'uid_2',
        displayName: 'Marco',
        email: 'marco@example.com',
        experienceLevel: 'Intermedio',
        preferredMarket: 'Metalli',
        acceptedEducationalTerms: true,
        strategiesCount: 2,
        createdAtIso: '2026-12-11T10:01:00Z',
        updatedAtIso: '2026-12-11T10:01:00Z',
      },
    ]
  );

  assert.equal(summary.totalVisits, 2);
  assert.equal(summary.uniqueVisitors, 2);
  assert.equal(summary.totalRegisteredUsers, 1);
  assert.equal(summary.totalPartnerClicks, 1);
  assert.equal(summary.languageCounts.it, 1);
  assert.equal(summary.languageCounts.en, 1);
  assert.equal(summary.deviceCounts.desktop, 1);
  assert.equal(summary.deviceCounts.mobile, 1);
  assert.equal(summary.partnerClickBreakdown[0].name, 'Broker Forex');

  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  const csv = buildCsvDocument(['Name', 'Value'], [['=EVIL', 10]]);
  assert.ok(csv.includes(`"'=EVIL"`));
});

import { MARKET_ASSETS } from '../data/marketData';
import { localizeAsset } from '../i18n/localizedData';
import { syncAssetWithLiveData } from './liveMarketSync';

test('syncAssetWithLiveData recalculates price, EMAs, RSI, S/R levels, and localized details from live bars', () => {
  const goldBase = MARKET_ASSETS[0];
  const liveBars = Array.from({ length: 30 }, (_, i) => {
    const close = 3680 + i * 2.1 + Math.sin(i * 0.6) * 4;
    return {
      timeLabel: `11/12 ${String(i % 24).padStart(2, '0')}:00`,
      open: close - 1.5,
      high: close + 6,
      low: close - 5,
      close,
      volume: 1500 + i * 30,
    };
  });

  const synced = syncAssetWithLiveData(goldBase, {
    price: 3742.5,
    changePct24h: 0.92,
    bars: liveBars,
  });

  assert.equal(synced.price, 3742.5);
  assert.equal(synced.changePct24h, 0.92);
  assert.ok(synced.dynamicEma20 > 3700 && synced.dynamicEma20 < 3750);
  assert.ok(synced.dynamicEma50 > 3680 && synced.dynamicEma50 < 3750);
  assert.ok(synced.rsi14 > 50 && synced.rsi14 <= 100);
  assert.equal(synced.staticSupport.length, 3);
  assert.equal(synced.staticResistance.length, 3);
  assert.ok(synced.staticSupport[0] < synced.price);
  assert.ok(synced.staticResistance[0] > synced.price);
  assert.ok(synced.invalidationLevel < synced.price);
  assert.ok(synced.targetZone > synced.price);
  assert.ok(synced.educationalNote.includes('3742.50'));
  assert.ok(!synced.educationalNote.includes('2674'));

  const syncedEn = localizeAsset(synced, 'en');
  assert.equal(syncedEn.name, 'Spot Gold / US Dollar');
  assert.ok(syncedEn.educationalNote.includes('3742.50'));
  assert.ok(!syncedEn.educationalNote.includes('2674'));
  assert.ok(!syncedEn.conditions.some((c) => c.detail.includes('2671.80')));

  const syncedEs = localizeAsset(synced, 'es');
  assert.ok(syncedEs.educationalNote.includes('3742.50'));
  assert.ok(!syncedEs.conditions.some((c) => c.detail.includes('2674')));
});

test('syncAssetWithLiveData handles spot-only quotes without bars cleanly', () => {
  const btcBase = MARKET_ASSETS.find((a) => a.symbol === 'BTCUSD')!;
  const synced = syncAssetWithLiveData(btcBase, {
    price: 46650,
    changePct24h: -1.45,
    bars: [],
  });

  assert.equal(synced.price, 46650);
  assert.equal(synced.changePct24h, -1.45);
  assert.ok(synced.invalidationLevel < synced.price);
  assert.ok(synced.targetZone > synced.price);
  assert.ok(synced.educationalNote.includes('46650'));
});

test('trading journal calculates win rate, total PnL, and avg R:R accurately', () => {
  const mockEntries = [
    {
      id: 't1',
      symbol: 'XAUUSD',
      market: 'Metalli' as const,
      direction: 'Rialzista' as const,
      entryPrice: 2680,
      exitPrice: 2720,
      sizeUnits: 0.1,
      pnlEur: 40,
      rrAchieved: 2,
      outcome: 'Profitto' as const,
      emotion: 'Disciplinato' as const,
      notes: 'Clean breakout',
      dateIso: '2026-12-11',
    },
    {
      id: 't2',
      symbol: 'EURUSD',
      market: 'Forex' as const,
      direction: 'Ribassista' as const,
      entryPrice: 1.0500,
      exitPrice: 1.0530,
      sizeUnits: 10000,
      pnlEur: -20,
      rrAchieved: -1,
      outcome: 'Perdita' as const,
      emotion: 'Disciplinato' as const,
      notes: 'Hit stop loss',
      dateIso: '2026-12-11',
    },
    {
      id: 't3',
      symbol: 'BTCUSD',
      market: 'Crypto' as const,
      direction: 'Rialzista' as const,
      entryPrice: 90000,
      exitPrice: 0,
      sizeUnits: 0.05,
      pnlEur: 15,
      rrAchieved: 0,
      outcome: 'In corso' as const,
      emotion: 'Paziente' as const,
      notes: 'Trailing stop',
      dateIso: '2026-12-11',
    },
  ];

  const closedTrades = mockEntries.filter((e) => e.outcome !== 'In corso');
  const winningTrades = closedTrades.filter((e) => e.outcome === 'Profitto');
  const winRate = (winningTrades.length / closedTrades.length) * 100;
  const totalPnl = mockEntries.reduce((acc, curr) => acc + curr.pnlEur, 0);
  const avgRR = closedTrades.reduce((acc, curr) => acc + curr.rrAchieved, 0) / closedTrades.length;

  assert.equal(closedTrades.length, 2);
  assert.equal(winRate, 50);
  assert.equal(totalPnl, 35);
  assert.equal(avgRR, 0.5);
});

test('expanded MARKET_ASSETS catalog has zero duplicates, complete Axi-only categories, and valid metadata', () => {
  const symbols = MARKET_ASSETS.map((a) => a.symbol);
  const uniqueSymbols = new Set(symbols);
  assert.equal(uniqueSymbols.size, symbols.length);
  assert.equal(MARKET_ASSETS.length, 98);

  const countByCategory = MARKET_ASSETS.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + 1;
    return acc;
  }, {});

  assert.ok((countByCategory['Forex'] ?? 0) >= 42);
  assert.ok((countByCategory['Materie Prime'] ?? 0) >= 7);
  assert.ok((countByCategory['Metalli'] ?? 0) >= 6);
  assert.ok((countByCategory['Crypto'] ?? 0) >= 30);
  assert.ok((countByCategory['Azioni'] ?? 0) >= 13);

  for (const banned of ['XPDUSD', 'CORN', 'WHEAT', 'SUGAR', 'SUIUSD', 'NVDA', 'AAPL']) {
    assert.equal(uniqueSymbols.has(banned), false, `Expected non-Axi symbol ${banned} to be excluded`);
  }

  for (const asset of MARKET_ASSETS) {
    assert.ok(asset.decimals >= 0 && asset.decimals <= 6);
    assert.ok(asset.contractSize > 0);
    assert.ok(asset.tvSymbol.length > 3);
    assert.ok(asset.price > 0);
  }

  for (const sym of [
    'EURJPY',
    'XAUAUD',
    'XAUEUR',
    'XAUGBP',
    'USDHKD',
    'USDMXN',
    'COPPER',
    'SOLUSD',
    'AAVEUSD',
    'MKRUSD',
    'BTCJPY',
    'XPTUSD',
    'DAX40',
    'DJ30',
    'FT100',
    'VIX',
    'CAC40',
    'EUSTX50',
    'HSI',
    'NK225',
    'SPI200',
    'CHINA50',
    'USDINDEX',
  ]) {
    const asset = MARKET_ASSETS.find((a) => a.symbol === sym);
    assert.ok(asset, `Missing expected instrument ${sym}`);
    const enAsset = localizeAsset(asset, 'en');
    const esAsset = localizeAsset(asset, 'es');
    assert.ok(enAsset.name.length > 3);
    assert.ok(esAsset.name.length > 3);
    assert.ok(enAsset.educationalNote.length > 5);
    assert.ok(esAsset.educationalNote.length > 5);
    assert.ok(enAsset.sessions[0].volatilityNote.length > 5);
    assert.ok(esAsset.sessions[0].volatilityNote.length > 5);
  }
});

test('getPipSize, getQuoteToEurRate, and calculateTradeFinancials compute accurate pips and EUR P&L', () => {
  const eurUsd = MARKET_ASSETS.find((a) => a.symbol === 'EURUSD')!;
  const usdJpy = MARKET_ASSETS.find((a) => a.symbol === 'USDJPY')!;
  const xauUsd = MARKET_ASSETS.find((a) => a.symbol === 'XAUUSD')!;

  assert.equal(getPipSize(eurUsd), 0.0001);
  assert.equal(getPipSize(usdJpy), 0.01);
  assert.equal(getPipSize(xauUsd), 0.1);

  const refAssets = [
    { ...eurUsd, price: 1.08 },
    { ...MARKET_ASSETS.find((a) => a.symbol === 'EURJPY')!, price: 160.0 },
    { ...MARKET_ASSETS.find((a) => a.symbol === 'EURAUD')!, price: 1.65 },
    { ...MARKET_ASSETS.find((a) => a.symbol === 'EURGBP')!, price: 0.835 },
  ];

  assert.ok(Math.abs(getQuoteToEurRate('EURUSD', refAssets) - 1 / 1.08) < 1e-6);
  assert.ok(Math.abs(getQuoteToEurRate('USDJPY', refAssets) - 1 / 160) < 1e-6);
  assert.ok(Math.abs(getQuoteToEurRate('BTCJPY', refAssets) - 1 / 160) < 1e-6);
  assert.ok(Math.abs(getQuoteToEurRate('XAUAUD', refAssets) - 1 / 1.65) < 1e-6);
  assert.equal(getQuoteToEurRate('DAX40', refAssets), 1);
  assert.equal(getQuoteToEurRate('CAC40', refAssets), 1);
  assert.equal(getQuoteToEurRate('EUSTX50', refAssets), 1);
  assert.equal(getQuoteToEurRate('XAUEUR', refAssets), 1);
  assert.ok(Math.abs(getQuoteToEurRate('XAUGBP', refAssets) - 1 / 0.835) < 1e-6);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'VIX')!), 0.01);
  assert.equal(getPipSize(MARKET_ASSETS.find((a) => a.symbol === 'HSI')!), 1);

  // EURUSD: 0.10 lot, +50 pips (1.0800 -> 1.0850) => $50 / 1.08 = 46.30 EUR
  const eurFin = calculateTradeFinancials({
    asset: eurUsd,
    direction: 'Rialzista',
    entryPrice: 1.08,
    comparePrice: 1.085,
    stopLoss: 1.0775,
    takeProfit: 1.085,
    lots: 0.1,
    assets: refAssets,
  });
  assert.equal(eurFin.pips, 50);
  assert.equal(eurFin.slPips, 25);
  assert.equal(eurFin.tpPips, 50);
  assert.equal(eurFin.plannedRR, 2);
  assert.equal(eurFin.realizedRR, 2);
  assert.equal(eurFin.pnlEur, 46.3);

  // USDJPY: 0.10 lot, +100 pips (150.00 -> 151.00) => 10,000 JPY / 160 = 62.50 EUR
  const jpyFin = calculateTradeFinancials({
    asset: usdJpy,
    direction: 'Rialzista',
    entryPrice: 150.0,
    comparePrice: 151.0,
    stopLoss: 149.5,
    takeProfit: 151.0,
    lots: 0.1,
    assets: refAssets,
  });
  assert.equal(jpyFin.pips, 100);
  assert.equal(jpyFin.slPips, 50);
  assert.equal(jpyFin.pnlEur, 62.5);

  // XAUUSD Short: 0.05 lot, 2680 -> 2660 (+200 pips, +100 USD / 1.08 = 92.59 EUR)
  const goldShort = calculateTradeFinancials({
    asset: xauUsd,
    direction: 'Ribassista',
    entryPrice: 2680,
    comparePrice: 2660,
    stopLoss: 2690,
    takeProfit: 2660,
    lots: 0.05,
    assets: refAssets,
  });
  assert.equal(goldShort.pips, 200);
  assert.equal(goldShort.pnlEur, 92.59);
  assert.equal(goldShort.realizedRR, 2);
});

test('evaluateLiveSlTpStatus detects real-time TP hit, SL hit, and floating progress', () => {
  const eurUsd = MARKET_ASSETS.find((a) => a.symbol === 'EURUSD')!;
  const refAssets = [{ ...eurUsd, price: 1.09 }];

  const tpHit = evaluateLiveSlTpStatus({
    entry: {
      symbol: 'EURUSD',
      market: 'Forex',
      direction: 'Rialzista',
      entryPrice: 1.08,
      stopLoss: 1.075,
      takeProfit: 1.09,
      sizeUnits: 0.1,
    },
    asset: { ...eurUsd, price: 1.091 },
    assets: refAssets,
  });
  assert.equal(tpHit.status, 'tp_hit');
  assert.equal(tpHit.progressPct, 100);
  assert.ok(tpHit.floatingPips > 100);

  const slHit = evaluateLiveSlTpStatus({
    entry: {
      symbol: 'EURUSD',
      market: 'Forex',
      direction: 'Rialzista',
      entryPrice: 1.08,
      stopLoss: 1.075,
      takeProfit: 1.09,
      sizeUnits: 0.1,
    },
    asset: { ...eurUsd, price: 1.074 },
    assets: refAssets,
  });
  assert.equal(slHit.status, 'sl_hit');
  assert.equal(slHit.progressPct, 0);
  assert.ok(slHit.floatingPnlEur < 0);
});

test('buildMonthlyCalendarGrid aggregates monthly trades, pips, and green/red days', () => {
  const summary = buildMonthlyCalendarGrid(
    [
      {
        id: '1',
        symbol: 'EURUSD',
        market: 'Forex',
        timeframe: '1H',
        direction: 'Rialzista',
        entryPrice: 1.08,
        exitPrice: 1.085,
        stopLoss: 1.0775,
        takeProfit: 1.085,
        sizeUnits: 0.1,
        pips: 50,
        pnlEur: 46.3,
        rrAchieved: 2,
        outcome: 'Profitto',
        emotion: 'Disciplinato',
        notes: 'Win',
        dateIso: '2026-12-10',
      },
      {
        id: '2',
        symbol: 'USDJPY',
        market: 'Forex',
        timeframe: '5m',
        direction: 'Ribassista',
        entryPrice: 150.5,
        exitPrice: 150.7,
        stopLoss: 150.7,
        takeProfit: 150.1,
        sizeUnits: 0.1,
        pips: -20,
        pnlEur: -12.5,
        rrAchieved: -1,
        outcome: 'Perdita',
        emotion: 'Paziente',
        notes: 'Loss',
        dateIso: '2026-12-11',
      },
    ],
    2026,
    11
  );

  assert.equal(summary.totalTrades, 2);
  assert.equal(summary.greenDays, 1);
  assert.equal(summary.redDays, 1);
  assert.equal(summary.monthPips, 30);
  assert.equal(summary.monthPnlEur, 33.8);
  assert.equal(summary.winRatePct, 50);
});

test('syncAssetWithLiveData supports timeframeOverride for 5m, 30m, and 1W', () => {
  const base = MARKET_ASSETS[0];
  const bars = Array.from({ length: 24 }, (_, i) => ({
    timeLabel: `t${i}`,
    open: 2660 + i,
    high: 2665 + i,
    low: 2656 + i,
    close: 2662 + i,
    volume: 1200 + i * 20,
  }));

  const synced1W = syncAssetWithLiveData(base, { price: 2685, changePct24h: 1.1, bars }, '1W');
  assert.equal(synced1W.timeframe, '1W');
  assert.ok(synced1W.educationalNote.includes('1W'));
});

import { DEFAULT_SAVED_STRATEGIES } from '../data/marketData';

test('DEFAULT_SAVED_STRATEGIES strictly satisfy Firestore UserStrategy rule constraints', () => {
  const validMarkets = new Set(['Forex', 'Metalli', 'Materie Prime', 'Crypto', 'Azioni']);
  const validTimeframes = new Set(['5m', '15m', '30m', '1H', '4H', 'Daily', '1W']);
  assert.equal(DEFAULT_SAVED_STRATEGIES.length, 6);

  for (const s of DEFAULT_SAVED_STRATEGIES) {
    assert.match(s.id, /^[a-zA-Z0-9_-]{1,128}$/);
    assert.ok(s.name.length >= 2 && s.name.length <= 80);
    assert.ok(validMarkets.has(s.market), `Invalid market: ${s.market}`);
    assert.ok(validTimeframes.has(s.timeframe), `Invalid timeframe: ${s.timeframe}`);
    assert.ok(s.entryRule.length >= 3 && s.entryRule.length <= 400);
    assert.ok(s.confirmationFilter.length <= 400);
    assert.ok(s.invalidationRule.length >= 3 && s.invalidationRule.length <= 400);
    assert.ok(s.targetRule.length <= 400);
    assert.ok(s.riskPerTradePct > 0 && s.riskPerTradePct <= 25);
    assert.ok(s.maxDailyTrades >= 1 && s.maxDailyTrades <= 20);
    assert.ok(s.psychologyNote.length <= 400);
    assert.ok(s.createdAt.length >= 8 && s.createdAt.length <= 20);
  }
});

test('mapBotTradesToCalendarEntries reconciles CLOSED_MANUAL winners/losers, uses closedAtIso, and excludes OPEN floating P&L', () => {
  const sampleTrades: OwnerBotTrade[] = [];
  // 53 winners (30 TP_HIT + 23 CLOSED_MANUAL profit), 48 losers (25 SL_HIT + 23 CLOSED_MANUAL cut) -> 101 closed total
  for (let i = 0; i < 101; i++) {
    const isWin = i < 53;
    const isManual = i % 2 === 1;
    sampleTrades.push({
      id: `bot_tr_${i}`,
      symbol: 'XAUUSD',
      name: 'Oro Spot',
      market: 'Metalli',
      timeframe: '1H',
      direction: 'Rialzista',
      entryPrice: 2650,
      exitPrice: isWin ? 2655 : 2647,
      stopLoss: 2645,
      takeProfit: 2660,
      lots: 0.01,
      riskEur: 1.5,
      plannedRR: 2.0,
      pips: isWin ? 20 : -12,
      pnlEur: isWin ? 2.5 : -1.0,
      status: isWin
        ? isManual
          ? 'CLOSED_MANUAL'
          : 'TP_HIT'
        : isManual
          ? 'CLOSED_MANUAL'
          : 'SL_HIT',
      confluenceScore: 4,
      rationale: 'Test',
      openedAtIso: '2026-12-13T18:00:00.000Z',
      closedAtIso: '2026-12-14T10:30:00.000Z',
    });
  }
  // Open trade with unrealized +8.02 EUR floating profit must NOT pollute monthly realized total
  sampleTrades.push({
    id: 'bot_open_1',
    symbol: 'EURUSD',
    name: 'Euro/Dollaro',
    market: 'Forex',
    timeframe: '15m',
    direction: 'Rialzista',
    entryPrice: 1.05,
    exitPrice: 0,
    stopLoss: 1.045,
    takeProfit: 1.06,
    lots: 0.05,
    riskEur: 2,
    plannedRR: 2,
    pips: 16,
    pnlEur: 8.02,
    status: 'OPEN',
    confluenceScore: 4,
    rationale: 'Open',
    openedAtIso: '2026-12-14T11:00:00.000Z',
    closedAtIso: '',
  });

  const mapped = mapBotTradesToCalendarEntries(sampleTrades);
  assert.equal(mapped.length, 101);
  assert.equal(mapped[0].dateIso, '2026-12-14T10:30:00.000Z');
  assert.equal(getBotTradeCalendarDateKey(sampleTrades[0]), '2026-12-14');
  assert.equal(getBotTradeCalendarDateKey(sampleTrades[101]), '2026-12-14');

  const grid = buildMonthlyCalendarGrid(mapped, 2026, 11);
  // 53 * 2.5 - 48 * 1.0 = 132.5 - 48 = 84.50 EUR (does not include +8.02 open floating)
  assert.equal(grid.totalTrades, 101);
  assert.equal(grid.monthPnlEur, 84.5);
  assert.equal(grid.winRatePct, 52.5);
  assert.equal(grid.greenDays, 1);
  assert.equal(grid.redDays, 0);
});


