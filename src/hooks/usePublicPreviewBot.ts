import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppLanguage,
  MarketAsset,
  OwnerBotConfig,
  OwnerBotState,
  OwnerBotTrade,
} from '../types/trading';
import {
  computeBotLiveMetrics,
  createDefaultBotState,
  type BotLiveMetrics,
} from '../utils/ownerBotEngine';
import {
  computeReconciledEquity,
  reconcileBotStateIntegrity,
} from '../utils/botStateIntegrity';
import {
  fetchSharedPublicPreviewBot,
  mirrorPublicPreviewBotToFirestore,
  sendSharedPublicPreviewControl,
  subscribePublicPreviewBotCloud,
  type CloudPublicPreviewSnapshot,
  type PublicPreviewBotApiSnapshot,
  type PublicPreviewControlPayload,
} from '../services/publicPreviewBotService';
import { broadcastBotTradesDiffToTelegram } from '../services/telegramService';

export const PUBLIC_PREVIEW_BOT_STORAGE_KEY = 'apm_public_preview_bot_v1';
export const PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR = 300;
const SHARED_POLL_INTERVAL_MS = 4_000;
const CLOUD_MIRROR_MIN_INTERVAL_MS = 20_000;

export function createInitialPublicPreviewBotState(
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

/**
 * Reads any legacy browser-local preview state strictly for one-time Owner migration
 * when the shared server preview engine is still brand-new (0 trades).
 */
export function readLegacyOwnerLocalPreviewState(): OwnerBotState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PUBLIC_PREVIEW_BOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OwnerBotState>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.trades)) {
      return null;
    }
    const fallback = createInitialPublicPreviewBotState();
    const initialCapitalEur =
      typeof parsed.config?.initialCapitalEur === 'number' &&
      Number.isFinite(parsed.config.initialCapitalEur) &&
      parsed.config.initialCapitalEur >= 10
        ? parsed.config.initialCapitalEur
        : fallback.config.initialCapitalEur;
    return {
      ...fallback,
      ...parsed,
      active: typeof parsed.active === 'boolean' ? parsed.active : true,
      cashBalanceEur:
        typeof parsed.cashBalanceEur === 'number' && Number.isFinite(parsed.cashBalanceEur)
          ? parsed.cashBalanceEur
          : initialCapitalEur,
      dailyStartEquityEur:
        typeof parsed.dailyStartEquityEur === 'number' &&
        Number.isFinite(parsed.dailyStartEquityEur)
          ? parsed.dailyStartEquityEur
          : initialCapitalEur,
      peakEquityEur:
        typeof parsed.peakEquityEur === 'number' && Number.isFinite(parsed.peakEquityEur)
          ? parsed.peakEquityEur
          : initialCapitalEur,
      config: {
        ...fallback.config,
        ...(parsed.config ?? {}),
        initialCapitalEur,
      },
      trades: parsed.trades.slice(0, 200),
      decisionLog: Array.isArray(parsed.decisionLog) ? parsed.decisionLog.slice(0, 120) : [],
      equityCurve:
        Array.isArray(parsed.equityCurve) && parsed.equityCurve.length > 0
          ? parsed.equityCurve.slice(-160)
          : fallback.equityCurve,
    };
  } catch {
    return null;
  }
}

function diffChangedTrades(
  prevTrades: ReadonlyArray<OwnerBotTrade>,
  nextTrades: ReadonlyArray<OwnerBotTrade>
): OwnerBotTrade[] {
  const prevMap = new Map<string, OwnerBotTrade>();
  for (const t of prevTrades) {
    prevMap.set(t.id, t);
  }
  const changed: OwnerBotTrade[] = [];
  for (const next of nextTrades) {
    const prev = prevMap.get(next.id);
    if (
      !prev ||
      prev.status !== next.status ||
      prev.stopLoss !== next.stopLoss ||
      prev.exitPrice !== next.exitPrice ||
      prev.closedAtIso !== next.closedAtIso ||
      Math.abs(prev.pnlEur - next.pnlEur) >= 0.05
    ) {
      changed.push(next);
    }
  }
  return changed;
}

