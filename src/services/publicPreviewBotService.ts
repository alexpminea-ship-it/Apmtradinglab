import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  where,
  writeBatch,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  AssetClass,
  BotTradingStyle,
  MarketCategory,
  OwnerBotConfig,
  OwnerBotEquityPoint,
  OwnerBotState,
  OwnerBotTrade,
  OwnerBotTradeStatus,
  Timeframe,
} from '../types/trading';
import { isOwnerAdmin } from '../utils/admin';
import { createDefaultBotState, type BotLiveMetrics } from '../utils/ownerBotEngine';
import { dedupeBotTradesById } from '../utils/botStateIntegrity';

export interface PublicPreviewBotApiSnapshot {
  botState: OwnerBotState;
  liveMetrics: BotLiveMetrics;
  revision: number;
  serverNowIso: string;
  stateUpdatedAtIso?: string;
  source: 'server_shared';
  liveAssetsCount: number;
  seededFromOwnerLegacy: boolean;
  applied?: boolean;
}

export interface CloudPublicPreviewSnapshot {
  botState: OwnerBotState;
  updatedAtMs: number;
  updatedAtIso: string;
}

export type PublicPreviewControlPayload =
  | { action: 'toggle' }
  | { action: 'scanNow' }
  | { action: 'updateConfig'; patch: Partial<OwnerBotConfig> }
  | { action: 'reset'; capitalEur?: number }
  | { action: 'closeTrade'; tradeId: string }
  | { action: 'closeAll' }
  | { action: 'syncFromOwnerSnapshot'; botState: OwnerBotState; force?: boolean };

