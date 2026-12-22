import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppLanguage,
  MarketAsset,
  Mt5BridgeStatus,
  OwnerBotConfig,
  OwnerBotState,
  OwnerBotTrade,
} from '../types/trading';
import {
  type BotStorageScope,
  loadCloudOwnerBotState,
  loadLocalOwnerBotState,
  resetCloudOwnerBot,
  saveCloudOwnerBotState,
  saveLocalOwnerBotState,
} from '../services/ownerBotService';
import {
  closeAllOpenBotTrades,
  closeBotTradeManually,
  computeBotLiveMetrics,
  getStyleScanIntervalMs,
  type BotLiveMetrics,
} from '../utils/ownerBotEngine';
import {
  createDefaultGoldBotState,
  evaluateGoldCommittee,
  stepGoldCommitteeBotCycle,
  type GoldCommitteeDecision,
} from '../utils/goldCommitteeBot';
import { broadcastBotTradesDiffToTelegram } from '../services/telegramService';
import {
  applyMt5BrokerQuotesToAssets,
  reconcileBotTradesWithMt5,
} from '../utils/mt5SyncDiff';

const GOLD_BOT_DOC_ID = 'gold_xauusd' as const;

export interface GoldCommitteeController {
  botState: OwnerBotState;
  liveMetrics: BotLiveMetrics;
  decision: GoldCommitteeDecision;
  botError: string;
  toggleActive: () => void;
  runScanCycle: (forcePersist?: boolean) => void;
  updateConfig: (patch: Partial<OwnerBotConfig>) => void;
  resetCapital: (capitalEur: number) => void;
  closeSingleTrade: (tradeId: string) => void;
  closeAllTrades: () => void;
}