export interface PublicPreviewBotController {
  botState: OwnerBotState;
  liveMetrics: BotLiveMetrics;
  canControl: boolean;
  isSynced: boolean;
  lastSyncedAtIso: string;
  syncError: string;
  actionBusy: boolean;
  refreshNow: () => void;
  toggleActive: () => void;
  scanNow: () => void;
  updateConfig: (patch: Partial<OwnerBotConfig>) => void;
  resetDemo: (capitalEur?: number) => void;
  closeSingleTrade: (tradeId: string) => void;
  closeAllTrades: () => void;
}

/**
 * Shared live Public Preview Bot controller.
 * Combines the authoritative server endpoint (`GET /api/public-preview-bot`)
 * with real-time Firestore push (`public_preview_bot/live`) so EVERY visitor,
 * friend, and the Owner — even across separate Cloud Run deployments (`ais-dev`
 * and `ais-pre`) — see the exact same balance, equity, open/closed trades,
 * win rate, and strategy in real time.
 */
export function usePublicPreviewBot(
  assets: MarketAsset[],
  _lang: AppLanguage,
  enabled: boolean,
  telegramBroadcastEnabled = false,
  isOwner = false
): PublicPreviewBotController {
  const [serverState, setServerState] = useState<OwnerBotState>(() =>
    createInitialPublicPreviewBotState()
  );
  const [serverLiveMetrics, setServerLiveMetrics] = useState<BotLiveMetrics | null>(null);
  const [serverUpdatedAtMs, setServerUpdatedAtMs] = useState(0);
  const [cloudSnapshot, setCloudSnapshot] = useState<CloudPublicPreviewSnapshot | null>(null);
  const [isSynced, setIsSynced] = useState(false);
  const [lastSyncedAtIso, setLastSyncedAtIso] = useState('');
  const [syncError, setSyncError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const serverStateRef = useRef<OwnerBotState>(serverState);
  serverStateRef.current = serverState;

  const isSyncedRef = useRef(isSynced);
  isSyncedRef.current = isSynced;

  const isOwnerRef = useRef(isOwner);
  isOwnerRef.current = isOwner;

  const telegramEnabledRef = useRef(telegramBroadcastEnabled);
  telegramEnabledRef.current = telegramBroadcastEnabled;

  const legacyMigrationAttemptedRef = useRef(false);
  const lastCloudMirrorAtMsRef = useRef(0);
  const lastMirroredRevisionRef = useRef(0);

  // Clear stale legacy localStorage for non-owners so no browser ever retains old divergent data
  useEffect(() => {
    if (isOwner || typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(PUBLIC_PREVIEW_BOT_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }, [isOwner]);

  // Real-time Firestore listener on `public_preview_bot/live` so Owner changes
  // push instantaneously to all visitors across browsers and deployments.
  useEffect(() => {
    if (!enabled) return;
    const unsubscribe = subscribePublicPreviewBotCloud((snap) => {
      setCloudSnapshot(snap);
      setIsSynced(true);
      isSyncedRef.current = true;
      setLastSyncedAtIso((prev) => prev || snap.updatedAtIso);
    });
    return () => unsubscribe();
  }, [enabled]);

  const applyServerSnapshot = useCallback(
    (
      snapshot: PublicPreviewBotApiSnapshot,
      options?: { clearCloudTrades?: boolean; forceCloudMirror?: boolean }
    ) => {
      const prev = serverStateRef.current;
      const hadSynced = isSyncedRef.current;
      const next = reconcileBotStateIntegrity(snapshot.botState, hadSynced ? prev : null, {
        allowEmptyReset: Boolean(options?.clearCloudTrades),
      });
      const parsedServerMs = Date.parse(
        snapshot.stateUpdatedAtIso || snapshot.botState.lastScanAtIso || snapshot.serverNowIso
      );

      setServerState(next);
      serverStateRef.current = next;
      setServerLiveMetrics(snapshot.liveMetrics);
      if (Number.isFinite(parsedServerMs)) {
        setServerUpdatedAtMs(parsedServerMs);
      }
      setIsSynced(true);
      isSyncedRef.current = true;
      setLastSyncedAtIso(snapshot.serverNowIso || new Date().toISOString());
      setSyncError('');

      if (hadSynced && isOwnerRef.current && telegramEnabledRef.current) {
        broadcastBotTradesDiffToTelegram(prev, next, 'preview_bot');
      }

      // Mirror authoritative server state to Firestore when Owner is active so
      // separate Cloud Run instances (ais-dev <-> ais-pre) stay 100% locked together.
      if (isOwnerRef.current) {
        const changedTrades = options?.forceCloudMirror
          ? next.trades
          : diffChangedTrades(prev.trades, next.trades);
        const nowMs = Date.now();
        const shouldMirror =
          Boolean(options?.forceCloudMirror) ||
          Boolean(options?.clearCloudTrades) ||
          (changedTrades.length > 0 && snapshot.revision !== lastMirroredRevisionRef.current) ||
          (snapshot.revision !== lastMirroredRevisionRef.current &&
            nowMs - lastCloudMirrorAtMsRef.current >= CLOUD_MIRROR_MIN_INTERVAL_MS);

        if (shouldMirror) {
          lastCloudMirrorAtMsRef.current = nowMs;
          lastMirroredRevisionRef.current = snapshot.revision;
          void mirrorPublicPreviewBotToFirestore(
            next,
            changedTrades,
            Boolean(options?.clearCloudTrades)
          );
        }
      }
    },
    []
  );

  const pollSharedState = useCallback(async () => {
    try {
      const snapshot = await fetchSharedPublicPreviewBot();

      // One-time Owner legacy migration: if shared server has 0 trades and has not been seeded,
      // promote the Owner's existing browser preview bot state so everyone sees that exact history.
      if (
        isOwnerRef.current &&
        !legacyMigrationAttemptedRef.current &&
        !snapshot.seededFromOwnerLegacy &&
        snapshot.botState.trades.length === 0
      ) {
        legacyMigrationAttemptedRef.current = true;
        const legacy = readLegacyOwnerLocalPreviewState();
        if (legacy && legacy.trades.length > 0) {
          try {
            const migrated = await sendSharedPublicPreviewControl({
              action: 'syncFromOwnerSnapshot',
              botState: legacy,
            });
            applyServerSnapshot(migrated, {
              clearCloudTrades: true,
              forceCloudMirror: true,
            });
            return;
          } catch {
            // Fall through to standard shared server snapshot
          }
        }
      }

      applyServerSnapshot(snapshot);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Connessione allo stato condiviso del Bot Anteprima temporaneamente interrotta.'
      );
    }
  }, [applyServerSnapshot]);

  // Initial fetch & continuous synchronized polling for all visitors and Owner
  useEffect(() => {
    if (!enabled) return;

    void pollSharedState();

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      void pollSharedState();
    }, SHARED_POLL_INTERVAL_MS);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void pollSharedState();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisible);
    }

    return () => {
      window.clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisible);
      }
    };
  }, [enabled, isOwner, pollSharedState]);

  const executeOwnerControl = useCallback(
    async (
      payload: PublicPreviewControlPayload,
      options?: { clearCloudTrades?: boolean; forceCloudMirror?: boolean }
    ) => {
      if (!isOwnerRef.current) return;
      setActionBusy(true);
      setSyncError('');
      try {
        const snapshot = await sendSharedPublicPreviewControl(payload);
        applyServerSnapshot(snapshot, {
          clearCloudTrades: options?.clearCloudTrades,
          forceCloudMirror: options?.forceCloudMirror ?? true,
        });
      } catch (err) {
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Impossibile aggiornare il Bot Anteprima condiviso.'
        );
      } finally {
        setActionBusy(false);
      }
    },
    [applyServerSnapshot]
  );

  const refreshNow = useCallback(() => {
    void pollSharedState();
  }, [pollSharedState]);

  const toggleActive = useCallback(() => {
    void executeOwnerControl({ action: 'toggle' }, { forceCloudMirror: true });
  }, [executeOwnerControl]);

  const scanNow = useCallback(() => {
    void executeOwnerControl({ action: 'scanNow' }, { forceCloudMirror: true });
  }, [executeOwnerControl]);

  const updateConfig = useCallback(
    (patch: Partial<OwnerBotConfig>) => {
      void executeOwnerControl(
        { action: 'updateConfig', patch },
        { forceCloudMirror: true }
      );
    },
    [executeOwnerControl]
  );

  const resetDemo = useCallback(
    (capitalEur = PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR) => {
      void executeOwnerControl(
        { action: 'reset', capitalEur },
        { clearCloudTrades: true, forceCloudMirror: true }
      );
    },
    [executeOwnerControl]
  );

  const closeSingleTrade = useCallback(
    (tradeId: string) => {
      void executeOwnerControl(
        { action: 'closeTrade', tradeId },
        { forceCloudMirror: true }
      );
    },
    [executeOwnerControl]
  );

  const closeAllTrades = useCallback(() => {
    void executeOwnerControl({ action: 'closeAll' }, { forceCloudMirror: true });
  }, [executeOwnerControl]);

  // Prefer the Firestore cloud snapshot whenever it is strictly fresher than the
  // local container's `/api/public-preview-bot` (e.g. Owner on `ais-dev` just
  // executed a control or trade while Friend is connected to `ais-pre`).
  const preferCloud = useMemo(() => {
    if (!cloudSnapshot) return false;
    if (serverLiveMetrics === null) return true;
    if (serverState.trades.length === 0 && cloudSnapshot.botState.trades.length > 0) {
      return true;
    }
    if (
      serverState.trades.length > 0 &&
      cloudSnapshot.botState.trades.length === 0 &&
      cloudSnapshot.botState.totalScans > 0
    ) {
      return false;
    }
    return cloudSnapshot.updatedAtMs > serverUpdatedAtMs + 2_000;
  }, [cloudSnapshot, serverLiveMetrics, serverState.trades.length, serverUpdatedAtMs]);

  const botState = useMemo(() => {
    if (preferCloud && cloudSnapshot) {
      return reconcileBotStateIntegrity(cloudSnapshot.botState, serverState);
    }
    return reconcileBotStateIntegrity(serverState);
  }, [preferCloud, cloudSnapshot, serverState]);

  const liveMetrics = useMemo(() => {
    const raw =
      preferCloud && cloudSnapshot
        ? computeBotLiveMetrics(botState, assets)
        : (serverLiveMetrics ?? computeBotLiveMetrics(botState, assets));
    const reconciled = computeReconciledEquity(botState.cashBalanceEur, [
      { floatingPnlEur: raw.floatingPnlEur },
    ]);
    return {
      ...raw,
      floatingPnlEur: reconciled.floatingPnlEur,
      currentEquityEur: reconciled.equityEur,
    };
  }, [preferCloud, cloudSnapshot, serverLiveMetrics, botState, assets]);

  return {
    botState,
    liveMetrics,
    canControl: isOwner,
    isSynced,
    lastSyncedAtIso:
      preferCloud && cloudSnapshot ? cloudSnapshot.updatedAtIso : lastSyncedAtIso,
    syncError,
    actionBusy,
    refreshNow,
    toggleActive,
    scanNow,
    updateConfig,
    resetDemo,
    closeSingleTrade,
    closeAllTrades,
  };
}
