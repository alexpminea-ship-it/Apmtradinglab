import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AppLanguage,
  BotParamProposal,
  CoordinatorDecision,
  DebateJournalEntry,
  MarketAsset,
  Mt5BridgeStatus,
  OwnerBotState,
  OwnerBotTrade,
  SafetyGovernanceConfig,
  SquadAgentRole,
  SquadScope,
  WeeklySquadReport,
} from '../types/trading';
import {
  ALL_SQUAD_ROLES,
  advanceProposalStage,
  createDefaultAgentAccuracyMap,
  createDefaultAgentEnabledMap,
  createDefaultSafetyGovernance,
  createInitialParamProposals,
  createJournalEntryFromDecision,
  deliberateTwelveAgentSquad,
  generateWeeklySquadReport,
  scoreDebateHindsight,
} from '../utils/multiBotSquadEngine';
import { computeBotLiveMetrics } from '../utils/ownerBotEngine';

const GOV_STORAGE_KEY = 'apm_squad_governance_v1';

interface PersistedSquadStore {
  governance: SafetyGovernanceConfig;
  agentEnabledMap: Record<SquadAgentRole, boolean>;
  agentAccuracyMap: Record<SquadAgentRole, { accuracyPct: number; evaluated: number }>;
  debateJournal: DebateJournalEntry[];
  proposals: BotParamProposal[];
}