export function useGoldCommitteeBot(
  isOwner: boolean,
  assets: MarketAsset[],
  lang: AppLanguage = 'it',
  syncExternalTradesDiff?: (
    prevTrades: OwnerBotTrade[],
    nextTrades: OwnerBotTrade[]
  ) => Promise<void>,
  mt5Status?: Mt5BridgeStatus | null,
  isDelegatedViewer = false,
  botUserUid?: string,
  liveFeedReady = true
): GoldCommitteeController {
  const canRunBot = isOwner || (isDelegatedViewer && Boolean(botUserUid));
  const botScope: BotStorageScope = useMemo(
    () => (isOwner ? { kind: 'owner' } : { kind: 'user', uid: botUserUid ?? '' }),
    [isOwner, botUserUid]
  );
  const botScopeRef = useRef(botScope);
  botScopeRef.current = botScope;

  const [botState, setBotState] = useState<OwnerBotState>(() =>
    createDefaultGoldBotState(10)
  );
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [botError, setBotError] = useState('');

  const stateRef = useRef(botState);
  stateRef.current = botState;

  const assetsRef = useRef(assets);
  assetsRef.current = assets;

  const mt5StatusRef = useRef(mt5Status);
  mt5StatusRef.current = mt5Status;

  const getEffectiveAssets = useCallback(
    () => applyMt5BrokerQuotesToAssets(assetsRef.current, mt5StatusRef.current),
    []
  );

  const mt5ContextRef = useRef<{
    verifiedTradableSymbols?: Set<string>;
    mt5BridgeActive: boolean;
  }>({ mt5BridgeActive: false });
  const hasFreshEaSnapshot = Boolean(
    mt5Status?.config.enabled &&
      mt5Status?.connected &&
      mt5Status?.config.mode === 'ea_bridge' &&
      mt5Status?.symbolsSnapshot &&
      !mt5Status.symbolsSnapshot.isStale &&
      mt5Status.symbolsSnapshot.symbolsCount > 0 &&
      mt5Status?.siteSymbolMappings?.length
  );
  const verifiedTradableSymbols = useMemo(() => {
    if (!hasFreshEaSnapshot || !mt5Status?.siteSymbolMappings?.length) return undefined;
    const set = new Set(
      mt5Status.siteSymbolMappings
        .filter((m) => m.status === 'VERIFIED_TRADABLE')
        .map((m) => m.appSymbol.toUpperCase())
    );
    return set.size > 0 ? set : undefined;
  }, [hasFreshEaSnapshot, mt5Status]);
  const mt5BridgeActive = Boolean(hasFreshEaSnapshot && verifiedTradableSymbols);
  mt5ContextRef.current = { verifiedTradableSymbols, mt5BridgeActive };

  // Hydrate Owner specialist bot or delegated viewer's isolated personal specialist bot
  useEffect(() => {
    if (!canRunBot) {
      setCloudLoaded(false);
      return;
    }

    const activeScope = botScopeRef.current;
    const localInitial = loadLocalOwnerBotState(GOLD_BOT_DOC_ID, activeScope);
    setBotState(localInitial);
    stateRef.current = localInitial;

    let cancelled = false;
    void (async () => {
      try {
        const cloud = await loadCloudOwnerBotState(GOLD_BOT_DOC_ID, activeScope);
        if (!cancelled && cloud) {
          setBotState(cloud);
          stateRef.current = cloud;
        }
      } catch {
        // Keep local cache silently if Firestore doc hasn't been created yet
      } finally {
        if (!cancelled) {
          setCloudLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canRunBot, botUserUid]);

  const persistState = useCallback(
    async (next: OwnerBotState, changedTrades: OwnerBotTrade[] = []) => {
      const activeScope = botScopeRef.current;
      saveLocalOwnerBotState(next, GOLD_BOT_DOC_ID, activeScope);
      try {
        await saveCloudOwnerBotState(next, changedTrades, GOLD_BOT_DOC_ID, activeScope);
        setBotError('');
      } catch {
        setBotError('Sync Firestore Bot Oro non riuscito (stato salvato localmente).');
      }
    },
    []
  );

  // Reconcile open specialist bot trades whenever MT5 telemetry confirms exact execution fill price & SL/TP
  useEffect(() => {
    if (!isOwner || !mt5Status) return;
    const current = stateRef.current;
    const { trades: reconciledTrades, changedTrades } = reconcileBotTradesWithMt5(
      current.trades,
      mt5Status
    );
    if (changedTrades.length === 0) return;
    const nextState: OwnerBotState = {
      ...current,
      trades: reconciledTrades,
    };
    setBotState(nextState);
    stateRef.current = nextState;
    void persistState(nextState, changedTrades);
  }, [isOwner, mt5Status, persistState]);

  const runScanCycle = useCallback(
    (forcePersist = false) => {
      if (!canRunBot) return;
      const current = stateRef.current;
      const res = stepGoldCommitteeBotCycle(
        current,
        getEffectiveAssets(),
        new Date().toISOString(),
        lang,
        isOwner ? mt5ContextRef.current : { mt5BridgeActive: false }
      );
      setBotState(res.nextState);
      stateRef.current = res.nextState;
      saveLocalOwnerBotState(res.nextState, GOLD_BOT_DOC_ID, botScopeRef.current);
      if (res.stateMutated && isOwner) {
        if (syncExternalTradesDiff) {
          void syncExternalTradesDiff(current.trades, res.nextState.trades);
        }
        broadcastBotTradesDiffToTelegram(current, res.nextState, 'gold_committee');
      }
      if (res.stateMutated || forcePersist) {
        void persistState(res.nextState, res.changedTrades);
      }
    },
    [canRunBot, isOwner, lang, persistState, syncExternalTradesDiff, getEffectiveAssets]
  );

  // Dynamic scan loop tuned to trading style (900ms Ultra Scalp Aggressivo -> 3s Swing)
  useEffect(() => {
    if (!canRunBot || !botState.active || !liveFeedReady) return;

    const scanIntervalMs = getStyleScanIntervalMs(botState.config);
    const timer = window.setInterval(() => {
      runScanCycle(false);
    }, scanIntervalMs);

    return () => window.clearInterval(timer);
  }, [
    canRunBot,
    liveFeedReady,
    botState.active,
    botState.config.customRulesEnabled,
    botState.config.tradingStyle,
    botState.config.scalpAggressiveness,
    runScanCycle,
  ]);

  // Immediately react when live spot quotes update (selected specialist asset & USD basket) while active
  const goldSignalSignature = useMemo(() => {
    const activeTarget = (botState.config.targetSymbol || 'XAUUSD').toUpperCase();
    const watched = new Set([activeTarget, 'XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'XAGUSD']);
    return assets
      .filter((a) => watched.has(a.symbol))
      .map((a) => `${a.symbol}:${a.price}`)
      .join('|');
  }, [assets, botState.config.targetSymbol]);

  useEffect(() => {
    if (!canRunBot || !cloudLoaded || !stateRef.current.active) return;
    runScanCycle(false);
  }, [canRunBot, cloudLoaded, goldSignalSignature, runScanCycle]);

  const toggleActive = useCallback(() => {
    if (!canRunBot) return;
    const current = stateRef.current;
    const willActivate = !current.active;

    if (willActivate) {
      const activated: OwnerBotState = { ...current, active: true };
      const res = stepGoldCommitteeBotCycle(
        activated,
        getEffectiveAssets(),
        new Date().toISOString(),
        lang,
        isOwner ? mt5ContextRef.current : { mt5BridgeActive: false }
      );
      setBotState(res.nextState);
      stateRef.current = res.nextState;
      if (res.stateMutated && isOwner) {
        if (syncExternalTradesDiff) {
          void syncExternalTradesDiff(current.trades, res.nextState.trades);
        }
        broadcastBotTradesDiffToTelegram(current, res.nextState, 'gold_committee');
      }
      void persistState(res.nextState, res.changedTrades);
    } else {
      const paused: OwnerBotState = { ...current, active: false };
      setBotState(paused);
      stateRef.current = paused;
      void persistState(paused, []);
    }
  }, [canRunBot, isOwner, lang, persistState, syncExternalTradesDiff, getEffectiveAssets]);

  const updateConfig = useCallback(
    (patch: Partial<OwnerBotConfig>) => {
      if (!canRunBot) return;
      const current = stateRef.current;
      const next: OwnerBotState = {
        ...current,
        config: {
          ...current.config,
          ...patch,
        },
      };
      setBotState(next);
      stateRef.current = next;
      void persistState(next, []);
    },
    [canRunBot, persistState]
  );

  const resetCapital = useCallback(
    (newCapitalEur: number) => {
      if (!canRunBot) return;
      const current = stateRef.current;
      const fresh = createDefaultGoldBotState(newCapitalEur);
      const next: OwnerBotState = {
        ...fresh,
        active: false,
        config: {
          ...current.config,
          initialCapitalEur: fresh.config.initialCapitalEur,
        },
      };
      setBotState(next);
      stateRef.current = next;
      saveLocalOwnerBotState(next, GOLD_BOT_DOC_ID, botScopeRef.current);

      // Only close this Gold bot's open broker orders individually so primary bot trades stay untouched
      if (isOwner && syncExternalTradesDiff && current.trades.some((t) => t.status === 'OPEN')) {
        const closedSnapshots = current.trades.map((t) =>
          t.status === 'OPEN'
            ? { ...t, status: 'CLOSED_MANUAL' as const, closedAtIso: new Date().toISOString() }
            : t
        );
        void syncExternalTradesDiff(current.trades, closedSnapshots);
      }
      void resetCloudOwnerBot(next, GOLD_BOT_DOC_ID, botScopeRef.current);
    },
    [canRunBot, isOwner, syncExternalTradesDiff]
  );

  const closeSingleTrade = useCallback(
    (tradeId: string) => {
      if (!canRunBot) return;
      const prevState = stateRef.current;
      const res = closeBotTradeManually(
        prevState,
        tradeId,
        getEffectiveAssets(),
        new Date().toISOString()
      );
      setBotState(res.nextState);
      stateRef.current = res.nextState;
      if (res.closedTrade) {
        if (isOwner) {
          if (syncExternalTradesDiff) {
            void syncExternalTradesDiff(prevState.trades, res.nextState.trades);
          }
          broadcastBotTradesDiffToTelegram(prevState, res.nextState, 'gold_committee');
        }
        void persistState(res.nextState, [res.closedTrade]);
      }
    },
    [canRunBot, isOwner, persistState, syncExternalTradesDiff, getEffectiveAssets]
  );

  const closeAllTrades = useCallback(() => {
    if (!canRunBot) return;
    const prevState = stateRef.current;
    const res = closeAllOpenBotTrades(
      prevState,
      getEffectiveAssets(),
      new Date().toISOString()
    );
    setBotState(res.nextState);
    stateRef.current = res.nextState;
    if (res.closedTrades.length > 0) {
      if (isOwner) {
        if (syncExternalTradesDiff) {
          void syncExternalTradesDiff(prevState.trades, res.nextState.trades);
        }
        broadcastBotTradesDiffToTelegram(prevState, res.nextState, 'gold_committee');
      }
      void persistState(res.nextState, res.closedTrades);
    }
  }, [canRunBot, isOwner, persistState, syncExternalTradesDiff, getEffectiveAssets]);

  const effectiveAssetsMemo = useMemo(
    () => applyMt5BrokerQuotesToAssets(assets, mt5Status),
    [assets, mt5Status]
  );

  const liveMetrics = useMemo(
    () => computeBotLiveMetrics(botState, effectiveAssetsMemo),
    [botState, effectiveAssetsMemo]
  );

  const decision = useMemo(
    () => evaluateGoldCommittee(effectiveAssetsMemo, botState, lang),
    [effectiveAssetsMemo, botState, lang]
  );

  return {
    botState,
    liveMetrics,
    decision,
    botError,
    toggleActive,
    runScanCycle,
    updateConfig,
    resetCapital,
    closeSingleTrade,
    closeAllTrades,
  };
}
