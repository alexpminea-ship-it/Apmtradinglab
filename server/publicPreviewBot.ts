import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Express, Request, Response } from 'express';
import { MARKET_ASSETS } from '../src/data/marketData.ts';
import type {
  AssetClass,
  BotTradingStyle,
  CandleBar,
  MarketAsset,
  MarketCategory,
  OwnerBotConfig,
  OwnerBotDecisionLog,
  OwnerBotEquityPoint,
  OwnerBotState,
  OwnerBotTrade,
  OwnerBotTradeStatus,
  Timeframe,
} from '../src/types/trading.ts';
import { OWNER_ADMIN_EMAIL } from '../src/utils/admin.ts';
import {
  markAssetFeedUnavailable,
  syncAssetWithLiveData,
  type LiveQuoteInput,
} from '../src/utils/liveMarketSync.ts';
import {
  closeAllOpenBotTrades,
  closeBotTradeManually,
  computeBotLiveMetrics,
  createDefaultBotState,
  getStyleScanIntervalMs,
  stepAutonomousBotCycle,
  type BotLiveMetrics,
} from '../src/utils/ownerBotEngine.ts';
import { verifyAuthenticatedFirebaseUser } from './botAccessVerifier.ts';

export const PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR = 300;

const VALID_STYLES: ReadonlySet<BotTradingStyle> = new Set([
  'SCALP',
  'SCALP_AGGRESSIVE',
  'SWING',
  'DAY',
  'MULTI_VOLUME',
]);
const VALID_AGGRESSIVENESS: ReadonlySet<'BALANCED' | 'AGGRESSIVE' | 'ULTRA'> = new Set([
  'BALANCED',
  'AGGRESSIVE',
  'ULTRA',
]);
const VALID_MARKETS: ReadonlySet<MarketCategory> = new Set([
  'Tutti',
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
]);
const VALID_ASSET_CLASSES: ReadonlySet<AssetClass> = new Set([
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
]);
const VALID_TIMEFRAMES: ReadonlySet<Timeframe> = new Set([
  '5m',
  '15m',
  '30m',
  '1H',
  '4H',
  'Daily',
  '1W',
]);
const VALID_TRADE_STATUSES: ReadonlySet<OwnerBotTradeStatus> = new Set([
  'OPEN',
  'TP_HIT',
  'SL_HIT',
  'CLOSED_MANUAL',
]);

export interface ServerLiveQuoteRecord extends LiveQuoteInput {
  symbol: string;
  price: number;
  changePct24h: number;
  quoteCurrency?: string;
  bars?: CandleBar[];
  timeframe?: Timeframe;
  source?: string;
  fetchedAtIso?: string;
}

export interface ServerQuotesBatch {
  updatedAtIso: string;
  quotes: Record<string, ServerLiveQuoteRecord>;
  disabledSymbols?: Record<string, string>;
  rejectedQuotes?: Record<string, string>;
}

export interface PublicPreviewBotSnapshotResponse {
  botState: OwnerBotState;
  liveMetrics: BotLiveMetrics;
  revision: number;
  serverNowIso: string;
  stateUpdatedAtIso: string;
  source: 'server_shared';
  liveAssetsCount: number;
  seededFromOwnerLegacy: boolean;
}

export interface CloudPreviewBotRecord {
  botState: OwnerBotState;
  updatedAtMs: number;
}

export interface PersistedPublicPreviewEnvelope {
  version: 1;
  revision: number;
  seededFromOwnerLegacy: boolean;
  savedAtIso: string;
  botState: OwnerBotState;
}

export function createInitialSharedPreviewBotState(
  initialCapitalEur = PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR,
  nowIso = new Date().toISOString()
): OwnerBotState {
  const safeCapital =
    Number.isFinite(initialCapitalEur) &&
    initialCapitalEur >= 10 &&
    initialCapitalEur <= 100_000
      ? Number(initialCapitalEur.toFixed(2))
      : PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR;
  const base = createDefaultBotState(safeCapital, nowIso);
  return {
    ...base,
    active: true,
    config: {
      ...base.config,
      initialCapitalEur: safeCapital,
      tradingStyle: 'SCALP',
      marketFilter: 'Tutti',
      timeframeFilter: 'Tutti',
      scalpAggressiveness: 'AGGRESSIVE',
    },
    equityCurve: [
      {
        index: 0,
        equityEur: safeCapital,
        label: 'Start Demo',
        timestampIso: nowIso,
      },
    ],
  };
}

