import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicTelegramFeed,
  buildTelegramCloseMessage,
  buildTelegramDailyReportMessage,
  buildTelegramJoinUrl,
  buildTelegramOpenMessage,
  formatLevelMoveLabel,
  formatTradeDuration,
  getTelegramSourceLabel,
  isTelegramSignalSourceAllowed,
  normalizeTelegramSignalSource,
  sanitizeTelegramMarkdownText,
  type TelegramActionLog,
} from './telegramBridge.ts';

describe('telegramBridge public Signal Room helpers', () => {
  it('normalizes Telegram handles and URLs into safe join URLs', () => {
    assert.equal(buildTelegramJoinUrl('@apmtradinglab'), 'https://t.me/apmtradinglab');
    assert.equal(buildTelegramJoinUrl('apmtradinglab'), 'https://t.me/apmtradinglab');
    assert.equal(
      buildTelegramJoinUrl('https://t.me/apmtradinglab'),
      'https://t.me/apmtradinglab'
    );
    assert.equal(buildTelegramJoinUrl(''), 'https://t.me/apmtradinglab');
  });

  it('sanitizes public Signal Room feed to only SUCCESS automated bot entries without internal fields', () => {
    const sampleLogs: TelegramActionLog[] = [
      {
        id: '1',
        timestampIso: '2026-12-19T10:00:00.000Z',
        actionType: 'TRADE_CLOSE',
        symbol: 'XAUUSD',
        chatId: '@apmtradinglab',
        status: 'SUCCESS',
        summary: 'Chiusura XAUUSD TP_HIT (+1.45% · +42 pips)',
        details: 'internal detail that must not leak',
        direction: 'Rialzista',
        timeframe: '15m',
        entryPrice: 2650,
        stopLoss: 2642,
        takeProfit: 2666,
      },
      {
        id: '2',
        timestampIso: '2026-12-19T09:50:00.000Z',
        actionType: 'TEST_SIGNAL',
        symbol: 'EURUSD',
        chatId: '@apmtradinglab',
        status: 'SUCCESS',
        summary: 'Test',
        details: 'test',
      },
      {
        id: '3',
        timestampIso: '2026-12-19T09:45:00.000Z',
        actionType: 'SIGNAL_OPEN',
        symbol: 'EURUSD',
        chatId: '@apmtradinglab',
        status: 'ERROR',
        summary: 'Failed',
        details: 'Bot token error',
      },
      {
        id: '4',
        timestampIso: '2026-12-19T09:30:00.000Z',
        actionType: 'SIGNAL_OPEN',
        symbol: 'BTCUSD',
        chatId: '@apmtradinglab',
        status: 'SUCCESS',
        summary: 'BUY NOW / COMPRA ORA BTCUSD (5m) @ 95000.00',
        details: 'TradingView Live',
        direction: 'Rialzista',
        timeframe: '5m',
        entryPrice: 95000,
        stopLoss: 94200,
        takeProfit: 96600,
      },
    ];

    const feed = buildPublicTelegramFeed(sampleLogs, 10);
    assert.equal(feed.length, 2);

    assert.equal(feed[0].id, '1');
    assert.equal(feed[0].actionType, 'TRADE_CLOSE');
    assert.equal('chatId' in feed[0], false);
    assert.equal('details' in feed[0], false);

    assert.equal(feed[1].id, '4');
    assert.equal(feed[1].actionType, 'SIGNAL_OPEN');
    assert.equal(feed[1].symbol, 'BTCUSD');
  });

  it('enforces signalSource filtering so preview_only blocks owner bots and keeps tests allowed', () => {
    assert.equal(normalizeTelegramSignalSource('preview_only'), 'preview_only');
    assert.equal(normalizeTelegramSignalSource('OWNER_BOTS'), 'owner_bots');
    assert.equal(normalizeTelegramSignalSource('all'), 'all');
    assert.equal(normalizeTelegramSignalSource('unknown'), undefined);

    // preview_only mode: ONLY preview_bot (and manual tests) pass
    assert.equal(isTelegramSignalSourceAllowed('preview_bot', 'preview_only'), true);
    assert.equal(isTelegramSignalSourceAllowed('owner_primary', 'preview_only'), false);
    assert.equal(isTelegramSignalSourceAllowed('gold_committee', 'preview_only'), false);
    assert.equal(isTelegramSignalSourceAllowed(undefined, 'preview_only'), false);
    assert.equal(isTelegramSignalSourceAllowed('owner_primary', 'preview_only', true), true);

    // owner_bots mode: blocks preview_bot
    assert.equal(isTelegramSignalSourceAllowed('preview_bot', 'owner_bots'), false);
    assert.equal(isTelegramSignalSourceAllowed('owner_primary', 'owner_bots'), true);
    assert.equal(isTelegramSignalSourceAllowed('gold_committee', 'owner_bots'), true);

    // all mode: allows everything
    assert.equal(isTelegramSignalSourceAllowed('preview_bot', 'all'), true);
    assert.equal(isTelegramSignalSourceAllowed('owner_primary', 'all'), true);

    assert.equal(getTelegramSourceLabel('preview_bot'), 'Anteprima Bot Demo');
    assert.equal(getTelegramSourceLabel('gold_committee'), 'Bot Oro');
    assert.equal(getTelegramSourceLabel('owner_primary'), 'Bot Principale');
  });
});

