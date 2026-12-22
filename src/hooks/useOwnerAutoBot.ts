import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppLanguage,
  MarketAsset,
  Mt5BridgeConfig,
  Mt5BridgeStatus,
  OwnerBotConfig,
  OwnerBotState,
  OwnerBotTrade,
} from '../types/trading';
import {
  adoptIncomingMt5Token,
  clearMt5CommandQueue,
  downloadMt5EaScript,
  enqueueMt5Commands,
  fetchMt5BridgeStatus,
  generateMt5BridgeToken,
  revokeMt5BridgeToken,
  setManualMt5Token,
  syncMetaApiNow,
  updateMt5BridgeConfig,
  verifyMt5BridgeToken,
} from '../services/mt5Service';
import {
  type BotStorageScope,
  loadCloudOwnerBotState,
  loadLocalOwnerBotState,
  resetCloudOwnerBot,
  saveCloudOwnerBotState,
  saveLocalOwnerBotState,
} from '../services/ownerBotService';
import {
  applyMt5BrokerQuotesToAssets,
  diffBotTradesForMt5,
  reconcileBotTradesWithMt5,
} from '../utils/mt5SyncDiff';
import { broadcastBotTradesDiffToTelegram } from '../services/telegramService';
import {
  closeAllOpenBotTrades,
  closeBotTradeManually,
  computeBotLiveMetrics,
  createDefaultBotState,
  getStyleScanIntervalMs,
  stepAutonomousBotCycle,
} from '../utils/ownerBotEngine';

export interface OwnerMt5Controller {
  status: Mt5BridgeStatus | null;
  loading: boolean;
  actionBusy: boolean;
  error: string;
  revealedToken: string;
  clearRevealedToken: () => void;
  refreshStatus: () => Promise<void>;
  updateConfig: (patch: Partial<Mt5BridgeConfig>) => Promise<void>;
  generateToken: () => Promise<void>;
  revokeToken: () => Promise<void>;
  adoptIncomingToken: () => Promise<void>;
  setManualToken: (token: string) => Promise<void>;
  verifyToken: (token: string) => Promise<{
    valid: boolean;
    tokenConfigured: boolean;
    tokenSource: string;
    activePreview?: string;
    receivedPreview?: string;
  }>;
  clearQueue: () => Promise<number>;
  downloadEa: () => Promise<void>;
  syncMetaApi: () => Promise<void>;
}