function clampFinite(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeTrade(raw: unknown, nowIso: string): OwnerBotTrade | null {
  if (!raw || typeof raw !== 'object') return null;
  const x = raw as Record<string, unknown>;
  const id =
    typeof x.id === 'string' && x.id.trim().length > 0
      ? x.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120)
      : '';
  const symbol =
    typeof x.symbol === 'string' && x.symbol.trim().length >= 2
      ? x.symbol.trim().toUpperCase().slice(0, 20)
      : '';
  if (!id || !symbol) return null;

  const entryPrice = Number(x.entryPrice);
  const stopLoss = Number(x.stopLoss);
  const takeProfit = Number(x.takeProfit);
  if (
    !Number.isFinite(entryPrice) ||
    entryPrice <= 0 ||
    !Number.isFinite(stopLoss) ||
    stopLoss <= 0 ||
    !Number.isFinite(takeProfit) ||
    takeProfit <= 0
  ) {
    return null;
  }

  const market: AssetClass = VALID_ASSET_CLASSES.has(x.market as AssetClass)
    ? (x.market as AssetClass)
    : 'Forex';
  const timeframe: Timeframe = VALID_TIMEFRAMES.has(x.timeframe as Timeframe)
    ? (x.timeframe as Timeframe)
    : '1H';
  const direction: OwnerBotTrade['direction'] =
    x.direction === 'Ribassista' ? 'Ribassista' : 'Rialzista';
  const status: OwnerBotTradeStatus = VALID_TRADE_STATUSES.has(
    x.status as OwnerBotTradeStatus
  )
    ? (x.status as OwnerBotTradeStatus)
    : 'OPEN';

  const tradingStyle = VALID_STYLES.has(x.tradingStyle as BotTradingStyle)
    ? (x.tradingStyle as BotTradingStyle)
    : undefined;

  return {
    id,
    symbol,
    name:
      typeof x.name === 'string' && x.name.trim().length > 0
        ? x.name.trim().slice(0, 80)
        : symbol,
    market,
    timeframe,
    direction,
    entryPrice,
    exitPrice: clampFinite(x.exitPrice, 0, 100_000_000, 0),
    stopLoss,
    takeProfit,
    lots: clampFinite(x.lots, 0.0001, 10_000, 0.01),
    riskEur: clampFinite(x.riskEur, 0.01, 1_000_000, 1),
    plannedRR: clampFinite(x.plannedRR, 0, 100, 2),
    pips: clampFinite(x.pips, -1_000_000, 1_000_000, 0),
    pnlEur: clampFinite(x.pnlEur, -10_000_000, 10_000_000, 0),
    status,
    confluenceScore: Math.round(clampFinite(x.confluenceScore, 0, 5, 3)),
    rationale: typeof x.rationale === 'string' ? x.rationale.slice(0, 400) : '',
    ...(tradingStyle ? { tradingStyle } : {}),
    openedAtIso:
      typeof x.openedAtIso === 'string' && x.openedAtIso.trim().length >= 8
        ? x.openedAtIso.trim().slice(0, 40)
        : nowIso,
    closedAtIso:
      typeof x.closedAtIso === 'string' ? x.closedAtIso.trim().slice(0, 40) : '',
  };
}

function rebuildEquityCurveFromTrades(
  initialCapitalEur: number,
  trades: OwnerBotTrade[],
  nowIso: string
): OwnerBotEquityPoint[] {
  const closedChrono = [...trades]
    .filter((t) => t.status !== 'OPEN')
    .sort((a, b) =>
      (a.closedAtIso || a.openedAtIso).localeCompare(b.closedAtIso || b.openedAtIso)
    );
  let running = initialCapitalEur;
  const curve: OwnerBotEquityPoint[] = [
    {
      index: 0,
      equityEur: initialCapitalEur,
      label: 'Start Demo',
      timestampIso: closedChrono[0]?.openedAtIso ?? nowIso,
    },
  ];
  for (let i = 0; i < closedChrono.length; i += 1) {
    const tr = closedChrono[i];
    running = Number(Math.max(0, running + tr.pnlEur).toFixed(2));
    curve.push({
      index: i + 1,
      equityEur: running,
      label: `${tr.symbol} ${
        tr.status === 'TP_HIT' ? 'TP' : tr.status === 'SL_HIT' ? 'SL' : 'Close'
      }`,
      timestampIso: tr.closedAtIso || tr.openedAtIso,
    });
  }
  return curve.slice(-160);
}

