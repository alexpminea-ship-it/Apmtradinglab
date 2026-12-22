import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISABLED_TRADINGVIEW_SYMBOLS,
  TRADINGVIEW_SYMBOL_MAP,
  classifyTradingViewRecommendation,
  formatTradingViewBarLabel,
  parseTradingViewFrames,
  resolveTradingViewChartTicker,
  toTradingViewResolution,
} from './tradingViewFeed.ts';
import {
  computePositionBoxZones,
  renderTradingViewSignalChartPng,
  renderTradingViewSignalChartSvg,
  selectAnchoredChartBars,
} from './tradingViewChartRenderer.ts';
import {
  DEFAULT_TELEGRAM_PACING,
  buildTelegramCloseMessage,
  evaluateTelegramSignalPacing,
  getDefaultTelegramChannel,
  pickNextRunnableQueuedSignal,
  resolveSignalChartTimeframe,
  selectCloseChartTimeframe,
} from './telegramBridge.ts';

test('TRADINGVIEW_SYMBOL_MAP covers all Axi-supported Forex, Metals, Commodities, Crypto, and Indices cleanly', () => {
  assert.equal(TRADINGVIEW_SYMBOL_MAP.XAUUSD, 'OANDA:XAUUSD');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.EURUSD, 'FX:EURUSD');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.BTCUSD, 'BITSTAMP:BTCUSD');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.NATGAS, 'NYMEX:NG1!');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.SP500, 'SP:SPX');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.DAX40, 'OANDA:DE30EUR');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.DJ30, 'OANDA:US30USD');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.NASDAQ, 'PEPPERSTONE:NAS100');
  assert.equal(resolveTradingViewChartTicker('DJ30'), 'OANDA:US30USD');
  assert.equal(resolveTradingViewChartTicker('SP500'), 'OANDA:SPX500USD');
  assert.equal(resolveTradingViewChartTicker('FT100'), 'OANDA:UK100GBP');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.FT100, 'TVC:UKX');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.VIX, 'TVC:VIX');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.EUSTX50, 'TVC:SX5E');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.XAUAUD, 'OANDA:XAUAUD');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.AAVEUSD, 'COINBASE:AAVEUSD');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.BTCJPY, 'BITFLYER:BTCJPY');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.SOYBEAN, 'OANDA:SOYBNUSD');
  assert.equal(resolveTradingViewChartTicker('NK225'), 'OANDA:JP225YJPY');
  assert.equal(TRADINGVIEW_SYMBOL_MAP.MKRUSD, undefined);
  assert.ok(DISABLED_TRADINGVIEW_SYMBOLS.MKRUSD);
  for (const banned of ['XPDUSD', 'CORN', 'WHEAT', 'SUGAR', 'SUIUSD', 'NVDA', 'AAPL']) {
    assert.equal(TRADINGVIEW_SYMBOL_MAP[banned], undefined);
  }
  assert.equal(Object.keys(TRADINGVIEW_SYMBOL_MAP).length, 97);
});

test('toTradingViewResolution maps platform timeframes accurately', () => {
  assert.equal(toTradingViewResolution('5m'), '5');
  assert.equal(toTradingViewResolution('15m'), '15');
  assert.equal(toTradingViewResolution('30m'), '30');
  assert.equal(toTradingViewResolution('1H'), '60');
  assert.equal(toTradingViewResolution('4H'), '240');
  assert.equal(toTradingViewResolution('Daily'), 'D');
  assert.equal(toTradingViewResolution('1W'), 'W');
});

test('parseTradingViewFrames decodes heartbeats and JSON messages from raw socket chunks', () => {
  const msg1 = JSON.stringify({ m: 'series_loading', p: ['cs_1', 'sds_1'] });
  const hb = '~h~42';
  const msg2 = JSON.stringify({ m: 'timescale_update', p: ['cs_1', { sds_1: { s: [] } }] });

  const raw =
    `~m~${msg1.length}~m~${msg1}` +
    `~m~${hb.length}~m~${hb}` +
    `~m~${msg2.length}~m~${msg2}`;

  const parsed = parseTradingViewFrames(raw);
  assert.deepEqual(parsed.heartbeats, ['~h~42']);
  assert.equal(parsed.messages.length, 2);
  assert.equal(parsed.messages[0].m, 'series_loading');
  assert.equal(parsed.messages[1].m, 'timescale_update');
});