export async function fetchSharedPublicPreviewBot(): Promise<PublicPreviewBotApiSnapshot> {
  const res = await fetch('/api/public-preview-bot', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Impossibile leggere il Bot Anteprima condiviso (HTTP ${res.status}).`);
  }
  return (await res.json()) as PublicPreviewBotApiSnapshot;
}

export async function sendSharedPublicPreviewControl(
  payload: PublicPreviewControlPayload
): Promise<PublicPreviewBotApiSnapshot> {
  const user = auth.currentUser;
  if (!user || !isOwnerAdmin(user)) {
    throw new Error('Solo il titolare verificato può controllare il Bot Anteprima condiviso.');
  }
  const token = await user.getIdToken();
  const res = await fetch('/api/public-preview-bot/control', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as PublicPreviewBotApiSnapshot & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      data.error || `Comando Bot Anteprima rifiutato (HTTP ${res.status}).`
    );
  }
  return data;
}

function clampText(value: string, min: number, max: number, fallback: string): string {
  const trimmed = value.trim();
  if (trimmed.length < min) return fallback;
  return trimmed.slice(0, max);
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().getTime();
  }
  return 0;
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

const VALID_STYLES = new Set<BotTradingStyle>([
  'SCALP',
  'SCALP_AGGRESSIVE',
  'SWING',
  'DAY',
  'MULTI_VOLUME',
]);
const VALID_MARKETS = new Set<MarketCategory>([
  'Tutti',
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
]);
const VALID_CLASSES = new Set<AssetClass>([
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
]);
const VALID_TIMEFRAMES = new Set<Timeframe>(['5m', '15m', '30m', '1H', '4H', 'Daily', '1W']);
const VALID_STATUSES = new Set<OwnerBotTradeStatus>([
  'OPEN',
  'TP_HIT',
  'SL_HIT',
  'CLOSED_MANUAL',
]);

/**
 * Real-time subscription to `/public_preview_bot/live` so visitors on any
 * browser or Cloud Run instance (`ais-pre` or `ais-dev`) receive Owner updates,
 * config changes, resets, and trade history in real time.
 */
export function subscribePublicPreviewBotCloud(
  onUpdate: (snapshot: CloudPublicPreviewSnapshot) => void
): Unsubscribe {
  const botRef = doc(db, 'public_preview_bot', 'live');
  const tradesColRef = collection(db, 'public_preview_bot', 'live', 'trades');
  let active = true;
  let seq = 0;

  return onSnapshot(
    botRef,
    (snap) => {
      if (!active || !snap.exists()) return;
      const runSeq = ++seq;
      const data = snap.data() as Record<string, unknown>;

      void (async () => {
        try {
          // Matches firestore.rules allow list constraint on /public_preview_bot/live/trades
          const tradesSnap = await getDocs(
            query(
              tradesColRef,
              where('status', 'in', ['OPEN', 'TP_HIT', 'SL_HIT', 'CLOSED_MANUAL']),
              limit(200)
            )
          );
          if (!active || runSeq !== seq) return;

          const nowIso = new Date().toISOString();
          const trades: OwnerBotTrade[] = [];
          for (const d of tradesSnap.docs) {
            const td = d.data() as Record<string, unknown>;
            const entryPrice = Number(td.entryPrice);
            const stopLoss = Number(td.stopLoss);
            const takeProfit = Number(td.takeProfit);
            if (
              !Number.isFinite(entryPrice) ||
              entryPrice <= 0 ||
              !Number.isFinite(stopLoss) ||
              stopLoss <= 0 ||
              !Number.isFinite(takeProfit) ||
              takeProfit <= 0
            ) {
              continue;
            }
            const market = VALID_CLASSES.has(td.market as AssetClass)
              ? (td.market as AssetClass)
              : 'Forex';
            const timeframe = VALID_TIMEFRAMES.has(td.timeframe as Timeframe)
              ? (td.timeframe as Timeframe)
              : '1H';
            const status = VALID_STATUSES.has(td.status as OwnerBotTradeStatus)
              ? (td.status as OwnerBotTradeStatus)
              : 'OPEN';
            const style = VALID_STYLES.has(td.tradingStyle as BotTradingStyle)
              ? (td.tradingStyle as BotTradingStyle)
              : undefined;

            trades.push({
              id: d.id,
              symbol: String(td.symbol ?? 'EURUSD').slice(0, 20),
              name: String(td.name ?? td.symbol ?? 'EURUSD').slice(0, 80),
              market,
              timeframe,
              direction: td.direction === 'Ribassista' ? 'Ribassista' : 'Rialzista',
              entryPrice,
              exitPrice: Math.max(0, Number(td.exitPrice) || 0),
              stopLoss,
              takeProfit,
              lots: Math.max(0.0001, Number(td.lots) || 0.01),
              riskEur: Math.max(0.01, Number(td.riskEur) || 1),
              plannedRR: Math.max(0, Number(td.plannedRR) || 2),
              pips: Number(td.pips) || 0,
              pnlEur: Number(td.pnlEur) || 0,
              status,
              confluenceScore: Math.min(5, Math.max(0, Math.round(Number(td.confluenceScore) || 3))),
              rationale: String(td.rationale ?? '').slice(0, 400),
              ...(style ? { tradingStyle: style } : {}),
              openedAtIso: String(td.openedAtIso ?? nowIso).slice(0, 40),
              closedAtIso: String(td.closedAtIso ?? '').slice(0, 40),
            });
          }

          const dedupedTrades = dedupeBotTradesById(trades);
          const initialCapitalEur = Math.min(
            100_000,
            Math.max(10, Number(data.initialCapitalEur) || 300)
          );
          const base = createDefaultBotState(initialCapitalEur, nowIso);
          const tradingStyle: BotTradingStyle = VALID_STYLES.has(
            data.tradingStyle as BotTradingStyle
          )
            ? (data.tradingStyle as BotTradingStyle)
            : 'SCALP';
          const scalpAggressiveness =
            data.scalpAggressiveness === 'BALANCED' ||
            data.scalpAggressiveness === 'AGGRESSIVE' ||
            data.scalpAggressiveness === 'ULTRA'
              ? data.scalpAggressiveness
              : 'AGGRESSIVE';
          const marketFilter: MarketCategory = VALID_MARKETS.has(
            data.marketFilter as MarketCategory
          )
            ? (data.marketFilter as MarketCategory)
            : 'Tutti';
          const timeframeFilter: Timeframe | 'Tutti' =
            data.timeframeFilter === 'Tutti' ||
            VALID_TIMEFRAMES.has(data.timeframeFilter as Timeframe)
              ? (data.timeframeFilter as Timeframe | 'Tutti')
              : 'Tutti';

          const cashBalanceEur = Math.max(
            0,
            Number.isFinite(Number(data.cashBalanceEur))
              ? Number(data.cashBalanceEur)
              : initialCapitalEur
          );
          const updatedAtMs =
            toTimestampMs(data.updatedAt) ||
            toTimestampMs(data.lastScanAtIso) ||
            Date.now();
          const updatedAtIso = new Date(updatedAtMs).toISOString();

          const botState: OwnerBotState = {
            ...base,
            active: typeof data.active === 'boolean' ? data.active : true,
            config: {
              ...base.config,
              customRulesEnabled: Boolean(data.customRulesEnabled ?? false),
              tradingStyle,
              scalpAggressiveness,
              initialCapitalEur,
              riskPerTradePct: Math.min(25, Math.max(0.5, Number(data.riskPerTradePct) || 5)),
              maxOpenPositions: Math.min(
                10,
                Math.max(1, Math.round(Number(data.maxOpenPositions) || 3))
              ),
              minConfluence: Math.min(5, Math.max(1, Math.round(Number(data.minConfluence) || 3))),
              minRR: Math.min(10, Math.max(1, Number(data.minRR) || 1.8)),
              dailyDrawdownLimitPct: Math.min(
                90,
                Math.max(5, Number(data.dailyDrawdownLimitPct) || 20)
              ),
              marketFilter,
              timeframeFilter,
            },
            cashBalanceEur,
            peakEquityEur: Math.max(
              cashBalanceEur,
              Number(data.peakEquityEur) || initialCapitalEur
            ),
            dailyStartEquityEur: Math.max(
              0,
              Number(data.dailyStartEquityEur) || cashBalanceEur
            ),
            dailyAnchorDate: String(data.dailyAnchorDate ?? nowIso.slice(0, 10)).slice(0, 20),
            drawdownHalted: Boolean(data.drawdownHalted),
            totalScans: Math.max(0, Math.round(Number(data.totalScans) || 0)),
            lastScanAtIso: String(data.lastScanAtIso ?? '').slice(0, 40),
            trades: dedupedTrades,
            equityCurve: rebuildEquityCurveFromTrades(initialCapitalEur, dedupedTrades, nowIso),
            decisionLog: [],
          };

          onUpdate({
            botState,
            updatedAtMs,
            updatedAtIso,
          });
        } catch {
          // Non-fatal cloud read error; HTTP /api/public-preview-bot remains active
        }
      })();
    },
    () => {
      // Non-fatal listener error; HTTP /api/public-preview-bot remains active
    }
  );
}

async function fetchAllPreviewCloudTradeDocs(): Promise<
  QueryDocumentSnapshot<DocumentData>[]
> {
  const tradesRef = collection(db, 'public_preview_bot', 'live', 'trades');
  const pageSize = 200;
  const allDocs: QueryDocumentSnapshot<DocumentData>[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;

  while (true) {
    const q: Query<DocumentData> = cursor
      ? query(
          tradesRef,
          where('status', 'in', ['OPEN', 'TP_HIT', 'SL_HIT', 'CLOSED_MANUAL']),
          orderBy(documentId()),
          startAfter(cursor),
          limit(pageSize)
        )
      : query(
          tradesRef,
          where('status', 'in', ['OPEN', 'TP_HIT', 'SL_HIT', 'CLOSED_MANUAL']),
          orderBy(documentId()),
          limit(pageSize)
        );
    const snap: QuerySnapshot<DocumentData> = await getDocs(q);
    allDocs.push(...snap.docs);
    if (snap.docs.length < pageSize) break;
    cursor = snap.docs[snap.docs.length - 1];
  }
  return allDocs;
}

/**
 * Mirrors the authoritative server preview bot snapshot to Firestore
 * (`public_preview_bot/live` + `trades/{id}`) when the verified Owner is active,
 * ensuring cold-start survival and cross-instance sync (`ais-dev` <-> `ais-pre`)
 * without letting any non-owner visitor mutate shared state.
 */
export async function mirrorPublicPreviewBotToFirestore(
  state: OwnerBotState,
  tradesToWrite: OwnerBotTrade[] = [],
  clearOldTrades = false
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isOwnerAdmin(user)) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  // Never mirror an empty trade snapshot over Firestore unless this is an explicit Owner reset.
  if (!clearOldTrades && state.trades.length === 0 && state.totalScans > 0) return;

  const ownerUid = user.uid;
  const botRef = doc(db, 'public_preview_bot', 'live');
  const tradesColRef = collection(db, 'public_preview_bot', 'live', 'trades');

  const cleanTradingStyle: BotTradingStyle =
    state.config.tradingStyle &&
    ['SCALP', 'SCALP_AGGRESSIVE', 'SWING', 'DAY', 'MULTI_VOLUME'].includes(
      state.config.tradingStyle
    )
      ? state.config.tradingStyle
      : 'SCALP';
  const cleanAggressiveness =
    state.config.scalpAggressiveness === 'BALANCED' ||
    state.config.scalpAggressiveness === 'AGGRESSIVE' ||
    state.config.scalpAggressiveness === 'ULTRA'
      ? state.config.scalpAggressiveness
      : 'AGGRESSIVE';

  const botPayload = {
    ownerUid,
    active: Boolean(state.active),
    customRulesEnabled: Boolean(state.config.customRulesEnabled),
    tradingStyle: cleanTradingStyle,
    scalpAggressiveness: cleanAggressiveness,
    initialCapitalEur: Math.min(
      1_000_000,
      Math.max(1, Number(state.config.initialCapitalEur) || 300)
    ),
    riskPerTradePct: Math.min(25, Math.max(0.5, Number(state.config.riskPerTradePct) || 5)),
    maxOpenPositions: Math.min(
      10,
      Math.max(1, Math.round(Number(state.config.maxOpenPositions) || 3))
    ),
    minConfluence: Math.min(
      5,
      Math.max(1, Math.round(Number(state.config.minConfluence) || 3))
    ),
    minRR: Math.min(10, Math.max(1, Number(state.config.minRR) || 1.8)),
    dailyDrawdownLimitPct: Math.min(
      90,
      Math.max(5, Number(state.config.dailyDrawdownLimitPct) || 20)
    ),
    marketFilter: state.config.marketFilter,
    timeframeFilter: state.config.timeframeFilter,
    cashBalanceEur: Math.max(0, Number(state.cashBalanceEur) || 0),
    peakEquityEur: Math.max(0, Number(state.peakEquityEur) || 0),
    dailyStartEquityEur: Math.max(0, Number(state.dailyStartEquityEur) || 0),
    dailyAnchorDate: clampText(
      state.dailyAnchorDate,
      8,
      20,
      new Date().toISOString().slice(0, 10)
    ),
    drawdownHalted: Boolean(state.drawdownHalted),
    totalScans: Math.max(0, Math.round(Number(state.totalScans) || 0)),
    lastScanAtIso: clampText(state.lastScanAtIso, 0, 40, ''),
    updatedAt: serverTimestamp(),
  };

  try {
    if (clearOldTrades) {
      const existingDocs = await fetchAllPreviewCloudTradeDocs();
      for (let i = 0; i < existingDocs.length; i += 200) {
        const batch = writeBatch(db);
        for (const d of existingDocs.slice(i, i + 200)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
    }

    await setDoc(botRef, botPayload);

    for (const trade of tradesToWrite.slice(0, 200)) {
      const safeId = trade.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const tradeRef = doc(tradesColRef, safeId);
      const tradeFields = {
        ownerUid,
        symbol: clampText(trade.symbol, 2, 20, 'EURUSD'),
        name: clampText(trade.name, 1, 80, trade.symbol),
        market: trade.market,
        timeframe: trade.timeframe,
        direction: trade.direction,
        entryPrice: Math.max(0.000001, Number(trade.entryPrice) || 1),
        exitPrice: Math.max(0, Number(trade.exitPrice) || 0),
        stopLoss: Math.max(0.000001, Number(trade.stopLoss) || 1),
        takeProfit: Math.max(0.000001, Number(trade.takeProfit) || 1),
        lots: Math.max(0.0001, Number(trade.lots) || 0.001),
        riskEur: Math.max(0.01, Number(trade.riskEur) || 0.5),
        plannedRR: Math.max(0, Number(trade.plannedRR) || 2),
        pips: Number(trade.pips) || 0,
        pnlEur: Number(trade.pnlEur) || 0,
        status: trade.status,
        confluenceScore: Math.min(
          5,
          Math.max(0, Math.round(Number(trade.confluenceScore) || 3))
        ),
        rationale: clampText(trade.rationale, 0, 400, ''),
        ...(trade.tradingStyle &&
        ['SCALP', 'SCALP_AGGRESSIVE', 'SWING', 'DAY', 'MULTI_VOLUME'].includes(
          trade.tradingStyle
        )
          ? { tradingStyle: trade.tradingStyle }
          : {}),
        openedAtIso: clampText(trade.openedAtIso, 8, 40, new Date().toISOString()),
        closedAtIso: clampText(trade.closedAtIso, 0, 40, ''),
        updatedAt: serverTimestamp(),
      };
      const existingTrade = await getDoc(tradeRef);
      if (existingTrade.exists()) {
        const existingCreatedAt = existingTrade.data()?.createdAt;
        await setDoc(tradeRef, {
          ...tradeFields,
          ...(existingCreatedAt ? { createdAt: existingCreatedAt } : {}),
        });
      } else {
        await setDoc(tradeRef, {
          ...tradeFields,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-fatal cloud mirror failure: server remains authoritative
  }
}
