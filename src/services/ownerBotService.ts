import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AssetClass,
  BotTradingStyle,
  MarketCategory,
  OwnerBotConfig,
  OwnerBotState,
  OwnerBotTrade,
  OwnerBotTradeStatus,
  Timeframe,
} from '../types/trading';
import { isOwnerAdmin } from '../utils/admin';
import { createDefaultBotState } from '../utils/ownerBotEngine';

export type OwnerBotDocId = 'primary' | 'gold_xauusd';
export type BotStorageScope = { kind: 'owner' } | { kind: 'user'; uid: string };

const OWNER_SCOPE: BotStorageScope = { kind: 'owner' };

const BOT_STORAGE_KEYS: Record<OwnerBotDocId, string> = {
  primary: 'tradeforge_owner_bot_v1',
  gold_xauusd: 'tradeforge_gold_xauusd_bot_v1',
};

function getLocalStorageKey(botDocId: OwnerBotDocId, scope: BotStorageScope): string {
  if (scope.kind === 'user') {
    const safeUid = scope.uid.replace(/[^a-zA-Z0-9_-]/g, '_');
    return `tradeforge_user_bot_${safeUid}_${botDocId}_v1`;
  }
  return BOT_STORAGE_KEYS[botDocId];
}

function getBotDocRef(botDocId: OwnerBotDocId, scope: BotStorageScope) {
  return scope.kind === 'user'
    ? doc(db, 'users', scope.uid, 'bots', botDocId)
    : doc(db, 'owner_bot', botDocId);
}

function getBotTradesCollectionRef(botDocId: OwnerBotDocId, scope: BotStorageScope) {
  return scope.kind === 'user'
    ? collection(db, 'users', scope.uid, 'bots', botDocId, 'trades')
    : collection(db, 'owner_bot', botDocId, 'trades');
}

function getBotPathLabel(botDocId: OwnerBotDocId, scope: BotStorageScope): string {
  return scope.kind === 'user'
    ? `users/${scope.uid}/bots/${botDocId}`
    : `owner_bot/${botDocId}`;
}

function canAccessScope(scope: BotStorageScope): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (scope.kind === 'owner') return isOwnerAdmin(user);
  return user.uid === scope.uid;
}

function clampText(value: string, min: number, max: number, fallback: string): string {
  const trimmed = value.trim();
  if (trimmed.length < min) return fallback;
  return trimmed.slice(0, max);
}

function getDefaultForBot(botDocId: OwnerBotDocId, initialCap = 10): OwnerBotState {
  const base = createDefaultBotState(initialCap);
  if (botDocId === 'gold_xauusd') {
    return {
      ...base,
      config: {
        ...base.config,
        marketFilter: 'Metalli',
        targetSymbol: 'XAUUSD',
      },
      equityCurve: [
        {
          ...base.equityCurve[0],
          label: 'Start XAUUSD',
        },
      ],
    };
  }
  return base;
}

export function loadLocalOwnerBotState(
  botDocId: OwnerBotDocId = 'primary',
  scope: BotStorageScope = OWNER_SCOPE
): OwnerBotState {
  try {
    if (typeof window === 'undefined') return getDefaultForBot(botDocId, 10);
    const raw = window.localStorage.getItem(getLocalStorageKey(botDocId, scope));
    if (!raw) return getDefaultForBot(botDocId, 10);
    const parsed = JSON.parse(raw) as Partial<OwnerBotState>;
    const fallback = getDefaultForBot(
      botDocId,
      parsed.config?.initialCapitalEur ?? 10
    );
    return {
      ...fallback,
      ...parsed,
      config: {
        ...fallback.config,
        ...(parsed.config ?? {}),
        marketFilter: parsed.config?.marketFilter ?? fallback.config.marketFilter,
        targetSymbol:
          botDocId === 'gold_xauusd'
            ? (parsed.config?.targetSymbol?.trim().toUpperCase() || 'XAUUSD')
            : (parsed.config?.targetSymbol?.trim().toUpperCase() || ''),
        selectedSymbols: Array.isArray(parsed.config?.selectedSymbols)
          ? parsed.config.selectedSymbols
              .filter((s): s is string => typeof s === 'string' && s.trim().length >= 2)
              .map((s) => s.trim().toUpperCase())
              .slice(0, 30)
          : [],
        scalpAggressiveness:
          parsed.config?.scalpAggressiveness === 'BALANCED' ||
          parsed.config?.scalpAggressiveness === 'AGGRESSIVE' ||
          parsed.config?.scalpAggressiveness === 'ULTRA'
            ? parsed.config.scalpAggressiveness
            : 'AGGRESSIVE',
      },
      trades: Array.isArray(parsed.trades) ? parsed.trades : [],
      equityCurve:
        Array.isArray(parsed.equityCurve) && parsed.equityCurve.length > 0
          ? parsed.equityCurve
          : fallback.equityCurve,
      decisionLog: Array.isArray(parsed.decisionLog) ? parsed.decisionLog : [],
    };
  } catch {
    return getDefaultForBot(botDocId, 10);
  }
}

