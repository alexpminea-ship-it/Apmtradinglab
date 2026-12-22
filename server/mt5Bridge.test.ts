import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import {
  buildMetaApiClientBaseUrl,
  cleanBridgeToken,
  cleanEnvSecret,
  extractBridgeTokenFromRequest,
  extractScopedMetaApiAccountIdFromToken,
  formatMt5Retcode,
  generateMt5EaSource,
  makeMt5CommentTag,
  Mt5BridgeManager,
  reanchorLevelsToBrokerPrice,
  registerMt5Routes,
  resolveCapitalEpic,
} from './mt5Bridge.ts';
import type { MarketAsset, OwnerBotTrade } from '../src/types/trading.ts';
import {
  applyMt5BrokerQuotesToAssets,
  diffBotTradesForMt5,
  reconcileBotTradesWithMt5,
} from '../src/utils/mt5SyncDiff.ts';

function makeBotTrade(overrides: Partial<OwnerBotTrade> = {}): OwnerBotTrade {
  return {
    id: 'bot_eurusd_20261213_0_abcd',
    symbol: 'EURUSD',
    name: 'EUR / USD',
    market: 'Forex',
    timeframe: '1H',
    direction: 'Rialzista',
    entryPrice: 1.085,
    exitPrice: 0,
    stopLoss: 1.083,
    takeProfit: 1.089,
    lots: 0.001,
    riskEur: 0.5,
    plannedRR: 2,
    pips: 0,
    pnlEur: 0,
    status: 'OPEN',
    confluenceScore: 4,
    rationale: 'Trend Momentum Trail',
    openedAtIso: '2026-12-13T12:00:00.000Z',
    closedAtIso: '',
    ...overrides,
  };
}

test('Mt5BridgeManager token generation does not expose raw secret in status', () => {
  const manager = new Mt5BridgeManager();
  assert.equal(manager.isTokenConfigured(), false);

  const generated = manager.generateBridgeToken();
  assert.match(generated.token, /^apm_mt5_[a-f0-9]{40}$/);
  assert.equal(manager.verifyBridgeToken(generated.token), true);
  assert.equal(manager.verifyBridgeToken('wrong_token'), false);

  const statusJson = JSON.stringify(manager.getStatus());
  assert.equal(statusJson.includes(generated.token), false);
});

test('Mt5BridgeManager resolves symbol aliases, suffixes, and lot scaling safely', () => {
  const manager = new Mt5BridgeManager();
  manager.updateConfig({
    enabled: true,
    lotMultiplier: 2,
    minBrokerLots: 0.01,
    symbolSuffix: '.pro',
    symbolAliases: { NASDAQ: 'USTEC', USOIL: 'XTIUSD' },
  });

  assert.equal(manager.resolveMt5Symbol('NASDAQ'), 'USTEC.pro');
  assert.equal(manager.resolveMt5Symbol('EURUSD'), 'EURUSD.pro');
  assert.equal(manager.computeExecutionLots(0.001), 0.01);
  assert.equal(manager.computeExecutionLots(0.05), 0.1);
});

test('Mt5BridgeManager queues EA commands, tracks heartbeat telemetry, and processes ack', async () => {
  const manager = new Mt5BridgeManager();
  manager.updateConfig({ enabled: true, lotMultiplier: 10, minBrokerLots: 0.01 });

  const tsHeartbeat = '2026-12-13T12:00:00.000Z';
  const tsEnqueue = '2026-12-13T12:00:01.000Z';
  manager.recordHeartbeat(
    {
      login: '51904821',
      server: 'ICMarketsSC-Demo',
      company: 'IC Markets',
      currency: 'EUR',
      balance: 1000,
      equity: 1000,
      isDemoAccount: true,
    },
    tsHeartbeat
  );
  manager.recordSymbolsSnapshot(
    {
      server: 'ICMarketsSC-Demo',
      symbols: [
        {
          name: 'XAUUSD',
          description: 'Gold vs US Dollar',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          spread: 35,
          bid: 2655.0,
          ask: 2655.4,
          stopsLevel: 50,
          marketOpen: true,
        },
      ],
    },
    tsHeartbeat
  );

  const trade = makeBotTrade({ id: 'bot_xauusd_1', symbol: 'XAUUSD', lots: 0.002 });
  const queued = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: trade.id,
        symbol: trade.symbol,
        direction: 'BUY',
        lots: trade.lots,
        stopLoss: 2650,
        takeProfit: 2670,
      },
    ],
    tsEnqueue
  );

  assert.equal(queued.length, 1);
  assert.equal(queued[0].mt5Symbol, 'XAUUSD');
  assert.equal(queued[0].lots, 0.02);
  assert.equal(queued[0].commentTag, makeMt5CommentTag('bot_xauusd_1'));

  const pulled = manager.pullPendingCommandsForEa('2026-12-13T12:00:05.000Z');
  assert.equal(pulled.length, 1);
  assert.equal(pulled[0].status, 'DISPATCHED');

  const lines = manager.formatCommandsAsLines(pulled);
  assert.ok(lines.includes(`OPEN|${queued[0].commentTag}|XAUUSD|BUY|0.02|2650|2670`));

  const acked = manager.acknowledgeCommand({
    id: queued[0].id,
    success: true,
    ticket: '987654321',
    price: 2655.4,
  });
  assert.equal(acked?.status, 'EXECUTED');
  assert.equal(acked?.ticket, '987654321');

  const telemetry = manager.recordHeartbeat({
    login: '51904821',
    server: 'ICMarketsSC-Demo',
    company: 'IC Markets',
    currency: 'EUR',
    balance: 1000,
    equity: 1012.5,
    margin: 24,
    freeMargin: 988.5,
    leverage: 500,
    profit: 12.5,
    tradeAllowed: true,
    isDemoAccount: true,
    openPositions: [],
  });
  assert.equal(telemetry.loginMasked, '***4821');
  assert.equal(telemetry.isDemoAccount, true);
  assert.equal(manager.getStatus().connected, true);
});

test('diffBotTradesForMt5 detects OPEN, MODIFY (trailing SL/TP+), and CLOSE transitions', () => {
  const tOpen = makeBotTrade({ id: 't1', stopLoss: 1.08, takeProfit: 1.09 });
  const openDiff = diffBotTradesForMt5([], [tOpen]);
  assert.equal(openDiff.length, 1);
  assert.equal(openDiff[0].action, 'OPEN');

  const tTrailed = makeBotTrade({ id: 't1', stopLoss: 1.084, takeProfit: 1.09 });
  const modifyDiff = diffBotTradesForMt5([tOpen], [tTrailed]);
  assert.equal(modifyDiff.length, 1);
  assert.equal(modifyDiff[0].action, 'MODIFY');
  assert.equal(modifyDiff[0].stopLoss, 1.084);

  const tClosed = makeBotTrade({
    id: 't1',
    stopLoss: 1.084,
    takeProfit: 1.09,
    status: 'TP_HIT',
  });
  const closeDiff = diffBotTradesForMt5([tTrailed], [tClosed]);
  assert.equal(closeDiff.length, 1);
  assert.equal(closeDiff[0].action, 'CLOSE');
});

test('generateMt5EaSource builds valid MQL5 source without hardcoded secrets', () => {
  const src = generateMt5EaSource('https://example.run.app/');
  assert.ok(src.includes('input string InpServerUrl         = "https://example.run.app";'));
  assert.ok(src.includes('input string InpBridgeToken       = "";'));
  assert.ok(src.includes('/api/mt5/commands?format=lines'));
  assert.ok(src.includes('ACCOUNT_TRADE_MODE_DEMO'));
  assert.equal(src.includes('apm_mt5_'), false);
});

test('resolveCapitalEpic maps all site asset classes to Capital.com Demo epics cleanly', () => {
  assert.equal(resolveCapitalEpic('EURUSD'), 'EURUSD');
  assert.equal(resolveCapitalEpic('CHFJPY'), 'CHFJPY');
  assert.equal(resolveCapitalEpic('XAUUSD'), 'GOLD');
  assert.equal(resolveCapitalEpic('USOIL'), 'OIL_CRUDE');
  assert.equal(resolveCapitalEpic('NASDAQ'), 'US100');
  assert.equal(resolveCapitalEpic('BTCUSD'), 'BTCUSD');

  const manager = new Mt5BridgeManager();
  manager.updateConfig({ mode: 'capital_demo', enabled: true });
  assert.equal(manager.getStatus().config.mode, 'capital_demo');
});