export function useOwnerAutoBot(
  isOwner: boolean,
  assets: MarketAsset[],
  lang: AppLanguage,
  isDelegatedViewer = false,
  botUserUid?: string,
  liveFeedReady = true
) {
  const canRunBot = isOwner || (isDelegatedViewer && Boolean(botUserUid));
  const botScope: BotStorageScope = useMemo(
    () => (isOwner ? { kind: 'owner' } : { kind: 'user', uid: botUserUid ?? '' }),
    [isOwner, botUserUid]
  );
  const botScopeRef = useRef(botScope);
  botScopeRef.current = botScope;

  const [botState, setBotState] = useState<OwnerBotState>(() =>
    createDefaultBotState(10)
  );
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [botError, setBotError] = useState('');

  // MT5 Demo Bridge state
  const [mt5Status, setMt5Status] = useState<Mt5BridgeStatus | null>(null);
  const [mt5Loading, setMt5Loading] = useState(false);
  const [mt5Busy, setMt5Busy] = useState(false);
  const [mt5Error, setMt5Error] = useState('');
  const [mt5RevealedToken, setMt5RevealedToken] = useState('');

  const stateRef = useRef(botState);
  stateRef.current = botState;

  const assetsRef = useRef(assets);
  assetsRef.current = assets;

  const mt5StatusRef = useRef(mt5Status);
  mt5StatusRef.current = mt5Status;

  const refreshMt5Status = useCallback(async () => {
    if (!isOwner) return;
    setMt5Loading(true);
    try {
      const next = await fetchMt5BridgeStatus();
      setMt5Status(next);
      mt5StatusRef.current = next;
      setMt5Error('');
    } catch (err) {
      setMt5Error(
        err instanceof Error ? err.message : 'Impossibile leggere stato MT5 Bridge.'
      );
    } finally {
      setMt5Loading(false);
    }
  }, [isOwner]);

  const syncTradesDiffToMt5 = useCallback(
    async (prevTrades: OwnerBotTrade[], nextTrades: OwnerBotTrade[]) => {
      if (!isOwner) return;
      if (!mt5StatusRef.current?.config.enabled) return;
      const commands = diffBotTradesForMt5(prevTrades, nextTrades);
      if (commands.length === 0) return;
      try {
        const res = await enqueueMt5Commands(commands);
        setMt5Status(res.status);
        mt5StatusRef.current = res.status;
        setMt5Error('');
      } catch (err) {
        setMt5Error(
          err instanceof Error ? err.message : 'Errore invio comandi al bridge MT5.'
        );
      }
    },
    [isOwner]
  );

  // Hydrate Owner bot or delegated viewer's isolated personal profile bot
  useEffect(() => {
    if (!canRunBot) {
      setCloudLoaded(false);
      setMt5Status(null);
      setMt5RevealedToken('');
      return;
    }

    const activeScope = botScopeRef.current;
    const localInitial = loadLocalOwnerBotState('primary', activeScope);
    setBotState(localInitial);
    stateRef.current = localInitial;
    if (isOwner) {
      void refreshMt5Status();
    } else {
      setMt5Status(null);
      setMt5RevealedToken('');
    }

    let cancelled = false;
    void (async () => {
      try {
        const cloud = await loadCloudOwnerBotState('primary', activeScope);
        if (!cancelled && cloud) {
          setBotState(cloud);
          stateRef.current = cloud;
        }
      } catch {
        // Keep local cache silently if initial Firestore doc doesn't exist yet
      } finally {
        if (!cancelled) {
          setCloudLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canRunBot, isOwner, botUserUid, refreshMt5Status]);

  // Poll MT5 bridge telemetry periodically when active/configured
  useEffect(() => {
    if (!isOwner) return;
    const shouldPoll =
      Boolean(mt5Status?.config.enabled) ||
      Boolean(mt5Status?.tokenConfigured) ||
      Boolean(mt5Status?.capitalConfigured) ||
      Boolean(mt5Status?.metaapiConfigured) ||
      Boolean(mt5Status?.connected);
    if (!shouldPoll) return;

    const timer = window.setInterval(() => {
      void fetchMt5BridgeStatus()
        .then((next) => {
          setMt5Status(next);
          mt5StatusRef.current = next;
        })
        .catch(() => {
          // Keep current state silently during transient network hiccups
        });
    }, 2_500);

    return () => window.clearInterval(timer);
  }, [
    isOwner,
    mt5Status?.config.enabled,
    mt5Status?.tokenConfigured,
    mt5Status?.capitalConfigured,
    mt5Status?.metaapiConfigured,
    mt5Status?.connected,
  ]);

  // Auto-refresh MetaApi live Bid/Ask & account telemetry every 12s when MetaApi mode is active
  const metaApiAutoSyncInFlightRef = useRef(false);
  useEffect(() => {
    if (
      !isOwner ||
      mt5Status?.config.mode !== 'metaapi' ||
      !mt5Status?.metaapiConfigured
    ) {
      return;
    }

    const triggerSync = () => {
      if (metaApiAutoSyncInFlightRef.current) return;
      metaApiAutoSyncInFlightRef.current = true;
      void syncMetaApiNow()
        .then((next) => {
          setMt5Status(next);
          mt5StatusRef.current = next;
        })
        .catch(() => {
          // Keep current state silently during transient network hiccups
        })
        .finally(() => {
          metaApiAutoSyncInFlightRef.current = false;
        });
    };

    const timer = window.setInterval(triggerSync, 12_000);
    return () => window.clearInterval(timer);
  }, [isOwner, mt5Status?.config.mode, mt5Status?.metaapiConfigured]);

  const persistState = useCallback(
    async (next: OwnerBotState, changedTrades: OwnerBotState['trades'] = []) => {
      const activeScope = botScopeRef.current;
      saveLocalOwnerBotState(next, 'primary', activeScope);
      try {
        await saveCloudOwnerBotState(next, changedTrades, 'primary', activeScope);
        setBotError('');
      } catch {
        setBotError('Sync Firestore non riuscito (stato salvato localmente).');
      }
    },
    []
  );

  const verifiedTradableSymbols = useMemo(() => {
    if (
      !mt5Status?.config.enabled ||
      !mt5Status?.connected ||
      mt5Status?.config.mode !== 'ea_bridge'
    ) {
      return undefined;
    }
    const snap = mt5Status.symbolsSnapshot;
    if (!snap || snap.isStale || snap.symbolsCount <= 0) {
      return undefined;
    }
    if (!mt5Status?.siteSymbolMappings || mt5Status.siteSymbolMappings.length === 0) {
      return undefined;
    }
    const set = new Set<string>();
    for (const m of mt5Status.siteSymbolMappings) {
      if (m.status === 'VERIFIED_TRADABLE') {
        set.add(m.appSymbol);
      }
    }
    return set.size > 0 ? set : undefined;
  }, [mt5Status]);

  const verifiedTradableRef = useRef(verifiedTradableSymbols);
  verifiedTradableRef.current = verifiedTradableSymbols;

  const getEffectiveAssets = useCallback(
    () => applyMt5BrokerQuotesToAssets(assetsRef.current, mt5StatusRef.current),
    []
  );

  // Reconcile open bot trades whenever MT5 telemetry confirms exact execution fill price & SL/TP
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
      const effectiveAssets = getEffectiveAssets();
      const res = stepAutonomousBotCycle(
        current,
        effectiveAssets,
        new Date().toISOString(),
        lang,
        isOwner ? verifiedTradableRef.current : undefined
      );
      setBotState(res.nextState);
      stateRef.current = res.nextState;
      saveLocalOwnerBotState(res.nextState, 'primary', botScopeRef.current);
      if (res.stateMutated && isOwner) {
        void syncTradesDiffToMt5(current.trades, res.nextState.trades);
        broadcastBotTradesDiffToTelegram(current, res.nextState, 'owner_primary');
      }
      if (res.stateMutated || forcePersist) {
        void persistState(res.nextState, res.changedTrades);
      }
    },
    [canRunBot, isOwner, lang, persistState, syncTradesDiffToMt5, getEffectiveAssets]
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

  // Immediately react when live spot quotes update on any tracked asset while bot is active
  const assetsSignature = useMemo(
    () => assets.map((a) => `${a.symbol}:${a.price}`).join('|'),
    [assets]
  );

  useEffect(() => {
    if (!canRunBot || !cloudLoaded || !stateRef.current.active) return;
    runScanCycle(false);
  }, [canRunBot, cloudLoaded, assetsSignature, runScanCycle]);

  const toggleActive = useCallback(() => {
    if (!canRunBot) return;
    const current = stateRef.current;
    const willActivate = !current.active;

    if (willActivate) {
      const activated: OwnerBotState = { ...current, active: true };
      const res = stepAutonomousBotCycle(
        activated,
        getEffectiveAssets(),
        new Date().toISOString(),
        lang,
        isOwner ? verifiedTradableRef.current : undefined
      );
      setBotState(res.nextState);
      stateRef.current = res.nextState;
      if (res.stateMutated && isOwner) {
        void syncTradesDiffToMt5(current.trades, res.nextState.trades);
        broadcastBotTradesDiffToTelegram(current, res.nextState, 'owner_primary');
      }
      void persistState(res.nextState, res.changedTrades);
    } else {
      const paused: OwnerBotState = { ...current, active: false };
      setBotState(paused);
      stateRef.current = paused;
      void persistState(paused, []);
    }
  }, [canRunBot, isOwner, lang, persistState, syncTradesDiffToMt5, getEffectiveAssets]);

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
      const fresh = createDefaultBotState(newCapitalEur);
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
      saveLocalOwnerBotState(next, 'primary', botScopeRef.current);
      if (
        isOwner &&
        mt5StatusRef.current?.config.enabled &&
        current.trades.some((t) => t.status === 'OPEN')
      ) {
        void enqueueMt5Commands([
          {
            action: 'CLOSE_ALL',
            tradeRefId: 'reset',
            symbol: 'ALL',
            direction: 'BUY',
            lots: 0.01,
            stopLoss: 0,
            takeProfit: 0,
          },
        ]);
      }
      void resetCloudOwnerBot(next, 'primary', botScopeRef.current);
    },
    [canRunBot, isOwner]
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
          void syncTradesDiffToMt5(prevState.trades, res.nextState.trades);
          broadcastBotTradesDiffToTelegram(prevState, res.nextState, 'owner_primary');
        }
        void persistState(res.nextState, [res.closedTrade]);
      }
    },
    [canRunBot, isOwner, persistState, syncTradesDiffToMt5, getEffectiveAssets]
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
        void syncTradesDiffToMt5(prevState.trades, res.nextState.trades);
        broadcastBotTradesDiffToTelegram(prevState, res.nextState, 'owner_primary');
      }
      void persistState(res.nextState, res.closedTrades);
    }
  }, [canRunBot, isOwner, persistState, syncTradesDiffToMt5, getEffectiveAssets]);

  // MT5 controller actions
  const updateMt5ConfigAction = useCallback(
    async (patch: Partial<Mt5BridgeConfig>) => {
      if (!isOwner) return;
      setMt5Busy(true);
      try {
        const next = await updateMt5BridgeConfig(patch);
        setMt5Status(next);
        mt5StatusRef.current = next;
        setMt5Error('');
      } catch (err) {
        setMt5Error(
          err instanceof Error ? err.message : 'Errore salvataggio impostazioni MT5.'
        );
      } finally {
        setMt5Busy(false);
      }
    },
    [isOwner]
  );

  const generateMt5TokenAction = useCallback(async () => {
    if (!isOwner) return;
    setMt5Busy(true);
    try {
      const res = await generateMt5BridgeToken();
      setMt5RevealedToken(res.token);
      setMt5Status(res.status);
      mt5StatusRef.current = res.status;
      setMt5Error('');
    } catch (err) {
      setMt5Error(
        err instanceof Error ? err.message : 'Errore generazione token MT5.'
      );
      void refreshMt5Status();
    } finally {
      setMt5Busy(false);
    }
  }, [isOwner, refreshMt5Status]);

  const revokeMt5TokenAction = useCallback(async () => {
    if (!isOwner) return;
    setMt5Busy(true);
    try {
      const res = await revokeMt5BridgeToken();
      setMt5RevealedToken('');
      setMt5Status(res.status);
      mt5StatusRef.current = res.status;
      setMt5Error('');
    } catch (err) {
      setMt5Error(
        err instanceof Error ? err.message : 'Errore revoca token MT5.'
      );
      void refreshMt5Status();
    } finally {
      setMt5Busy(false);
    }
  }, [isOwner, refreshMt5Status]);

  const adoptIncomingTokenAction = useCallback(async () => {
    if (!isOwner) return;
    setMt5Busy(true);
    try {
      const res = await adoptIncomingMt5Token();
      setMt5RevealedToken(res.token);
      setMt5Status(res.status);
      mt5StatusRef.current = res.status;
      setMt5Error('');
    } catch (err) {
      setMt5Error(
        err instanceof Error ? err.message : 'Errore accettazione token MT5.'
      );
      void refreshMt5Status();
    } finally {
      setMt5Busy(false);
    }
  }, [isOwner, refreshMt5Status]);

  const setManualTokenAction = useCallback(
    async (rawCandidate: string) => {
      if (!isOwner) return;
      setMt5Busy(true);
      try {
        const res = await setManualMt5Token(rawCandidate);
        setMt5RevealedToken(res.token);
        setMt5Status(res.status);
        mt5StatusRef.current = res.status;
        setMt5Error('');
      } catch (err) {
        setMt5Error(
          err instanceof Error ? err.message : 'Errore salvataggio token MT5.'
        );
        void refreshMt5Status();
      } finally {
        setMt5Busy(false);
      }
    },
    [isOwner, refreshMt5Status]
  );

  const clearQueueAction = useCallback(async () => {
    if (!isOwner) return 0;
    setMt5Busy(true);
    try {
      const res = await clearMt5CommandQueue();
      setMt5Status(res.status);
      mt5StatusRef.current = res.status;
      setMt5Error('');
      return res.clearedCount;
    } catch (err) {
      setMt5Error(
        err instanceof Error ? err.message : 'Errore svuotamento coda MT5.'
      );
      return 0;
    } finally {
      setMt5Busy(false);
    }
  }, [isOwner]);

  const downloadMt5EaAction = useCallback(async () => {
    if (!isOwner) return;
    setMt5Busy(true);
    try {
      await downloadMt5EaScript();
      setMt5Error('');
    } catch (err) {
      setMt5Error(
        err instanceof Error ? err.message : 'Errore download Expert Advisor.'
      );
    } finally {
      setMt5Busy(false);
    }
  }, [isOwner]);

  const syncMetaApiAction = useCallback(async () => {
    if (!isOwner) return;
    setMt5Busy(true);
    try {
      const next = await syncMetaApiNow();
      setMt5Status(next);
      mt5StatusRef.current = next;
      setMt5Error('');
    } catch (err) {
      setMt5Error(
        err instanceof Error ? err.message : 'Errore sincronizzazione MetaApi.'
      );
    } finally {
      setMt5Busy(false);
    }
  }, [isOwner]);

  const verifyMt5TokenAction = useCallback(
    async (candidate: string) => {
      if (!isOwner) return { valid: false, tokenConfigured: false, tokenSource: 'none' };
      return verifyMt5BridgeToken(candidate);
    },
    [isOwner]
  );

  const mt5Controller: OwnerMt5Controller = useMemo(
    () => ({
      status: mt5Status,
      loading: mt5Loading,
      actionBusy: mt5Busy,
      error: mt5Error,
      revealedToken: mt5RevealedToken,
      clearRevealedToken: () => setMt5RevealedToken(''),
      refreshStatus: refreshMt5Status,
      updateConfig: updateMt5ConfigAction,
      generateToken: generateMt5TokenAction,
      revokeToken: revokeMt5TokenAction,
      adoptIncomingToken: adoptIncomingTokenAction,
      setManualToken: setManualTokenAction,
      verifyToken: verifyMt5TokenAction,
      clearQueue: clearQueueAction,
      downloadEa: downloadMt5EaAction,
      syncMetaApi: syncMetaApiAction,
    }),
    [
      mt5Status,
      mt5Loading,
      mt5Busy,
      mt5Error,
      mt5RevealedToken,
      refreshMt5Status,
      updateMt5ConfigAction,
      generateMt5TokenAction,
      revokeMt5TokenAction,
      adoptIncomingTokenAction,
      setManualTokenAction,
      verifyMt5TokenAction,
      clearQueueAction,
      downloadMt5EaAction,
      syncMetaApiAction,
    ]
  );

  const effectiveAssetsMemo = useMemo(
    () => applyMt5BrokerQuotesToAssets(assets, mt5Status),
    [assets, mt5Status]
  );

  const liveMetrics = useMemo(
    () => computeBotLiveMetrics(botState, effectiveAssetsMemo),
    [botState, effectiveAssetsMemo]
  );

  return {
    botState,
    liveMetrics,
    syncNotice,
    setSyncNotice,
    botError,
    mt5: mt5Controller,
    syncExternalTradesDiff: syncTradesDiffToMt5,
    toggleActive,
    runScanCycle,
    updateConfig,
    resetCapital,
    closeSingleTrade,
    closeAllTrades,
  };
}