test('formatTradingViewBarLabel formats intraday vs daily timestamps in UTC', () => {
  const ts = Date.UTC(2026, 11, 15, 14, 30) / 1000;
  assert.equal(formatTradingViewBarLabel(ts, '1H'), '15/12 14:30');
  assert.equal(formatTradingViewBarLabel(ts, 'Daily'), '15/12');
});

test('classifyTradingViewRecommendation maps scanner scores to Italian & English buy/sell actions', () => {
  const sb = classifyTradingViewRecommendation(0.65);
  assert.equal(sb.verdict, 'STRONG_BUY');
  assert.equal(sb.actionEn, 'BUY NOW');
  assert.equal(sb.actionIt, 'COMPRA ORA');

  const ss = classifyTradingViewRecommendation(-0.6);
  assert.equal(ss.verdict, 'STRONG_SELL');
  assert.equal(ss.actionEn, 'SELL NOW');
  assert.equal(ss.actionIt, 'VENDI ORA');

  const neu = classifyTradingViewRecommendation(0.02);
  assert.equal(neu.verdict, 'NEUTRAL');
});

test('renderTradingViewSignalChartPng produces valid dark TradingView PNG buffer with TP/SL box', () => {
  const png = renderTradingViewSignalChartPng({
    symbol: 'XAUUSD',
    timeframe: '5m',
    isLong: true,
    price: 3695.01,
    changeAbs: 39.7,
    changePct: 1.09,
    entryPrice: 3678.68,
    stopLoss: 3656.43,
    takeProfit: 3701.79,
    bars: [
      { timeLabel: '17/12 06:00', open: 3672, high: 3684, low: 3670, close: 3681, volume: 1200 },
      { timeLabel: '17/12 06:05', open: 3681, high: 3697, low: 3679, close: 3695, volume: 1500 },
    ],
  });
  assert.ok(Buffer.isBuffer(png));
  assert.ok(png.length > 5000);
  // PNG magic header
  assert.equal(png[0], 0x89);
  assert.equal(png[1], 0x50);
  assert.equal(png[2], 0x4e);
  assert.equal(png[3], 0x47);
});

test('buildTelegramCloseMessage distinguishes trailing SL profits and never prints + on losses', () => {
  const trailingProfit = buildTelegramCloseMessage({
    symbol: 'XRPUSD',
    direction: 'Ribassista',
    entryPrice: 0.7726,
    exitPrice: 0.7722,
    status: 'SL_HIT',
    pnlEur: 8.32,
    pnlPct: 1.42,
    pips: 4.0,
  });
  assert.ok(trailingProfit.message.includes('TRAILING STOP IN PROFITTO'));
  assert.equal(trailingProfit.message.includes('PERDITA'), false);
  assert.equal(trailingProfit.pnlPctStr, '+1.42%');
  assert.equal(trailingProfit.pipsStr, '+4.0 pips');
  assert.equal(trailingProfit.pnlEurStr, '+8.32 €');

  const slLoss = buildTelegramCloseMessage({
    symbol: 'XRPUSD',
    direction: 'Ribassista',
    entryPrice: 0.7726,
    exitPrice: 0.7735,
    status: 'SL_HIT',
    pnlEur: -5.4,
    pnlPct: -1.12,
    pips: -9.0,
  });
  assert.ok(slLoss.message.includes('STOP LOSS COLPITO'));
  assert.equal(slLoss.message.includes('+'), false);
  assert.equal(slLoss.pnlPctStr, '-1.12%');
  assert.equal(slLoss.pipsStr, '-9.0 pips');
  assert.equal(slLoss.pnlEurStr, '-5.40 €');

  const tinyLossZeroPct = buildTelegramCloseMessage({
    symbol: 'EURUSD',
    direction: 'Rialzista',
    entryPrice: 1.08,
    exitPrice: 1.0795,
    status: 'SL_HIT',
    pnlEur: -0.02,
    pnlPct: -0.001,
    pips: 5.0, // mismatched sign should still not produce + when closed in loss
  });
  assert.ok(tinyLossZeroPct.message.includes('STOP LOSS COLPITO'));
  assert.equal(tinyLossZeroPct.message.includes('+'), false);
});

