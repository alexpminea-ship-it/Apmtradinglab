import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { MARKET_ASSETS } from '../src/data/marketData.ts';
import { OWNER_ADMIN_EMAIL } from '../src/utils/admin.ts';
import {
  PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR,
  SharedPublicPreviewBotEngine,
  buildLiveAssetsFromQuotesBatch,
  createInitialSharedPreviewBotState,
  registerPublicPreviewBotRoutes,
  shouldAdoptCloudPreviewState,
  type ServerQuotesBatch,
} from './publicPreviewBot.ts';

function createMockLiveQuotesBatch(nowIso: string): ServerQuotesBatch {
  const quotes: ServerQuotesBatch['quotes'] = {};
  for (const asset of MARKET_ASSETS) {
    if (asset.symbol === 'MKRUSD') continue;
    quotes[asset.symbol] = {
      symbol: asset.symbol,
      price: asset.price,
      changePct24h: asset.changePct24h,
      quoteCurrency: asset.quoteCurrency,
      ema20: asset.dynamicEma20,
      ema50: asset.dynamicEma50,
      rsi14: asset.rsi14,
      bars: asset.bars,
      timeframe: asset.timeframe,
      source: 'tradingview',
      fetchedAtIso: nowIso,
    };
  }
  return {
    updatedAtIso: nowIso,
    quotes,
    disabledSymbols: {
      MKRUSD: 'Disabled in test: quote mismatch',
    },
    rejectedQuotes: {},
  };
}

async function startTestApp(engine: SharedPublicPreviewBotEngine) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  registerPublicPreviewBotRoutes(app, {
    engine,
    verifyUser: async (authHeader) => {
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        const err = new Error('Missing token') as Error & { statusCode: number };
        err.statusCode = 401;
        throw err;
      }
      const token = authHeader.slice('Bearer '.length).trim();
      if (token === 'owner-token') {
        return { uid: 'owner-uid-1', email: OWNER_ADMIN_EMAIL };
      }
      if (token === 'friend-token') {
        return { uid: 'friend-uid-2', email: 'friend@example.com' };
      }
      const err = new Error('Invalid token') as Error & { statusCode: number };
      err.statusCode = 401;
      throw err;
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      ),
  };
}

test('buildLiveAssetsFromQuotesBatch marks live assets valid and keeps disabled MKRUSD unavailable', () => {
  const nowIso = '2026-12-21T10:00:00.000Z';
  const liveAssets = buildLiveAssetsFromQuotesBatch(createMockLiveQuotesBatch(nowIso));
  const btc = liveAssets.find((a) => a.symbol === 'BTCUSD')!;
  const mkr = liveAssets.find((a) => a.symbol === 'MKRUSD')!;

  assert.equal(btc.isLiveFeedValid, true);
  assert.equal(btc.feedStatus, 'OK');
  assert.equal(mkr.isLiveFeedValid, false);
  assert.equal(mkr.feedStatus, 'DISABLED');
});