test('Mt5BridgeManager persists generated token hash and config across restarts', () => {
  const tmpFile = path.join(os.tmpdir(), `mt5_persist_test_${Date.now()}.json`);
  try {
    const first = new Mt5BridgeManager(process.cwd(), tmpFile);
    const { token } = first.generateBridgeToken();
    first.updateConfig({ enabled: true, symbolSuffix: '.pro', symbolAliases: { NASDAQ: 'NAS100' } });

    const restarted = new Mt5BridgeManager(process.cwd(), tmpFile);
    assert.equal(restarted.isTokenConfigured(), true);
    assert.equal(restarted.verifyBridgeToken(token), true);
    assert.equal(restarted.getStatus().config.enabled, true);
    assert.equal(restarted.getStatus().config.symbolSuffix, '.pro');
    assert.equal(restarted.resolveMt5Symbol('NASDAQ'), 'NAS100.pro');
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});

test('generateMt5EaSource includes Axi broker symbol resolution, filling detection, X-MT5-Bridge-Token v1.20, reconnect backoff, and masked diagnostics', () => {
  const src = generateMt5EaSource('https://example.run.app/');
  assert.ok(src.includes('#property version   "1.20"'));
  assert.ok(src.includes('CleanBridgeToken'));
  assert.ok(src.includes('MaskTokenPreview'));
  assert.ok(src.includes('ScheduleReconnectBackoff'));
  assert.ok(src.includes('X-MT5-Bridge-Token: '));
  assert.equal(src.includes('Authorization: Bearer'), false);
  assert.ok(src.includes('ResolveBrokerSymbol'));
  assert.ok(src.includes('ConfigureFillingForSymbol'));
  assert.ok(src.includes('LogHttpDiagnostic'));
  assert.ok(src.includes('__cookie_check'));
});

test('extractBridgeTokenFromRequest prioritizes X-MT5-Bridge-Token and cleans pasted quotes or Bearer prefixes', () => {
  const manager = new Mt5BridgeManager();
  const { token } = manager.generateBridgeToken();

  assert.equal(cleanBridgeToken(` "Bearer ${token}" `), token);
  assert.equal(manager.verifyBridgeToken(`"${token}"`), true);
  assert.equal(manager.verifyBridgeToken(`Bearer ${token}`), true);

  assert.equal(
    extractBridgeTokenFromRequest({
      'x-mt5-bridge-token': `"${token}"`,
      authorization: 'Bearer wrong',
    }),
    token
  );
  assert.equal(
    extractBridgeTokenFromRequest({
      authorization: `Bearer ${token}`,
    }),
    token
  );
});

test('Mt5BridgeManager persists token hash and config to Cloud Firestore and verifies on cold-start container', async () => {
  const originalFetch = globalThis.fetch;
  let storedDocFields: Record<string, unknown> | null = null;

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('documents:commit') && init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as {
        writes: Array<{ update: { fields: Record<string, unknown> } }>;
      };
      storedDocFields = body.writes[0].update.fields;
      return new Response(JSON.stringify({ writeResults: [{}] }), { status: 200 });
    }
    if (url.includes('/documents/app_config/mt5_bridge')) {
      if (!storedDocFields) {
        return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
      }
      return new Response(JSON.stringify({ fields: storedDocFields }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  try {
    const firstInstance = new Mt5BridgeManager(process.cwd(), null, true);
    const { token } = firstInstance.generateBridgeToken();
    firstInstance.updateConfig({
      enabled: true,
      mode: 'ea_bridge',
      symbolSuffix: '.a',
      symbolAliases: { NASDAQ: 'NAS100' },
    });

    const saved = await firstInstance.saveCloudBridgeState('fake_id_token', 'alex.p.minea@gmail.com');
    assert.equal(saved.saved, true);
    assert.ok(storedDocFields);

    // Cold-start container with empty memory and no /tmp file
    const coldInstance = new Mt5BridgeManager(process.cwd(), null, true);
    assert.equal(coldInstance.isTokenConfigured(), false);

    const verified = await coldInstance.verifyBridgeTokenWithCloudFallback(token);
    assert.equal(verified, true);
    assert.equal(coldInstance.isTokenConfigured(), true);
    assert.equal(coldInstance.getStatus().config.enabled, true);
    assert.equal(coldInstance.getStatus().config.symbolSuffix, '.a');
    assert.equal(coldInstance.resolveMt5Symbol('NASDAQ'), 'NAS100.a');
    assert.equal(await coldInstance.verifyBridgeTokenWithCloudFallback('wrong_token'), false);

    // Simulate another container rotating the token right after coldInstance already loaded Firestore
    const secondInstance = new Mt5BridgeManager(process.cwd(), null, true);
    const { token: rotatedToken } = secondInstance.generateBridgeToken();
    await secondInstance.saveCloudBridgeState('fake_id_token', 'alex.p.minea@gmail.com');

    // coldInstance had just fetched Firestore < 4s ago, yet verifyBridgeTokenWithCloudFallback must still pick up rotatedToken immediately
    assert.equal(await coldInstance.verifyBridgeTokenWithCloudFallback(rotatedToken), true);

    coldInstance.noteRejectedBridgeToken('apm_mt5_deadbeef12345678');
    assert.ok(coldInstance.getStatus().lastError.includes('apm_****5678'));
    assert.equal(coldInstance.getStatus().lastError.includes('deadbeef1234'), false);
    assert.equal(coldInstance.getStatus().lastIncomingCandidateTokenMasked, 'apm_****5678');
    assert.equal(coldInstance.getStatus().hasIncomingTokenToAdopt, true);

    const adopted = coldInstance.adoptIncomingCandidateToken();
    assert.ok(adopted);
    assert.equal(adopted?.token, 'apm_mt5_deadbeef12345678');
    assert.equal(coldInstance.verifyBridgeToken('apm_mt5_deadbeef12345678'), true);
    assert.equal(coldInstance.getStatus().lastError, '');

    const manual = coldInstance.setManualBridgeToken('apm_mt5_custom99887766');
    assert.ok(manual);
    assert.equal(coldInstance.verifyBridgeToken('apm_mt5_custom99887766'), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Mt5BridgeManager enforces token expiry, instant revocation, and encrypted metadata persistence', () => {
  const tmpFile = path.join(os.tmpdir(), `mt5_sec_test_${Date.now()}.json`);
  try {
    const manager = new Mt5BridgeManager(process.cwd(), tmpFile);
    const { token, expiresAtIso } = manager.generateBridgeToken();
    assert.ok(expiresAtIso);
    assert.equal(manager.verifyBridgeToken(token), true);
    assert.equal(manager.getStatus().maskedTokenPreview, `apm_****${token.slice(-4)}`);

    // Encrypted metadata stored on disk must NOT store plaintext maskedTokenPreview outside encryptedMeta
    const rawDisk = fs.readFileSync(tmpFile, 'utf8');
    assert.equal(rawDisk.includes('encryptedMeta'), true);
    assert.equal(rawDisk.includes(token), false);

    // Token expiry check
    manager.setTokenExpirationForTest(new Date(Date.now() - 60_000).toISOString());
    assert.equal(manager.isTokenExpired(), true);
    assert.equal(manager.verifyBridgeToken(token), false);

    // Regenerate and verify instant revocation across disk reload
    const { token: freshToken } = manager.generateBridgeToken();
    assert.equal(manager.verifyBridgeToken(freshToken), true);
    manager.revokeBridgeToken();
    assert.equal(manager.verifyBridgeToken(freshToken), false);
    assert.equal(manager.getStatus().tokenRevoked, true);

    const reloaded = new Mt5BridgeManager(process.cwd(), tmpFile);
    assert.equal(reloaded.verifyBridgeToken(freshToken), false);
    assert.equal(reloaded.getStatus().tokenRevoked, true);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});

test('Mt5BridgeManager enforces Demo-default / Live confirmation, Kill Switch, reconnect telemetry, and strict post-EXECUTED idempotency', async () => {
  const manager = new Mt5BridgeManager();
  assert.equal(manager.getStatus().executionMode, 'demo');

  // Trying to switch to Live without liveSafetyConfirmed fails closed
  assert.throws(() => manager.updateConfig({ executionMode: 'live' }));
  assert.equal(manager.getStatus().executionMode, 'demo');

  // Enable bridge with Demo mode + live heartbeat & snapshot
  manager.updateConfig({ enabled: true, lotMultiplier: 1, minBrokerLots: 0.01 });
  const tStart = new Date().toISOString();
  manager.recordHeartbeat({ login: '123456', server: 'Axi-Demo', isDemoAccount: true }, tStart);
  manager.recordSymbolsSnapshot(
    {
      server: 'Axi-Demo',
      symbols: [
        {
          name: 'XAUUSD',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          spread: 35,
          bid: 2651.0,
          ask: 2651.35,
          stopsLevel: 50,
          marketOpen: true,
        },
        {
          name: 'EURUSD',
          selected: true,
          tradeMode: 'FULL',
          digits: 5,
          point: 0.00001,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          spread: 12,
          bid: 1.085,
          ask: 1.08512,
          stopsLevel: 30,
          marketOpen: true,
        },
      ],
    },
    tStart
  );

  const trade = makeBotTrade({ id: 'idemp_xau_1', symbol: 'XAUUSD', lots: 0.02 });
  const firstBatch = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: trade.id,
        symbol: trade.symbol,
        direction: 'BUY',
        lots: trade.lots,
        stopLoss: 2640,
        takeProfit: 2665,
      },
    ],
    tStart
  );
  assert.equal(firstBatch.length, 1);
  assert.equal(firstBatch[0].status, 'PENDING');

  // Pull & execute the command
  const pulled = manager.pullPendingCommandsForEa(tStart);
  assert.equal(pulled.length, 1);
  manager.acknowledgeCommand({
    id: pulled[0].id,
    success: true,
    ticket: '991122',
    price: 2651.2,
  });

  // Attempting to re-enqueue the exact same tradeRefId OPEN after EXECUTED must be blocked (strict idempotency)
  const duplicateBatch = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: trade.id,
        symbol: trade.symbol,
        direction: 'BUY',
        lots: trade.lots,
        stopLoss: 2640,
        takeProfit: 2665,
      },
    ],
    tStart
  );
  assert.equal(duplicateBatch.length, 0);

  // Kill Switch blocks all subsequent enqueue requests
  manager.updateConfig({ killSwitchActive: true });
  assert.equal(manager.getStatus().killSwitchActive, true);
  assert.equal(manager.getStatus().config.enabled, false);
  const killBlocked = await manager.enqueueCommands([
    {
      action: 'OPEN',
      tradeRefId: 'another_trade',
      symbol: 'EURUSD',
      direction: 'SELL',
      lots: 0.01,
      stopLoss: 1.09,
      takeProfit: 1.08,
    },
  ]);
  assert.equal(killBlocked.length, 0);

  // Reconnect telemetry increments when heartbeat resumes after > 25s offline gap
  const t0 = new Date(Date.now() + 5_000).toISOString();
  const t1 = new Date(Date.now() + 65_000).toISOString(); // 60s later (> 25s)
  manager.recordHeartbeat({ login: '123456', isDemoAccount: true }, t0);
  assert.equal(manager.getStatus(Date.parse(t0)).reconnectCount, 0);
  manager.recordHeartbeat({ login: '123456', isDemoAccount: true }, t1);
  assert.equal(manager.getStatus(Date.parse(t1)).reconnectCount, 1);
});