test('renderTradingViewSignalChartPng renders valid closed-trade PNG chart with Entry->Exit movement', () => {
  const closedTpPng = renderTradingViewSignalChartPng({
    symbol: 'XAUUSD',
    timeframe: '5m',
    isLong: true,
    price: 3701.79,
    changeAbs: 23.11,
    changePct: 0.63,
    entryPrice: 3678.68,
    stopLoss: 3656.43,
    takeProfit: 3701.79,
    bars: [
      { timeLabel: '17/12 06:00', open: 3676, high: 3684, low: 3674, close: 3681, volume: 1200 },
      { timeLabel: '17/12 06:05', open: 3681, high: 3695, low: 3680, close: 3692, volume: 1500 },
      { timeLabel: '17/12 06:10', open: 3692, high: 3703, low: 3690, close: 3701.79, volume: 1700 },
    ],
    brokerLabel: 'Axi',
    closeSummary: {
      exitPrice: 3701.79,
      status: 'TP_HIT',
      pnlPctStr: '+1.85%',
      pipsStr: '+23.1 pips',
      pnlEurStr: '+12.40 €',
      isProfit: true,
      isLoss: false,
    },
  });
  assert.ok(Buffer.isBuffer(closedTpPng));
  assert.ok(closedTpPng.length > 5000);
  assert.equal(closedTpPng[0], 0x89);
  assert.equal(closedTpPng[1], 0x50);
  assert.equal(closedTpPng[2], 0x4e);
  assert.equal(closedTpPng[3], 0x47);
});

test('renderTradingViewSignalChartSvg embeds central APM TRADING LAB watermark and correct BUY vs SELL box orientation', () => {
  const longSvg = renderTradingViewSignalChartSvg({
    symbol: 'XAUUSD',
    timeframe: '5m',
    isLong: true,
    price: 3695.0,
    changeAbs: 18.2,
    changePct: 0.49,
    entryPrice: 3680.0,
    stopLoss: 3660.0,
    takeProfit: 3710.0,
    watermarkText: 'APM TRADING LAB',
    bars: [
      { timeLabel: '17/12 06:00', open: 3675, high: 3685, low: 3672, close: 3682, volume: 1100 },
      { timeLabel: '17/12 06:05', open: 3682, high: 3698, low: 3680, close: 3695, volume: 1400 },
    ],
  });
  assert.ok(longSvg.includes('APM TRADING LAB'));
  assert.ok(longSvg.includes('TP 3,710.00'));
  assert.ok(longSvg.includes('SL 3,660.00'));
  // BUY orientation: TP label sits visually above SL label (lower Y coordinate in SVG)
  const longTpMatch = longSvg.match(/y="([\d.]+)"[^>]*>TP 3,710\.00/);
  const longSlMatch = longSvg.match(/y="([\d.]+)"[^>]*>SL 3,660\.00/);
  assert.ok(longTpMatch && longSlMatch);
  assert.ok(Number(longTpMatch[1]) < Number(longSlMatch[1]));

  const shortSvg = renderTradingViewSignalChartSvg({
    symbol: 'EURUSD',
    timeframe: '15m',
    isLong: false,
    price: 1.0815,
    changeAbs: -0.0042,
    changePct: -0.39,
    entryPrice: 1.0840,
    stopLoss: 1.0870,
    takeProfit: 1.0780,
    watermarkText: 'APM TRADING LAB',
    bars: [
      { timeLabel: '17/12 06:00', open: 1.085, high: 1.086, low: 1.083, close: 1.084, volume: 900 },
      { timeLabel: '17/12 06:15', open: 1.084, high: 1.0845, low: 1.081, close: 1.0815, volume: 1200 },
    ],
  });
  assert.ok(shortSvg.includes('APM TRADING LAB'));
  assert.ok(shortSvg.includes('SL 1.0870'));
  assert.ok(shortSvg.includes('TP 1.0780'));
  // SELL orientation: SL label sits visually above TP label (lower Y coordinate in SVG)
  const shortSlMatch = shortSvg.match(/y="([\d.]+)"[^>]*>SL 1\.0870/);
  const shortTpMatch = shortSvg.match(/y="([\d.]+)"[^>]*>TP 1\.0780/);
  assert.ok(shortSlMatch && shortTpMatch);
  assert.ok(Number(shortSlMatch[1]) < Number(shortTpMatch[1]));
});

