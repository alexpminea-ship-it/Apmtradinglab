import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Download,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sliders,
  Square,
  Table2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  AppLanguage,
  BotTradingStyle,
  MarketAsset,
  Mt5QuoteHealthStatus,
  Timeframe,
} from '../types/trading';
import type { OwnerMt5Controller } from '../hooks/useOwnerAutoBot';
import { enqueueMt5Commands } from '../services/mt5Service';
import {
  buildPuPrimeJournalCsv,
  buildPuPrimeProofCsv,
  buildPuPrimeProofTable,
  closePuPrimeDemoPosition,
  createDefaultPuPrimePaperState,
  evaluatePuPrimeOrder,
  markToMarketPuPrimePositions,
  openPuPrimeDemoPosition,
  PU_PRIME_CORE_WATCHLIST,
  PU_PRIME_LEVERAGE_PRESETS,
  resolveEffectiveAccountMetrics,
  resolvePuPrimeSymbolSpec,
  sanitizePuPrimeManualConfig,
  scanPuPrimeAutoSignals,
  type PuPrimeAccountCurrency,
  type PuPrimeAccountType,
  type PuPrimeAllowedDirection,
  type PuPrimeExecutionMode,
  type PuPrimeManualConfig,
  type PuPrimePaperPosition,
  type PuPrimePaperState,
  type PuPrimePendingConfirmation,
  type PuPrimeSizingMode,
  type PuPrimeSlTpMode,
  type PuPrimeSymbolSpec,
} from '../utils/puPrimeEngine';
import {
  loadCloudPuPrimeBundle,
  loadLocalPuPrimeBundle,
  saveCloudPuPrimeBundle,
  saveLocalPuPrimeBundle,
} from '../services/puPrimeConfigService';

type DeskView = 'desk' | 'settings' | 'mapping' | 'journal';

interface PuPrimeManualDeskProps {
  authUser: User | null;
  lang: AppLanguage;
  assets: MarketAsset[];
  mt5?: OwnerMt5Controller;
  canSyncBridge?: boolean;
  onOpenMt5BridgeTab?: () => void;
}

const ACCOUNT_CURRENCIES: PuPrimeAccountCurrency[] = ['EUR', 'USD', 'GBP', 'CHF', 'AUD'];
const ACCOUNT_TYPES: PuPrimeAccountType[] = ['Standard', 'Prime', 'ECN', 'Cent', 'Custom'];
const TIMEFRAMES: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily', '1W'];
const STRATEGIES: Array<{ id: BotTradingStyle; label: string }> = [
  { id: 'SCALP', label: 'Scalp Strutturato' },
  { id: 'SCALP_AGGRESSIVE', label: 'Scalp Aggressivo' },
  { id: 'DAY', label: 'Day Trading' },
  { id: 'SWING', label: 'Swing Multi-Sessione' },
  { id: 'MULTI_VOLUME', label: 'Multi-Volume Confluence' },
];

function formatPrice(value: number, digits: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—';
  return value.toFixed(Math.max(0, Math.min(6, digits)));
}