describe('telegramBridge professional message formatters', () => {
  it('sanitizes legacy Markdown tokens and truncates cleanly', () => {
    assert.equal(
      sanitizeTelegramMarkdownText('Setup *breakout* _EMA_ `5m` [v2](ok)', 80),
      'Setup breakout EMA 5m v2ok'
    );
    assert.equal(sanitizeTelegramMarkdownText('   ', 80), '');
    const truncated = sanitizeTelegramMarkdownText('a'.repeat(50), 12);
    assert.equal(truncated.length, 12);
    assert.equal(truncated.endsWith('…'), true);
  });

  it('formats trade duration and pip/percent moves by asset class', () => {
    assert.equal(
      formatTradeDuration('2026-12-19T10:00:00.000Z', '2026-12-19T10:14:00.000Z'),
      '14m'
    );
    assert.equal(
      formatTradeDuration('2026-12-19T10:00:00.000Z', '2026-12-19T11:22:00.000Z'),
      '1h 22m'
    );
    assert.equal(
      formatTradeDuration('2026-12-19T10:00:00.000Z', '2026-12-21T14:00:00.000Z'),
      '2g 4h'
    );
    assert.equal(formatTradeDuration('2026-12-19T10:00:00.000Z', '2026-12-19T09:59:00.000Z'), '');

    // Gold and Forex include standard pips
    assert.equal(formatLevelMoveLabel('XAUUSD', 2650, 2660, true), '+0.38% · +100 pips');
    assert.equal(formatLevelMoveLabel('EURUSD', 1.1, 1.098, false), '-0.18% · -20.0 pips');
    assert.equal(formatLevelMoveLabel('USDJPY', 150, 150.5, true), '+0.33% · +50.0 pips');

    // Indices and Crypto omit pips and show percentage only
    assert.equal(formatLevelMoveLabel('BTCUSD', 100000, 102000, true), '+2.00%');
    assert.equal(formatLevelMoveLabel('NAS100', 20000, 19800, false), '-1.00%');
  });

  it('builds institutional open, close, and daily report messages without stale Axi labels', () => {
    const open = buildTelegramOpenMessage({
      symbol: 'XAUUSD',
      timeframe: '5m',
      isLong: true,
      entryPrice: 2650,
      stopLoss: 2642,
      takeProfit: 2666,
      decimals: 2,
      rrStr: '2.0',
      brokerName: 'FP Trading',
      feedLabel: 'TradingView Live',
      rationale: 'Breakout *bullish* con volume _alto_',
      openedAtIso: '2026-12-19T10:00:00.000Z',
    });

    assert.match(open.caption, /BUY · LONG/);
    assert.match(open.caption, /`XAUUSD`/);
    assert.match(open.caption, /`M5`/);
    assert.match(open.caption, /2650\.00/);
    assert.match(open.caption, /R:R `1:2\.0`/);
    assert.match(open.caption, /TradingView Live \(FP Trading\)/);
    assert.match(open.caption, /Setup: _Breakout bullish con volume alto_/);
    assert.match(open.caption, /CET/);
    assert.doesNotMatch(open.caption, /Axi/i);
    assert.equal(open.summary, 'LONG XAUUSD (5m) @ 2650.00 · R:R 1:2.0');

    const close = buildTelegramCloseMessage({
      symbol: 'XAUUSD',
      direction: 'Rialzista',
      timeframe: '5m',
      status: 'TP_HIT',
      entryPrice: 2650,
      exitPrice: 2666,
      pips: 160,
      pnlEur: 120.5,
      openedAtIso: '2026-12-19T10:00:00.000Z',
      closedAtIso: '2026-12-19T10:45:00.000Z',
    });

    assert.match(close.message, /TAKE PROFIT RAGGIUNTO/);
    assert.match(close.message, /Durata 45m/);
    assert.match(close.message, /TF M5/);
    assert.match(close.message, /2650\.00 → 2666\.00/);
    assert.match(close.message, /TradingView Live/);
    assert.doesNotMatch(close.message, /Axi/i);
    assert.equal(close.isProfit, true);
    assert.equal(close.isLoss, false);

    const trailingProfit = buildTelegramCloseMessage({
      symbol: 'EURUSD',
      direction: 'Ribassista',
      status: 'SL_HIT',
      entryPrice: 1.1,
      exitPrice: 1.098,
      pips: 20,
      pnlEur: 45,
    });
    assert.match(trailingProfit.message, /TRAILING STOP IN PROFITTO/);

    const report = buildTelegramDailyReportMessage({
      dateStr: '2026-12-19',
      totalTrades: 6,
      wins: 4,
      losses: 2,
      winRatePct: 66.67,
      netPnlEur: 245.3,
    });
    assert.match(report, /RIEPILOGO GIORNALIERO/);
    assert.match(report, /`2026-12-19`/);
    assert.match(report, /4W \/ 2L/);
    assert.match(report, /66\.7%/);
    assert.match(report, /\+245\.30 €/);
    assert.doesNotMatch(report, /Axi/i);
  });
});