test('Generated Owner token overrides MT5_BRIDGE_SECRET and revocation invalidates env secret too', () => {
  const prevSecret = process.env.MT5_BRIDGE_SECRET;
  process.env.MT5_BRIDGE_SECRET = 'legacy_env_secret_value_1234';
  try {
    const manager = new Mt5BridgeManager();
    // Env fallback works ONLY before any generated token exists
    assert.equal(manager.getTokenSource(), 'env');
    assert.equal(manager.verifyBridgeToken('legacy_env_secret_value_1234'), true);

    // Generating Owner Panel token makes IT the single active token; env secret is rejected
    const { token } = manager.generateBridgeToken();
    assert.equal(manager.getTokenSource(), 'generated');
    assert.equal(manager.verifyBridgeToken(token), true);
    assert.equal(manager.verifyBridgeToken('legacy_env_secret_value_1234'), false);
    assert.equal(manager.getStatus().envSecretPresent, true);

    // Revoking disables ALL tokens including env secret
    manager.revokeBridgeToken();
    assert.equal(manager.getTokenSource(), 'none');
    assert.equal(manager.isTokenConfigured(), false);
    assert.equal(manager.verifyBridgeToken(token), false);
    assert.equal(manager.verifyBridgeToken('legacy_env_secret_value_1234'), false);
    assert.equal(manager.getStatus().tokenRevoked, true);
  } finally {
    if (prevSecret === undefined) {
      delete process.env.MT5_BRIDGE_SECRET;
    } else {
      process.env.MT5_BRIDGE_SECRET = prevSecret;
    }
  }
});

test('Commands expire after short TTL (EXPIRED), clearCommandQueue clears pending orders while preserving OPEN idempotency', async () => {
  const manager = new Mt5BridgeManager();
  manager.updateConfig({ enabled: true, lotMultiplier: 1, minBrokerLots: 0.01 });

  const t0 = '2026-12-16T10:00:00.000Z';
  manager.recordHeartbeat({ login: '51904821', server: 'Axi-Demo', isDemoAccount: true }, t0);
  manager.recordSymbolsSnapshot(
    {
      server: 'Axi-Demo',
      symbols: [
        {
          name: 'XAUUSD',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          spread: 35,
          bid: 2655.0,
          ask: 2655.35,
          stopsLevel: 50,
          marketOpen: true,
        },
        {
          name: 'EURUSD',
          selected: true,
          tradeMode: 'FULL',
          digits: 5,
          point: 0.00001,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          spread: 15,
          bid: 1.085,
          ask: 1.08515,
          stopsLevel: 30,
          marketOpen: true,
        },
      ],
    },
    t0
  );

  const expiredBatch = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'stale_trade_1',
        symbol: 'XAUUSD',
        direction: 'BUY',
        lots: 0.02,
        stopLoss: 2640,
        takeProfit: 2680,
      },
    ],
    t0,
    90_000
  );
  assert.equal(expiredBatch.length, 1);
  assert.equal(expiredBatch[0].status, 'PENDING');

  // Pull 120 seconds later: must already be marked EXPIRED and NEVER returned to EA
  const tAfter = '2026-12-16T10:02:00.000Z';
  const pulledLate = manager.pullPendingCommandsForEa(tAfter);
  assert.equal(pulledLate.length, 0);
  const statusAfter = manager.getStatus(Date.parse(tAfter));
  assert.equal(statusAfter.expiredCount, 1);
  assert.equal(statusAfter.pendingCount, 0);

  // Refresh heartbeat & snapshot for second batch at tAfter
  manager.recordHeartbeat({ login: '51904821', server: 'Axi-Demo', isDemoAccount: true }, tAfter);
  manager.recordSymbolsSnapshot(
    {
      server: 'Axi-Demo',
      symbols: [
        {
          name: 'EURUSD',
          selected: true,
          tradeMode: 'FULL',
          digits: 5,
          point: 0.00001,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          spread: 15,
          bid: 1.085,
          ask: 1.08515,
          stopsLevel: 30,
          marketOpen: true,
        },
      ],
    },
    tAfter
  );

  // Re-enqueue executed tradeRefId after queue clear must stay idempotent
  const execBatch = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'exec_trade_2',
        symbol: 'EURUSD',
        direction: 'SELL',
        lots: 0.01,
        stopLoss: 1.09,
        takeProfit: 1.08,
      },
    ],
    tAfter
  );
  assert.equal(execBatch.length, 1);
  const pulled = manager.pullPendingCommandsForEa(tAfter);
  manager.acknowledgeCommand({ id: pulled[0].id, success: true, ticket: '777111', price: 1.085 }, tAfter);

  const cleared = manager.clearCommandQueue();
  assert.ok(cleared.clearedCount >= 1);
  assert.equal(manager.getStatus(Date.parse(tAfter)).recentCommands.length, 0);

  // Trying to enqueue same executed OPEN tradeRefId again is still blocked
  const dupAfterClear = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'exec_trade_2',
        symbol: 'EURUSD',
        direction: 'SELL',
        lots: 0.01,
        stopLoss: 1.09,
        takeProfit: 1.08,
      },
    ],
    tAfter
  );
  assert.equal(dupAfterClear.length, 0);
});