test('renderTradingViewSignalChartPng handles corrupt zero bars, NaN, and extreme spikes without crashing or panicking', () => {
  // Test case 1: zero bars (previously triggered Rust resvg geom unwrap panic)
  const zeroBarPng = renderTradingViewSignalChartPng({
    symbol: 'BTCUSD',
    timeframe: '1H',
    isLong: true,
    price: 100,
    changeAbs: 0,
    changePct: 0,
    entryPrice: 100,
    stopLoss: 90,
    takeProfit: 120,
    bars: [{ timeLabel: '12:00', open: 0, high: 0, low: 0, close: 0, volume: 0 }],
  });
  assert.ok(Buffer.isBuffer(zeroBarPng));
  assert.ok(zeroBarPng.length > 50);
  assert.equal(zeroBarPng[0], 0x89);
  assert.equal(zeroBarPng[1], 0x50);

  // Test case 2: NaN prices and empty bars
  const nanPng = renderTradingViewSignalChartPng({
    symbol: 'XAGUSD',
    timeframe: '1H',
    isLong: false,
    price: NaN,
    changeAbs: NaN,
    changePct: NaN,
    entryPrice: NaN,
    stopLoss: NaN,
    takeProfit: NaN,
    bars: [],
  });
  assert.ok(Buffer.isBuffer(nanPng));
  assert.ok(nanPng.length > 50);

  // Test case 3: Extreme outlier spikes
  const spikePng = renderTradingViewSignalChartPng({
    symbol: 'USOIL',
    timeframe: '4H',
    isLong: false,
    price: 70,
    changeAbs: -1,
    changePct: -1.4,
    entryPrice: 70,
    stopLoss: 72,
    takeProfit: 66,
    bars: [
      { timeLabel: '12:00', open: 70, high: 71, low: 69, close: 70.5, volume: 100 },
      { timeLabel: '16:00', open: 99999, high: 99999, low: 0.001, close: 0.001, volume: 50 },
      { timeLabel: '20:00', open: 70.5, high: 71, low: 69.8, close: 70.1, volume: 100 },
    ],
  });
  assert.ok(Buffer.isBuffer(spikePng));
  assert.ok(spikePng.length > 50);
});