export function sanitizePreviewBotState(
  raw: unknown,
  nowIso = new Date().toISOString()
): OwnerBotState {
  const fallback = createInitialSharedPreviewBotState(
    PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR,
    nowIso
  );
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<OwnerBotState>;
  const rawCfg = (parsed.config ?? {}) as Partial<OwnerBotConfig>;

  const initialCapitalEur = Number(
    clampFinite(
      rawCfg.initialCapitalEur,
      10,
      100_000,
      fallback.config.initialCapitalEur
    ).toFixed(2)
  );

  const trades: OwnerBotTrade[] = Array.isArray(parsed.trades)
    ? parsed.trades
        .map((tr) => sanitizeTrade(tr, nowIso))
        .filter((tr): tr is OwnerBotTrade => tr !== null)
        .slice(0, 200)
    : [];

  const cashBalanceEur = Number(
    clampFinite(parsed.cashBalanceEur, 0, 10_000_000, initialCapitalEur).toFixed(2)
  );
  const peakEquityEur = Number(
    clampFinite(
      parsed.peakEquityEur,
      0,
      10_000_000,
      Math.max(initialCapitalEur, cashBalanceEur)
    ).toFixed(2)
  );
  const dailyStartEquityEur = Number(
    clampFinite(
      parsed.dailyStartEquityEur,
      0,
      10_000_000,
      cashBalanceEur
    ).toFixed(2)
  );

  const equityCurve: OwnerBotEquityPoint[] =
    Array.isArray(parsed.equityCurve) && parsed.equityCurve.length > 0
      ? parsed.equityCurve
          .filter(
            (pt): pt is OwnerBotEquityPoint =>
              Boolean(pt) &&
              typeof pt === 'object' &&
              Number.isFinite(Number(pt.equityEur)) &&
              Number(pt.equityEur) >= 0
          )
          .slice(-160)
          .map((pt, idx) => ({
            index: idx,
            equityEur: Number(Number(pt.equityEur).toFixed(2)),
            label: typeof pt.label === 'string' ? pt.label.slice(0, 60) : `Pt ${idx}`,
            timestampIso:
              typeof pt.timestampIso === 'string' && pt.timestampIso.length >= 8
                ? pt.timestampIso.slice(0, 40)
                : nowIso,
          }))
      : rebuildEquityCurveFromTrades(initialCapitalEur, trades, nowIso);

  const decisionLog: OwnerBotDecisionLog[] = Array.isArray(parsed.decisionLog)
    ? parsed.decisionLog
        .filter(
          (entry): entry is OwnerBotDecisionLog =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof entry.id === 'string' &&
            typeof entry.symbol === 'string' &&
            typeof entry.message === 'string'
        )
        .slice(0, 120)
        .map((entry) => ({
          id: entry.id.slice(0, 80),
          timestampIso:
            typeof entry.timestampIso === 'string'
              ? entry.timestampIso.slice(0, 40)
              : nowIso,
          symbol: entry.symbol.slice(0, 20),
          action: entry.action,
          message: entry.message.slice(0, 320),
        }))
    : [];

  return {
    active: typeof parsed.active === 'boolean' ? parsed.active : true,
    config: {
      ...fallback.config,
      customRulesEnabled: Boolean(rawCfg.customRulesEnabled ?? false),
      tradingStyle: VALID_STYLES.has(rawCfg.tradingStyle as BotTradingStyle)
        ? (rawCfg.tradingStyle as BotTradingStyle)
        : fallback.config.tradingStyle,
      scalpAggressiveness: VALID_AGGRESSIVENESS.has(
        rawCfg.scalpAggressiveness as 'BALANCED' | 'AGGRESSIVE' | 'ULTRA'
      )
        ? (rawCfg.scalpAggressiveness as 'BALANCED' | 'AGGRESSIVE' | 'ULTRA')
        : 'AGGRESSIVE',
      initialCapitalEur,
      riskPerTradePct: clampFinite(rawCfg.riskPerTradePct, 0.5, 25, 5),
      maxOpenPositions: Math.round(clampFinite(rawCfg.maxOpenPositions, 1, 10, 3)),
      minConfluence: Math.round(clampFinite(rawCfg.minConfluence, 1, 5, 3)),
      minRR: clampFinite(rawCfg.minRR, 1, 10, 1.8),
      dailyDrawdownLimitPct: clampFinite(rawCfg.dailyDrawdownLimitPct, 5, 90, 20),
      marketFilter: VALID_MARKETS.has(rawCfg.marketFilter as MarketCategory)
        ? (rawCfg.marketFilter as MarketCategory)
        : 'Tutti',
      timeframeFilter:
        rawCfg.timeframeFilter === 'Tutti' ||
        VALID_TIMEFRAMES.has(rawCfg.timeframeFilter as Timeframe)
          ? (rawCfg.timeframeFilter as Timeframe | 'Tutti')
          : 'Tutti',
      targetSymbol:
        typeof rawCfg.targetSymbol === 'string'
          ? rawCfg.targetSymbol.trim().toUpperCase().slice(0, 20)
          : '',
      selectedSymbols: Array.isArray(rawCfg.selectedSymbols)
        ? rawCfg.selectedSymbols
            .filter((s): s is string => typeof s === 'string' && s.trim().length >= 2)
            .map((s) => s.trim().toUpperCase().slice(0, 20))
            .slice(0, 30)
        : [],
    },
    cashBalanceEur,
    peakEquityEur,
    dailyStartEquityEur,
    dailyAnchorDate:
      typeof parsed.dailyAnchorDate === 'string' && parsed.dailyAnchorDate.length >= 8
        ? parsed.dailyAnchorDate.slice(0, 20)
        : nowIso.slice(0, 10),
    drawdownHalted: Boolean(parsed.drawdownHalted),
    totalScans: Math.max(0, Math.round(clampFinite(parsed.totalScans, 0, 100_000_000, 0))),
    lastScanAtIso:
      typeof parsed.lastScanAtIso === 'string'
        ? parsed.lastScanAtIso.slice(0, 40)
        : '',
    trades,
    equityCurve,
    decisionLog,
  };
}

export function buildLiveAssetsFromQuotesBatch(
  batch: ServerQuotesBatch | null | undefined,
  baseAssets: ReadonlyArray<MarketAsset> = MARKET_ASSETS
): MarketAsset[] {
  if (!batch || !batch.quotes) {
    return baseAssets.map((a) => markAssetFeedUnavailable(a, 'UNAVAILABLE'));
  }
  const disabled = batch.disabledSymbols ?? {};
  const rejected = batch.rejectedQuotes ?? {};

  return baseAssets.map((base) => {
    const sym = base.symbol.toUpperCase();
    if (disabled[sym]) {
      return markAssetFeedUnavailable(base, 'DISABLED', disabled[sym]);
    }
    const q = batch.quotes[sym];
    if (q && Number.isFinite(q.price) && q.price > 0) {
      return syncAssetWithLiveData(base, {
        price: q.price,
        changePct24h: q.changePct24h,
        ema20: q.ema20,
        ema50: q.ema50,
        rsi14: q.rsi14,
        bars: q.bars,
        fetchedAtIso: q.fetchedAtIso ?? batch.updatedAtIso,
        quoteCurrency: q.quoteCurrency,
        source: q.source ?? 'tradingview',
      });
    }
    return markAssetFeedUnavailable(
      base,
      rejected[sym] ? 'STALE' : 'UNAVAILABLE',
      rejected[sym]
    );
  });
}

function readFirebasePublicConfig(): {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
} {
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(moduleDir, '..', 'firebase-applet-config.json'),
  ];
  for (const cfgPath of candidates) {
    try {
      if (!fs.existsSync(cfgPath)) continue;
      const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        apiKey?: string;
        firestoreDatabaseId?: string;
      };
      if (raw?.projectId && raw?.apiKey) {
        return {
          projectId: raw.projectId.trim(),
          apiKey: raw.apiKey.trim(),
          firestoreDatabaseId:
            typeof raw.firestoreDatabaseId === 'string' && raw.firestoreDatabaseId.trim()
              ? raw.firestoreDatabaseId.trim()
              : '(default)',
        };
      }
    } catch {
      // try next candidate
    }
  }
  return { projectId: '', apiKey: '', firestoreDatabaseId: '(default)' };
}