test('generateMt5EaSource includes SYMBOL_TRADE_MODE tradability check, Market Watch discovery, and Axi multi-market aliases', () => {
  const src = generateMt5EaSource('https://apmtradinglab.run.app');
  assert.ok(src.includes('SYMBOL_TRADE_MODE_DISABLED'));
  assert.ok(src.includes('ExportBrokerSymbols'));
  assert.ok(src.includes('/api/mt5/symbols'));
  assert.ok(src.includes('SymbolSelect('));
  assert.ok(src.includes('MT5 Error'));
  assert.ok(src.includes('NAS100'));
  assert.ok(src.includes('XTIUSD'));
  assert.ok(src.includes('XBRUSD'));
  assert.ok(src.includes('GER40'));
  assert.ok(src.includes('input bool   InpDemoOnlyGuard     = true;'));
  assert.ok(src.includes('input string InpBridgeToken       = "";'));
});

test('Mt5BridgeManager blocks offline bridge, stale snapshots, untradable symbols, invalid stopsLevel/spread, and resolves real Axi aliases only from snapshot', async () => {
  const manager = new Mt5BridgeManager();
  manager.updateConfig({ enabled: true, mode: 'ea_bridge', lotMultiplier: 1, minBrokerLots: 0.01 });

  // 1. Offline bridge blocks queuing immediately (status=FAILED, never accumulates PENDING)
  const offlineRes = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'off_1',
        symbol: 'XAUUSD',
        direction: 'BUY',
        lots: 0.01,
        stopLoss: 2640,
        takeProfit: 2680,
      },
    ],
    '2026-12-16T12:00:00.000Z'
  );
  assert.equal(offlineRes.length, 1);
  assert.equal(offlineRes[0].status, 'FAILED');
  assert.ok(offlineRes[0].errorMessage.includes('Bridge MT5 offline'));

  // 2. Heartbeat online without snapshot blocks queuing (NON VERIFICATO)
  const tOnline = '2026-12-16T12:01:00.000Z';
  manager.recordHeartbeat({ login: '51904821', server: 'Axi-Demo', isDemoAccount: true }, tOnline);
  const noSnapRes = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'nosnap_1',
        symbol: 'XAUUSD',
        direction: 'BUY',
        lots: 0.01,
        stopLoss: 2640,
        takeProfit: 2680,
      },
    ],
    tOnline
  );
  assert.equal(noSnapRes[0].status, 'FAILED');
  assert.ok(noSnapRes[0].errorMessage.includes('Snapshot simboli'));

  // 3. Stale snapshot (> 180s) blocks queuing
  manager.recordSymbolsSnapshot(
    {
      server: 'Axi-Demo',
      symbols: [
        {
          name: 'XAUUSD',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          spread: 30,
          bid: 2650,
          ask: 2650.3,
          stopsLevel: 50,
          marketOpen: true,
        },
      ],
    },
    '2026-12-16T11:55:00.000Z' // 6 min old relative to tOnline
  );
  const staleSnapRes = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'stalesnap_1',
        symbol: 'XAUUSD',
        direction: 'BUY',
        lots: 0.01,
        stopLoss: 2640,
        takeProfit: 2680,
      },
    ],
    tOnline
  );
  assert.equal(staleSnapRes[0].status, 'FAILED');
  assert.ok(staleSnapRes[0].errorMessage.includes('scaduto'));

  // 4. Fresh snapshot with realistic Axi symbols: NASDAQ -> USTEC.pro, USOIL -> WTI, UKOIL disabled, SPX500 closed, BTCUSD not in Market Watch
  manager.recordSymbolsSnapshot(
    {
      server: 'Axi-Demo',
      symbols: [
        {
          name: 'USTEC.pro',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.1,
          volumeMax: 50,
          volumeStep: 0.05,
          spread: 150,
          bid: 21500,
          ask: 21501.5,
          stopsLevel: 200,
          marketOpen: true,
        },
        {
          name: 'WTI',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.01,
          volumeMax: 50,
          volumeStep: 0.01,
          spread: 30,
          bid: 70.0,
          ask: 70.3,
          stopsLevel: 20,
          marketOpen: true,
        },
        {
          name: 'BRENT',
          selected: true,
          tradeMode: 'DISABLED',
          digits: 2,
          point: 0.01,
          volumeMin: 0.01,
          volumeMax: 50,
          volumeStep: 0.01,
          spread: 30,
          bid: 73.0,
          ask: 73.3,
          stopsLevel: 50,
          marketOpen: true,
        },
        {
          name: 'US500',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.1,
          volumeMax: 50,
          volumeStep: 0.1,
          spread: 50,
          bid: 0,
          ask: 0,
          stopsLevel: 50,
          marketOpen: false,
        },
        {
          name: 'BTCUSD',
          selected: false,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.01,
          volumeMax: 10,
          volumeStep: 0.01,
          spread: 400,
          bid: 95000,
          ask: 95004,
          stopsLevel: 50,
          marketOpen: true,
        },
      ],
    },
    tOnline
  );

  // Verified alias resolution + volumeStep/minLot normalization (USTEC.pro min=0.1, step=0.05)
  const nasMap = manager.resolveVerifiedBrokerSymbol('NASDAQ', Date.parse(tOnline));
  assert.equal(nasMap.status, 'VERIFIED_TRADABLE');
  assert.equal(nasMap.brokerSymbol, 'USTEC.pro');

  const nasOk = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'nas_ok_1',
        symbol: 'NASDAQ',
        direction: 'BUY',
        lots: 0.02, // normalized up to min=0.1
        stopLoss: 21450,
        takeProfit: 21600,
      },
    ],
    tOnline
  );
  assert.equal(nasOk[0].status, 'PENDING');
  assert.equal(nasOk[0].mt5Symbol, 'USTEC.pro');
  assert.equal(nasOk[0].lots, 0.1);

  // Unverified / disabled / market-closed / not-in-Market-Watch symbols are rejected before queue
  const blockedMixed = await manager.enqueueCommands(
    [
      { action: 'OPEN', tradeRefId: 'b1', symbol: 'UKOIL', direction: 'BUY', lots: 0.01, stopLoss: 71, takeProfit: 76 },
      { action: 'OPEN', tradeRefId: 'b2', symbol: 'SP500', direction: 'BUY', lots: 0.1, stopLoss: 5900, takeProfit: 6050 },
      { action: 'OPEN', tradeRefId: 'b3', symbol: 'BTCUSD', direction: 'BUY', lots: 0.01, stopLoss: 94000, takeProfit: 97000 },
      { action: 'OPEN', tradeRefId: 'b4', symbol: 'SOLUSD', direction: 'BUY', lots: 0.01, stopLoss: 190, takeProfit: 220 },
    ],
    tOnline
  );
  assert.equal(blockedMixed.length, 4);
  for (const item of blockedMixed) {
    assert.equal(item.status, 'FAILED');
    assert.ok(item.errorMessage.startsWith('BLOCCATO:'));
  }

  // StopsLevel violation & spread violation blocked before queue
  const badStops = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'bad_sl_1',
        symbol: 'NASDAQ',
        direction: 'BUY',
        lots: 0.1,
        stopLoss: 21501.0, // only 50 pt from ask=21501.5, stopsLevel=200 pt!
        takeProfit: 21600,
      },
      {
        action: 'OPEN',
        tradeRefId: 'bad_spread_1',
        symbol: 'USOIL',
        direction: 'BUY',
        lots: 0.01,
        stopLoss: 69.9, // WTI ask=70.3, ref-SL=0.40 -> 40pt; spread=30pt -> > 60% of 40pt!
        takeProfit: 72.0,
      },
    ],
    tOnline
  );
  assert.equal(badStops[0].status, 'FAILED');
  assert.ok(badStops[0].errorMessage.includes('troppo vicino'));
  assert.equal(badStops[1].status, 'FAILED');
  assert.ok(badStops[1].errorMessage.includes('Spread broker troppo elevato'));

  // Italian MT5 Retcode translation
  const ackFail = manager.acknowledgeCommand(
    {
      id: nasOk[0].id,
      success: false,
      error: 'MT5 Error 10018: Market closed',
    },
    tOnline
  );
  assert.equal(ackFail?.status, 'FAILED');
  assert.ok(ackFail?.errorMessage.includes('Mercato chiuso'));
  assert.ok(formatMt5Retcode(10027).includes('AlgoTrading disabilitato'));
});