function loadSquadStore(): PersistedSquadStore {
  const defaults: PersistedSquadStore = {
    governance: createDefaultSafetyGovernance(),
    agentEnabledMap: createDefaultAgentEnabledMap(),
    agentAccuracyMap: createDefaultAgentAccuracyMap(),
    debateJournal: [],
    proposals: createInitialParamProposals(),
  };
  try {
    if (typeof window === 'undefined') return defaults;
    const raw = window.localStorage.getItem(GOV_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedSquadStore>;
    return {
      governance: parsed.governance
        ? { ...defaults.governance, ...parsed.governance }
        : defaults.governance,
      agentEnabledMap: parsed.agentEnabledMap
        ? { ...defaults.agentEnabledMap, ...parsed.agentEnabledMap }
        : defaults.agentEnabledMap,
      agentAccuracyMap: parsed.agentAccuracyMap
        ? { ...defaults.agentAccuracyMap, ...parsed.agentAccuracyMap }
        : defaults.agentAccuracyMap,
      debateJournal: Array.isArray(parsed.debateJournal) ? parsed.debateJournal.slice(0, 80) : [],
      proposals:
        Array.isArray(parsed.proposals) && parsed.proposals.length > 0
          ? parsed.proposals
          : defaults.proposals,
    };
  } catch {
    return defaults;
  }
}

function saveSquadStore(store: PersistedSquadStore): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(GOV_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export interface SquadGovernanceController {
  governance: SafetyGovernanceConfig;
  agentEnabledMap: Record<SquadAgentRole, boolean>;
  agentAccuracyMap: Record<SquadAgentRole, { accuracyPct: number; evaluated: number }>;
  debateJournal: DebateJournalEntry[];
  proposals: BotParamProposal[];
  weeklyReport: WeeklySquadReport;
  liveGlobalDecision: CoordinatorDecision;
  liveGoldDecision: CoordinatorDecision;
  simulatedNewsLockout: boolean;
  setSimulatedNewsLockout: (active: boolean) => void;
  toggleAgentEnabled: (role: SquadAgentRole) => void;
  setAllAgentsEnabled: (enabled: boolean) => void;
  triggerKillSwitch: (active: boolean) => void;
  updateGovernance: (patch: Partial<SafetyGovernanceConfig>) => void;
  recordCurrentDebate: (scope: SquadScope, tradeId?: string) => void;
  advanceProposal: (
    proposalId: string,
    stage: 'BACKTESTED' | 'SHADOW_DEMO' | 'OWNER_APPROVED' | 'REJECTED'
  ) => void;
}

export function useSquadGovernance(params: {
  assets: MarketAsset[];
  globalState: OwnerBotState;
  goldState: OwnerBotState;
  lang: AppLanguage;
  onEmergencyPauseAll: () => void;
  mt5Status?: Mt5BridgeStatus | null;
}): SquadGovernanceController {
  const { assets, globalState, goldState, lang, onEmergencyPauseAll, mt5Status } = params;

  const [store, setStore] = useState<PersistedSquadStore>(() => loadSquadStore());
  const [simulatedNewsLockout, setSimulatedNewsLockout] = useState(false);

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
    if (!hasFreshEaSnapshot || !mt5Status?.siteSymbolMappings) return undefined;
    const set = new Set(
      mt5Status.siteSymbolMappings
        .filter((m) => m.status === 'VERIFIED_TRADABLE')
        .map((m) => m.appSymbol)
    );
    return set.size > 0 ? set : undefined;
  }, [hasFreshEaSnapshot, mt5Status]);

  const mt5BridgeActive = Boolean(hasFreshEaSnapshot && verifiedTradableSymbols);

  const persistUpdate = useCallback(
    (updater: (prev: PersistedSquadStore) => PersistedSquadStore) => {
      setStore((prev) => {
        const next = updater(prev);
        saveSquadStore(next);
        return next;
      });
    },
    []
  );

  const sharedOpenTrades = useMemo(
    () => [
      ...globalState.trades.filter((t) => t.status === 'OPEN'),
      ...goldState.trades.filter((t) => t.status === 'OPEN'),
    ],
    [globalState.trades, goldState.trades]
  );

  const allCombinedTrades = useMemo(
    () => [...globalState.trades, ...goldState.trades],
    [globalState.trades, goldState.trades]
  );

  const primaryGlobalAsset = useMemo(
    () => assets.find((a) => a.symbol === 'EURUSD') ?? assets[0],
    [assets]
  );

  const primaryGoldAsset = useMemo(
    () => assets.find((a) => a.symbol === 'XAUUSD') ?? assets[0],
    [assets]
  );

  const combinedEquityEur = useMemo(() => {
    const globalEq = computeBotLiveMetrics(globalState, assets).currentEquityEur;
    const goldEq = computeBotLiveMetrics(goldState, assets).currentEquityEur;
    return Math.max(1, globalEq + goldEq);
  }, [globalState, goldState, assets]);

  const liveGlobalDecision = useMemo(
    () =>
      deliberateTwelveAgentSquad({
        scope: 'global',
        asset: primaryGlobalAsset,
        allAssets: assets,
        botState: globalState,
        portfolioEquityEur: combinedEquityEur,
        sharedOpenTrades,
        agentEnabledMap: store.agentEnabledMap,
        agentAccuracyMap: store.agentAccuracyMap,
        recentJournal: store.debateJournal,
        governance: store.governance,
        simulatedNewsLockout,
        nowIso: new Date().toISOString(),
        lang,
        verifiedTradableSymbols,
        mt5BridgeActive,
      }),
    [
      primaryGlobalAsset,
      assets,
      globalState,
      combinedEquityEur,
      sharedOpenTrades,
      store.agentEnabledMap,
      store.agentAccuracyMap,
      store.debateJournal,
      store.governance,
      simulatedNewsLockout,
      lang,
      verifiedTradableSymbols,
      mt5BridgeActive,
    ]
  );

  const liveGoldDecision = useMemo(
    () =>
      deliberateTwelveAgentSquad({
        scope: 'gold',
        asset: primaryGoldAsset,
        allAssets: assets,
        botState: goldState,
        portfolioEquityEur: combinedEquityEur,
        sharedOpenTrades,
        agentEnabledMap: store.agentEnabledMap,
        agentAccuracyMap: store.agentAccuracyMap,
        recentJournal: store.debateJournal,
        governance: store.governance,
        simulatedNewsLockout,
        nowIso: new Date().toISOString(),
        lang,
        verifiedTradableSymbols,
        mt5BridgeActive,
      }),
    [
      primaryGoldAsset,
      assets,
      goldState,
      combinedEquityEur,
      sharedOpenTrades,
      store.agentEnabledMap,
      store.agentAccuracyMap,
      store.debateJournal,
      store.governance,
      simulatedNewsLockout,
      lang,
      verifiedTradableSymbols,
      mt5BridgeActive,
    ]
  );

  // Hindsight scorer: automatically update agent historical accuracy whenever a recorded trade closes
  useEffect(() => {
    const closedMap = new Map<string, OwnerBotTrade>(
      allCombinedTrades.filter((t) => t.status !== 'OPEN').map((t) => [t.id, t])
    );
    const hasPendingReview = store.debateJournal.some(
      (j) => j.tradeId && !j.reviewedAtIso && closedMap.has(j.tradeId)
    );
    if (!hasPendingReview) return;

    persistUpdate((prev) => {
      const accCopy = { ...prev.agentAccuracyMap };
      const updatedJournal = prev.debateJournal.map((j) => {
        if (!j.tradeId || j.reviewedAtIso) return j;
        const closed = closedMap.get(j.tradeId);
        if (!closed) return j;
        const scored = scoreDebateHindsight(j, closed);
        if (scored.agentCorrectMap) {
          for (const role of ALL_SQUAD_ROLES) {
            const ok = scored.agentCorrectMap[role];
            if (typeof ok === 'boolean') {
              const cur = accCopy[role] ?? { accuracyPct: 70, evaluated: 10 };
              const nextTotal = cur.evaluated + 1;
              const prevHits = Math.round((cur.accuracyPct / 100) * cur.evaluated);
              const nextPct = Math.round(((prevHits + (ok ? 1 : 0)) / nextTotal) * 100);
              accCopy[role] = { accuracyPct: nextPct, evaluated: nextTotal };
            }
          }
        }
        return scored;
      });
      return {
        ...prev,
        debateJournal: updatedJournal,
        agentAccuracyMap: accCopy,
      };
    });
  }, [allCombinedTrades, store.debateJournal, persistUpdate]);

  const toggleAgentEnabled = useCallback(
    (role: SquadAgentRole) => {
      persistUpdate((prev) => ({
        ...prev,
        agentEnabledMap: {
          ...prev.agentEnabledMap,
          [role]: !prev.agentEnabledMap[role],
        },
      }));
    },
    [persistUpdate]
  );

  const setAllAgentsEnabled = useCallback(
    (enabled: boolean) => {
      persistUpdate((prev) => {
        const nextMap = { ...prev.agentEnabledMap };
        for (const r of ALL_SQUAD_ROLES) {
          nextMap[r] = enabled;
        }
        return { ...prev, agentEnabledMap: nextMap };
      });
    },
    [persistUpdate]
  );

  const triggerKillSwitch = useCallback(
    (active: boolean) => {
      persistUpdate((prev) => ({
        ...prev,
        governance: {
          ...prev.governance,
          killSwitchActive: active,
          lastUpdatedIso: new Date().toISOString(),
        },
      }));
      if (active) {
        onEmergencyPauseAll();
      }
    },
    [persistUpdate, onEmergencyPauseAll]
  );

  const updateGovernance = useCallback(
    (patch: Partial<SafetyGovernanceConfig>) => {
      persistUpdate((prev) => ({
        ...prev,
        governance: {
          ...prev.governance,
          ...patch,
          lastUpdatedIso: new Date().toISOString(),
        },
      }));
    },
    [persistUpdate]
  );

  const recordCurrentDebate = useCallback(
    (scope: SquadScope, tradeId?: string) => {
      const targetDecision = scope === 'gold' ? liveGoldDecision : liveGlobalDecision;
      const entry = createJournalEntryFromDecision(targetDecision, tradeId);
      persistUpdate((prev) => {
        if (prev.debateJournal[0]?.summaryRationale === entry.summaryRationale && !tradeId) {
          return prev;
        }
        return {
          ...prev,
          debateJournal: [entry, ...prev.debateJournal].slice(0, 80),
        };
      });
    },
    [liveGoldDecision, liveGlobalDecision, persistUpdate]
  );

  const advanceProposal = useCallback(
    (
      proposalId: string,
      stage: 'BACKTESTED' | 'SHADOW_DEMO' | 'OWNER_APPROVED' | 'REJECTED'
    ) => {
      persistUpdate((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) =>
          p.id === proposalId ? advanceProposalStage(p, stage) : p
        ),
      }));
    },
    [persistUpdate]
  );

  const weeklyReport = useMemo(
    () => generateWeeklySquadReport(store.debateJournal, allCombinedTrades, store.proposals),
    [store.debateJournal, allCombinedTrades, store.proposals]
  );

  return {
    governance: store.governance,
    agentEnabledMap: store.agentEnabledMap,
    agentAccuracyMap: store.agentAccuracyMap,
    debateJournal: store.debateJournal,
    proposals: store.proposals,
    weeklyReport,
    liveGlobalDecision,
    liveGoldDecision,
    simulatedNewsLockout,
    setSimulatedNewsLockout,
    toggleAgentEnabled,
    setAllAgentsEnabled,
    triggerKillSwitch,
    updateGovernance,
    recordCurrentDebate,
    advanceProposal,
  };
}