export function saveLocalOwnerBotState(
  state: OwnerBotState,
  botDocId: OwnerBotDocId = 'primary',
  scope: BotStorageScope = OWNER_SCOPE
): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(getLocalStorageKey(botDocId, scope), JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

async function fetchAllCloudBotTradeDocs(
  botDocId: OwnerBotDocId,
  scope: BotStorageScope
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const tradesRef = getBotTradesCollectionRef(botDocId, scope);
  const pageSize = 250;
  const allDocs: QueryDocumentSnapshot<DocumentData>[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;

  while (true) {
    const q: Query<DocumentData> = cursor
      ? query(tradesRef, orderBy(documentId()), startAfter(cursor), limit(pageSize))
      : query(tradesRef, orderBy(documentId()), limit(pageSize));
    const snap: QuerySnapshot<DocumentData> = await getDocs(q);
    allDocs.push(...snap.docs);
    if (snap.docs.length < pageSize) {
      break;
    }
    cursor = snap.docs[snap.docs.length - 1];
  }

  return allDocs;
}

export async function loadCloudOwnerBotState(
  botDocId: OwnerBotDocId = 'primary',
  scope: BotStorageScope = OWNER_SCOPE
): Promise<OwnerBotState | null> {
  if (!canAccessScope(scope)) {
    return null;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }
  const ownerUid = auth.currentUser!.uid;
  const path = getBotPathLabel(botDocId, scope);
  try {
    const [botSnap, tradeDocs] = await Promise.all([
      getDoc(getBotDocRef(botDocId, scope)),
      fetchAllCloudBotTradeDocs(botDocId, scope),
    ]);

    if (!botSnap.exists()) {
      return null;
    }

    const d = botSnap.data();
    if (d.ownerUid !== ownerUid && !isOwnerAdmin(auth.currentUser)) {
      return null;
    }

    const initialCap = Math.max(1, Number(d.initialCapitalEur ?? 10));
    const base = getDefaultForBot(botDocId, initialCap);

    const trades: OwnerBotTrade[] = tradeDocs
      .map((td) => {
        const x = td.data();
        const direction: OwnerBotTrade['direction'] =
          x.direction === 'Ribassista' ? 'Ribassista' : 'Rialzista';
        return {
          id: td.id,
          symbol: String(x.symbol ?? (botDocId === 'gold_xauusd' ? 'XAUUSD' : 'EURUSD')),
          name: String(x.name ?? x.symbol ?? 'Asset'),
          market: (x.market as AssetClass) ?? (botDocId === 'gold_xauusd' ? 'Metalli' : 'Forex'),
          timeframe: (x.timeframe as Timeframe) ?? '1H',
          direction,
          entryPrice: Number(x.entryPrice ?? 0),
          exitPrice: Number(x.exitPrice ?? 0),
          stopLoss: Number(x.stopLoss ?? 0),
          takeProfit: Number(x.takeProfit ?? 0),
          lots: Number(x.lots ?? 0.001),
          riskEur: Number(x.riskEur ?? 0.5),
          plannedRR: Number(x.plannedRR ?? 2),
          pips: Number(x.pips ?? 0),
          pnlEur: Number(x.pnlEur ?? 0),
          status: (x.status as OwnerBotTradeStatus) ?? 'OPEN',
          confluenceScore: Number(x.confluenceScore ?? 3),
          rationale: String(x.rationale ?? ''),
          ...(typeof x.tradingStyle === 'string' &&
          ['SCALP', 'SCALP_AGGRESSIVE', 'SWING', 'DAY', 'MULTI_VOLUME'].includes(x.tradingStyle)
            ? { tradingStyle: x.tradingStyle as BotTradingStyle }
            : {}),
          openedAtIso: String(x.openedAtIso ?? new Date().toISOString()),
          closedAtIso: String(x.closedAtIso ?? ''),
        };
      })
      .sort((a, b) => b.openedAtIso.localeCompare(a.openedAtIso));

    const cashBalanceEur = Number(d.cashBalanceEur ?? initialCap);

    // Reconstruct equity curve from closed trades chronologically
    const closedChrono = [...trades]
      .filter((t) => t.status !== 'OPEN')
      .sort((a, b) =>
        (a.closedAtIso || a.openedAtIso).localeCompare(
          b.closedAtIso || b.openedAtIso
        )
      );

    let runningEq = initialCap;
    const equityCurve = [
      {
        index: 0,
        equityEur: initialCap,
        label: botDocId === 'gold_xauusd' ? 'Start XAUUSD' : 'Start',
        timestampIso: closedChrono[0]?.openedAtIso ?? new Date().toISOString(),
      },
      ...closedChrono.map((tr, i) => {
        runningEq = Number(Math.max(0, runningEq + tr.pnlEur).toFixed(2));
        return {
          index: i + 1,
          equityEur: runningEq,
          label: `${tr.symbol} ${tr.status === 'TP_HIT' ? 'TP' : tr.status === 'SL_HIT' ? 'SL' : 'Close'}`,
          timestampIso: tr.closedAtIso || tr.openedAtIso,
        };
      }),
    ];

    const localCache = loadLocalOwnerBotState(botDocId, scope);

    const merged: OwnerBotState = {
      ...base,
      active: Boolean(d.active),
      config: {
        customRulesEnabled: Boolean(d.customRulesEnabled ?? false),
        tradingStyle:
          typeof d.tradingStyle === 'string' &&
          ['SCALP', 'SCALP_AGGRESSIVE', 'SWING', 'DAY', 'MULTI_VOLUME'].includes(d.tradingStyle)
            ? (d.tradingStyle as BotTradingStyle)
            : localCache.config.tradingStyle ?? 'SCALP',
        initialCapitalEur: initialCap,
        riskPerTradePct: Number(d.riskPerTradePct ?? 5),
        maxOpenPositions: Number(d.maxOpenPositions ?? 3),
        minConfluence: Number(d.minConfluence ?? 3),
        minRR: Number(d.minRR ?? 1.8),
        dailyDrawdownLimitPct: Number(d.dailyDrawdownLimitPct ?? 20),
        marketFilter: (d.marketFilter as MarketCategory) ?? (botDocId === 'gold_xauusd' ? 'Metalli' : 'Tutti'),
        timeframeFilter: (d.timeframeFilter as Timeframe | 'Tutti') ?? 'Tutti',
        targetSymbol:
          typeof d.targetSymbol === 'string' && d.targetSymbol.trim().length >= 2
            ? d.targetSymbol.trim().toUpperCase()
            : botDocId === 'gold_xauusd'
              ? localCache.config.targetSymbol || 'XAUUSD'
              : '',
        selectedSymbols: Array.isArray(d.selectedSymbols)
          ? (d.selectedSymbols as unknown[])
              .filter((s): s is string => typeof s === 'string' && s.trim().length >= 2)
              .map((s) => s.trim().toUpperCase())
              .slice(0, 30)
          : [],
        scalpAggressiveness:
          d.scalpAggressiveness === 'BALANCED' ||
          d.scalpAggressiveness === 'AGGRESSIVE' ||
          d.scalpAggressiveness === 'ULTRA'
            ? (d.scalpAggressiveness as OwnerBotConfig['scalpAggressiveness'])
            : localCache.config.scalpAggressiveness ?? 'AGGRESSIVE',
      },
      cashBalanceEur,
      peakEquityEur: Number(d.peakEquityEur ?? Math.max(initialCap, cashBalanceEur)),
      dailyStartEquityEur: Number(d.dailyStartEquityEur ?? cashBalanceEur),
      dailyAnchorDate: String(d.dailyAnchorDate ?? new Date().toISOString().slice(0, 10)),
      drawdownHalted: Boolean(d.drawdownHalted),
      totalScans: Number(d.totalScans ?? 0),
      lastScanAtIso: String(d.lastScanAtIso ?? ''),
      trades,
      equityCurve,
      decisionLog: localCache.decisionLog,
    };

    saveLocalOwnerBotState(merged, botDocId, scope);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudOwnerBotState(
  state: OwnerBotState,
  changedTrades: OwnerBotTrade[] = [],
  botDocId: OwnerBotDocId = 'primary',
  scope: BotStorageScope = OWNER_SCOPE
): Promise<void> {
  if (!canAccessScope(scope)) {
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  const ownerUid = auth.currentUser!.uid;
  const botRef = getBotDocRef(botDocId, scope);
  const path = getBotPathLabel(botDocId, scope);

  const cleanTradingStyle: BotTradingStyle =
    state.config.tradingStyle &&
    ['SCALP', 'SCALP_AGGRESSIVE', 'SWING', 'DAY', 'MULTI_VOLUME'].includes(state.config.tradingStyle)
      ? state.config.tradingStyle
      : 'SCALP';
  const cleanTargetSymbol = state.config.targetSymbol?.trim().toUpperCase() ?? '';
  const cleanSelectedSymbols = Array.isArray(state.config.selectedSymbols)
    ? Array.from(
        new Set(
          state.config.selectedSymbols
            .filter((s): s is string => typeof s === 'string' && s.trim().length >= 2)
            .map((s) => s.trim().toUpperCase().slice(0, 20))
        )
      ).slice(0, 30)
    : [];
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
    initialCapitalEur: Math.min(1_000_000, Math.max(1, Number(state.config.initialCapitalEur) || 10)),
    riskPerTradePct: Math.min(25, Math.max(0.5, Number(state.config.riskPerTradePct) || 5)),
    maxOpenPositions: Math.min(10, Math.max(1, Math.round(Number(state.config.maxOpenPositions) || 3))),
    minConfluence: Math.min(5, Math.max(1, Math.round(Number(state.config.minConfluence) || 3))),
    minRR: Math.min(10, Math.max(1, Number(state.config.minRR) || 1.8)),
    dailyDrawdownLimitPct: Math.min(90, Math.max(5, Number(state.config.dailyDrawdownLimitPct) || 20)),
    marketFilter: state.config.marketFilter,
    timeframeFilter: state.config.timeframeFilter,
    ...(cleanTargetSymbol.length >= 2
      ? { targetSymbol: clampText(cleanTargetSymbol, 2, 20, botDocId === 'gold_xauusd' ? 'XAUUSD' : 'EURUSD') }
      : {}),
    ...(cleanSelectedSymbols.length > 0 ? { selectedSymbols: cleanSelectedSymbols } : {}),
    cashBalanceEur: Math.max(0, Number(state.cashBalanceEur) || 0),
    peakEquityEur: Math.max(0, Number(state.peakEquityEur) || 0),
    dailyStartEquityEur: Math.max(0, Number(state.dailyStartEquityEur) || 0),
    dailyAnchorDate: clampText(state.dailyAnchorDate, 8, 20, new Date().toISOString().slice(0, 10)),
    drawdownHalted: Boolean(state.drawdownHalted),
    totalScans: Math.max(0, Math.round(Number(state.totalScans) || 0)),
    lastScanAtIso: clampText(state.lastScanAtIso, 0, 40, ''),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(botRef, botPayload);

    for (const trade of changedTrades) {
      const safeId = trade.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const tradeRef = doc(getBotTradesCollectionRef(botDocId, scope), safeId);
      const tradeFields = {
        ownerUid,
        symbol: clampText(trade.symbol, 2, 20, botDocId === 'gold_xauusd' ? 'XAUUSD' : 'EURUSD'),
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
        confluenceScore: Math.min(5, Math.max(0, Math.round(Number(trade.confluenceScore) || 3))),
        rationale: clampText(trade.rationale, 0, 400, ''),
        ...(trade.tradingStyle &&
        ['SCALP', 'SCALP_AGGRESSIVE', 'SWING', 'DAY', 'MULTI_VOLUME'].includes(trade.tradingStyle)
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
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resetCloudOwnerBot(
  nextState: OwnerBotState,
  botDocId: OwnerBotDocId = 'primary',
  scope: BotStorageScope = OWNER_SCOPE
): Promise<void> {
  if (!canAccessScope(scope)) {
    return;
  }
  const path = `${getBotPathLabel(botDocId, scope)}/trades`;
  try {
    const tradeDocs = await fetchAllCloudBotTradeDocs(botDocId, scope);
    for (let i = 0; i < tradeDocs.length; i += 250) {
      const chunk = tradeDocs.slice(i, i + 250);
      const batch = writeBatch(db);
      for (const d of chunk) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
    await saveCloudOwnerBotState(nextState, [], botDocId, scope);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