test('Mt5BridgeManager resolves exact Axi broker symbols (Futures .fs and Crypto dashes) cleanly', () => {
  const manager = new Mt5BridgeManager();
  manager.updateConfig({ enabled: true, mode: 'ea_bridge' });
  const nowIso = new Date().toISOString();
  manager.recordHeartbeat(
    {
      login: '778899',
      server: 'Axi-US50-Demo',
      company: 'Axi',
      currency: 'EUR',
      balance: 1000,
      equity: 1000,
      isDemoAccount: true,
    },
    nowIso
  );

  const axiSymbols = [
    'XAUAUD',
    'XAUEUR',
    'XAUGBP',
    'WTI.fs',
    'BRENT.fs',
    'NATGAS.fs',
    'COPPER.fs',
    'SOYBEAN.fs',
    'COFFEE.fs',
    'COCOA.fs',
    'NAS100.fs',
    'S&P.fs',
    'DAX40.fs',
    'DJ30.fs',
    'FT100.fs',
    'VIX.fs',
    'CAC40.fs',
    'CHINA50.fs',
    'EUSTX50.fs',
    'HSI.fs',
    'NK225.fs',
    'SPI200.fs',
    'USDINDEX.fs',
    'SOL-USD',
    'BNB-USD',
    'DOGUSD',
    'AVAX-USD',
    'LNKUSD',
    'UNI-USD',
    'AAVE-USD',
    'MKR-USD',
    'CRV-USD',
    'BTC-JPY',
    'LTC-JPY',
  ];

  manager.recordSymbolsSnapshot(
    {
      server: 'Axi-US50-Demo',
      symbols: axiSymbols.map((name) => ({
        name,
        description: `Axi ${name}`,
        selected: true,
        tradeMode: 'FULL',
        digits: 2,
        point: 0.01,
        volumeMin: 0.01,
        volumeMax: 100,
        volumeStep: 0.01,
        spread: 10,
        bid: 100,
        ask: 100.1,
        stopsLevel: 10,
        marketOpen: true,
      })),
    },
    nowIso
  );

  const expectedPairs: Array<[string, string]> = [
    ['XAUAUD', 'XAUAUD'],
    ['XAUEUR', 'XAUEUR'],
    ['XAUGBP', 'XAUGBP'],
    ['USOIL', 'WTI.fs'],
    ['UKOIL', 'BRENT.fs'],
    ['NATGAS', 'NATGAS.fs'],
    ['COPPER', 'COPPER.fs'],
    ['SOYBEAN', 'SOYBEAN.fs'],
    ['COFFEE', 'COFFEE.fs'],
    ['COCOA', 'COCOA.fs'],
    ['NASDAQ', 'NAS100.fs'],
    ['SP500', 'S&P.fs'],
    ['DAX40', 'DAX40.fs'],
    ['DJ30', 'DJ30.fs'],
    ['FT100', 'FT100.fs'],
    ['VIX', 'VIX.fs'],
    ['CAC40', 'CAC40.fs'],
    ['CHINA50', 'CHINA50.fs'],
    ['EUSTX50', 'EUSTX50.fs'],
    ['HSI', 'HSI.fs'],
    ['NK225', 'NK225.fs'],
    ['SPI200', 'SPI200.fs'],
    ['USDINDEX', 'USDINDEX.fs'],
    ['SOLUSD', 'SOL-USD'],
    ['BNBUSD', 'BNB-USD'],
    ['DOGEUSD', 'DOGUSD'],
    ['AVAXUSD', 'AVAX-USD'],
    ['LINKUSD', 'LNKUSD'],
    ['UNIUSD', 'UNI-USD'],
    ['AAVEUSD', 'AAVE-USD'],
    ['MKRUSD', 'MKR-USD'],
    ['CRVUSD', 'CRV-USD'],
    ['BTCJPY', 'BTC-JPY'],
    ['LTCJPY', 'LTC-JPY'],
  ];

  const mappings = manager.getStatus().siteSymbolMappings ?? [];
  const byApp = new Map(mappings.map((m) => [m.appSymbol, m]));

  for (const [appSym, expectedAxiSym] of expectedPairs) {
    const resolved = byApp.get(appSym);
    assert.ok(resolved, `Expected mapping entry for ${appSym}`);
    assert.equal(resolved.brokerSymbol, expectedAxiSym, `Expected ${appSym} -> ${expectedAxiSym}`);
    assert.equal(resolved.status, 'VERIFIED_TRADABLE');
  }
});