function formatAgeLabel(ageMs: number | null): string {
  if (ageMs === null || !Number.isFinite(ageMs)) return '—';
  const sec = Math.max(0, Math.round(ageMs / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${min}m ${rem}s`;
}

function formatShortIso(iso: string): string {
  if (!iso) return '—';
  try {
    return iso.replace('T', ' ').slice(0, 19) + ' UTC';
  } catch {
    return iso;
  }
}

function formatLocalTime(iso: string): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

function downloadTextCsv(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function quoteBadgeStyle(status: Mt5QuoteHealthStatus): string {
  switch (status) {
    case 'LIVE':
      return 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#57EDC4]';
    case 'STALE':
      return 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FCD34D]';
    case 'MARKET_CLOSED':
      return 'bg-[#6366F1]/15 border-[#6366F1]/40 text-[#C7D2FE]';
    default:
      return 'bg-[#EF4444]/12 border-[#EF4444]/35 text-[#FF8AA3]';
  }
}

export const PuPrimeManualDesk: React.FC<PuPrimeManualDeskProps> = ({
  authUser,
  lang,
  assets,
  mt5,
  canSyncBridge = false,
  onOpenMt5BridgeTab,
}) => {
  const uid = authUser?.uid ?? null;
  const [activeView, setActiveView] = useState<DeskView>('desk');
  const [config, setConfig] = useState<PuPrimeManualConfig>(
    () => loadLocalPuPrimeBundle(uid).config
  );
  const [paperState, setPaperState] = useState<PuPrimePaperState>(
    () => loadLocalPuPrimeBundle(uid).paperState
  );
  const [selectedSymbol, setSelectedSymbol] = useState<string>('XAUUSD');
  const [selectedDirection, setSelectedDirection] = useState<'BUY' | 'SELL'>('BUY');
  const [calcRefPriceDraft, setCalcRefPriceDraft] = useState<string>('');
  const [customLeverageDraft, setCustomLeverageDraft] = useState<string>(() =>
    String(loadLocalPuPrimeBundle(uid).config.leverage)
  );
  const [depositDraft, setDepositDraft] = useState<string>(() =>
    String(loadLocalPuPrimeBundle(uid).config.startingDeposit)
  );
  const [savingCloud, setSavingCloud] = useState(false);
  const [forwardOrdersToMt5, setForwardOrdersToMt5] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const loadedCloudUidRef = useRef<string | null>(null);
  const lastAutoScanSignatureRef = useRef<string>('');

  const mt5Status = mt5?.status ?? null;
  const isEn = lang === 'en';
  const canForwardLiveMt5 = Boolean(canSyncBridge && mt5Status?.connected);

  // Refresh age ticker every 5s
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  // Load persisted setup from Firestore for current authenticated user/Owner
  useEffect(() => {
    const local = loadLocalPuPrimeBundle(uid);
    setConfig(local.config);
    setPaperState(local.paperState);
    setCustomLeverageDraft(String(local.config.leverage));
    setDepositDraft(String(local.config.startingDeposit));

    if (!uid || loadedCloudUidRef.current === uid) return;
    loadedCloudUidRef.current = uid;
    let cancelled = false;

    void loadCloudPuPrimeBundle(uid)
      .then((cloud) => {
        if (cancelled || !cloud) return;
        setConfig(cloud.config);
        setPaperState(cloud.paperState);
        setCustomLeverageDraft(String(cloud.config.leverage));
        setDepositDraft(String(cloud.config.startingDeposit));
      })
      .catch(() => {
        // Keep local cache if offline
      });

    return () => {
      cancelled = true;
    };
  }, [uid]);

  // Persist local cache whenever config or paperState changes
  useEffect(() => {
    saveLocalPuPrimeBundle(
      {
        config,
        paperState,
        updatedAtIso: new Date().toISOString(),
      },
      uid
    );
  }, [config, paperState, uid]);

  // Build FX conversion rates from real MT5 quotes first, then market feed ONLY for currency conversion
  const fxRates = useMemo(() => {
    const rates: Record<string, number> = {};
    for (const a of assets) {
      if (a.price > 0) {
        rates[a.symbol.toUpperCase()] = a.price;
      }
    }
    for (const m of mt5Status?.siteSymbolMappings ?? []) {
      if (m.bid > 0 && m.ask > 0) {
        rates[m.appSymbol.toUpperCase()] = (m.bid + m.ask) / 2;
      }
    }
    return rates;
  }, [assets, mt5Status]);

  // Reference prices ONLY for the 6-symbol offline formula table & calculator simulation
  const marketReferencePrices = useMemo(() => {
    const ref: Record<string, number> = {};
    for (const a of assets) {
      if (Number.isFinite(a.price) && a.price > 0) {
        ref[a.symbol.toUpperCase()] = a.price;
      }
    }
    return ref;
  }, [assets]);

  // Resolve specs for every core watchlist symbol strictly from PU Prime MT5 (zero fake bid/ask!)
  const specsList = useMemo<PuPrimeSymbolSpec[]>(() => {
    return PU_PRIME_CORE_WATCHLIST.map((sym) =>
      resolvePuPrimeSymbolSpec(sym, config, mt5Status, nowMs)
    );
  }, [config, mt5Status, nowMs]);

  const specsBySymbol = useMemo(() => {
    const map: Record<string, PuPrimeSymbolSpec> = {};
    for (const s of specsList) {
      map[s.appSymbol] = s;
    }
    return map;
  }, [specsList]);

  const hasAnyLiveTick = useMemo(
    () => specsList.some((s) => s.quoteStatus === 'LIVE' && s.bid > 0 && s.ask > 0),
    [specsList]
  );

  // Mark-to-market open demo positions on every real PU Prime tick update
  useEffect(() => {
    if (paperState.openPositions.length === 0) return;
    setPaperState((prev) => markToMarketPuPrimePositions(prev, specsBySymbol, config));
  }, [specsBySymbol, config.breakEvenEnabled, config.breakEvenTrigger, config.trailingStopEnabled, config.trailingStopDistance, config.slTpMode]);

  const accountMetrics = useMemo(
    () =>
      resolveEffectiveAccountMetrics(
        config,
        paperState,
        mt5Status?.account ?? null,
        Boolean(mt5Status?.connected)
      ),
    [config, paperState, mt5Status]
  );

  const selectedSpec = specsBySymbol[selectedSymbol] ?? specsList[0];

  const parsedCalcRefPrice = useMemo(() => {
    const num = Number(calcRefPriceDraft.replace(',', '.'));
    return Number.isFinite(num) && num > 0 ? num : undefined;
  }, [calcRefPriceDraft]);

  const fallbackCalcPrice =
    parsedCalcRefPrice ??
    (selectedSpec.bid > 0 && selectedSpec.ask > 0
      ? undefined
      : marketReferencePrices[selectedSpec.appSymbol]);

  // Live execution validation (requires real PU Prime Bid/Ask tick)
  const liveOrderCheck = useMemo(
    () =>
      evaluatePuPrimeOrder({
        spec: selectedSpec,
        config,
        direction: selectedDirection,
        balance: accountMetrics.balance,
        equity: accountMetrics.equity,
        usedMargin: accountMetrics.usedMargin,
        openPositionsCount: paperState.openPositions.length,
        fxRates,
        nowMs,
        requireLiveTick: true,
      }),
    [selectedSpec, config, selectedDirection, accountMetrics, paperState.openPositions.length, fxRates, nowMs]
  );

  // Formula preview validation (uses live tick when available, or explicit calculator reference price when offline)
  const formulaPreview = useMemo(
    () =>
      evaluatePuPrimeOrder({
        spec: selectedSpec,
        config,
        direction: selectedDirection,
        balance: accountMetrics.balance,
        equity: accountMetrics.equity,
        usedMargin: accountMetrics.usedMargin,
        openPositionsCount: paperState.openPositions.length,
        fxRates,
        calculatorReferencePrice: fallbackCalcPrice,
        nowMs,
        requireLiveTick: false,
      }),
    [selectedSpec, config, selectedDirection, accountMetrics, paperState.openPositions.length, fxRates, fallbackCalcPrice, nowMs]
  );

  // Mandatory 6-symbol proof table (XAUUSD, EURUSD, BTCUSD, USOIL, XRPUSD, SOYBEAN)
  const proofRows = useMemo(
    () =>
      buildPuPrimeProofTable({
        config,
        mt5Status,
        balance: accountMetrics.balance,
        referencePrices: marketReferencePrices,
        fxRates,
        nowMs,
      }),
    [config, mt5Status, accountMetrics.balance, marketReferencePrices, fxRates, nowMs]
  );

  const updateConfigPatch = useCallback((patch: Partial<PuPrimeManualConfig>) => {
    setConfig((prev) => sanitizePuPrimeManualConfig({ ...prev, ...patch }));
  }, []);

  const persistToCloud = useCallback(
    async (
      nextConfig: PuPrimeManualConfig,
      nextPaper: PuPrimePaperState,
      syncBridge = false
    ) => {
      setSavingCloud(true);
      setErrorMessage('');
      try {
        const bundle = {
          config: nextConfig,
          paperState: nextPaper,
          updatedAtIso: new Date().toISOString(),
        };
        if (uid) {
          await saveCloudPuPrimeBundle(uid, bundle);
        } else {
          saveLocalPuPrimeBundle(bundle, uid);
        }

        if (syncBridge && canSyncBridge && mt5) {
          const cleanAliases: Record<string, string> = {};
          for (const [k, v] of Object.entries(nextConfig.customSymbolMap)) {
            if (v.trim()) cleanAliases[k] = v.trim();
          }
          await mt5.updateConfig({
            symbolSuffix: nextConfig.symbolSuffix.trim(),
            symbolAliases: cleanAliases,
          });
        }

        setStatusMessage(
          syncBridge && canSyncBridge
            ? 'Setup PU Prime salvato nel tuo profilo cloud e sincronizzato sul bridge MT5.'
            : 'Setup manuale PU Prime salvato nel tuo profilo.'
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Errore salvataggio setup PU Prime su cloud.'
        );
      } finally {
        setSavingCloud(false);
      }
    },
    [uid, canSyncBridge, mt5]
  );

  const handleApplyDeposit = () => {
    const val = Number(depositDraft.replace(',', '.'));
    if (!Number.isFinite(val) || val < 1) {
      setErrorMessage('Inserisci un deposito demo valido (minimo 1).');
      return;
    }
    const cleanVal = Number(val.toFixed(2));
    const nextConfig = sanitizePuPrimeManualConfig({
      ...config,
      startingDeposit: cleanVal,
    });
    const nextPaper: PuPrimePaperState = {
      ...paperState,
      realizedBalance: cleanVal,
    };
    setConfig(nextConfig);
    setPaperState(nextPaper);
    setStatusMessage(
      `Deposito/bilancio demo aggiornato a ${cleanVal.toFixed(2)} ${nextConfig.accountCurrency}.`
    );
    void persistToCloud(nextConfig, nextPaper, false);
  };

  const handleApplyLeverage = (lev: number) => {
    const cleanLev = Math.max(1, Math.min(2000, Math.round(lev)));
    setCustomLeverageDraft(String(cleanLev));
    updateConfigPatch({ leverage: cleanLev });
    setStatusMessage(`Leva conto impostata a 1:${cleanLev}.`);
  };

  const handleResetPaperAccount = () => {
    const freshPaper = createDefaultPuPrimePaperState(config.startingDeposit);
    setPaperState(freshPaper);
    setStatusMessage(
      `Conto paper PU Prime resettato a ${config.startingDeposit.toFixed(2)} ${config.accountCurrency}.`
    );
    void persistToCloud(config, freshPaper, false);
  };

  const forwardPositionsToMt5 = useCallback(
    async (positions: PuPrimePaperPosition[]) => {
      if (!forwardOrdersToMt5 || !canForwardLiveMt5 || positions.length === 0) return;
      try {
        await enqueueMt5Commands(
          positions.map((pos) => ({
            action: 'OPEN' as const,
            tradeRefId: pos.id,
            symbol: pos.appSymbol,
            direction: pos.direction,
            lots: pos.finalLots,
            stopLoss: pos.stopLoss,
            takeProfit: pos.takeProfit,
            referenceEntryPrice: pos.entryPrice,
          }))
        );
        if (mt5) void mt5.refreshStatus();
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? `Inoltro ordine a MT5 PU Prime fallito: ${err.message}`
            : 'Inoltro ordine a MT5 PU Prime fallito.'
        );
      }
    },
    [forwardOrdersToMt5, canForwardLiveMt5, mt5]
  );

  const runManualDeskAutoScan = useCallback(
    (manualTrigger = false) => {
      if (config.engineStatus !== 'RUNNING') {
        if (manualTrigger) {
          setErrorMessage('Avvia prima il motore con il pulsante Start.');
        }
        return;
      }
      if (config.executionMode === 'MANUAL') {
        if (manualTrigger) {
          setStatusMessage('Modalità attuale: MANUALE. Passa a SEMI_AUTO o AUTO_DEMO per la scansione automatica.');
        }
        return;
      }
      if (!hasAnyLiveTick) {
        if (manualTrigger) {
          setErrorMessage('Nessun tick LIVE ricevuto da PU Prime MT5: impossibile scansionare/aprire ordini.');
        }
        return;
      }

      const scanRes = scanPuPrimeAutoSignals({
        assets,
        specsBySymbol,
        config,
        paperState,
        accountMetrics: {
          balance: accountMetrics.balance,
          equity: accountMetrics.equity,
          usedMargin: accountMetrics.usedMargin,
        },
        fxRates,
        nowMs: Date.now(),
      });

      if (scanRes.openedPositions.length > 0) {
        setPaperState(scanRes.nextState);
        const summary = scanRes.openedPositions
          .map((p) => `${p.direction} ${p.finalLots}L ${p.brokerSymbol} @ ${p.entryPrice}`)
          .join(' · ');
        setStatusMessage(`AUTO_DEMO PU Prime eseguito: ${summary}`);
        void persistToCloud(config, scanRes.nextState, false);
        void forwardPositionsToMt5(scanRes.openedPositions);
      } else if (scanRes.newPendingConfirmations.length > 0) {
        setPaperState(scanRes.nextState);
        setStatusMessage(
          `SEMI_AUTO: ${scanRes.newPendingConfirmations.length} nuove conferme PU Prime pronte per la tua approvazione.`
        );
      } else if (manualTrigger) {
        const firstSkip = scanRes.skipped[0];
        setStatusMessage(
          firstSkip
            ? `Scansione completata: nessuna nuova apertura (${firstSkip.appSymbol}: ${firstSkip.reason}).`
            : 'Scansione completata: nessun nuovo segnale compatibile con le tue regole manuali.'
        );
      }
    },
    [
      assets,
      specsBySymbol,
      config,
      paperState,
      accountMetrics,
      fxRates,
      hasAnyLiveTick,
      persistToCloud,
      forwardPositionsToMt5,
    ]
  );

  // Live automated scan loop for AUTO_DEMO / SEMI_AUTO whenever engineStatus === RUNNING and real PU Prime ticks arrive
  const liveTickScanSignature = useMemo(
    () =>
      specsList
        .filter((s) => s.quoteStatus === 'LIVE' && s.bid > 0 && s.ask > 0)
        .map((s) => `${s.appSymbol}:${s.bid}:${s.ask}`)
        .join('|'),
    [specsList]
  );

  useEffect(() => {
    if (
      config.engineStatus !== 'RUNNING' ||
      config.executionMode === 'MANUAL' ||
      !hasAnyLiveTick ||
      !liveTickScanSignature
    ) {
      return;
    }
    const sig = `${config.executionMode}|${config.allowedDirection}|${liveTickScanSignature}`;
    if (lastAutoScanSignatureRef.current === sig) return;
    lastAutoScanSignatureRef.current = sig;
    runManualDeskAutoScan(false);
  }, [
    config.engineStatus,
    config.executionMode,
    config.allowedDirection,
    hasAnyLiveTick,
    liveTickScanSignature,
    runManualDeskAutoScan,
  ]);

  const handleRequestOpenTrade = (direction: 'BUY' | 'SELL') => {
    setErrorMessage('');
    setSelectedDirection(direction);

    const check = evaluatePuPrimeOrder({
      spec: selectedSpec,
      config,
      direction,
      balance: accountMetrics.balance,
      equity: accountMetrics.equity,
      usedMargin: accountMetrics.usedMargin,
      openPositionsCount: paperState.openPositions.length,
      fxRates,
      nowMs: Date.now(),
      requireLiveTick: true,
    });

    if (!check.canOpen) {
      setErrorMessage(
        `Posizione ${direction} ${selectedSpec.appSymbol} NON APRIBILE: ${check.blockingReasons.join(' · ')}`
      );
      return;
    }

    if (config.executionMode === 'SEMI_AUTO') {
      const pending: PuPrimePendingConfirmation = {
        id: `conf_${selectedSpec.appSymbol.toLowerCase()}_${Date.now()}`,
        appSymbol: selectedSpec.appSymbol,
        brokerSymbol: selectedSpec.brokerSymbol,
        direction,
        createdAtIso: new Date().toISOString(),
        validation: check,
      };
      const nextPaper: PuPrimePaperState = {
        ...paperState,
        pendingConfirmations: [pending, ...paperState.pendingConfirmations].slice(0, 10),
      };
      setPaperState(nextPaper);
      setStatusMessage(
        `Conferma semi-automatica creata: ${direction} ${check.finalLots} lotti ${selectedSpec.brokerSymbol} @ ${formatPrice(check.executionPrice, selectedSpec.digits)}.`
      );
      return;
    }

    const res = openPuPrimeDemoPosition(paperState, check, selectedSpec, config);
    if (!res.position) {
      setErrorMessage(res.error || 'Impossibile aprire la posizione.');
      return;
    }
    setPaperState(res.state);
    setStatusMessage(
      `Aperta posizione demo ${direction} ${res.position.finalLots} lotti ${res.position.brokerSymbol} @ ${formatPrice(res.position.entryPrice, selectedSpec.digits)} (margine ${res.position.marginRequired.toFixed(2)} ${config.accountCurrency})${forwardOrdersToMt5 && canForwardLiveMt5 ? ' · Inoltrata anche a MT5 PU Prime' : ''}.`
    );
    void persistToCloud(config, res.state, false);
    void forwardPositionsToMt5([res.position]);
  };

  const handleConfirmPendingOrder = (pending: PuPrimePendingConfirmation) => {
    const spec = specsBySymbol[pending.appSymbol];
    if (!spec) return;
    const freshCheck = evaluatePuPrimeOrder({
      spec,
      config,
      direction: pending.direction,
      balance: accountMetrics.balance,
      equity: accountMetrics.equity,
      usedMargin: accountMetrics.usedMargin,
      openPositionsCount: paperState.openPositions.length,
      fxRates,
      nowMs: Date.now(),
      requireLiveTick: true,
    });
    const withoutPending: PuPrimePaperState = {
      ...paperState,
      pendingConfirmations: paperState.pendingConfirmations.filter((p) => p.id !== pending.id),
    };
    if (!freshCheck.canOpen) {
      setPaperState(withoutPending);
      setErrorMessage(`Ordine confermato bloccato: ${freshCheck.blockingReasons.join(' · ')}`);
      return;
    }
    const opened = openPuPrimeDemoPosition(
      withoutPending,
      freshCheck,
      spec,
      config,
      pending.createdAtIso
    );
    if (!opened.position) {
      setErrorMessage(opened.error || 'Ordine non eseguibile.');
      return;
    }
    setPaperState(opened.state);
    setStatusMessage(
      `Ordine confermato ed eseguito: ${pending.direction} ${opened.position.finalLots} lotti ${opened.position.brokerSymbol}${forwardOrdersToMt5 && canForwardLiveMt5 ? ' · Inoltrato anche a MT5 PU Prime' : ''}.`
    );
    void persistToCloud(config, opened.state, false);
    void forwardPositionsToMt5([opened.position]);
  };

  const handleRejectPendingOrder = (pendingId: string) => {
    setPaperState((prev) => ({
      ...prev,
      pendingConfirmations: prev.pendingConfirmations.filter((p) => p.id !== pendingId),
    }));
  };

  const handleClosePosition = (posId: string) => {
    const pos = paperState.openPositions.find((p) => p.id === posId);
    if (!pos) return;
    const spec = specsBySymbol[pos.appSymbol];
    const bid = spec && spec.bid > 0 ? spec.bid : pos.currentBid;
    const ask = spec && spec.ask > 0 ? spec.ask : pos.currentAsk;
    const spreadOut = spec ? spec.spreadPoints : pos.spreadInPoints;
    const res = closePuPrimeDemoPosition(paperState, posId, bid, ask, spreadOut, 'CLOSED_MANUAL');
    setPaperState(res.state);
    if (res.closedTrade) {
      setStatusMessage(
        `Chiusa ${res.closedTrade.direction} ${res.closedTrade.brokerSymbol} (${res.closedTrade.finalLots} lotti) · P&L ${res.closedTrade.pnlAccountCurrency >= 0 ? '+' : ''}${res.closedTrade.pnlAccountCurrency.toFixed(2)} ${res.closedTrade.accountCurrency}.`
      );
      void persistToCloud(config, res.state, false);
      if (forwardOrdersToMt5 && canForwardLiveMt5) {
        void enqueueMt5Commands([
          {
            action: 'CLOSE',
            tradeRefId: pos.id,
            symbol: pos.appSymbol,
            direction: pos.direction,
            lots: pos.finalLots,
            stopLoss: 0,
            takeProfit: 0,
          },
        ]);
      }
    }
  };

  const handleCloseAllPositions = () => {
    if (paperState.openPositions.length === 0) return;
    let working = paperState;
    for (const pos of paperState.openPositions) {
      const spec = specsBySymbol[pos.appSymbol];
      const bid = spec && spec.bid > 0 ? spec.bid : pos.currentBid;
      const ask = spec && spec.ask > 0 ? spec.ask : pos.currentAsk;
      const spreadOut = spec ? spec.spreadPoints : pos.spreadInPoints;
      working = closePuPrimeDemoPosition(working, pos.id, bid, ask, spreadOut, 'CLOSED_MANUAL').state;
    }
    setPaperState(working);
    setStatusMessage('Tutte le posizioni demo PU Prime sono state chiuse e registrate nel journal.');
    void persistToCloud(config, working, false);
    if (forwardOrdersToMt5 && canForwardLiveMt5) {
      void enqueueMt5Commands([
        {
          action: 'CLOSE_ALL',
          tradeRefId: `pup_close_all_${Date.now()}`,
          symbol: 'ALL',
          direction: 'BUY',
          lots: 0.01,
          stopLoss: 0,
          takeProfit: 0,
        },
      ]);
    }
  };

  const handleRefreshBridge = async () => {
    if (!mt5) return;
    setErrorMessage('');
    try {
      await mt5.refreshStatus();
      if (mt5.status?.config.mode === 'metaapi' && mt5.status.metaapiConfigured) {
        await mt5.syncMetaApi();
      }
      setStatusMessage('Dati PU Prime MT5 aggiornati dal server.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Aggiornamento MT5 fallito.');
    }
  };

  const handleEngineControl = (nextStatus: PuPrimeManualConfig['engineStatus']) => {
    const nextConfig = sanitizePuPrimeManualConfig({ ...config, engineStatus: nextStatus });
    setConfig(nextConfig);
    lastAutoScanSignatureRef.current = '';
    setStatusMessage(
      nextStatus === 'RUNNING'
        ? `Motore PU Prime AVVIATO (${nextConfig.executionMode}) con i tuoi parametri manuali.`
        : nextStatus === 'PAUSED'
          ? 'Motore PU Prime in PAUSA.'
          : 'Motore PU Prime ARRESTATO (STOP).'
    );
    void persistToCloud(nextConfig, paperState, false);
  };

  const deskTabs: Array<{ id: DeskView; label: string }> = [
    { id: 'desk', label: isEn ? 'Bid/Ask & Order Formula' : 'Bid/Ask & Formula Lotti' },
    { id: 'settings', label: isEn ? 'Manual Settings' : 'Opzioni Manuali' },
    { id: 'mapping', label: isEn ? 'PU Prime Mapping & 6-Symbol Proof' : 'Mapping PU Prime & Tabella 6 Simboli' },
    { id: 'journal', label: `Journal Bid/Ask (${paperState.journal.length})` },
  ];

  return (
    <div className="space-y-5 min-w-0">
      {/* Top Command Banner */}
      <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/30 overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-white/[0.08]">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-semibold text-[#59F6DB] inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>PU PRIME MT5 · BID/ASK REALE &amp; SETUP MANUALE</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${
                  hasAnyLiveTick
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#57EDC4]'
                    : 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FCD34D]'
                }`}
              >
                {hasAnyLiveTick
                  ? `PU PRIME LIVE · ${mt5Status?.account?.server || config.brokerServer}`
                  : 'CARICAMENTO DATI REALI PU PRIME...'}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#11141B] border border-white/[0.08] font-mono text-[10px] text-[#A3B4CD]">
                Motore: {config.engineStatus} · {config.executionMode}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-display font-semibold text-[#F1F6FF]">
              Desk Operativo PU Prime — Lotti Reali, Margine &amp; Controllo Manuale
            </h3>
            <p className="text-xs text-[#8EA2BF]">
              BUY usa sempre ASK · SELL usa sempre BID · Chiusura BUY su BID · Chiusura SELL su ASK. Tutti i parametri applicati esattamente come impostati da te.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleEngineControl('RUNNING')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                config.engineStatus === 'RUNNING'
                  ? 'bg-[#22C55E]/20 border-[#22C55E]/60 text-[#57EDC4]'
                  : 'bg-[#11141B] border-white/[0.1] text-[#E5E3DC] hover:border-[#22C55E]/50'
              }`}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Start</span>
            </button>
            <button
              type="button"
              onClick={() => handleEngineControl('PAUSED')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                config.engineStatus === 'PAUSED'
                  ? 'bg-[#F59E0B]/20 border-[#F59E0B]/60 text-[#FCD34D]'
                  : 'bg-[#11141B] border-white/[0.1] text-[#E5E3DC] hover:border-[#F59E0B]/50'
              }`}
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause</span>
            </button>
            <button
              type="button"
              onClick={() => handleEngineControl('STOPPED')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                config.engineStatus === 'STOPPED'
                  ? 'bg-[#EF4444]/20 border-[#EF4444]/60 text-[#FF8AA3]'
                  : 'bg-[#11141B] border-white/[0.1] text-[#E5E3DC] hover:border-[#EF4444]/50'
              }`}
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Stop</span>
            </button>
            {config.executionMode !== 'MANUAL' && (
              <button
                type="button"
                onClick={() => runManualDeskAutoScan(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/50 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Scansiona Ora</span>
              </button>
            )}
            {mt5 && (
              <button
                type="button"
                onClick={() => void handleRefreshBridge()}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#11141B] border border-white/[0.12] hover:border-[#59F6DB]/60 text-xs font-medium text-[#59F6DB] inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${mt5.loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Aggiorna Tick</span>
              </button>
            )}
            <button
              type="button"
              disabled={savingCloud}
              onClick={() => void persistToCloud(config, paperState, true)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg gold-metallic-btn text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{savingCloud ? 'Salvataggio...' : 'Salva Setup'}</span>
            </button>
          </div>
        </div>

        {/* Wrapping Sub-Navigation (Zero Horizontal Scroll) */}
        <div
          className="flex flex-wrap items-center gap-1.5 px-4 sm:px-5 py-2.5 bg-[#080E1B] border-b border-white/[0.08]"
          role="tablist"
        >
          {deskTabs.map((t) => {
            const active = activeView === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveView(t.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB] font-semibold'
                    : 'bg-[#060B15] border-white/[0.08] text-[#C5CBD6] hover:text-[#F1F6FF]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
          {onOpenMt5BridgeTab && (
            <button
              type="button"
              onClick={onOpenMt5BridgeTab}
              className="ml-auto min-h-[36px] px-3 py-1.5 rounded-lg bg-[#11141B] border border-[#59F6DB]/30 hover:border-[#59F6DB] text-xs font-medium text-[#59F6DB]"
            >
              Connetti EA / MetaApi PU Prime →
            </button>
          )}
        </div>

        {/* Account KPI Strip: Balance, Equity, Used Margin, Free Margin, Leverage */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06]">
          <div className="p-4">
            <div className="text-[11px] text-[#8EA2BF]">
              Bilancio ({accountMetrics.source === 'connected_mt5' ? 'MT5 Live' : 'Paper'})
            </div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-[#F1F6FF]">
              {accountMetrics.balance.toFixed(2)} {accountMetrics.currency}
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] text-[#8EA2BF]">Equity</div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-[#59F6DB]">
              {accountMetrics.equity.toFixed(2)} {accountMetrics.currency}
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] text-[#8EA2BF]">Margine Usato</div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-[#FCD34D]">
              {accountMetrics.usedMargin.toFixed(2)} {accountMetrics.currency}
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] text-[#8EA2BF]">Margine Libero</div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-[#57EDC4]">
              {accountMetrics.freeMargin.toFixed(2)} {accountMetrics.currency}
            </div>
          </div>
          <div className="p-4 col-span-2 sm:col-span-1">
            <div className="text-[11px] text-[#8EA2BF]">Leva &amp; P&amp;L Flottante</div>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-lg font-bold text-[#59F6DB]">1:{accountMetrics.leverage}</span>
              <span
                className={`text-xs font-semibold ${
                  accountMetrics.floatingPnl >= 0 ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'
                }`}
              >
                ({accountMetrics.floatingPnl >= 0 ? '+' : ''}
                {accountMetrics.floatingPnl.toFixed(2)} {accountMetrics.currency})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Feedback & Error Notices */}
      {statusMessage && (
        <div
          role="status"
          className="rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/35 px-4 py-2.5 text-xs text-[#57EDC4] flex items-center justify-between gap-2"
        >
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage('')} aria-label="Chiudi">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/40 px-4 py-2.5 text-xs text-[#FF8AA3] flex items-center justify-between gap-2"
        >
          <span>{errorMessage}</span>
          <button type="button" onClick={() => setErrorMessage('')} aria-label="Chiudi">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Pre-Tick Real Data Banner (Never invents static numbers) */}
      {!hasAnyLiveTick && (
        <div className="rounded-xl bg-[#0E1728] border border-[#F59E0B]/35 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="h-4 w-4 text-[#FCD34D] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-semibold text-[#FCD34D]">
                Caricamento dati reali PU Prime...
              </div>
              <p className="text-[#A3B4CD] leading-relaxed">
                Nessun tick Bid/Ask live ricevuto dal tuo conto PU Prime MT5. Nessun prezzo statico inventato viene mostrato nella tabella Bid/Ask. Collega l&apos;EA Bridge (<span className="font-mono text-[#59F6DB]">APMTradingLab_MT5_Bridge.mq5</span>) oppure imposta <span className="font-mono text-[#59F6DB]">METAAPI_TOKEN</span> e <span className="font-mono text-[#59F6DB]">METAAPI_ACCOUNT_ID</span> nei Secrets server-side.
              </p>
            </div>
          </div>
          {onOpenMt5BridgeTab && (
            <button
              type="button"
              onClick={onOpenMt5BridgeTab}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/50 text-xs font-semibold text-[#59F6DB] shrink-0"
            >
              Apri Configurazione Bridge MT5
            </button>
          )}
        </div>
      )}

      {/* ==================== VIEW 1: BID/ASK + ACCOUNT/LEVERAGE + FORMULA & ORDER TICKET ==================== */}
      {activeView === 'desk' && (
        <div className="space-y-5">
          {/* Proof A: Dedicated XAUUSD & EURUSD Live Bid/Ask Parity Strip for Same-Minute MT5 Verification */}
          <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/25 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                <span>Confronto Diretto APM vs MT5 PU Prime — XAUUSD &amp; EURUSD (Stesso Minuto)</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                <span
                  className={`px-2 py-0.5 rounded border ${
                    mt5Status?.tokenConfigured
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#57EDC4]'
                      : 'bg-[#11141B] border-white/[0.1] text-[#8EA2BF]'
                  }`}
                >
                  EA Bridge: {mt5Status?.tokenConfigured ? 'Token OK' : 'Non configurato'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded border ${
                    mt5Status?.metaapiConfigured
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#57EDC4]'
                      : 'bg-[#11141B] border-white/[0.1] text-[#8EA2BF]'
                  }`}
                >
                  MetaApi Secrets: {mt5Status?.metaapiConfigured ? 'Attivi' : 'Non impostati'}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(['XAUUSD', 'EURUSD'] as const).map((sym) => {
                const s = specsBySymbol[sym];
                if (!s) return null;
                const live = s.bid > 0 && s.ask > 0;
                return (
                  <div
                    key={sym}
                    onClick={() => setSelectedSymbol(sym)}
                    className="cursor-pointer rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/50 p-3 space-y-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-mono font-bold text-[#F1F6FF]">
                          {s.brokerSymbol || sym}
                        </span>
                        <span className="ml-2 text-[10px] text-[#8EA2BF]">APM: {sym}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${quoteBadgeStyle(
                          s.quoteStatus
                        )}`}
                      >
                        {s.quoteStatus}
                      </span>
                    </div>
                    {live ? (
                      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                        <div>
                          <div className="text-[10px] font-sans text-[#8EA2BF]">BID (SELL)</div>
                          <div className="text-base font-bold text-[#FF8AA3]">
                            {formatPrice(s.bid, s.digits)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-[#8EA2BF]">ASK (BUY)</div>
                          <div className="text-base font-bold text-[#57EDC4]">
                            {formatPrice(s.ask, s.digits)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-[#8EA2BF]">SPREAD</div>
                          <div className="text-sm font-bold text-[#59F6DB]">
                            {s.spreadPoints} pt
                          </div>
                          <div className="text-[10px] text-[#8EA2BF]">
                            ({formatPrice(s.spreadPrice, s.digits)})
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs font-mono text-[#FCD34D] py-1">
                        Caricamento dati reali PU Prime...
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.06] text-[10px] font-mono text-[#8EA2BF]">
                      <span>
                        Tick: {s.lastTickIso ? `${formatShortIso(s.lastTickIso)} (${formatLocalTime(s.lastTickIso)})` : 'In attesa primo tick'}
                      </span>
                      <span>Età: {formatAgeLabel(s.tickAgeMs)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Account & Leverage Manual Controls */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                <span>2) Conto e Leva Manuali PU Prime</span>
              </h4>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateConfigPatch({ accountSourceMode: 'connected_mt5' })}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium border ${
                    config.accountSourceMode === 'connected_mt5'
                      ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB]'
                      : 'bg-[#080E1B] border-white/[0.08] text-[#8EA2BF]'
                  }`}
                >
                  Conto MT5 Collegato
                </button>
                <button
                  type="button"
                  onClick={() => updateConfigPatch({ accountSourceMode: 'manual_paper' })}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium border ${
                    config.accountSourceMode === 'manual_paper'
                      ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB]'
                      : 'bg-[#080E1B] border-white/[0.08] text-[#8EA2BF]'
                  }`}
                >
                  Paper / Manuale
                </button>
                <button
                  type="button"
                  onClick={handleResetPaperAccount}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#EF4444]/50 text-xs text-[#A3B4CD] inline-flex items-center gap-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Paper</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Custom Deposit */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-2">
                <label className="block text-[11px] text-[#8EA2BF]">
                  Deposito / Bilancio Demo ({config.accountCurrency})
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    step="any"
                    value={depositDraft}
                    onChange={(e) => setDepositDraft(e.target.value)}
                    className="w-full min-w-0 rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-1.5 text-sm font-mono text-[#F1F6FF]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyDeposit}
                    className="px-3 py-1.5 rounded-lg bg-[#59F6DB]/20 border border-[#59F6DB]/50 text-xs font-semibold text-[#59F6DB] shrink-0"
                  >
                    Applica
                  </button>
                </div>
              </div>

              {/* Leverage Presets + Custom */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-2">
                <label className="block text-[11px] text-[#8EA2BF]">
                  Leva Conto (Preset o Personalizzata)
                </label>
                <div className="flex flex-wrap gap-1">
                  {PU_PRIME_LEVERAGE_PRESETS.map((lev) => (
                    <button
                      key={lev}
                      type="button"
                      onClick={() => handleApplyLeverage(lev)}
                      className={`px-2 py-1 rounded text-[11px] font-mono font-semibold border ${
                        config.leverage === lev
                          ? 'bg-[#59F6DB] text-[#060B15] border-[#59F6DB]'
                          : 'bg-[#060B15] text-[#A3B4CD] border-white/[0.1]'
                      }`}
                    >
                      1:{lev}
                    </button>
                  ))}
                  <div className="flex items-center gap-1 ml-auto">
                    <span className="text-[11px] font-mono text-[#8EA2BF]">1:</span>
                    <input
                      type="number"
                      min={1}
                      max={2000}
                      value={customLeverageDraft}
                      onChange={(e) => {
                        setCustomLeverageDraft(e.target.value);
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 1 && v <= 2000) {
                          updateConfigPatch({ leverage: Math.round(v) });
                        }
                      }}
                      className="w-16 rounded bg-[#060B15] border border-white/[0.12] px-2 py-1 text-xs font-mono text-[#F1F6FF]"
                    />
                  </div>
                </div>
              </div>

              {/* Account Currency & Account Type */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Valuta</label>
                  <select
                    value={config.accountCurrency}
                    onChange={(e) =>
                      updateConfigPatch({
                        accountCurrency: e.target.value as PuPrimeAccountCurrency,
                      })
                    }
                    className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2 py-1.5 text-xs font-mono text-[#F1F6FF]"
                  >
                    {ACCOUNT_CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Tipo Conto</label>
                  <select
                    value={config.accountType}
                    onChange={(e) =>
                      updateConfigPatch({
                        accountType: e.target.value as PuPrimeAccountType,
                      })
                    }
                    className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2 py-1.5 text-xs text-[#F1F6FF]"
                  >
                    {ACCOUNT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Broker Server & Suffix */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Server PU Prime</label>
                  <input
                    type="text"
                    value={config.brokerServer}
                    onChange={(e) => updateConfigPatch({ brokerServer: e.target.value })}
                    placeholder="PUPrime-Demo"
                    className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2 py-1.5 text-xs font-mono text-[#F1F6FF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Suffix</label>
                  <input
                    type="text"
                    value={config.symbolSuffix}
                    onChange={(e) => updateConfigPatch({ symbolSuffix: e.target.value })}
                    placeholder=".p"
                    className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2 py-1.5 text-xs font-mono text-[#F1F6FF]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Grid: Formula Pre-Trade & Order Ticket + Live PU Prime Bid/Ask Watchlist */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left 6 cols: Order Ticket + Full Visible Formula Card */}
            <div className="xl:col-span-6 rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                  <span>Formula Lotti Reali &amp; Ticket Manuale</span>
                </h4>
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${quoteBadgeStyle(
                    selectedSpec.quoteStatus
                  )}`}
                >
                  {selectedSpec.brokerSymbol || selectedSpec.appSymbol} · {selectedSpec.quoteStatus}
                </span>
              </div>

              {/* Instrument + Direction + Quick Sizing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Strumento</label>
                  <select
                    value={selectedSymbol}
                    onChange={(e) => {
                      setSelectedSymbol(e.target.value);
                      setCalcRefPriceDraft('');
                    }}
                    className="w-full rounded-lg bg-[#080E1B] border border-white/[0.12] px-2.5 py-2 text-xs font-mono text-[#F1F6FF]"
                  >
                    {PU_PRIME_CORE_WATCHLIST.map((sym) => (
                      <option key={sym} value={sym}>
                        {sym} ({specsBySymbol[sym]?.brokerSymbol || sym})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Direzione</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedDirection('BUY')}
                      className={`py-2 rounded-lg text-xs font-bold border ${
                        selectedDirection === 'BUY'
                          ? 'bg-[#22C55E]/20 border-[#22C55E]/60 text-[#57EDC4]'
                          : 'bg-[#080E1B] border-white/[0.1] text-[#8EA2BF]'
                      }`}
                    >
                      BUY (ASK)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDirection('SELL')}
                      className={`py-2 rounded-lg text-xs font-bold border ${
                        selectedDirection === 'SELL'
                          ? 'bg-[#EF4444]/20 border-[#EF4444]/60 text-[#FF8AA3]'
                          : 'bg-[#080E1B] border-white/[0.1] text-[#8EA2BF]'
                      }`}
                    >
                      SELL (BID)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Modalità Lotti</label>
                  <select
                    value={config.sizingMode}
                    onChange={(e) =>
                      updateConfigPatch({ sizingMode: e.target.value as PuPrimeSizingMode })
                    }
                    className="w-full rounded-lg bg-[#080E1B] border border-white/[0.12] px-2.5 py-2 text-xs text-[#F1F6FF]"
                  >
                    <option value="FIXED_LOTS">Lotti Fissi</option>
                    <option value="BALANCE_PCT">% Bilancio</option>
                    <option value="RISK_AMOUNT">Rischio {config.accountCurrency} / Trade</option>
                  </select>
                </div>
              </div>

              {/* Value Input for Lots/Risk + SL/TP quick fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">
                    {config.sizingMode === 'FIXED_LOTS'
                      ? `Lotti Manuali (step ${selectedSpec.volumeStep})`
                      : config.sizingMode === 'BALANCE_PCT'
                        ? 'Rischio % Bilancio'
                        : `Rischio (${config.accountCurrency})`}
                  </label>
                  {config.sizingMode === 'FIXED_LOTS' ? (
                    <input
                      type="number"
                      step="any"
                      min={0.001}
                      value={config.fixedLots}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v > 0) updateConfigPatch({ fixedLots: v });
                      }}
                      className="w-full rounded-lg bg-[#080E1B] border border-white/[0.12] px-2.5 py-1.5 text-xs font-mono text-[#F1F6FF]"
                    />
                  ) : config.sizingMode === 'BALANCE_PCT' ? (
                    <input
                      type="number"
                      step="0.1"
                      min={0.05}
                      value={config.balanceRiskPct}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v > 0) updateConfigPatch({ balanceRiskPct: v });
                      }}
                      className="w-full rounded-lg bg-[#080E1B] border border-white/[0.12] px-2.5 py-1.5 text-xs font-mono text-[#F1F6FF]"
                    />
                  ) : (
                    <input
                      type="number"
                      step="0.5"
                      min={0.1}
                      value={config.riskAmountCurrency}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v > 0) updateConfigPatch({ riskAmountCurrency: v });
                      }}
                      className="w-full rounded-lg bg-[#080E1B] border border-white/[0.12] px-2.5 py-1.5 text-xs font-mono text-[#F1F6FF]"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">
                    SL ({config.slTpMode})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0.0001}
                    value={config.slValue}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v > 0) updateConfigPatch({ slValue: v });
                    }}
                    className="w-full rounded-lg bg-[#080E1B] border border-white/[0.12] px-2.5 py-1.5 text-xs font-mono text-[#F1F6FF]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">
                    TP ({config.slTpMode})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0.0001}
                    value={config.tpValue}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v > 0) updateConfigPatch({ tpValue: v });
                    }}
                    className="w-full rounded-lg bg-[#080E1B] border border-white/[0.12] px-2.5 py-1.5 text-xs font-mono text-[#F1F6FF]"
                  />
                </div>
              </div>

              {/* Optional Offline Formula Simulator Price (clearly separated from live execution) */}
              {!(selectedSpec.bid > 0 && selectedSpec.ask > 0) && (
                <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-[11px] text-[#8EA2BF]">
                    Prezzo simulatore formula (solo calcolo margine/lotti mentre PU Prime è offline; non apre ordini):
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={calcRefPriceDraft}
                    onChange={(e) => setCalcRefPriceDraft(e.target.value)}
                    placeholder={
                      fallbackCalcPrice ? String(fallbackCalcPrice) : 'Es. 2650'
                    }
                    className="w-32 rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-1 text-xs font-mono text-[#59F6DB]"
                  />
                </div>
              )}

              {/* VISIBLE MANDATORY FORMULA CARD */}
              <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/25 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#59F6DB]">
                    Formula Trasparente PU Prime ({selectedSpec.brokerSymbol || selectedSpec.appSymbol})
                  </span>
                  <span className="font-mono text-[11px] text-[#8EA2BF]">
                    {selectedSpec.specSource === 'mt5_live'
                      ? 'Specifiche MT5 PU Prime LIVE'
                      : 'Specifiche Contratto PU Prime (in attesa tick live)'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Bilancio / Leva</div>
                    <div className="text-[#F1F6FF] font-semibold">
                      {formulaPreview.depositOrBalance.toFixed(2)} {formulaPreview.accountCurrency} · 1:{formulaPreview.leverage}
                    </div>
                  </div>
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Bid / Ask Reale</div>
                    <div className="text-[#F1F6FF] font-semibold">
                      {selectedSpec.bid > 0
                        ? `${formatPrice(selectedSpec.bid, selectedSpec.digits)} / ${formatPrice(selectedSpec.ask, selectedSpec.digits)}`
                        : 'In attesa tick...'}
                    </div>
                  </div>
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Contract Size</div>
                    <div className="text-[#59F6DB] font-semibold">
                      {formulaPreview.contractSize} · Step {formulaPreview.volumeStep}
                    </div>
                  </div>
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Margine 1 Lotto / 0.01</div>
                    <div className="text-[#F1F6FF] font-semibold">
                      {formulaPreview.marginPerOneLot.toFixed(2)} / {formulaPreview.marginPer001Lot.toFixed(2)} {formulaPreview.accountCurrency}
                    </div>
                  </div>
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Lotti Richiesti → Finali</div>
                    <div className="text-[#57EDC4] font-semibold">
                      {formulaPreview.requestedLots} → {formulaPreview.finalLots}
                    </div>
                  </div>
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Max Lotti Apribili</div>
                    <div className="text-[#59F6DB] font-semibold">
                      {formulaPreview.maxOpenableLots} lotti
                    </div>
                  </div>
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Margine Totale Usato</div>
                    <div className="text-[#FCD34D] font-semibold">
                      {formulaPreview.totalMarginRequired.toFixed(2)} {formulaPreview.accountCurrency}
                    </div>
                  </div>
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Margine Libero Dopo</div>
                    <div
                      className={`font-semibold ${
                        formulaPreview.freeMarginAfterOpen >= 0 ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'
                      }`}
                    >
                      {formulaPreview.freeMarginAfterOpen.toFixed(2)} {formulaPreview.accountCurrency}
                    </div>
                  </div>
                  <div className="rounded bg-[#0E1728] p-2 border border-white/[0.06]">
                    <div className="text-[#8EA2BF] font-sans">Valore Pip (1L) / Rischio SL</div>
                    <div className="text-[#F1F6FF] font-semibold">
                      {formulaPreview.pipValuePerLot.toFixed(2)} / -{formulaPreview.riskAtSlAccount.toFixed(2)} {formulaPreview.accountCurrency}
                    </div>
                  </div>
                </div>

                {/* Live Openability Verdict */}
                <div
                  className={`rounded-lg p-2.5 border text-xs ${
                    liveOrderCheck.canOpen
                      ? 'bg-[#22C55E]/10 border-[#22C55E]/40 text-[#57EDC4]'
                      : 'bg-[#EF4444]/10 border-[#EF4444]/35 text-[#FF8AA3]'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5">
                    {liveOrderCheck.canOpen ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          POSIZIONE APRIBILE SU PU PRIME — {liveOrderCheck.finalLots} lotti @{' '}
                          {formatPrice(liveOrderCheck.executionPrice, selectedSpec.digits)}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4 shrink-0" />
                        <span>POSIZIONE NON APRIBILE ORA:</span>
                      </>
                    )}
                  </div>
                  {!liveOrderCheck.canOpen && liveOrderCheck.blockingReasons.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5 list-disc list-inside text-[11px]">
                      {liveOrderCheck.blockingReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Optional Direct MT5 Order Dispatch Toggle (only when MT5 PU Prime is connected) */}
                {canSyncBridge && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0E1728] border border-white/[0.08] px-3 py-2 text-[11px]">
                    <span className="text-[#A3B4CD] inline-flex items-center gap-1.5">
                      <Send className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                      <span>
                        Inoltra ordini validati anche al conto MT5 PU Prime collegato
                        {!mt5Status?.connected ? ' (collega prima MT5)' : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={!canForwardLiveMt5}
                      onClick={() => setForwardOrdersToMt5((prev) => !prev)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-semibold disabled:opacity-40 ${
                        forwardOrdersToMt5 && canForwardLiveMt5
                          ? 'bg-[#22C55E]/20 border-[#22C55E]/50 text-[#57EDC4]'
                          : 'bg-[#080E1B] border-white/[0.1] text-[#8EA2BF]'
                      }`}
                    >
                      {forwardOrdersToMt5 && canForwardLiveMt5 ? 'MT5 LIVE ON' : 'Solo Paper Demo'}
                    </button>
                  </div>
                )}

                {/* Execution Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleRequestOpenTrade('BUY')}
                    className="min-h-[38px] px-3 py-2 rounded-lg bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#22C55E]/50 text-xs font-bold text-[#57EDC4]"
                  >
                    Apri BUY (ASK)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestOpenTrade('SELL')}
                    className="min-h-[38px] px-3 py-2 rounded-lg bg-[#EF4444]/20 hover:bg-[#EF4444]/30 border border-[#EF4444]/50 text-xs font-bold text-[#FF8AA3]"
                  >
                    Apri SELL (BID)
                  </button>
                  <button
                    type="button"
                    disabled={paperState.openPositions.length === 0}
                    onClick={handleCloseAllPositions}
                    className="min-h-[38px] px-3 py-2 rounded-lg bg-[#11141B] hover:border-[#EF4444]/60 border border-white/[0.12] text-xs font-semibold text-[#E5E3DC] disabled:opacity-40"
                  >
                    Chiudi Tutto ({paperState.openPositions.length})
                  </button>
                </div>
              </div>

              {/* Semi-Auto Pending Confirmation Queue */}
              {paperState.pendingConfirmations.length > 0 && (
                <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/40 p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-[#59F6DB]">
                    Conferme Semi-Automatiche in Attesa ({paperState.pendingConfirmations.length})
                  </div>
                  {paperState.pendingConfirmations.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="font-mono">
                        <span className="font-bold text-[#59F6DB]">{p.direction}</span>{' '}
                        {p.brokerSymbol} · {p.validation.finalLots} lotti · Margine{' '}
                        {p.validation.totalMarginRequired.toFixed(2)} {p.validation.accountCurrency}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmPendingOrder(p)}
                          className="px-2.5 py-1 rounded bg-[#22C55E]/20 border border-[#22C55E]/50 text-[#57EDC4] font-semibold"
                        >
                          Conferma Apri
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectPendingOrder(p.id)}
                          className="px-2.5 py-1 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF8AA3]"
                        >
                          Scarta
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right 6 cols: Live PU Prime Bid/Ask Feed Table */}
            <div className="xl:col-span-6 rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
              <div className="px-4 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                  <span>1) Feed Bid/Ask Reale PU Prime</span>
                </h4>
                <span className="text-[11px] font-mono text-[#8EA2BF]">
                  {hasAnyLiveTick ? 'Dati MT5 PU Prime' : 'Caricamento dati reali PU Prime...'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#080E1B] text-[10px] uppercase tracking-wider text-[#8EA2BF] border-b border-white/[0.08]">
                    <tr>
                      <th className="px-3 py-2.5">Simbolo PU Prime</th>
                      <th className="px-2.5 py-2.5">Bid</th>
                      <th className="px-2.5 py-2.5">Ask</th>
                      <th className="px-2.5 py-2.5">Spread</th>
                      <th className="px-2.5 py-2.5">Età / Stato</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] font-mono tabular-nums">
                    {specsList.map((s) => {
                      const isSel = s.appSymbol === selectedSymbol;
                      return (
                        <tr
                          key={s.appSymbol}
                          onClick={() => setSelectedSymbol(s.appSymbol)}
                          className={`cursor-pointer transition-colors ${
                            isSel ? 'bg-[#59F6DB]/10' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <td className="px-3 py-2">
                            <div className="font-semibold text-[#F1F6FF]">
                              {s.brokerSymbol || s.appSymbol}
                            </div>
                            <div className="text-[10px] font-sans text-[#8EA2BF]">
                              APM: {s.appSymbol}
                              {config.enabledSymbols[s.appSymbol] === false ? ' · DISABILITATO' : ''}
                            </div>
                          </td>
                          <td className="px-2.5 py-2 text-[#FF8AA3]">
                            {s.bid > 0 ? formatPrice(s.bid, s.digits) : '—'}
                          </td>
                          <td className="px-2.5 py-2 text-[#57EDC4]">
                            {s.ask > 0 ? formatPrice(s.ask, s.digits) : '—'}
                          </td>
                          <td className="px-2.5 py-2 text-[#59F6DB]">
                            {s.bid > 0 && s.ask > 0 ? `${s.spreadPoints} pt` : '—'}
                          </td>
                          <td className="px-2.5 py-2">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-semibold ${quoteBadgeStyle(
                                s.quoteStatus
                              )}`}
                            >
                              {s.quoteStatus}
                            </span>
                            <div className="text-[10px] text-[#8EA2BF] mt-0.5">
                              {s.lastTickIso ? formatAgeLabel(s.tickAgeMs) : 'Attesa tick'}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Open PU Prime Positions Table */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F1F6FF]">
                Posizioni Aperte PU Prime ({paperState.openPositions.length}/{config.maxConcurrentPositions})
              </h4>
              {paperState.openPositions.length > 0 && (
                <button
                  type="button"
                  onClick={handleCloseAllPositions}
                  className="px-3 py-1 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs font-semibold text-[#FF8AA3]"
                >
                  Chiudi Tutte le Posizioni
                </button>
              )}
            </div>
            {paperState.openPositions.length === 0 ? (
              <div className="p-4 text-xs text-[#8EA2BF]">
                Nessuna posizione aperta sul desk PU Prime. Apri una posizione manuale o semi-automatica quando arriva un tick LIVE.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse font-mono tabular-nums">
                  <thead className="bg-[#080E1B] text-[10px] uppercase text-[#8EA2BF] border-b border-white/[0.08]">
                    <tr>
                      <th className="px-3 py-2">Simbolo</th>
                      <th className="px-2.5 py-2">Dir / Lotti</th>
                      <th className="px-2.5 py-2">Entry (Bid/Ask IN)</th>
                      <th className="px-2.5 py-2">SL / TP</th>
                      <th className="px-2.5 py-2">Margine</th>
                      <th className="px-2.5 py-2">P&amp;L Live</th>
                      <th className="px-3 py-2 text-right">Azione</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {paperState.openPositions.map((pos) => (
                      <tr key={pos.id}>
                        <td className="px-3 py-2 font-semibold text-[#F1F6FF]">
                          {pos.brokerSymbol}
                          {pos.breakEvenApplied && (
                            <span className="ml-1.5 text-[10px] text-[#57EDC4]">[BE]</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2">
                          <span
                            className={
                              pos.direction === 'BUY' ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'
                            }
                          >
                            {pos.direction}
                          </span>{' '}
                          {pos.finalLots}
                        </td>
                        <td className="px-2.5 py-2 text-[#A3B4CD]">
                          {pos.entryPrice} ({pos.bidIn}/{pos.askIn})
                        </td>
                        <td className="px-2.5 py-2 text-[#8EA2BF]">
                          {pos.stopLoss} / {pos.takeProfit}
                        </td>
                        <td className="px-2.5 py-2 text-[#FCD34D]">
                          {pos.marginRequired.toFixed(2)} {pos.accountCurrency}
                        </td>
                        <td
                          className={`px-2.5 py-2 font-bold ${
                            pos.floatingPnl >= 0 ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'
                          }`}
                        >
                          {pos.floatingPnl >= 0 ? '+' : ''}
                          {pos.floatingPnl.toFixed(2)} {pos.accountCurrency}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleClosePosition(pos.id)}
                            className="px-2.5 py-1 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF8AA3] font-sans font-semibold"
                          >
                            Chiudi
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== VIEW 2: ALL MANUAL OPTIONS (ZERO HIDDEN LIMITS) ==================== */}
      {activeView === 'settings' && (
        <div className="space-y-5">
          {/* Core Parameters Grid */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#F1F6FF]">
                  3) Opzioni Manuali Personalizzabili (Salvate per il tuo Account)
                </h4>
                <p className="text-xs text-[#8EA2BF]">
                  Il sistema applica esattamente i parametri che imposti qui, senza sostituirli con limiti nascosti.
                </p>
              </div>
              <button
                type="button"
                disabled={savingCloud}
                onClick={() => void persistToCloud(config, paperState, true)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg gold-metallic-btn text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Salva Parametri</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {/* Allowed Direction */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-1.5">
                <label className="block text-[11px] text-[#8EA2BF]">Direzione Consentita</label>
                <select
                  value={config.allowedDirection}
                  onChange={(e) =>
                    updateConfigPatch({
                      allowedDirection: e.target.value as PuPrimeAllowedDirection,
                    })
                  }
                  className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-2 text-xs text-[#F1F6FF]"
                >
                  <option value="BOTH">Entrambe (BUY &amp; SELL)</option>
                  <option value="BUY_ONLY">Solo BUY</option>
                  <option value="SELL_ONLY">Solo SELL</option>
                </select>
              </div>

              {/* Execution Mode */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-1.5">
                <label className="block text-[11px] text-[#8EA2BF]">Modalità Esecuzione</label>
                <select
                  value={config.executionMode}
                  onChange={(e) =>
                    updateConfigPatch({
                      executionMode: e.target.value as PuPrimeExecutionMode,
                    })
                  }
                  className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-2 text-xs text-[#F1F6FF]"
                >
                  <option value="MANUAL">Manuale</option>
                  <option value="SEMI_AUTO">Semi-Automatica (con conferma)</option>
                  <option value="AUTO_DEMO">Automatica Demo</option>
                </select>
              </div>

              {/* SL / TP Mode */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-1.5">
                <label className="block text-[11px] text-[#8EA2BF]">Modalità SL / TP</label>
                <select
                  value={config.slTpMode}
                  onChange={(e) =>
                    updateConfigPatch({ slTpMode: e.target.value as PuPrimeSlTpMode })
                  }
                  className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-2 text-xs text-[#F1F6FF]"
                >
                  <option value="PIPS">Pips</option>
                  <option value="POINTS">Punti Broker</option>
                  <option value="PRICE">Prezzo Esatto</option>
                  <option value="ATR">ATR Multiplier</option>
                </select>
              </div>

              {/* Max Concurrent Positions */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-1.5">
                <label className="block text-[11px] text-[#8EA2BF]">
                  Numero Posizioni Contemporanee
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={config.maxConcurrentPositions}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 1) {
                      updateConfigPatch({ maxConcurrentPositions: Math.round(v) });
                    }
                  }}
                  className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-2 font-mono text-[#F1F6FF]"
                />
              </div>

              {/* Max Spread */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-1.5">
                <label className="block text-[11px] text-[#8EA2BF]">
                  Spread Massimo Accettato (punti · 0 = nessun limite)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={config.maxSpreadPoints}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) {
                      updateConfigPatch({ maxSpreadPoints: Math.round(v) });
                    }
                  }}
                  className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-2 font-mono text-[#F1F6FF]"
                />
              </div>

              {/* Timeframe & Strategy */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Timeframe</label>
                  <select
                    value={config.activeTimeframe}
                    onChange={(e) =>
                      updateConfigPatch({ activeTimeframe: e.target.value as Timeframe })
                    }
                    className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2 py-2 font-mono text-[#F1F6FF]"
                  >
                    {TIMEFRAMES.map((tf) => (
                      <option key={tf} value={tf}>
                        {tf}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#8EA2BF] mb-1">Strategia</label>
                  <select
                    value={config.activeStrategy}
                    onChange={(e) =>
                      updateConfigPatch({ activeStrategy: e.target.value as BotTradingStyle })
                    }
                    className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2 py-2 text-[#F1F6FF]"
                  >
                    {STRATEGIES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Trailing Stop */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#8EA2BF]">Trailing Stop</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateConfigPatch({ trailingStopEnabled: !config.trailingStopEnabled })
                    }
                    className={`px-2.5 py-0.5 rounded text-[11px] font-semibold border ${
                      config.trailingStopEnabled
                        ? 'bg-[#22C55E]/20 border-[#22C55E]/50 text-[#57EDC4]'
                        : 'bg-[#060B15] border-white/[0.1] text-[#8EA2BF]'
                    }`}
                  >
                    {config.trailingStopEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={config.trailingStopDistance}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) {
                      updateConfigPatch({ trailingStopDistance: v });
                    }
                  }}
                  placeholder="Distanza"
                  className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-1.5 font-mono text-[#F1F6FF]"
                />
              </div>

              {/* Break-Even */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#8EA2BF]">Break-Even</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateConfigPatch({ breakEvenEnabled: !config.breakEvenEnabled })
                    }
                    className={`px-2.5 py-0.5 rounded text-[11px] font-semibold border ${
                      config.breakEvenEnabled
                        ? 'bg-[#22C55E]/20 border-[#22C55E]/50 text-[#57EDC4]'
                        : 'bg-[#060B15] border-white/[0.1] text-[#8EA2BF]'
                    }`}
                  >
                    {config.breakEvenEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={config.breakEvenTrigger}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) {
                      updateConfigPatch({ breakEvenTrigger: v });
                    }
                  }}
                  placeholder="Soglia"
                  className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-2.5 py-1.5 font-mono text-[#F1F6FF]"
                />
              </div>

              {/* Active Sessions / Custom UTC Hours */}
              <div className="rounded-lg bg-[#080E1B] border border-white/[0.08] p-3 space-y-2">
                <span className="block text-[11px] text-[#8EA2BF]">Sessioni &amp; Orari UTC</span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['sydney', 'Sydney'],
                      ['tokyo', 'Tokyo'],
                      ['london', 'Londra'],
                      ['newYork', 'New York'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        updateConfigPatch({
                          sessions: {
                            ...config.sessions,
                            [key]: !config.sessions[key],
                          },
                        })
                      }
                      className={`px-2 py-1 rounded text-[11px] border ${
                        config.sessions[key]
                          ? 'bg-[#59F6DB]/20 border-[#59F6DB]/60 text-[#59F6DB]'
                          : 'bg-[#060B15] border-white/[0.08] text-[#8EA2BF]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateConfigPatch({
                        sessions: {
                          ...config.sessions,
                          customHoursEnabled: !config.sessions.customHoursEnabled,
                        },
                      })
                    }
                    className={`px-2 py-1 rounded text-[11px] border ${
                      config.sessions.customHoursEnabled
                        ? 'bg-[#22C55E]/20 border-[#22C55E]/50 text-[#57EDC4]'
                        : 'bg-[#060B15] border-white/[0.08] text-[#8EA2BF]'
                    }`}
                  >
                    Orario Custom
                  </button>
                </div>
                {config.sessions.customHoursEnabled && (
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span>Da</span>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={config.sessions.startHourUtc}
                      onChange={(e) =>
                        updateConfigPatch({
                          sessions: {
                            ...config.sessions,
                            startHourUtc: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-14 rounded bg-[#060B15] border border-white/[0.12] px-1.5 py-1 text-[#F1F6FF]"
                    />
                    <span>a</span>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={config.sessions.endHourUtc}
                      onChange={(e) =>
                        updateConfigPatch({
                          sessions: {
                            ...config.sessions,
                            endHourUtc: Number(e.target.value) || 23,
                          },
                        })
                      }
                      className="w-14 rounded bg-[#060B15] border border-white/[0.12] px-1.5 py-1 text-[#F1F6FF]"
                    />
                    <span>UTC</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Per-Instrument Enable / Disable Toggles */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F1F6FF]">
                Strumenti Abilitati / Disabilitati (Uno per Uno)
              </h4>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const all: Record<string, boolean> = {};
                    for (const sym of PU_PRIME_CORE_WATCHLIST) all[sym] = true;
                    updateConfigPatch({ enabledSymbols: all });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/40 text-xs text-[#57EDC4]"
                >
                  Abilita Tutti
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const none: Record<string, boolean> = {};
                    for (const sym of PU_PRIME_CORE_WATCHLIST) none[sym] = false;
                    updateConfigPatch({ enabledSymbols: none });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#FF8AA3]"
                >
                  Disabilita Tutti
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {PU_PRIME_CORE_WATCHLIST.map((sym) => {
                const enabled = config.enabledSymbols[sym] !== false;
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() =>
                      updateConfigPatch({
                        enabledSymbols: {
                          ...config.enabledSymbols,
                          [sym]: !enabled,
                        },
                      })
                    }
                    className={`px-2.5 py-2 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                      enabled
                        ? 'bg-[#22C55E]/12 border-[#22C55E]/40 text-[#57EDC4]'
                        : 'bg-[#080E1B] border-white/[0.08] text-[#6B7280] line-through'
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== VIEW 3: 6-SYMBOL PROOF TABLE + EDITABLE PU PRIME MAPPING ==================== */}
      {activeView === 'mapping' && (
        <div className="space-y-5">
          {/* Mandatory 6-Symbol Proof Table */}
          <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/30 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#59F6DB] inline-flex items-center gap-2">
                  <Table2 className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                  <span>
                    6) Tabella Prova Lotti &amp; Margine PU Prime — Bilancio {accountMetrics.balance.toFixed(2)} {config.accountCurrency} · Leva 1:{config.leverage}
                  </span>
                </h4>
                <p className="text-[11px] text-[#8EA2BF] mt-0.5">
                  Contract size, volume min/step, margine per 0.01 lotto a leva 1:{config.leverage}, valore pip/punto e lotti massimi realmente apribili (nessun lotto inventato).
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadTextCsv(
                    `puprime_tabella_6_simboli_1_${config.leverage}.csv`,
                    buildPuPrimeProofCsv(proofRows, accountMetrics.balance, config.leverage)
                  )
                }
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#11141B] border border-[#59F6DB]/40 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Esporta CSV</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono tabular-nums">
                <thead className="bg-[#080E1B] text-[10px] uppercase text-[#8EA2BF] border-b border-white/[0.08]">
                  <tr>
                    <th className="px-3 py-2.5">Simbolo</th>
                    <th className="px-2.5 py-2.5">Contract Size</th>
                    <th className="px-2.5 py-2.5">Vol Min / Step</th>
                    <th className="px-2.5 py-2.5">Prezzo Base</th>
                    <th className="px-2.5 py-2.5">Margine 0.01L (1:{config.leverage})</th>
                    <th className="px-2.5 py-2.5">Valore Pip (1L / 0.01L)</th>
                    <th className="px-3 py-2.5">Max Lotti Apribili</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {proofRows.map((row) => (
                    <tr key={row.appSymbol} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-[#F1F6FF]">{row.appSymbol}</div>
                        <div className="text-[10px] font-sans text-[#8EA2BF]">
                          {row.availableOnBroker
                            ? `PU Prime: ${row.brokerSymbol}`
                            : 'Non disponibile su PU Prime'}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 text-[#59F6DB]">{row.contractSize}</td>
                      <td className="px-2.5 py-2.5 text-[#A3B4CD]">
                        {row.volumeMin} / {row.volumeStep}
                      </td>
                      <td className="px-2.5 py-2.5">
                        <div className="text-[#F1F6FF]">
                          {row.referencePriceUsed > 0 ? row.referencePriceUsed : '—'}
                        </div>
                        <div className="text-[10px] font-sans text-[#8EA2BF]">
                          {row.priceSourceLabel}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 text-[#FCD34D] font-semibold">
                        {row.marginFor001Lot > 0
                          ? `${row.marginFor001Lot < 0.1 ? row.marginFor001Lot.toFixed(4) : row.marginFor001Lot.toFixed(2)} ${row.accountCurrency}`
                          : '—'}
                      </td>
                      <td className="px-2.5 py-2.5 text-[#A3B4CD]">
                        {row.pipValuePer1Lot.toFixed(2)} / {row.pipValuePer001Lot.toFixed(3)} {row.accountCurrency}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`font-bold ${
                            row.canOpenMinLot ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'
                          }`}
                        >
                          {row.maxOpenableLots} lotti
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Editable APM -> PU Prime Symbol Mapping & Full Broker Specs */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#F1F6FF]">
                  4) Mapping Simboli APM → PU Prime (Modificabile Manualmente)
                </h4>
                <p className="text-[11px] text-[#8EA2BF]">
                  Se uno strumento non esiste sul conto PU Prime collegato viene segnalato come non disponibile senza inventare alcun prezzo.
                </p>
              </div>
              <button
                type="button"
                disabled={savingCloud}
                onClick={() => void persistToCloud(config, paperState, true)}
                className="min-h-[34px] px-3 py-1.5 rounded-lg gold-metallic-btn text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Salva &amp; Sincronizza Mapping</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono tabular-nums">
                <thead className="bg-[#080E1B] text-[10px] uppercase text-[#8EA2BF] border-b border-white/[0.08]">
                  <tr>
                    <th className="px-3 py-2.5">APM</th>
                    <th className="px-2.5 py-2.5">Alias PU Prime (Editabile)</th>
                    <th className="px-2.5 py-2.5">Stato Broker</th>
                    <th className="px-2.5 py-2.5">Contract / Tick</th>
                    <th className="px-2.5 py-2.5">Vol Min–Max / Step</th>
                    <th className="px-2.5 py-2.5">Swap L / S</th>
                    <th className="px-3 py-2.5">Orari / Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {specsList.map((s) => (
                    <tr key={s.appSymbol} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-2 font-semibold text-[#59F6DB]">{s.appSymbol}</td>
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={config.customSymbolMap[s.appSymbol] ?? ''}
                          onChange={(e) =>
                            updateConfigPatch({
                              customSymbolMap: {
                                ...config.customSymbolMap,
                                [s.appSymbol]: e.target.value.toUpperCase(),
                              },
                            })
                          }
                          placeholder={s.brokerSymbol || s.appSymbol}
                          className="w-28 rounded bg-[#060B15] border border-white/[0.12] px-2 py-1 text-xs font-mono text-[#F1F6FF]"
                        />
                      </td>
                      <td className="px-2.5 py-2 font-sans">
                        {s.availableOnBroker ? (
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold ${quoteBadgeStyle(
                              s.quoteStatus
                            )}`}
                          >
                            {s.specSource === 'mt5_live'
                              ? `MT5: ${s.brokerSymbol} (${s.quoteStatus})`
                              : 'Attesa snapshot PU Prime'}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded border bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FF8AA3] text-[10px] font-semibold">
                            NON DISPONIBILE SU PU PRIME
                          </span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-[#A3B4CD]">
                        {s.contractSize} · {s.tickSize}/{s.tickValue}
                      </td>
                      <td className="px-2.5 py-2 text-[#A3B4CD]">
                        {s.volumeMin}–{s.volumeMax} / {s.volumeStep}
                      </td>
                      <td className="px-2.5 py-2 text-[#8EA2BF]">
                        {s.swapLong} / {s.swapShort}
                      </td>
                      <td className="px-3 py-2 text-[11px] font-sans text-[#8EA2BF]">
                        <div>{s.tradeMode}</div>
                        <div className="text-[10px]">{s.sessionSummary}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== VIEW 4: COMPLETE BID/ASK JOURNAL ==================== */}
      {activeView === 'journal' && (
        <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
          <div className="px-4 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#F1F6FF]">
                Journal Demo PU Prime — Bid/Ask IN/OUT, Lotti Reali, Margine &amp; P&amp;L
              </h4>
              <p className="text-[11px] text-[#8EA2BF]">
                Salva per ogni trade: bid/ask ingresso e uscita, spread, timestamp segnale/tick, lotti richiesti e finali, contract size, tick value, margine, leva e bilancio prima/dopo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono text-[#59F6DB]">
                {paperState.journal.length} operazioni registrate
              </span>
              {paperState.journal.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTextCsv(
                      `puprime_journal_bid_ask_${new Date().toISOString().slice(0, 10)}.csv`,
                      buildPuPrimeJournalCsv(paperState.journal)
                    )
                  }
                  className="min-h-[32px] px-3 py-1 rounded-lg bg-[#11141B] border border-[#59F6DB]/40 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Esporta Journal CSV</span>
                </button>
              )}
            </div>
          </div>

          {paperState.journal.length === 0 ? (
            <div className="p-6 text-xs text-[#8EA2BF]">
              Nessuna operazione chiusa nel journal PU Prime. Apri e chiudi una posizione demo dal tab &ldquo;Bid/Ask &amp; Formula Lotti&rdquo; per registrare tutti i campi reali.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px] border-collapse font-mono tabular-nums">
                <thead className="bg-[#080E1B] text-[10px] uppercase text-[#8EA2BF] border-b border-white/[0.08]">
                  <tr>
                    <th className="px-3 py-2.5">Simbolo / Dir</th>
                    <th className="px-2.5 py-2.5">Bid/Ask IN</th>
                    <th className="px-2.5 py-2.5">Bid/Ask OUT</th>
                    <th className="px-2.5 py-2.5">Spread IN/OUT</th>
                    <th className="px-2.5 py-2.5">Lotti Req→Fin</th>
                    <th className="px-2.5 py-2.5">CS / TickVal</th>
                    <th className="px-2.5 py-2.5">Margine / Leva</th>
                    <th className="px-2.5 py-2.5">Bilancio Prima→Dopo</th>
                    <th className="px-2.5 py-2.5">P&amp;L</th>
                    <th className="px-3 py-2.5">Timestamp Tick</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {paperState.journal.map((tr) => (
                    <tr key={tr.id} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-2">
                        <div className="font-semibold text-[#F1F6FF]">{tr.brokerSymbol}</div>
                        <div
                          className={
                            tr.direction === 'BUY' ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'
                          }
                        >
                          {tr.direction} · {tr.status}
                        </div>
                      </td>
                      <td className="px-2.5 py-2 text-[#A3B4CD]">
                        {tr.bidIn} / {tr.askIn}
                        <div className="text-[10px] text-[#59F6DB]">In: {tr.entryPrice}</div>
                      </td>
                      <td className="px-2.5 py-2 text-[#A3B4CD]">
                        {tr.bidOut} / {tr.askOut}
                        <div className="text-[10px] text-[#59F6DB]">Out: {tr.exitPrice}</div>
                      </td>
                      <td className="px-2.5 py-2 text-[#8EA2BF]">
                        {tr.spreadInPoints} / {tr.spreadOutPoints} pt
                      </td>
                      <td className="px-2.5 py-2 text-[#F1F6FF]">
                        {tr.requestedLots} → {tr.finalLots}
                      </td>
                      <td className="px-2.5 py-2 text-[#8EA2BF]">
                        {tr.contractSize} / {tr.tickValue}
                      </td>
                      <td className="px-2.5 py-2 text-[#FCD34D]">
                        {tr.marginRequired.toFixed(2)} · 1:{tr.leverageUsed}
                      </td>
                      <td className="px-2.5 py-2 text-[#A3B4CD]">
                        {tr.balanceBefore.toFixed(2)} → {tr.balanceAfter.toFixed(2)}
                      </td>
                      <td
                        className={`px-2.5 py-2 font-bold ${
                          tr.pnlAccountCurrency >= 0 ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'
                        }`}
                      >
                        {tr.pnlAccountCurrency >= 0 ? '+' : ''}
                        {tr.pnlAccountCurrency.toFixed(2)} {tr.accountCurrency}
                      </td>
                      <td className="px-3 py-2 text-[10px] text-[#8EA2BF]">
                        <div>Tick: {formatShortIso(tr.tickTimestampIso)}</div>
                        <div>Close: {formatShortIso(tr.closedAtIso)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