type FirestoreRestField = {
  stringValue?: string;
  booleanValue?: boolean;
  doubleValue?: number;
  integerValue?: string;
  arrayValue?: { values?: FirestoreRestField[] };
};

function readFsString(field: FirestoreRestField | undefined, fallback = ''): string {
  return typeof field?.stringValue === 'string' ? field.stringValue : fallback;
}

function readFsBool(field: FirestoreRestField | undefined, fallback = false): boolean {
  return typeof field?.booleanValue === 'boolean' ? field.booleanValue : fallback;
}

function readFsNumber(field: FirestoreRestField | undefined, fallback = 0): number {
  if (typeof field?.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  if (typeof field?.integerValue === 'string') {
    const n = Number(field.integerValue);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

export const PREVIEW_BOT_ALLOWED_TRADE_STATUSES: ReadonlyArray<OwnerBotTradeStatus> = [
  'OPEN',
  'TP_HIT',
  'SL_HIT',
  'CLOSED_MANUAL',
];

export function shouldAdoptCloudPreviewState(params: {
  localState: OwnerBotState;
  localUpdatedAtMs: number;
  localHasSeeded: boolean;
  cloudState: OwnerBotState;
  cloudUpdatedAtMs: number;
}): boolean {
  const { localState, localUpdatedAtMs, localHasSeeded, cloudState, cloudUpdatedAtMs } =
    params;

  // Always recover trade history from Firestore if local state has 0 trades while cloud has real trades.
  if (localState.trades.length === 0 && cloudState.trades.length > 0) {
    return true;
  }

  if (
    !localHasSeeded &&
    localState.trades.length === 0 &&
    cloudState.totalScans > 0
  ) {
    return true;
  }

  // Never let an incomplete cloud snapshot with 0 trades wipe populated local trades
  // unless the cloud explicitly represents a fresh Owner reset (totalScans === 0).
  if (
    localState.trades.length > 0 &&
    cloudState.trades.length === 0 &&
    cloudState.totalScans > 0
  ) {
    return false;
  }

  if (!Number.isFinite(cloudUpdatedAtMs) || cloudUpdatedAtMs <= 0) {
    return false;
  }

  // Only adopt cloud over an already-running instance when cloud is clearly newer (>2s)
  if (cloudUpdatedAtMs <= localUpdatedAtMs + 2_000) {
    return false;
  }

  const configDiffers =
    cloudState.active !== localState.active ||
    cloudState.config.initialCapitalEur !== localState.config.initialCapitalEur ||
    cloudState.config.tradingStyle !== localState.config.tradingStyle ||
    cloudState.config.marketFilter !== localState.config.marketFilter ||
    cloudState.config.timeframeFilter !== localState.config.timeframeFilter ||
    cloudState.config.scalpAggressiveness !== localState.config.scalpAggressiveness ||
    Boolean(cloudState.config.customRulesEnabled) !==
      Boolean(localState.config.customRulesEnabled);

  const tradesOrBalanceDiffer =
    cloudState.trades.length !== localState.trades.length ||
    (cloudState.trades[0]?.id ?? '') !== (localState.trades[0]?.id ?? '') ||
    (cloudState.trades[0]?.status ?? '') !== (localState.trades[0]?.status ?? '') ||
    Math.abs(cloudState.cashBalanceEur - localState.cashBalanceEur) >= 0.01 ||
    cloudState.totalScans !== localState.totalScans;

  return configDiffers || tradesOrBalanceDiffer;
}

export async function fetchPublicPreviewBotFromFirestoreRest(): Promise<CloudPreviewBotRecord | null> {
  const fb = readFirebasePublicConfig();
  if (!fb.projectId || !fb.apiKey) return null;

  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    fb.projectId
  )}/databases/${encodeURIComponent(fb.firestoreDatabaseId)}/documents/public_preview_bot/live`;

  // Firestore security rules require `status in ['OPEN', 'TP_HIT', 'SL_HIT', 'CLOSED_MANUAL']`
  // on list queries for `/public_preview_bot/live/trades`, so use `:runQuery` with that exact filter.
  const tradesQueryBody = {
    structuredQuery: {
      from: [{ collectionId: 'trades' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'IN',
          value: {
            arrayValue: {
              values: PREVIEW_BOT_ALLOWED_TRADE_STATUSES.map((status) => ({
                stringValue: status,
              })),
            },
          },
        },
      },
      limit: 200,
    },
  };

  try {
    const [docRes, tradesRes] = await Promise.all([
      fetch(`${baseUrl}?key=${encodeURIComponent(fb.apiKey)}`, {
        headers: { Accept: 'application/json' },
      }),
      fetch(`${baseUrl}:runQuery?key=${encodeURIComponent(fb.apiKey)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(tradesQueryBody),
      }),
    ]);

    // Never adopt a partial snapshot if either the bot doc or trades query fails.
    if (!docRes.ok || !tradesRes.ok) return null;

    const docJson = (await docRes.json()) as {
      updateTime?: string;
      fields?: Record<string, FirestoreRestField & { timestampValue?: string }>;
    };
    const f = docJson.fields;
    if (!f) return null;

    const trades: OwnerBotTrade[] = [];
    const tradesRows = (await tradesRes.json()) as Array<{
      document?: { name?: string; fields?: Record<string, FirestoreRestField> };
    }>;
    if (Array.isArray(tradesRows)) {
      for (const row of tradesRows) {
        const td = row?.document;
        const tf = td?.fields;
        if (!td || !tf) continue;
        const docId = (td.name ?? '').split('/').pop() ?? '';
        const sanitized = sanitizeTrade(
          {
            id: docId,
            symbol: readFsString(tf.symbol),
            name: readFsString(tf.name),
            market: readFsString(tf.market, 'Forex'),
            timeframe: readFsString(tf.timeframe, '1H'),
            direction: readFsString(tf.direction, 'Rialzista'),
            entryPrice: readFsNumber(tf.entryPrice),
            exitPrice: readFsNumber(tf.exitPrice),
            stopLoss: readFsNumber(tf.stopLoss),
            takeProfit: readFsNumber(tf.takeProfit),
            lots: readFsNumber(tf.lots, 0.01),
            riskEur: readFsNumber(tf.riskEur, 1),
            plannedRR: readFsNumber(tf.plannedRR, 2),
            pips: readFsNumber(tf.pips),
            pnlEur: readFsNumber(tf.pnlEur),
            status: readFsString(tf.status, 'OPEN'),
            confluenceScore: readFsNumber(tf.confluenceScore, 3),
            rationale: readFsString(tf.rationale),
            tradingStyle: readFsString(tf.tradingStyle) || undefined,
            openedAtIso: readFsString(tf.openedAtIso),
            closedAtIso: readFsString(tf.closedAtIso),
          },
          new Date().toISOString()
        );
        if (sanitized) trades.push(sanitized);
      }
      trades.sort((a, b) => b.openedAtIso.localeCompare(a.openedAtIso));
    }

    const initialCapitalEur = readFsNumber(
      f.initialCapitalEur,
      PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR
    );
    const nowIso = new Date().toISOString();
    const rawUpdatedTs =
      f.updatedAt?.timestampValue || docJson.updateTime || readFsString(f.lastScanAtIso, '');
    const parsedUpdatedMs = Date.parse(rawUpdatedTs);
    const updatedAtMs = Number.isFinite(parsedUpdatedMs) ? parsedUpdatedMs : 0;

    const botState = sanitizePreviewBotState(
      {
        active: readFsBool(f.active, true),
        config: {
          customRulesEnabled: readFsBool(f.customRulesEnabled, false),
          tradingStyle: readFsString(f.tradingStyle, 'SCALP') as BotTradingStyle,
          scalpAggressiveness: readFsString(
            f.scalpAggressiveness,
            'AGGRESSIVE'
          ) as OwnerBotConfig['scalpAggressiveness'],
          initialCapitalEur,
          riskPerTradePct: readFsNumber(f.riskPerTradePct, 5),
          maxOpenPositions: readFsNumber(f.maxOpenPositions, 3),
          minConfluence: readFsNumber(f.minConfluence, 3),
          minRR: readFsNumber(f.minRR, 1.8),
          dailyDrawdownLimitPct: readFsNumber(f.dailyDrawdownLimitPct, 20),
          marketFilter: readFsString(f.marketFilter, 'Tutti') as MarketCategory,
          timeframeFilter: readFsString(f.timeframeFilter, 'Tutti') as Timeframe | 'Tutti',
          targetSymbol: readFsString(f.targetSymbol, ''),
          selectedSymbols: (f.selectedSymbols?.arrayValue?.values ?? [])
            .map((v) => readFsString(v))
            .filter(Boolean),
        },
        cashBalanceEur: readFsNumber(f.cashBalanceEur, initialCapitalEur),
        peakEquityEur: readFsNumber(f.peakEquityEur, initialCapitalEur),
        dailyStartEquityEur: readFsNumber(f.dailyStartEquityEur, initialCapitalEur),
        dailyAnchorDate: readFsString(f.dailyAnchorDate, nowIso.slice(0, 10)),
        drawdownHalted: readFsBool(f.drawdownHalted, false),
        totalScans: readFsNumber(f.totalScans, 0),
        lastScanAtIso: readFsString(f.lastScanAtIso, ''),
        trades,
        equityCurve: rebuildEquityCurveFromTrades(initialCapitalEur, trades, nowIso),
        decisionLog: [],
      },
      nowIso
    );

    return { botState, updatedAtMs };
  } catch {
    return null;
  }
}