test('MetaApi helpers build regional client URLs safely and syncMetaApiAccount uses discovered region + symbols', async () => {
  assert.equal(buildMetaApiClientBaseUrl('london'), 'https://mt-client-api-v1.london.agiliumtrade.ai');
  assert.equal(buildMetaApiClientBaseUrl('new-york'), 'https://mt-client-api-v1.new-york.agiliumtrade.ai');
  // Invalid / SSRF-like region values strictly fall back to default host
  assert.equal(buildMetaApiClientBaseUrl('evil.com/x#'), 'https://mt-client-api-v1.agiliumtrade.ag');
  assert.equal(buildMetaApiClientBaseUrl(''), 'https://mt-client-api-v1.agiliumtrade.ag');

  assert.equal(cleanEnvSecret(' "Bearer tok_abc123" '), 'tok_abc123');
  assert.equal(cleanEnvSecret('MY_METAAPI_TOKEN'), '');

  const prevToken = process.env.METAAPI_TOKEN;
  const prevAcc = process.env.METAAPI_ACCOUNT_ID;
  const prevFetch = globalThis.fetch;

  const calledUrls: string[] = [];
  const validMockJwt =
    'eyJhbGciOiJSUzUxMiIsInR5cCI6IkpXVCJ9.eyJfaWQiOiJ0ZXN0X3VzZXJfMTIzNDU2Nzg5MCJ9.mock_signature_abcdef1234567890';
  process.env.METAAPI_TOKEN = `"${validMockJwt}"`;
  // Simulate user accidentally putting 6-digit MT5 login in METAAPI_ACCOUNT_ID -> must fall back to valid UUID
  process.env.METAAPI_ACCOUNT_ID = '327175';

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calledUrls.push(url);
    // Simulate Provisioning API blocked by egress proxy (502 tunnel) -> must auto-probe london/new-york directly
    if (url.includes('mt-provisioning-api-v1.agiliumtrade.ag')) {
      throw new TypeError('fetch failed: Proxy response (502)');
    }
    if (url.includes('mt-client-api-v1.london.agiliumtrade.ai/users/current/accounts/1727b71c-f15d-4a3f-8b2d-49ec28a0d4db/account-information')) {
      return new Response(
        JSON.stringify({
          login: '51904821',
          server: 'Axi-US03-Demo',
          broker: 'Axi',
          currency: 'EUR',
          balance: 1500,
          equity: 1512.5,
          margin: 25,
          freeMargin: 1487.5,
          leverage: 500,
          tradeAllowed: true,
          type: 'ACCOUNT_TRADE_MODE_DEMO',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('mt-client-api-v1.london.agiliumtrade.ai/users/current/accounts/1727b71c-f15d-4a3f-8b2d-49ec28a0d4db/positions')) {
      return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (url.includes('mt-client-api-v1.london.agiliumtrade.ai/users/current/accounts/1727b71c-f15d-4a3f-8b2d-49ec28a0d4db/symbols')) {
      return new Response(JSON.stringify(['XAUUSD', 'EURUSD', 'NAS100.fs', 'DJ30.fs']), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
  }) as typeof fetch;

  try {
    const manager = new Mt5BridgeManager();
    manager.updateConfig({ enabled: true, mode: 'metaapi' });
    const account = await manager.syncMetaApiAccount();
    assert.equal(account.server, 'Axi-US03-Demo');
    assert.equal(account.balance, 1500);
    assert.equal(account.isDemoAccount, true);

    const status = manager.getStatus();
    assert.equal(status.connected, true);
    assert.equal(status.metaapiConfigured, true);
    assert.equal(status.metaapiAccountIdConfigured, true);
    assert.equal(status.metaapiAccountIdPreview, '1727b71c…d4db');
    assert.equal(status.metaapiRegion, 'london');
    assert.equal(status.metaapiConnectionStatus, 'CONNECTED');
    assert.ok(calledUrls.some((u) => u.includes('mt-client-api-v1.london.agiliumtrade.ai')));
    assert.ok((status.symbolsSnapshot?.symbols.length ?? 0) >= 4);

    // Also verify invalid 6-char METAAPI_TOKEN is flagged cleanly instead of falsely shown as active
    process.env.METAAPI_TOKEN = '327175';
    const badStatus = manager.getStatus();
    assert.equal(badStatus.metaapiConfigured, false);
    assert.ok(badStatus.lastError.includes('non è un token JWT MetaApi valido'));
  } finally {
    globalThis.fetch = prevFetch;
    if (prevToken === undefined) delete process.env.METAAPI_TOKEN;
    else process.env.METAAPI_TOKEN = prevToken;
    if (prevAcc === undefined) delete process.env.METAAPI_ACCOUNT_ID;
    else process.env.METAAPI_ACCOUNT_ID = prevAcc;
  }
});

test('MetaApi supports account-scoped JWTs (extracts accountId, handles provisioning 403 fallback & reader-only deploy)', async () => {
  const scopedAccountId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const payloadB64 = Buffer.from(
    JSON.stringify({
      _id: 'mock_user',
      accessRules: [
        {
          id: 'trading-account-management-api',
          roles: ['reader'],
          resources: [`account:$USER_ID$:${scopedAccountId}`],
        },
        {
          id: 'metaapi-rest-api',
          roles: ['reader', 'writer'],
          resources: [`account:$USER_ID$:${scopedAccountId}`],
        },
      ],
    })
  ).toString('base64url');
  const scopedJwt = `eyJhbGciOiJSUzUxMiIsInR5cCI6IkpXVCJ9.${payloadB64}.mock_sig_1234567890abcdef`;

  assert.equal(extractScopedMetaApiAccountIdFromToken(scopedJwt), scopedAccountId);
  assert.equal(extractScopedMetaApiAccountIdFromToken('not-a-jwt'), null);

  const prevToken = process.env.METAAPI_TOKEN;
  const prevAcc = process.env.METAAPI_ACCOUNT_ID;
  const prevFetch = globalThis.fetch;

  process.env.METAAPI_TOKEN = scopedJwt;
  delete process.env.METAAPI_ACCOUNT_ID;

  try {
    // 1. Provisioning returns 403 -> falls back to direct regional client API probe using scoped accountId
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('mt-provisioning-api-v1.agiliumtrade.ag')) {
        return new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 });
      }
      if (url.includes(`mt-client-api-v1.new-york.agiliumtrade.ai/users/current/accounts/${scopedAccountId}/account-information`)) {
        return new Response(
          JSON.stringify({
            login: '51904821',
            server: 'Axi-US03-Demo',
            broker: 'Axi',
            currency: 'EUR',
            balance: 2000,
            equity: 2000,
            margin: 0,
            freeMargin: 2000,
            leverage: 500,
            tradeAllowed: true,
            type: 'ACCOUNT_TRADE_MODE_DEMO',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes(`mt-client-api-v1.new-york.agiliumtrade.ai/users/current/accounts/${scopedAccountId}/positions`)) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes(`mt-client-api-v1.new-york.agiliumtrade.ai/users/current/accounts/${scopedAccountId}/symbols`)) {
        return new Response(JSON.stringify(['XAUUSD', 'EURUSD']), { status: 200 });
      }
      return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
    }) as typeof fetch;

    const manager = new Mt5BridgeManager();
    manager.updateConfig({ enabled: true, mode: 'metaapi' });
    const acc = await manager.syncMetaApiAccount();
    assert.equal(acc.balance, 2000);
    assert.equal(manager.getStatus().metaapiAccountIdPreview, 'aaaaaaaa…eeee');
    assert.equal(manager.getStatus().metaapiRegion, 'new-york');

    // 2. Account is UNDEPLOYED and token is reader-only -> /deploy returns 403 -> clear user guidance
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith(`/users/current/accounts/${scopedAccountId}`)) {
        return new Response(
          JSON.stringify({
            _id: scopedAccountId,
            region: 'london',
            state: 'UNDEPLOYED',
            connectionStatus: 'DISCONNECTED',
          }),
          { status: 200 }
        );
      }
      if (url.endsWith(`/users/current/accounts/${scopedAccountId}/deploy`)) {
        return new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 });
      }
      return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
    }) as typeof fetch;

    const manager2 = new Mt5BridgeManager();
    manager2.updateConfig({ enabled: true, mode: 'metaapi' });
    await assert.rejects(
      () => manager2.syncMetaApiAccount(),
      /sola lettura sull'account management.*Deploy/i
    );
  } finally {
    globalThis.fetch = prevFetch;
    if (prevToken === undefined) delete process.env.METAAPI_TOKEN;
    else process.env.METAAPI_TOKEN = prevToken;
    if (prevAcc === undefined) delete process.env.METAAPI_ACCOUNT_ID;
    else process.env.METAAPI_ACCOUNT_ID = prevAcc;
  }
});

test('reanchorLevelsToBrokerPrice preserves exact SL/TP geometry across 43000->43400 broker basis and blocks >3.5% drift', () => {
  // Exact user scenario: signal BUY at 43000 (SL 42500, TP 44000), Axi MT5 live Ask = 43400 (+400 pts = 0.93%)
  const buyRes = reanchorLevelsToBrokerPrice({
    direction: 'BUY',
    signalEntry: 43000,
    stopLoss: 42500,
    takeProfit: 44000,
    brokerPrice: 43400,
    digits: 2,
  });
  assert.equal(buyRes.reanchored, true);
  assert.equal(buyRes.driftedTooFar, false);
  assert.equal(buyRes.stopLoss, 42900);
  assert.equal(buyRes.takeProfit, 44400);
  assert.equal(buyRes.shiftApplied, 400);

  // SELL scenario with same +400 broker basis
  const sellRes = reanchorLevelsToBrokerPrice({
    direction: 'SELL',
    signalEntry: 43000,
    stopLoss: 43500,
    takeProfit: 42000,
    brokerPrice: 43400,
    digits: 2,
  });
  assert.equal(sellRes.reanchored, true);
  assert.equal(sellRes.stopLoss, 43900);
  assert.equal(sellRes.takeProfit, 42400);

  // Extreme mismatch (>3.5% drift) must flag driftedTooFar and refuse blind shifting
  const extreme = reanchorLevelsToBrokerPrice({
    direction: 'BUY',
    signalEntry: 43000,
    stopLoss: 42500,
    takeProfit: 44000,
    brokerPrice: 46000,
    digits: 2,
  });
  assert.equal(extreme.driftedTooFar, true);
  assert.equal(extreme.reanchored, false);
});

test('EA Bridge re-anchors DJ30 43000->43400 at enqueue, emits 9th refEntry field, and includes EA tick re-anchor guard', async () => {
  const manager = new Mt5BridgeManager();
  manager.updateConfig({ enabled: true, mode: 'ea_bridge', lotMultiplier: 1, minBrokerLots: 0.01 });
  const t0 = new Date().toISOString();
  manager.recordHeartbeat({ login: '51904821', server: 'Axi-Demo', isDemoAccount: true }, t0);
  manager.recordSymbolsSnapshot(
    {
      server: 'Axi-Demo',
      symbols: [
        {
          name: 'DJ30.fs',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          spread: 100,
          bid: 43399,
          ask: 43400,
          stopsLevel: 50,
          marketOpen: true,
        },
      ],
    },
    t0
  );

  const created = await manager.enqueueCommands(
    [
      {
        action: 'OPEN',
        tradeRefId: 'dj30_basis_trade_1',
        symbol: 'DJ30',
        direction: 'BUY',
        lots: 0.02,
        entryPrice: 43000,
        stopLoss: 42500,
        takeProfit: 44000,
      },
    ],
    t0
  );
  assert.equal(created.length, 1);
  assert.equal(created[0].status, 'PENDING');
  assert.equal(created[0].mt5Symbol, 'DJ30.fs');
  assert.equal(created[0].stopLoss, 42900);
  assert.equal(created[0].takeProfit, 44400);
  assert.equal(created[0].referenceEntryPrice, 43400);

  const wireLine = manager.formatCommandsAsLines(created);
  const fields = wireLine.split('|');
  assert.equal(fields.length, 9);
  assert.equal(fields[6], '42900');
  assert.equal(fields[7], '44400');
  assert.equal(fields[8], '43400');

  const eaSource = generateMt5EaSource('https://example.com');
  assert.ok(eaSource.includes('double refEntry = (ArraySize(parts) >= 9)'));
  assert.ok(eaSource.includes('double liveExecPrice = (dir == "BUY") ? curTick.ask : curTick.bid;'));
});