test('two independent clients read identical shared balance, equity, and trades from /api/public-preview-bot', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apm-preview-bot-'));
  const persistFilePath = path.join(tmpDir, 'preview-state.json');
  const nowIso = '2026-12-21T10:05:00.000Z'; // Monday trading session

  const engine = new SharedPublicPreviewBotEngine({
    fetchQuotes: async () => createMockLiveQuotesBatch(nowIso),
    persistFilePath,
    enableCloudHydration: false,
    now: () => new Date(nowIso),
  });

  const { baseUrl, close } = await startTestApp(engine);
  try {
    // Run an initial cycle
    await engine.runCycle(true);

    // Client A (Owner browser) and Client B (Friend browser) fetch concurrently
    const [resA, resB] = await Promise.all([
      fetch(`${baseUrl}/api/public-preview-bot`),
      fetch(`${baseUrl}/api/public-preview-bot`),
    ]);
    assert.equal(resA.status, 200);
    assert.equal(resB.status, 200);

    const snapA = await resA.json();
    const snapB = await resB.json();

    assert.equal(snapA.source, 'server_shared');
    assert.equal(snapB.source, 'server_shared');
    assert.equal(snapA.botState.cashBalanceEur, snapB.botState.cashBalanceEur);
    assert.equal(snapA.liveMetrics.currentEquityEur, snapB.liveMetrics.currentEquityEur);
    assert.equal(snapA.liveMetrics.floatingPnlEur, snapB.liveMetrics.floatingPnlEur);
    assert.equal(snapA.revision, snapB.revision);
    assert.deepEqual(snapA.botState.trades, snapB.botState.trades);
    assert.ok(snapA.liveAssetsCount > 90);
  } finally {
    await close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('non-owners and anonymous users cannot mutate shared preview bot, while Owner controls sync for all', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apm-preview-auth-'));
  const persistFilePath = path.join(tmpDir, 'preview-state.json');
  const nowIso = '2026-12-21T10:10:00.000Z';

  const engine = new SharedPublicPreviewBotEngine({
    fetchQuotes: async () => createMockLiveQuotesBatch(nowIso),
    persistFilePath,
    enableCloudHydration: false,
    now: () => new Date(nowIso),
  });

  const { baseUrl, close } = await startTestApp(engine);
  try {
    // 1. Anonymous user blocked (401)
    const anonRes = await fetch(`${baseUrl}/api/public-preview-bot/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset', capitalEur: 500 }),
    });
    assert.equal(anonRes.status, 401);

    // 2. Non-owner friend blocked (403)
    const friendRes = await fetch(`${baseUrl}/api/public-preview-bot/control`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer friend-token',
      },
      body: JSON.stringify({ action: 'reset', capitalEur: 500 }),
    });
    assert.equal(friendRes.status, 403);

    // 3. Owner migrates their ~912 EUR legacy browser preview snapshot once
    const legacyOwnerState = createInitialSharedPreviewBotState(
      PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR,
      nowIso
    );
    legacyOwnerState.cashBalanceEur = 912.45;
    legacyOwnerState.peakEquityEur = 925.1;
    legacyOwnerState.trades = [
      {
        id: 'legacy_trade_1',
        symbol: 'BTCUSD',
        name: 'Bitcoin / USD',
        market: 'Crypto',
        timeframe: '4H',
        direction: 'Rialzista',
        entryPrice: 92000,
        exitPrice: 95000,
        stopLoss: 90500,
        takeProfit: 95000,
        lots: 0.25,
        riskEur: 15,
        plannedRR: 2,
        pips: 3000,
        pnlEur: 612.45,
        status: 'TP_HIT',
        confluenceScore: 5,
        rationale: 'Migrated owner preview trade',
        openedAtIso: '2026-12-20T12:00:00.000Z',
        closedAtIso: '2026-12-21T08:00:00.000Z',
      },
    ];

    const migrateRes = await fetch(`${baseUrl}/api/public-preview-bot/control`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer owner-token',
      },
      body: JSON.stringify({
        action: 'syncFromOwnerSnapshot',
        botState: legacyOwnerState,
      }),
    });
    assert.equal(migrateRes.status, 200);
    const migrateData = await migrateRes.json();
    assert.equal(migrateData.applied, true);
    assert.equal(migrateData.botState.cashBalanceEur, 912.45);
    assert.equal(migrateData.seededFromOwnerLegacy, true);

    // 4. Friend and Owner now read the exact same 912.45 EUR realized balance and identical trades!
    const [friendRead, ownerRead] = await Promise.all([
      (await fetch(`${baseUrl}/api/public-preview-bot`)).json(),
      (await fetch(`${baseUrl}/api/public-preview-bot`)).json(),
    ]);
    assert.equal(friendRead.botState.cashBalanceEur, 912.45);
    assert.equal(friendRead.liveMetrics.currentEquityEur, ownerRead.liveMetrics.currentEquityEur);
    assert.equal(friendRead.botState.trades.length, ownerRead.botState.trades.length);
    assert.ok(
      friendRead.botState.trades.some((t: { id: string }) => t.id === 'legacy_trade_1'),
      'Expected migrated legacy trade to be preserved for all visitors'
    );

    // 5. Second unforced sync attempt must NOT overwrite already-seeded shared state
    const staleOverride = createInitialSharedPreviewBotState(300, nowIso);
    staleOverride.cashBalanceEur = 400;
    staleOverride.trades = [
      { ...legacyOwnerState.trades[0], id: 'stale_friend_trade', pnlEur: 100 },
    ];
    const secondSync = await (
      await fetch(`${baseUrl}/api/public-preview-bot/control`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer owner-token',
        },
        body: JSON.stringify({
          action: 'syncFromOwnerSnapshot',
          botState: staleOverride,
        }),
      })
    ).json();
    assert.equal(secondSync.applied, false);
    assert.equal(secondSync.botState.cashBalanceEur, 912.45);

    // 6. Verify disk persistence survives server restart with exact same 912.45 EUR and trades
    const restartedEngine = new SharedPublicPreviewBotEngine({
      fetchQuotes: async () => createMockLiveQuotesBatch(nowIso),
      persistFilePath,
      enableCloudHydration: false,
      now: () => new Date(nowIso),
    });
    const restartedSnap = restartedEngine.getSnapshot();
    assert.equal(restartedSnap.botState.cashBalanceEur, 912.45);
    assert.equal(restartedSnap.seededFromOwnerLegacy, true);
    assert.equal(restartedSnap.botState.trades.length, friendRead.botState.trades.length);
  } finally {
    await close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('cross-instance cloud reconciliation keeps secondary instance (ais-pre) synced with Owner instance (ais-dev)', async () => {
  let clockMs = Date.parse('2026-12-21T11:00:00.000Z');
  const nowFn = () => new Date(clockMs);

  // Simulate Firestore shared cloud document updated by Owner on ais-dev
  let cloudDoc: { botState: ReturnType<typeof createInitialSharedPreviewBotState>; updatedAtMs: number } | null = null;

  const ownerInstance = new SharedPublicPreviewBotEngine({
    fetchQuotes: async () => createMockLiveQuotesBatch(nowFn().toISOString()),
    enableCloudHydration: false,
    now: nowFn,
  });

  const friendInstance = new SharedPublicPreviewBotEngine({
    fetchQuotes: async () => createMockLiveQuotesBatch(nowFn().toISOString()),
    fetchCloudSnapshot: async () => cloudDoc,
    enableCloudHydration: true,
    cloudReconcileIntervalMs: 2_000,
    now: nowFn,
  });

  // 1. Owner updates style to SWING and resets demo to 500 EUR on ais-dev
  await ownerInstance.resetDemo(500);
  const ownerSnap1 = await ownerInstance.updateConfig({
    tradingStyle: 'SWING',
    marketFilter: 'Forex',
  });
  clockMs += 5_000;
  cloudDoc = {
    botState: ownerSnap1.botState,
    updatedAtMs: clockMs,
  };

  // 2. Friend instance reconciles with cloud and immediately matches Owner's 500 EUR + SWING + Forex
  const adopted1 = await friendInstance.reconcileWithCloud(true);
  assert.equal(adopted1, true);
  const friendSnap1 = friendInstance.getSnapshot();
  assert.equal(friendSnap1.botState.cashBalanceEur, 500);
  assert.equal(friendSnap1.botState.config.tradingStyle, 'SWING');
  assert.equal(friendSnap1.botState.config.marketFilter, 'Forex');

  // 3. Owner pauses the bot on ais-dev later; Friend instance adopts pause state after interval
  clockMs += 15_000;
  const ownerSnap2 = await ownerInstance.toggleActive();
  assert.equal(ownerSnap2.botState.active, false);
  cloudDoc = {
    botState: ownerSnap2.botState,
    updatedAtMs: clockMs + 3_000,
  };
  clockMs += 4_000;
  const adopted2 = await friendInstance.reconcileWithCloud(false);
  assert.equal(adopted2, true);
  assert.equal(friendInstance.getSnapshot().botState.active, false);
});

test('shouldAdoptCloudPreviewState recovers cloud trades when local has 0 trades and refuses partial empty-trade wipes', () => {
  const nowIso = '2026-12-21T12:00:00.000Z';
  const baseMs = Date.parse(nowIso);
  const sampleTrade = {
    id: 'tr_cloud_1',
    symbol: 'XAUUSD',
    name: 'Gold / USD',
    market: 'Metalli' as const,
    timeframe: '15m' as const,
    direction: 'Rialzista' as const,
    entryPrice: 3620,
    exitPrice: 0,
    stopLoss: 3610,
    takeProfit: 3640,
    lots: 0.01,
    riskEur: 10,
    plannedRR: 2,
    pips: 0,
    pnlEur: 0,
    status: 'OPEN' as const,
    confluenceScore: 4,
    rationale: 'Live gold setup',
    openedAtIso: nowIso,
    closedAtIso: '',
  };

  const emptyLocal = {
    ...createInitialSharedPreviewBotState(300, nowIso),
    cashBalanceEur: 477.4,
    totalScans: 383,
    trades: [],
  };
  const populatedCloud = {
    ...createInitialSharedPreviewBotState(300, nowIso),
    cashBalanceEur: 477.4,
    totalScans: 383,
    trades: [sampleTrade],
  };

  // 1. Local has 0 trades (even if already seeded and newer timestamp) -> MUST recover cloud trades!
  assert.equal(
    shouldAdoptCloudPreviewState({
      localState: emptyLocal,
      localUpdatedAtMs: baseMs + 60_000,
      localHasSeeded: true,
      cloudState: populatedCloud,
      cloudUpdatedAtMs: baseMs,
    }),
    true
  );

  // 2. Local has real trades, cloud has 0 trades with totalScans > 0 (partial/corrupt read) -> MUST NOT wipe local trades!
  assert.equal(
    shouldAdoptCloudPreviewState({
      localState: populatedCloud,
      localUpdatedAtMs: baseMs,
      localHasSeeded: true,
      cloudState: emptyLocal,
      cloudUpdatedAtMs: baseMs + 60_000,
    }),
    false
  );

  // 3. Genuine Owner reset in cloud (trades: [] AND totalScans: 0) -> MUST adopt reset!
  const resetCloud = {
    ...createInitialSharedPreviewBotState(500, nowIso),
    totalScans: 0,
    trades: [],
  };
  assert.equal(
    shouldAdoptCloudPreviewState({
      localState: populatedCloud,
      localUpdatedAtMs: baseMs,
      localHasSeeded: true,
      cloudState: resetCloud,
      cloudUpdatedAtMs: baseMs + 60_000,
    }),
    true
  );
});