export interface SharedPublicPreviewBotEngineOptions {
  fetchQuotes: () => Promise<ServerQuotesBatch>;
  fetchCloudSnapshot?: () => Promise<CloudPreviewBotRecord | null>;
  persistFilePath?: string;
  enableCloudHydration?: boolean;
  cloudReconcileIntervalMs?: number;
  tickPollMs?: number;
  now?: () => Date;
  onTradesChanged?: (prev: OwnerBotState, next: OwnerBotState) => void;
}

export class SharedPublicPreviewBotEngine {
  private readonly fetchQuotes: () => Promise<ServerQuotesBatch>;
  private readonly fetchCloudSnapshot: () => Promise<CloudPreviewBotRecord | null>;
  private readonly persistFilePath: string | null;
  private readonly enableCloudHydration: boolean;
  private readonly cloudReconcileIntervalMs: number;
  private readonly tickPollMs: number;
  private readonly now: () => Date;
  private readonly onTradesChanged?: (prev: OwnerBotState, next: OwnerBotState) => void;

  private state: OwnerBotState;
  private revision = 1;
  private seededFromOwnerLegacy = false;
  private stateUpdatedAtMs = 0;
  private lastLiveAssets: MarketAsset[] = MARKET_ASSETS.map((a) =>
    markAssetFeedUnavailable(a, 'UNAVAILABLE')
  );
  private lastLiveAssetsAtMs = 0;
  private lastScanAtMs = 0;
  private lastPersistAtMs = 0;
  private lastCloudSyncAtMs = 0;
  private cloudHydrated = false;
  private inflightTick: Promise<void> | null = null;
  private loopTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options: SharedPublicPreviewBotEngineOptions) {
    this.fetchQuotes = options.fetchQuotes;
    this.fetchCloudSnapshot =
      options.fetchCloudSnapshot ?? fetchPublicPreviewBotFromFirestoreRest;
    this.persistFilePath = options.persistFilePath ?? null;
    this.enableCloudHydration = options.enableCloudHydration ?? false;
    this.cloudReconcileIntervalMs = Math.max(
      2_000,
      options.cloudReconcileIntervalMs ?? 12_000
    );
    this.tickPollMs = Math.max(1_500, options.tickPollMs ?? 4_000);
    this.now = options.now ?? (() => new Date());
    this.onTradesChanged = options.onTradesChanged;

    const loaded = this.loadFromDisk();
    if (loaded) {
      this.state = loaded.botState;
      this.revision = loaded.revision;
      this.seededFromOwnerLegacy = loaded.seededFromOwnerLegacy;
      const parsedSavedMs = Date.parse(loaded.savedAtIso);
      this.stateUpdatedAtMs = Number.isFinite(parsedSavedMs)
        ? parsedSavedMs
        : this.now().getTime();
      this.cloudHydrated = true;
    } else {
      this.state = createInitialSharedPreviewBotState(
        PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR,
        this.now().toISOString()
      );
      this.stateUpdatedAtMs = 0;
    }
  }

  private loadFromDisk(): PersistedPublicPreviewEnvelope | null {
    if (!this.persistFilePath) return null;
    try {
      if (!fs.existsSync(this.persistFilePath)) return null;
      const raw = JSON.parse(
        fs.readFileSync(this.persistFilePath, 'utf8')
      ) as Partial<PersistedPublicPreviewEnvelope>;
      if (!raw || typeof raw !== 'object' || !raw.botState) return null;
      return {
        version: 1,
        revision:
          typeof raw.revision === 'number' && Number.isFinite(raw.revision)
            ? Math.max(1, Math.round(raw.revision))
            : 1,
        seededFromOwnerLegacy: Boolean(raw.seededFromOwnerLegacy),
        savedAtIso:
          typeof raw.savedAtIso === 'string' ? raw.savedAtIso : this.now().toISOString(),
        botState: sanitizePreviewBotState(raw.botState, this.now().toISOString()),
      };
    } catch {
      return null;
    }
  }

  private persistToDisk(force = false): void {
    if (!this.persistFilePath) return;
    const nowMs = this.now().getTime();
    if (!force && nowMs - this.lastPersistAtMs < 15_000) return;
    this.lastPersistAtMs = nowMs;
    try {
      const dir = path.dirname(this.persistFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const envelope: PersistedPublicPreviewEnvelope = {
        version: 1,
        revision: this.revision,
        seededFromOwnerLegacy: this.seededFromOwnerLegacy,
        savedAtIso: this.now().toISOString(),
        botState: this.state,
      };
      const tmpPath = `${this.persistFilePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(envelope), 'utf8');
      fs.renameSync(tmpPath, this.persistFilePath);
    } catch {
      // Non-fatal disk write error
    }
  }

  public async reconcileWithCloud(force = false): Promise<boolean> {
    if (!this.enableCloudHydration) {
      this.cloudHydrated = true;
      return false;
    }
    const nowMs = this.now().getTime();
    if (
      !force &&
      this.cloudHydrated &&
      nowMs - this.lastCloudSyncAtMs < this.cloudReconcileIntervalMs
    ) {
      return false;
    }
    this.lastCloudSyncAtMs = nowMs;
    this.cloudHydrated = true;

    const cloud = await this.fetchCloudSnapshot();
    if (!cloud) return false;

    if (
      shouldAdoptCloudPreviewState({
        localState: this.state,
        localUpdatedAtMs: this.stateUpdatedAtMs,
        localHasSeeded: this.seededFromOwnerLegacy,
        cloudState: cloud.botState,
        cloudUpdatedAtMs: cloud.updatedAtMs,
      })
    ) {
      this.state = cloud.botState;
      this.stateUpdatedAtMs = cloud.updatedAtMs || nowMs;
      this.revision += 1;
      this.seededFromOwnerLegacy = true;
      this.persistToDisk(true);
      return true;
    }
    return false;
  }

  public async ensureCloudHydrated(): Promise<void> {
    await this.reconcileWithCloud(false);
  }

  public async refreshLiveQuotes(force = false): Promise<MarketAsset[]> {
    const nowMs = this.now().getTime();
    if (!force && nowMs - this.lastLiveAssetsAtMs < 3_000) {
      return this.lastLiveAssets;
    }
    try {
      const batch = await this.fetchQuotes();
      const assets = buildLiveAssetsFromQuotesBatch(batch, MARKET_ASSETS);
      if (assets.some((a) => a.isLiveFeedValid === true)) {
        this.lastLiveAssets = assets;
        this.lastLiveAssetsAtMs = nowMs;
      }
    } catch {
      // Keep last known assets; stale assets are automatically rejected by marketGuard (>60s)
    }
    return this.lastLiveAssets;
  }

  public async runCycle(forceScan = false): Promise<PublicPreviewBotSnapshotResponse> {
    await this.ensureCloudHydrated();

    if (this.inflightTick && !forceScan) {
      await this.inflightTick;
      return this.getSnapshot();
    }

    const work = (async () => {
      const liveAssets = await this.refreshLiveQuotes(forceScan);
      const hasLive = liveAssets.some((a) => a.isLiveFeedValid === true);
      if (!hasLive) return;
      if (!this.state.active && !forceScan) return;

      const nowDate = this.now();
      const nowMs = nowDate.getTime();
      const minIntervalMs = Math.max(1_500, getStyleScanIntervalMs(this.state.config));
      if (!forceScan && this.lastScanAtMs > 0 && nowMs - this.lastScanAtMs < minIntervalMs) {
        return;
      }

      const prevState = this.state;
      let workingState: OwnerBotState =
        forceScan && !prevState.active ? { ...prevState, active: true } : prevState;
      // When the Owner explicitly triggers a manual scan, clear an old drawdown halt
      // if equity is currently healthy (below the daily drawdown limit).
      if (forceScan && workingState.drawdownHalted) {
        const metricsNow = computeBotLiveMetrics(workingState, liveAssets);
        const dailyStart = workingState.dailyStartEquityEur;
        const ddPct =
          dailyStart > 0
            ? ((dailyStart - metricsNow.currentEquityEur) / dailyStart) * 100
            : 0;
        const ddLimit = workingState.config.customRulesEnabled
          ? workingState.config.dailyDrawdownLimitPct
          : 25;
        if (metricsNow.currentEquityEur >= 1 && ddPct < ddLimit) {
          workingState = { ...workingState, drawdownHalted: false };
        }
      }

      const res = stepAutonomousBotCycle(
        workingState,
        liveAssets,
        nowDate.toISOString(),
        'it'
      );

      const finalState: OwnerBotState =
        forceScan && !prevState.active
          ? { ...res.nextState, active: false }
          : res.nextState;

      this.state = finalState;
      this.lastScanAtMs = nowMs;
      if (res.stateMutated || finalState.totalScans !== prevState.totalScans) {
        this.stateUpdatedAtMs = nowMs;
      }
      this.revision += 1;
      this.persistToDisk(res.stateMutated || forceScan);

      if (res.stateMutated && this.onTradesChanged) {
        try {
          this.onTradesChanged(prevState, finalState);
        } catch {
          // Non-fatal callback error
        }
      }
    })();

    this.inflightTick = work;
    try {
      await work;
    } finally {
      if (this.inflightTick === work) {
        this.inflightTick = null;
      }
    }

    return this.getSnapshot();
  }

  public startBackgroundLoop(): void {
    if (this.loopTimer) return;
    void this.runCycle(false);
    this.loopTimer = setInterval(() => {
      void this.runCycle(false);
    }, this.tickPollMs);
    if (typeof this.loopTimer.unref === 'function') {
      this.loopTimer.unref();
    }
  }

  public stopBackgroundLoop(): void {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  public async getLiveSnapshot(): Promise<PublicPreviewBotSnapshotResponse> {
    await this.ensureCloudHydrated();
    const nowMs = this.now().getTime();
    if (nowMs - this.lastLiveAssetsAtMs >= 4_000) {
      await this.runCycle(false);
    }
    return this.getSnapshot();
  }

  public getSnapshot(): PublicPreviewBotSnapshotResponse {
    const liveMetrics = computeBotLiveMetrics(this.state, this.lastLiveAssets);
    const liveAssetsCount = this.lastLiveAssets.filter(
      (a) => a.isLiveFeedValid === true
    ).length;
    const nowIso = this.now().toISOString();

    return {
      botState: this.state,
      liveMetrics,
      revision: this.revision,
      serverNowIso: nowIso,
      stateUpdatedAtIso:
        this.stateUpdatedAtMs > 0
          ? new Date(this.stateUpdatedAtMs).toISOString()
          : nowIso,
      source: 'server_shared',
      liveAssetsCount,
      seededFromOwnerLegacy: this.seededFromOwnerLegacy,
    };
  }

  public async toggleActive(): Promise<PublicPreviewBotSnapshotResponse> {
    await this.ensureCloudHydrated();
    const willActivate = !this.state.active;
    this.state = {
      ...this.state,
      active: willActivate,
      ...(willActivate ? { drawdownHalted: false } : {}),
    };
    this.stateUpdatedAtMs = this.now().getTime();
    this.revision += 1;
    this.persistToDisk(true);
    if (willActivate) {
      await this.runCycle(true);
    }
    return this.getSnapshot();
  }

  public async updateConfig(
    rawPatch: Partial<OwnerBotConfig>
  ): Promise<PublicPreviewBotSnapshotResponse> {
    await this.ensureCloudHydrated();
    const nextConfig: OwnerBotConfig = { ...this.state.config };
    if (rawPatch.tradingStyle && VALID_STYLES.has(rawPatch.tradingStyle)) {
      nextConfig.tradingStyle = rawPatch.tradingStyle;
    }
    if (rawPatch.marketFilter && VALID_MARKETS.has(rawPatch.marketFilter)) {
      nextConfig.marketFilter = rawPatch.marketFilter;
    }
    if (
      rawPatch.timeframeFilter === 'Tutti' ||
      (rawPatch.timeframeFilter && VALID_TIMEFRAMES.has(rawPatch.timeframeFilter))
    ) {
      nextConfig.timeframeFilter = rawPatch.timeframeFilter;
    }
    if (
      rawPatch.scalpAggressiveness &&
      VALID_AGGRESSIVENESS.has(rawPatch.scalpAggressiveness)
    ) {
      nextConfig.scalpAggressiveness = rawPatch.scalpAggressiveness;
    }
    if (typeof rawPatch.customRulesEnabled === 'boolean') {
      nextConfig.customRulesEnabled = rawPatch.customRulesEnabled;
    }
    this.state = {
      ...this.state,
      config: nextConfig,
    };
    this.stateUpdatedAtMs = this.now().getTime();
    this.revision += 1;
    this.persistToDisk(true);
    return this.getSnapshot();
  }

  public async resetDemo(
    capitalEur = PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR
  ): Promise<PublicPreviewBotSnapshotResponse> {
    await this.ensureCloudHydrated();
    const nowDate = this.now();
    this.state = createInitialSharedPreviewBotState(
      capitalEur,
      nowDate.toISOString()
    );
    this.seededFromOwnerLegacy = true;
    this.lastScanAtMs = 0;
    this.stateUpdatedAtMs = nowDate.getTime();
    this.revision += 1;
    this.persistToDisk(true);
    return this.getSnapshot();
  }

  public async closeSingleTrade(
    tradeId: string
  ): Promise<PublicPreviewBotSnapshotResponse> {
    await this.ensureCloudHydrated();
    const liveAssets = await this.refreshLiveQuotes(true);
    const prev = this.state;
    const nowDate = this.now();
    const res = closeBotTradeManually(
      prev,
      tradeId,
      liveAssets,
      nowDate.toISOString()
    );
    this.state = res.nextState;
    this.stateUpdatedAtMs = nowDate.getTime();
    this.revision += 1;
    this.persistToDisk(true);
    if (res.closedTrade && this.onTradesChanged) {
      this.onTradesChanged(prev, res.nextState);
    }
    return this.getSnapshot();
  }

  public async closeAllTrades(): Promise<PublicPreviewBotSnapshotResponse> {
    await this.ensureCloudHydrated();
    const liveAssets = await this.refreshLiveQuotes(true);
    const prev = this.state;
    const nowDate = this.now();
    const res = closeAllOpenBotTrades(prev, liveAssets, nowDate.toISOString());
    this.state = res.nextState;
    this.stateUpdatedAtMs = nowDate.getTime();
    this.revision += 1;
    this.persistToDisk(true);
    if (res.closedTrades.length > 0 && this.onTradesChanged) {
      this.onTradesChanged(prev, res.nextState);
    }
    return this.getSnapshot();
  }

  public async syncFromOwnerSnapshot(
    rawSnapshot: unknown,
    force = false
  ): Promise<{ applied: boolean; snapshot: PublicPreviewBotSnapshotResponse }> {
    await this.ensureCloudHydrated();
    if (!force && (this.seededFromOwnerLegacy || this.state.trades.length > 0)) {
      return { applied: false, snapshot: this.getSnapshot() };
    }
    const nowDate = this.now();
    const sanitized = sanitizePreviewBotState(rawSnapshot, nowDate.toISOString());
    if (!force && sanitized.trades.length === 0) {
      return { applied: false, snapshot: this.getSnapshot() };
    }
    this.state = sanitized;
    this.seededFromOwnerLegacy = true;
    this.stateUpdatedAtMs = nowDate.getTime();
    this.revision += 1;
    this.persistToDisk(true);
    return { applied: true, snapshot: this.getSnapshot() };
  }
}

export interface RegisterPublicPreviewBotRoutesOptions {
  engine: SharedPublicPreviewBotEngine;
  verifyUser?: (authHeader: string | undefined) => Promise<{ uid: string; email: string }>;
}

export function registerPublicPreviewBotRoutes(
  app: Express,
  options: RegisterPublicPreviewBotRoutesOptions
): void {
  const { engine } = options;
  const verifyUser = options.verifyUser ?? verifyAuthenticatedFirebaseUser;

  app.get('/api/public-preview-bot', async (_req: Request, res: Response) => {
    try {
      const snapshot = await engine.getLiveSnapshot();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(snapshot);
    } catch (err) {
      console.error('[public-preview-bot] GET error:', err);
      res.status(500).json({ error: 'Impossibile leggere lo stato condiviso del Bot Anteprima.' });
    }
  });

  app.post('/api/public-preview-bot/control', async (req: Request, res: Response) => {
    try {
      const user = await verifyUser(req.headers.authorization);
      if (user.email.trim().toLowerCase() !== OWNER_ADMIN_EMAIL) {
        res.status(403).json({
          error: 'Solo il titolare della piattaforma può controllare il Bot Anteprima condiviso.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const action = typeof body.action === 'string' ? body.action.trim() : '';

      let snapshot: PublicPreviewBotSnapshotResponse;
      let applied = true;

      if (action === 'toggle') {
        snapshot = await engine.toggleActive();
      } else if (action === 'scanNow') {
        snapshot = await engine.runCycle(true);
      } else if (action === 'updateConfig') {
        const patch =
          body.patch && typeof body.patch === 'object'
            ? (body.patch as Partial<OwnerBotConfig>)
            : {};
        snapshot = await engine.updateConfig(patch);
      } else if (action === 'reset') {
        const cap =
          typeof body.capitalEur === 'number' && Number.isFinite(body.capitalEur)
            ? body.capitalEur
            : PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR;
        snapshot = await engine.resetDemo(cap);
      } else if (action === 'closeTrade') {
        const tradeId =
          typeof body.tradeId === 'string' ? body.tradeId.trim().slice(0, 120) : '';
        if (!tradeId) {
          res.status(400).json({ error: 'tradeId mancante.' });
          return;
        }
        snapshot = await engine.closeSingleTrade(tradeId);
      } else if (action === 'closeAll') {
        snapshot = await engine.closeAllTrades();
      } else if (action === 'syncFromOwnerSnapshot') {
        const result = await engine.syncFromOwnerSnapshot(
          body.botState,
          Boolean(body.force)
        );
        applied = result.applied;
        snapshot = result.snapshot;
      } else {
        res.status(400).json({ error: 'Azione di controllo non supportata.' });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ ...snapshot, applied });
    } catch (err) {
      const statusCode =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 401;
      const message =
        err instanceof Error
          ? err.message
          : 'Autenticazione Owner richiesta per modificare il Bot Anteprima condiviso.';
      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 401).json({
        error: message,
      });
    }
  });
}