test('Telegram bridge defaults to @apmtradinglab and enforces anti-spam signal pacing', () => {
  assert.equal(getDefaultTelegramChannel(), '@apmtradinglab');

  const config = {
    minSignalIntervalMinutes: 15,
    symbolCooldownMinutes: 45,
    maxSignalsPerHour: 3,
  };
  const baseMs = Date.UTC(2026, 11, 18, 10, 0, 0);

  // First signal is allowed
  const first = evaluateTelegramSignalPacing({
    symbol: 'XAUUSD',
    nowMs: baseMs,
    config,
    history: { lastGlobalSignalMs: 0, lastBySymbolMs: new Map(), recentSignalTimestampsMs: [] },
  });
  assert.equal(first.allowed, true);

  // Another symbol 5 min later is blocked by global min interval (15 min)
  const tooSoonGlobal = evaluateTelegramSignalPacing({
    symbol: 'EURUSD',
    nowMs: baseMs + 5 * 60_000,
    config,
    history: {
      lastGlobalSignalMs: baseMs,
      lastBySymbolMs: new Map([['XAUUSD', baseMs]]),
      recentSignalTimestampsMs: [baseMs],
    },
  });
  assert.equal(tooSoonGlobal.allowed, false);
  assert.ok(tooSoonGlobal.reason?.includes('Ritmo anti-spam'));

  // Same symbol 20 min later passes global interval but blocked by 45 min symbol cooldown
  const tooSoonSymbol = evaluateTelegramSignalPacing({
    symbol: 'XAUUSD',
    nowMs: baseMs + 20 * 60_000,
    config,
    history: {
      lastGlobalSignalMs: baseMs,
      lastBySymbolMs: new Map([['XAUUSD', baseMs]]),
      recentSignalTimestampsMs: [baseMs],
    },
  });
  assert.equal(tooSoonSymbol.allowed, false);
  assert.ok(tooSoonSymbol.reason?.includes('Cooldown XAUUSD'));

  // Hourly cap reached (3 signals in last 60 min) blocks even a fresh symbol after 16 min
  const hourlyCapped = evaluateTelegramSignalPacing({
    symbol: 'GBPUSD',
    nowMs: baseMs + 50 * 60_000,
    config,
    history: {
      lastGlobalSignalMs: baseMs + 32 * 60_000,
      lastBySymbolMs: new Map([
        ['XAUUSD', baseMs],
        ['EURUSD', baseMs + 16 * 60_000],
        ['BTCUSD', baseMs + 32 * 60_000],
      ]),
      recentSignalTimestampsMs: [baseMs, baseMs + 16 * 60_000, baseMs + 32 * 60_000],
    },
  });
  assert.equal(hourlyCapped.allowed, false);
  assert.ok(hourlyCapped.reason?.includes('Limite orario'));

  // After oldest signal expires from the 60m window and interval clears, fresh symbol is allowed
  const allowedLater = evaluateTelegramSignalPacing({
    symbol: 'GBPUSD',
    nowMs: baseMs + 61 * 60_000,
    config,
    history: {
      lastGlobalSignalMs: baseMs + 32 * 60_000,
      lastBySymbolMs: new Map([
        ['XAUUSD', baseMs],
        ['EURUSD', baseMs + 16 * 60_000],
        ['BTCUSD', baseMs + 32 * 60_000],
      ]),
      recentSignalTimestampsMs: [baseMs, baseMs + 16 * 60_000, baseMs + 32 * 60_000],
    },
  });
  assert.equal(allowedLater.allowed, true);

  // Default 2-minute green-light pacing values (2m interval, 2m symbol cooldown, 30/h, 300/24h)
  assert.equal(DEFAULT_TELEGRAM_PACING.minSignalIntervalMinutes, 2);
  assert.equal(DEFAULT_TELEGRAM_PACING.symbolCooldownMinutes, 2);
  assert.equal(DEFAULT_TELEGRAM_PACING.maxSignalsPerHour, 30);
  assert.equal(DEFAULT_TELEGRAM_PACING.maxSignalsPerDay, 300);

  // After 2 minutes, next signal immediately gets green light
  const greenLightAfter2Min = evaluateTelegramSignalPacing({
    symbol: 'XAUUSD',
    nowMs: baseMs + 2 * 60_000,
    config: DEFAULT_TELEGRAM_PACING,
    history: {
      lastGlobalSignalMs: baseMs,
      lastBySymbolMs: new Map([['XAUUSD', baseMs]]),
      recentSignalTimestampsMs: [baseMs],
    },
  });
  assert.equal(greenLightAfter2Min.allowed, true);

  // Concurrent in-flight signal immediately blocks simultaneous burst from another bot
  const concurrentBlocked = evaluateTelegramSignalPacing({
    symbol: 'EURUSD',
    nowMs: baseMs,
    config: DEFAULT_TELEGRAM_PACING,
    history: {
      lastGlobalSignalMs: 0,
      lastBySymbolMs: new Map(),
      recentSignalTimestampsMs: [],
      pendingSignalInFlight: true,
    },
  });
  assert.equal(concurrentBlocked.allowed, false);
  assert.ok(concurrentBlocked.reason?.includes('simultaneo'));

  // Daily cap (300 signals in 24h) blocks further signals even after hourly window and interval clear
  const threeHundredAcrossDay = Array.from({ length: 300 }, (_, i) => baseMs + i * 4 * 60_000);
  const lastSignalTs = threeHundredAcrossDay[threeHundredAcrossDay.length - 1];
  const dailyCapped = evaluateTelegramSignalPacing({
    symbol: 'USDJPY',
    nowMs: lastSignalTs + 90 * 60_000,
    config: DEFAULT_TELEGRAM_PACING,
    history: {
      lastGlobalSignalMs: lastSignalTs,
      lastBySymbolMs: new Map([['XAUUSD', lastSignalTs]]),
      recentSignalTimestampsMs: threeHundredAcrossDay,
    },
  });
  assert.equal(dailyCapped.allowed, false);
  assert.ok(dailyCapped.reason?.includes('Limite giornaliero'));

  // Drip queue holds XAGUSD & USOIL during 2m cooldown, skips closed trades, and fires next signal right at 2m
  const queue = [
    { tradeId: 'tr_xag', symbol: 'XAGUSD', enqueuedAtMs: baseMs },
    { tradeId: 'tr_oil', symbol: 'USOIL', enqueuedAtMs: baseMs },
  ];
  const waitDecision = pickNextRunnableQueuedSignal({
    queue,
    nowMs: baseMs + 30_000,
    config: DEFAULT_TELEGRAM_PACING,
    history: {
      lastGlobalSignalMs: baseMs,
      lastBySymbolMs: new Map([['AUDJPY', baseMs]]),
      recentSignalTimestampsMs: [baseMs],
    },
    closedTradeIds: new Set(),
  });
  assert.equal(waitDecision.runnableIndex, -1);
  assert.equal(waitDecision.nextRetrySec, 90);

  const fireDecision = pickNextRunnableQueuedSignal({
    queue,
    nowMs: baseMs + 2 * 60_000,
    config: DEFAULT_TELEGRAM_PACING,
    history: {
      lastGlobalSignalMs: baseMs,
      lastBySymbolMs: new Map([['AUDJPY', baseMs]]),
      recentSignalTimestampsMs: [baseMs],
    },
    closedTradeIds: new Set(['tr_xag']),
  });
  assert.deepEqual(fireDecision.droppedIndices, [0]);
  assert.equal(fireDecision.runnableIndex, 1);
});