test('MetaApi Cloud fetches live /current-price, populates quotes, re-anchors SL/TP before /trade, and records executedPrice', async () => {
  const prevFetch = globalThis.fetch;
  const prevToken = process.env.METAAPI_TOKEN;
  const prevAcc = process.env.METAAPI_ACCOUNT_ID;
  const scopedAccountId = 'bbbbbbbb-1111-2222-3333-444444444444';
  const payloadB64 = Buffer.from(
    JSON.stringify({
      accessRules: [{ id: 'metaapi-rest-api', resources: [`account:user:${scopedAccountId}`] }],
    }),
    'utf8'
  ).toString('base64url');
  const fakeJwt = `eyJhbGciOiJSUzUxMiJ9.${payloadB64}.sig`;

  let sentTradeBody: Record<string, unknown> | null = null;

  try {
    process.env.METAAPI_TOKEN = fakeJwt;
    delete process.env.METAAPI_ACCOUNT_ID;

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('mt-provisioning-api-v1')) {
        return new Response(
          JSON.stringify({
            _id: scopedAccountId,
            region: 'london',
            state: 'DEPLOYED',
            connectionStatus: 'CONNECTED',
          }),
          { status: 200 }
        );
      }
      if (url.endsWith(`/accounts/${scopedAccountId}/account-information`)) {
        return new Response(
          JSON.stringify({
            login: '51904821',
            server: 'Axi-US03-Demo',
            broker: 'Axi',
            currency: 'EUR',
            balance: 2000,
            equity: 2000,
            margin: 0,
            freeMargin: 2000,
            leverage: 500,
            tradeAllowed: true,
            type: 'ACCOUNT_TRADE_MODE_DEMO',
          }),
          { status: 200 }
        );
      }
      if (url.endsWith(`/accounts/${scopedAccountId}/positions`)) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.endsWith(`/accounts/${scopedAccountId}/symbols`)) {
        return new Response(JSON.stringify(['DJ30.fs', 'XAUUSD']), { status: 200 });
      }
      if (url.includes(`/symbols/DJ30.fs/current-price`)) {
        return new Response(JSON.stringify({ bid: 43398, ask: 43400 }), { status: 200 });
      }
      if (url.includes(`/symbols/XAUUSD/current-price`)) {
        return new Response(JSON.stringify({ bid: 3695.0, ask: 3695.4 }), { status: 200 });
      }
      if (url.endsWith(`/accounts/${scopedAccountId}/trade`)) {
        sentTradeBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            numericCode: 10009,
            orderId: '777888',
            positionId: '777888',
            price: 43400,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
    }) as typeof fetch;

    const manager = new Mt5BridgeManager();
    manager.updateConfig({ enabled: true, mode: 'metaapi', lotMultiplier: 1, minBrokerLots: 0.01 });
    await manager.syncMetaApiAccount();

    const status = manager.getStatus();
    const dj30Mapping = status.siteSymbolMappings?.find((m) => m.appSymbol === 'DJ30');
    assert.ok(dj30Mapping);
    assert.equal(dj30Mapping.brokerSymbol, 'DJ30.fs');
    assert.equal(dj30Mapping.bid, 43398);
    assert.equal(dj30Mapping.ask, 43400);

    const created = await manager.enqueueCommands([
      {
        action: 'OPEN',
        tradeRefId: 'metaapi_dj30_1',
        symbol: 'DJ30',
        direction: 'BUY',
        lots: 0.02,
        entryPrice: 43000,
        stopLoss: 42500,
        takeProfit: 44000,
      },
    ]);
    assert.equal(created.length, 1);
    assert.equal(created[0].status, 'EXECUTED');
    assert.equal(created[0].executedPrice, 43400);
    assert.equal(created[0].stopLoss, 42900);
    assert.equal(created[0].takeProfit, 44400);
    assert.ok(sentTradeBody !== null);
    const bodyObj = sentTradeBody as Record<string, unknown>;
    assert.equal(bodyObj.symbol, 'DJ30.fs');
    assert.equal(bodyObj.stopLoss, 42900);
    assert.equal(bodyObj.takeProfit, 44400);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevToken === undefined) delete process.env.METAAPI_TOKEN;
    else process.env.METAAPI_TOKEN = prevToken;
    if (prevAcc === undefined) delete process.env.METAAPI_ACCOUNT_ID;
    else process.env.METAAPI_ACCOUNT_ID = prevAcc;
  }
});

test('applyMt5BrokerQuotesToAssets and reconcileBotTradesWithMt5 keep site assets & open bot trades synced to MT5 43400 fill', () => {
  const baseBars = Array.from({ length: 20 }, (_, i) => ({
    timeLabel: `${10 + i}:00`,
    open: 42950 + i * 2,
    high: 42980 + i * 2,
    low: 42930 + i * 2,
    close: 42962 + i * 2,
    volume: 100,
  }));
  const dj30Asset: MarketAsset = {
    symbol: 'DJ30',
    tvSymbol: 'OANDA:US30USD',
    name: 'Dow Jones 30',
    category: 'Azioni',
    timeframe: '1H',
    price: 43000,
    changePct24h: 0.4,
    decimals: 2,
    bias: 'Rialzista',
    structure: 'Pullback su EMA/Supporto',
    trendStrength: 72,
    staticSupport: [42800, 42600, 42400],
    staticResistance: [43200, 43400, 43600],
    dynamicEma20: 42960,
    dynamicEma50: 42900,
    rsi14: 58,
    volumeRatio: 1.2,
    unitType: 'Contratti / Once',
    contractSize: 1,
    observationZone: '42950 - 43000',
    invalidationLevel: 42500,
    targetZone: 44000,
    theoreticalRR: 2.0,
    sessions: [],
    conditions: [],
    educationalNote: '',
    bars: baseBars,
  };

  const mt5Status = {
    connected: true,
    config: {
      enabled: true,
      mode: 'metaapi' as const,
      lotMultiplier: 1,
      minBrokerLots: 0.01,
      symbolSuffix: '',
      symbolAliases: {},
    },
    tokenConfigured: false,
    tokenSource: 'none' as const,
    metaapiConfigured: true,
    capitalConfigured: false,
    account: {
      loginMasked: '***4821',
      server: 'Axi-US03-Demo',
      company: 'Axi',
      currency: 'EUR',
      balance: 2000,
      equity: 2000,
      margin: 50,
      freeMargin: 1950,
      leverage: 500,
      profit: 0,
      tradeAllowed: true,
      isDemoAccount: true,
      openPositions: [
        {
          ticket: '777888',
          symbol: 'DJ30.fs',
          direction: 'BUY' as const,
          volume: 0.02,
          openPrice: 43400,
          currentPrice: 43410,
          sl: 42900,
          tp: 44400,
          profit: 2,
          comment: 'APM_dj30tag',
        },
      ],
      lastHeartbeatIso: new Date().toISOString(),
    },
    pendingCount: 0,
    recentCommands: [
      {
        id: 'cmd_1',
        action: 'OPEN' as const,
        tradeRefId: 'bot_dj30_1',
        commentTag: 'APM_dj30tag',
        appSymbol: 'DJ30',
        mt5Symbol: 'DJ30.fs',
        direction: 'BUY' as const,
        lots: 0.02,
        stopLoss: 42900,
        takeProfit: 44400,
        referenceEntryPrice: 43400,
        status: 'EXECUTED' as const,
        ticket: '777888',
        executedPrice: 43400,
        errorMessage: '',
        createdAtIso: new Date().toISOString(),
        updatedAtIso: new Date().toISOString(),
      },
    ],
    lastError: '',
    siteSymbolMappings: [
      {
        appSymbol: 'DJ30',
        brokerSymbol: 'DJ30.fs',
        status: 'VERIFIED_TRADABLE' as const,
        statusLabel: 'Verificato Tradabile',
        presentOnBroker: true,
        inMarketWatch: true,
        isTradable: true,
        marketOpen: true,
        spread: 100,
        digits: 2,
        volumeMin: 0.01,
        volumeMax: 100,
        volumeStep: 0.01,
        stopsLevel: 50,
        bid: 43399,
        ask: 43401,
        reason: '',
      },
    ],
  };

  const overlaid = applyMt5BrokerQuotesToAssets([dj30Asset], mt5Status);
  assert.equal(overlaid[0].price, 43400);
  assert.ok(overlaid[0].bars && overlaid[0].bars[overlaid[0].bars.length - 1].close === 43400);

  const openTrade = makeBotTrade({
    id: 'bot_dj30_1',
    symbol: 'DJ30',
    direction: 'Rialzista',
    entryPrice: 43000,
    stopLoss: 42500,
    takeProfit: 44000,
    status: 'OPEN',
  });
  const reconciled = reconcileBotTradesWithMt5([openTrade], mt5Status);
  assert.equal(reconciled.changedTrades.length, 1);
  assert.equal(reconciled.trades[0].entryPrice, 43400);
  assert.equal(reconciled.trades[0].stopLoss, 42900);
  assert.equal(reconciled.trades[0].takeProfit, 44400);
  assert.equal(reconciled.trades[0].plannedRR, 2);
});