test('selectAnchoredChartBars anchors closed trade rectangle to real Entry and Exit candles and renders Europe/Rome time', () => {
  const baseSec = Math.floor(Date.UTC(2026, 11, 18, 9, 0, 0) / 1000); // 10:00 CET
  const bars = Array.from({ length: 30 }, (_, i) => {
    const ts = baseSec + i * 300;
    // Bar #4 (09:20 UTC = 10:20 CET) touches 3670.80, then price trends down to 3657.23 by bar #29
    const price = i === 4 ? 3670.8 : i < 4 ? 3668 + i * 0.5 : 3670 - (i - 4) * 0.52;
    return {
      timeLabel: formatTradingViewBarLabel(ts, '5m'),
      timestampSec: ts,
      open: price + 0.6,
      high: price + 1.2,
      low: price - 1.2,
      close: price,
      volume: 1000,
    };
  });

  // Case 1: With exact openedAtIso on bar #4 -> anchors directly onto bar #4
  const byTime = selectAnchoredChartBars({
    allBars: bars,
    isCloseMode: true,
    entryPrice: 3670.8,
    exitPrice: 3657.23,
    openedAtIso: new Date((baseSec + 4 * 300 + 60) * 1000).toISOString(),
    closedAtIso: new Date((baseSec + 29 * 300 + 60) * 1000).toISOString(),
  });
  assert.equal(byTime.entryBarIndex, 4);
  assert.equal(byTime.exitBarIndex, byTime.bars.length - 1);

  // Case 2: Without openedAtIso -> falls back to candle that actually traded at 3670.80 (not arbitrary center)
  const byPrice = selectAnchoredChartBars({
    allBars: bars,
    isCloseMode: true,
    entryPrice: 3670.8,
    exitPrice: 3657.23,
  });
  const anchoredBar = byPrice.bars[byPrice.entryBarIndex];
  assert.ok(
    anchoredBar.low <= 3671.5 && anchoredBar.high >= 3670.0,
    `Expected fallback entry bar to touch 3670.80, got [${anchoredBar.low}, ${anchoredBar.high}]`
  );

  // Rendered SVG displays Europe/Rome local time (11:25 CET instead of 10:25 UTC on bar #29)
  const svg = renderTradingViewSignalChartSvg({
    symbol: 'XAUUSD',
    timeframe: '5m',
    isLong: false,
    price: 3657.23,
    changeAbs: -13.57,
    changePct: -0.37,
    entryPrice: 3670.8,
    stopLoss: 3678.88,
    takeProfit: 3657.23,
    bars,
    openedAtIso: new Date((baseSec + 4 * 300 + 60) * 1000).toISOString(),
    closedAtIso: new Date((baseSec + 29 * 300 + 60) * 1000).toISOString(),
    closeSummary: {
      exitPrice: 3657.23,
      status: 'TP_HIT',
      pnlPctStr: '+5.91%',
      pipsStr: '+135.7 pips',
      pnlEurStr: '+18.99 €',
      isProfit: true,
      isLoss: false,
    },
  });
  // Bar #29 is 09:00 + 29*5m = 11:25 UTC -> 12:25 Europe/Rome (CET)
  assert.ok(svg.includes('>12:25<'), 'Expected last bar X-axis label in Europe/Rome local time (12:25)');
});

test('computePositionBoxZones prevents overlapping red box on Trailing SL profit and preserves signal timeframes', () => {
  // Trailing SL in profit on a LONG: SL moved above Entry -> must NOT paint a red loss box over green profit zone
  const trailZones = computePositionBoxZones({
    entryPrice: 3678.5,
    stopLoss: 3691.8,
    takeProfit: 3704.0,
    isLong: true,
    isCloseMode: true,
    exitPrice: 3691.8,
    isProfit: true,
    isLoss: false,
  });
  assert.equal(trailZones.riskStopPrice, null);
  assert.equal(trailZones.trailingSlInProfitPrice, 3691.8);
  assert.equal(trailZones.profitTargetPrice, 3704.0);

  // Closed LOSS on SHORT: SL strictly above Entry, TP strictly below Entry
  const lossZones = computePositionBoxZones({
    entryPrice: 104.641,
    stopLoss: 107.015,
    takeProfit: 99.418,
    isLong: false,
    isCloseMode: true,
    exitPrice: 107.015,
    isProfit: false,
    isLoss: true,
  });
  assert.equal(lossZones.riskStopPrice, 107.015);
  assert.equal(lossZones.profitTargetPrice, 99.418);
  assert.equal(lossZones.trailingSlInProfitPrice, null);

  // Timeframes are preserved (1H/4H are no longer crushed down to 5m causing flat candles)
  assert.equal(resolveSignalChartTimeframe('1H'), '1H');
  assert.equal(resolveSignalChartTimeframe('4H'), '4H');
  assert.equal(selectCloseChartTimeframe('1H'), '1H');
  assert.equal(
    selectCloseChartTimeframe('5m', '2026-12-18T10:00:00Z', '2026-12-18T16:30:00Z'),
    '30m'
  );
});

test('renderTradingViewSignalChartSvg aligns 43000 cash candles smoothly onto 43400 Axi futures CFD entry (0.93% basis)', () => {
  const cashBars = Array.from({ length: 30 }, (_, i) => ({
    timeLabel: `${10 + Math.floor(i / 2)}:${i % 2 === 0 ? '00' : '30'}`,
    open: 42950 + i * 1.5,
    high: 42995 + i * 1.5,
    low: 42920 + i * 1.5,
    close: 42956.5 + i * 1.5,
    volume: 120,
  }));
  // Last cash bar close is ~43000, while Axi DJ30.fs executes at 43400 (+0.93% basis)
  const svg = renderTradingViewSignalChartSvg({
    symbol: 'DJ30',
    timeframe: '1H',
    isLong: true,
    price: 43400,
    changeAbs: 180,
    changePct: 0.42,
    entryPrice: 43400,
    stopLoss: 42900,
    takeProfit: 44400,
    bars: cashBars,
    brokerLabel: 'Axi',
  });
  assert.ok(/43,?400/.test(svg));
  assert.ok(/42,?900/.test(svg));
  assert.ok(/44,?400/.test(svg));
  // Ensure the chart did NOT stretch its Y-axis all the way down to unshifted 42920 cash candles (shifted low is ~43320)
  assert.ok(!/>42,?800(\.00)?<\//.test(svg), 'Chart Y-axis should stay tightly framed around shifted 43400 Axi levels');
});