test('GET /api/mt5/ea-download strictly blocks delegated viewers and non-owners (401/403) and serves .mq5 only to verified founder', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const configRaw = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf8')
  ) as { projectId: string };
  const projectId = configRaw.projectId;
  const kid = 'test-rsa-kid-1';

  const signJwt = (email: string, emailVerified: boolean) => {
    const nowSec = Math.floor(Date.now() / 1000);
    const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid })).toString('base64url');
    const payloadB64 = Buffer.from(
      JSON.stringify({
        aud: projectId,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: `uid_${email.replace(/[^a-z0-9]/gi, '_')}`,
        iat: nowSec - 10,
        exp: nowSec + 3600,
        email,
        email_verified: emailVerified,
      })
    ).toString('base64url');
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${headerB64}.${payloadB64}`);
    signer.end();
    const sigB64 = signer.sign(privateKey).toString('base64url');
    return `${headerB64}.${payloadB64}.${sigB64}`;
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('securetoken@system.gserviceaccount.com')) {
      return new Response(JSON.stringify({ [kid]: publicKey }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=3600' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  const app = express();
  app.use(express.json());
  registerMt5Routes(app);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. Unauthenticated request -> 401
    const unauthRes = await originalFetch(`${baseUrl}/api/mt5/ea-download`);
    assert.equal(unauthRes.status, 401);

    // 2. Delegated viewer Riccardo -> 403 on EA download & MT5 status
    const riccardoToken = signJwt('riccardocavallantirc@gmail.com', true);
    const riccardoEaRes = await originalFetch(`${baseUrl}/api/mt5/ea-download`, {
      headers: { Authorization: `Bearer ${riccardoToken}` },
    });
    assert.equal(riccardoEaRes.status, 403);
    const riccardoStatusRes = await originalFetch(`${baseUrl}/api/mt5/status`, {
      headers: { Authorization: `Bearer ${riccardoToken}` },
    });
    assert.equal(riccardoStatusRes.status, 403);

    // 3. Delegated viewer Paolo -> 403 on EA download
    const paoloToken = signJwt('qwertypaolo27@gmail.com', true);
    const paoloEaRes = await originalFetch(`${baseUrl}/api/mt5/ea-download`, {
      headers: { Authorization: `Bearer ${paoloToken}` },
    });
    assert.equal(paoloEaRes.status, 403);

    // 4. Unverified owner email -> 403
    const unverifiedOwnerToken = signJwt('alex.p.minea@gmail.com', false);
    const unverifiedRes = await originalFetch(`${baseUrl}/api/mt5/ea-download`, {
      headers: { Authorization: `Bearer ${unverifiedOwnerToken}` },
    });
    assert.equal(unverifiedRes.status, 403);

    // 5. Verified founder -> 200 + valid .mq5 attachment + no-store
    const ownerToken = signJwt('alex.p.minea@gmail.com', true);
    const ownerEaRes = await originalFetch(`${baseUrl}/api/mt5/ea-download`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(ownerEaRes.status, 200);
    assert.ok(
      (ownerEaRes.headers.get('content-disposition') ?? '').includes('APMTradingLab_MT5_Bridge.mq5')
    );
    assert.ok((ownerEaRes.headers.get('cache-control') ?? '').includes('no-store'));
    const body = await ownerEaRes.text();
    assert.ok(body.includes('APMTradingLab_MT5_Bridge.mq5'));
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Mt5BridgeManager preserves PU Prime specs, quoteStatus, zero prices for unavailable symbols, and EA spec exports', () => {
  const manager = new Mt5BridgeManager();
  manager.updateConfig({ enabled: true, mode: 'ea_bridge' });
  const nowIso = new Date().toISOString();

  // Before first tick/snapshot: no fabricated prices
  const offlineMapping = manager.resolveVerifiedBrokerSymbol('XAUUSD', Date.parse(nowIso));
  assert.equal(offlineMapping.bid, 0);
  assert.equal(offlineMapping.ask, 0);
  assert.equal(offlineMapping.quoteStatus, 'OFFLINE');
  assert.ok((offlineMapping.reason ?? '').includes('Caricamento dati reali PU Prime'));

  manager.recordHeartbeat(
    {
      login: '881122',
      server: 'PUPrime-Demo',
      company: 'PU Prime',
      currency: 'EUR',
      balance: 300,
      equity: 300,
      margin: 0,
      freeMargin: 300,
      leverage: 500,
      isDemoAccount: true,
    },
    nowIso
  );

  manager.recordSymbolsSnapshot(
    {
      server: 'PUPrime-Demo',
      symbols: [
        {
          name: 'XAUUSD.p',
          description: 'Gold vs US Dollar',
          selected: true,
          tradeMode: 'FULL',
          digits: 2,
          point: 0.01,
          contractSize: 100,
          tickSize: 0.01,
          tickValue: 1,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          marginInitial: 0,
          marginMaintenance: 0,
          swapLong: -18.5,
          swapShort: 4.2,
          currencyBase: 'XAU',
          currencyProfit: 'USD',
          sessionSummary: '00:00-23:59',
          spread: 24,
          bid: 2680.1,
          ask: 2680.34,
          stopsLevel: 30,
          marketOpen: true,
          lastTickIso: nowIso,
        },
      ],
    },
    nowIso
  );

  const xau = manager.resolveVerifiedBrokerSymbol('XAUUSD', Date.parse(nowIso));
  assert.equal(xau.brokerSymbol, 'XAUUSD.p');
  assert.equal(xau.quoteStatus, 'LIVE');
  assert.equal(xau.contractSize, 100);
  assert.equal(xau.tickSize, 0.01);
  assert.equal(xau.tickValue, 1);
  assert.equal(xau.swapLong, -18.5);
  assert.equal(xau.swapShort, 4.2);
  assert.equal(xau.currencyBase, 'XAU');
  assert.equal(xau.currencyProfit, 'USD');
  assert.equal(xau.bid, 2680.1);
  assert.equal(xau.ask, 2680.34);

  // Symbol missing on PU Prime must never invent a price
  const missing = manager.resolveVerifiedBrokerSymbol('SOYBEAN', Date.parse(nowIso));
  assert.equal(missing.presentOnBroker, false);
  assert.equal(missing.bid, 0);
  assert.equal(missing.ask, 0);
  assert.equal(missing.quoteStatus, 'OFFLINE');
  assert.ok(missing.statusLabel.toLowerCase().includes('non disponibile'));
  assert.ok((missing.reason ?? '').toLowerCase().includes('non esiste'));

  // EA source exports PU Prime spec fields with 3s cadence and PU Prime symbol stems
  const eaSrc = generateMt5EaSource('https://apmtradinglab.run.app');
  assert.ok(eaSrc.includes('SYMBOL_MARGIN_INITIAL'));
  assert.ok(eaSrc.includes('SYMBOL_SWAP_LONG'));
  assert.ok(eaSrc.includes('SYMBOL_CURRENCY_PROFIT'));
  assert.ok(eaSrc.includes('InpQuotesIntervalSec = 3'));
  assert.ok(eaSrc.includes('InpSymbolSuffix'));
  assert.ok(eaSrc.includes('"USOUSD"'));
  assert.ok(eaSrc.includes('"SOYBEAN"'));
  assert.ok(eaSrc.includes('"COFFEE"'));
  assert.ok(eaSrc.includes('"NAS100"'));
  assert.ok(eaSrc.includes('"GER40"'));
});





