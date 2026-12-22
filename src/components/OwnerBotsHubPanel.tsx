import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Lock,
  PauseCircle,
  PlayCircle,
  Power,
  ShieldAlert,
  Unlock,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AppLanguage,
  MarketAsset,
  OwnerBotConfig,
  OwnerBotState,
  SquadAgentRole,
  SquadScope,
} from '../types/trading';
import { isOwnerAdmin } from '../utils/admin';
import type { BotLiveMetrics } from '../utils/ownerBotEngine';
import type { OwnerMt5Controller } from '../hooks/useOwnerAutoBot';
import type { GoldCommitteeController } from '../hooks/useGoldCommitteeBot';
import { useSquadGovernance } from '../hooks/useSquadGovernance';
import {
  ALL_SQUAD_ROLES,
  GOLD_DIAGNOSIS_COMPARISON,
  runGoldBeforeAfterBacktest,
} from '../utils/multiBotSquadEngine';
import { OwnerAutoBotPanel } from './OwnerAutoBotPanel';
import { GoldCommitteePanel } from './GoldCommitteePanel';
import { Mt5BridgeCard } from './Mt5BridgeCard';
import { PuPrimeManualDesk } from './PuPrimeManualDesk';
import { TradingModesDesk } from './TradingModesDesk';

const BotOffice3D = lazy(() =>
  import('./BotOffice3D').then((m) => ({ default: m.BotOffice3D }))
);
const ContentStudioPanel = lazy(() =>
  import('./ContentStudioPanel').then((m) => ({ default: m.ContentStudioPanel }))
);
const SocialMonitorBotPanel = lazy(() =>
  import('./SocialMonitorBotPanel').then((m) => ({ default: m.SocialMonitorBotPanel }))
);

export type BotHubTab =
  | 'overview'
  | 'puprime_manual'
  | 'autobot'
  | 'goldbot'
  | 'office3d'
  | 'journal'
  | 'mt5bridge'
  | 'telegram'
  | 'content_studio'
  | 'social_monitor';

interface OwnerBotsHubPanelProps {
  authUser: User | null;
  lang: AppLanguage;
  assets: MarketAsset[];
  botState: OwnerBotState;
  botMetrics: BotLiveMetrics;
  botError: string;
  mt5: OwnerMt5Controller;
  goldBot: GoldCommitteeController;
  onToggleBot: () => void;
  onScanBotNow: () => void;
  onUpdateBotConfig: (patch: Partial<OwnerBotConfig>) => void;
  onResetBotCapital: (capitalEur: number) => void;
  onCloseBotTrade: (tradeId: string) => void;
  onCloseAllBotTrades: () => void;
  isDelegatedViewer?: boolean;
  initialTab?: BotHubTab;
}

export const OwnerBotsHubPanel: React.FC<OwnerBotsHubPanelProps> = ({
  authUser,
  lang,
  assets,
  botState,
  botMetrics,
  botError,
  mt5,
  goldBot,
  onToggleBot,
  onScanBotNow,
  onUpdateBotConfig,
  onResetBotCapital,
  onCloseBotTrade,
  onCloseAllBotTrades,
  isDelegatedViewer = false,
  initialTab,
}) => {
  const [activeBotTab, setActiveBotTab] = useState<BotHubTab>(initialTab ?? 'overview');

  useEffect(() => {
    if (initialTab) setActiveBotTab(initialTab);
  }, [initialTab]);
  const [selectedScope, setSelectedScope] = useState<SquadScope>('gold');
  const [selectedAgentId, setSelectedAgentId] = useState<SquadAgentRole | null>('RISK');
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [liveConfirmCheck, setLiveConfirmCheck] = useState(false);
  const [riskTradeDraft, setRiskTradeDraft] = useState('0.5');
  const [dailyLossDraft, setDailyLossDraft] = useState('2.5');
  const [manualActionNotice, setManualActionNotice] = useState('');

  const isOwner = isOwnerAdmin(authUser);
  const isProfileBot = !isOwner && isDelegatedViewer;

  const squad = useSquadGovernance({
    assets,
    globalState: botState,
    goldState: goldBot.botState,
    lang,
    mt5Status: isOwner ? mt5.status : null,
    onEmergencyPauseAll: () => {
      if (botState.active) onToggleBot();
      if (goldBot.botState.active) goldBot.toggleActive();
      if (isOwner && mt5.status?.config) {
        void mt5.updateConfig({ killSwitchActive: true });
      }
    },
  });

  const comparativeBacktest = useMemo(() => runGoldBeforeAfterBacktest(), []);

  if (!isOwner && !isDelegatedViewer) {
    return null;
  }

  const isEn = lang === 'en';
  const specialistSymbol = (goldBot.botState.config.targetSymbol || 'XAUUSD').toUpperCase();

  const combinedEquity =
    botMetrics.currentEquityEur + goldBot.liveMetrics.currentEquityEur;
  const combinedRealized =
    botState.cashBalanceEur + goldBot.botState.cashBalanceEur;
  const combinedFloating =
    botMetrics.floatingPnlEur + goldBot.liveMetrics.floatingPnlEur;
  const combinedOpenCount =
    botMetrics.openTradesCount + goldBot.liveMetrics.openTradesCount;
  const combinedClosedCount =
    botMetrics.closedTradesCount + goldBot.liveMetrics.closedTradesCount;
  const combinedWinRate =
    combinedClosedCount > 0
      ? ((botMetrics.winRatePct * botMetrics.closedTradesCount +
          goldBot.liveMetrics.winRatePct * goldBot.liveMetrics.closedTradesCount) /
          combinedClosedCount)
      : 0;

  const activeDecision =
    selectedScope === 'gold' ? squad.liveGoldDecision : squad.liveGlobalDecision;
  const selectedVote =
    activeDecision.agents.find((a) => a.agentId === selectedAgentId) ??
    activeDecision.agents[0];
  const disabledAgentsCount = ALL_SQUAD_ROLES.filter(
    (r) => !squad.agentEnabledMap[r]
  ).length;

  const handleToggleKillSwitch = () => {
    const nextKill = !squad.governance.killSwitchActive;
    squad.triggerKillSwitch(nextKill);
    if (!nextKill && isOwner && mt5.status?.config) {
      void mt5.updateConfig({ killSwitchActive: false });
    }
    setManualActionNotice(
      nextKill
        ? isEn
          ? isProfileBot
            ? 'Emergency stop active: all your demo bots are paused.'
            : 'Emergency stop active: all bots and MT5 orders are paused.'
          : isProfileBot
            ? 'Arresto emergenza attivo: tutti i tuoi bot demo sono bloccati.'
            : 'Arresto emergenza attivo: tutti i bot e gli ordini MT5 sono bloccati.'
        : isEn
          ? 'Emergency stop cleared. Bots remain paused until started manually.'
          : 'Arresto emergenza sbloccato. I bot restano in pausa fino al riavvio manuale.'
    );
  };

  const handleModeButtonClick = () => {
    if (!isOwner) return;
    if (squad.governance.executionMode === 'live') {
      squad.updateGovernance({ executionMode: 'demo', liveSafetyConfirmed: false });
      if (mt5.status?.config) {
        void mt5.updateConfig({ executionMode: 'demo', liveSafetyConfirmed: false });
      }
      setManualActionNotice(
        isEn ? 'Protected Demo mode restored.' : 'Modalità Demo Protetta ripristinata.'
      );
      return;
    }
    setRiskTradeDraft(String(squad.governance.maxRiskPerTradePct));
    setDailyLossDraft(String(squad.governance.maxDailyLossPct));
    setLiveConfirmCheck(false);
    setLiveModalOpen(true);
  };

  const handleConfirmLiveMode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !liveConfirmCheck) return;
    const riskTrade = Math.min(2, Math.max(0.1, Number(riskTradeDraft) || 0.5));
    const maxDaily = Math.min(5, Math.max(0.5, Number(dailyLossDraft) || 2.5));
    squad.updateGovernance({
      executionMode: 'live',
      liveSafetyConfirmed: true,
      maxRiskPerTradePct: riskTrade,
      maxDailyLossPct: maxDaily,
    });
    if (mt5.status?.config) {
      void mt5.updateConfig({
        executionMode: 'live',
        liveSafetyConfirmed: true,
        maxRiskPerTradePct: riskTrade,
        maxDailyLossPct: maxDaily,
      });
    }
    setLiveModalOpen(false);
    setManualActionNotice(
      isEn
        ? `Live mode enabled with caps: Max ${riskTrade}%/trade, Max ${maxDaily}% daily loss.`
        : `Modalità Live attiva con limiti: Max ${riskTrade}%/trade, Max ${maxDaily}% perdita giornaliera.`
    );
  };

  const handleApproveAndRecordDebate = () => {
    squad.recordCurrentDebate(selectedScope);
    setManualActionNotice(
      isEn
        ? `Decision "${activeDecision.action}" on ${activeDecision.symbol} logged in Journal.`
        : `Decisione "${activeDecision.action}" su ${activeDecision.symbol} salvata nel Journal.`
    );
  };

  const handleForceBlockDecision = () => {
    squad.recordCurrentDebate(selectedScope);
    setManualActionNotice(
      isEn
        ? `Trade on ${activeDecision.symbol} manually blocked.`
        : `Operazione su ${activeDecision.symbol} bloccata manualmente.`
    );
  };

  const tabs: Array<{ id: BotHubTab; label: string }> = [
    { id: 'overview', label: isEn ? 'Overview' : 'Panoramica' },
    { id: 'puprime_manual', label: isEn ? 'PU Prime Manual' : 'PU Prime Manuale' },
    { id: 'autobot', label: isEn ? 'Multi-Market' : 'Multi-Mercato' },
    { id: 'goldbot', label: `${specialistSymbol}` },
    { id: 'office3d', label: isEn ? '3D Desk' : 'Sala 3D' },
    { id: 'journal', label: `Journal (${squad.debateJournal.length})` },
    ...(!isProfileBot
      ? ([
          { id: 'mt5bridge', label: 'MT5 / PU Prime' },
          { id: 'telegram', label: 'Telegram' },
          { id: 'content_studio', label: 'Reel & Post' },
          { id: 'social_monitor', label: 'Social AI' },
        ] as Array<{ id: BotHubTab; label: string }>)
      : []),
  ];

  return (
    <section
      aria-label={isEn ? 'Trading Bots Command Desk' : 'Centro Comando Bot Trading'}
      className="space-y-6"
    >
      {/* Unified Header, Navigation & 4-Column KPI Strip */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
        <div className="px-5 sm:px-6 pt-5 pb-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-[#8EA2BF]">
              <span>
                {isProfileBot
                  ? isEn
                    ? 'Personal Profile · Web Demo on Live Quotes · MT5 EA (.mq5) file download reserved to founder'
                    : 'Profilo Personale · Bot Demo Web su Dati Live · File MT5 (.mq5) riservato al fondatore'
                  : isEn
                    ? 'Isolated Trading Desk · 12 Active Agents'
                    : 'Desk Trading Isolato · 12 Agenti Attivi'}
              </span>
              {!isProfileBot && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span
                    className={
                      mt5.status?.connected ? 'text-[#4ADE80]' : 'text-[#FCD34D]'
                    }
                  >
                    {mt5.status?.connected
                      ? 'MT5 / PU Prime connesso'
                      : 'MT5 / PU Prime in standby'}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 text-xl sm:text-2xl font-display font-semibold tracking-tight text-[#F1F6FF]">
              {isProfileBot
                ? isEn
                  ? 'My Bot Command Desk'
                  : 'Il Mio Centro Comando Bot'
                : isEn
                  ? 'Bot Command Desk'
                  : 'Centro Comando Bot'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isProfileBot ? (
              <button
                type="button"
                onClick={handleModeButtonClick}
                className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border whitespace-nowrap shrink-0 transition-colors ${
                  squad.governance.executionMode === 'live'
                    ? 'bg-[#F59E0B]/15 border-[#F59E0B]/45 text-[#FCD34D] hover:bg-[#F59E0B]/25'
                    : 'bg-[#11141B] border-white/[0.12] text-[#E5E3DC] hover:border-white/25'
                }`}
              >
                {squad.governance.executionMode === 'live' ? (
                  <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
                )}
                <span>
                  {squad.governance.executionMode === 'live'
                    ? isEn
                      ? 'Mode: Live'
                      : 'Modalità: Live'
                    : isEn
                      ? 'Mode: Demo'
                      : 'Modalità: Demo'}
                </span>
              </button>
            ) : (
              <span className="min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 border border-white/[0.08] bg-[#11141B] text-[#E5E3DC] whitespace-nowrap">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
                <span>{isEn ? 'Demo Profile' : 'Demo Profilo'}</span>
              </span>
            )}

            <button
              type="button"
              onClick={handleToggleKillSwitch}
              className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border whitespace-nowrap shrink-0 transition-colors ${
                squad.governance.killSwitchActive
                  ? 'bg-[#DC2626] border-[#FF8AA3] text-white'
                  : 'bg-[#EF4444]/10 border-[#EF4444]/35 text-[#FF8AA3] hover:bg-[#EF4444]/20'
              }`}
            >
              <AlertOctagon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {squad.governance.killSwitchActive
                  ? isEn
                    ? 'Emergency Active · Unlock'
                    : 'Blocco Attivo · Sblocca'
                  : isEn
                    ? 'Emergency Stop'
                    : 'Arresto Emergenza'}
              </span>
            </button>
          </div>
        </div>

        {/* Visible Wrapping Navigation */}
        <nav
          className="flex flex-wrap items-center gap-1.5 px-4 sm:px-6 py-2.5 border-y border-white/[0.08] bg-[#080E1B]"
          role="tablist"
          aria-label={isEn ? 'Bot desk sections' : 'Sezioni Centro Bot'}
        >
          {tabs.map((tab) => {
            const active = activeBotTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveBotTab(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                  active
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB] font-semibold'
                    : 'bg-[#060B15] border-white/[0.07] text-[#C5CBD6] hover:text-[#F1F6FF] hover:border-white/[0.2]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Flat 4-Column Portfolio KPI Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          <div className="px-5 py-4">
            <div className="text-[11px] text-[#8EA2BF]">
              {isEn ? 'Combined Equity' : 'Equity Combinata'}
            </div>
            <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#59F6DB]">
              {combinedEquity.toFixed(2)} €
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[11px] text-[#8EA2BF]">
              {isEn ? 'Realized Balance' : 'Saldo Realizzato'}
            </div>
            <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#F1F6FF]">
              {combinedRealized.toFixed(2)} €
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[11px] text-[#8EA2BF]">
              {isEn ? 'Floating P&L' : 'P&L Flottante'}
            </div>
            <div
              className={`mt-1 text-xl font-mono font-semibold tabular-nums ${
                combinedFloating >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
              }`}
            >
              {combinedFloating >= 0 ? '+' : ''}
              {combinedFloating.toFixed(2)} €
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[11px] text-[#8EA2BF]">
              {isEn ? 'Open / Win Rate' : 'Aperte / Win Rate'}
            </div>
            <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#F1F6FF]">
              {combinedOpenCount}{' '}
              <span className="text-xs font-normal text-[#8EA2BF]">
                · {combinedClosedCount > 0 ? `${combinedWinRate.toFixed(0)}%` : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {manualActionNotice && (
        <div
          role="status"
          className="rounded-lg bg-[#59F6DB]/[0.08] border border-[#59F6DB]/30 px-4 py-2.5 text-xs text-[#59F6DB] flex items-center justify-between gap-3"
        >
          <span>{manualActionNotice}</span>
          <button
            type="button"
            onClick={() => setManualActionNotice('')}
            className="text-[#8EA2BF] hover:text-[#F1F6FF]"
            aria-label={isEn ? 'Dismiss notice' : 'Chiudi avviso'}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* TAB 1: PANORAMICA — NEW TRADING MODES COMMAND DESK */}
      {activeBotTab === 'overview' && (
        <TradingModesDesk
          lang={lang}
          assets={assets}
          botState={botState}
          botMetrics={botMetrics}
          goldState={goldBot.botState}
          goldMetrics={goldBot.liveMetrics}
          killSwitchActive={squad.governance.killSwitchActive}
          onToggleBot={onToggleBot}
          onScanBotNow={onScanBotNow}
          onUpdateBotConfig={onUpdateBotConfig}
          onCloseBotTrade={onCloseBotTrade}
          onToggleGold={goldBot.toggleActive}
          onScanGoldNow={() => goldBot.runScanCycle(true)}
          onUpdateGoldConfig={goldBot.updateConfig}
          onCloseGoldTrade={goldBot.closeSingleTrade}
          onOpenTab={(tab) => setActiveBotTab(tab)}
          onNotice={(msg) => setManualActionNotice(msg)}
        />
      )}

      {/* TAB 1B: PU PRIME BID/ASK & SETUP MANUALE */}
      {activeBotTab === 'puprime_manual' && (
        <PuPrimeManualDesk
          authUser={authUser}
          lang={lang}
          assets={assets}
          mt5={!isProfileBot ? mt5 : undefined}
          canSyncBridge={!isProfileBot}
          onOpenMt5BridgeTab={!isProfileBot ? () => setActiveBotTab('mt5bridge') : undefined}
        />
      )}

      {/* TAB 2: BOT MULTI-MERCATO */}
      {activeBotTab === 'autobot' && (
        <OwnerAutoBotPanel
          lang={lang}
          assets={assets}
          botState={botState}
          liveMetrics={botMetrics}
          botError={botError}
          mt5={mt5}
          onToggleActive={onToggleBot}
          onScanNow={onScanBotNow}
          onUpdateConfig={onUpdateBotConfig}
          onResetCapital={onResetBotCapital}
          onCloseTrade={onCloseBotTrade}
          onCloseAllTrades={onCloseAllBotTrades}
          isProfileBot={isProfileBot}
        />
      )}

      {/* TAB 3: BOT SPECIALISTA */}
      {activeBotTab === 'goldbot' && (
        <GoldCommitteePanel
          lang={lang}
          assets={assets}
          botState={goldBot.botState}
          liveMetrics={goldBot.liveMetrics}
          decision={goldBot.decision}
          botError={goldBot.botError}
          mt5={mt5}
          onToggleActive={goldBot.toggleActive}
          onScanNow={() => goldBot.runScanCycle(true)}
          onUpdateConfig={goldBot.updateConfig}
          onResetCapital={goldBot.resetCapital}
          onCloseTrade={goldBot.closeSingleTrade}
          onCloseAllTrades={goldBot.closeAllTrades}
          isProfileBot={isProfileBot}
        />
      )}

      {/* TAB 4: SALA 3D & ISPETTORE 12 AGENTI */}
      {activeBotTab === 'office3d' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-[#0E1728] border border-white/[0.08] px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#8EA2BF]">
                {isEn ? 'Active Desk:' : 'Tavolo:'}
              </span>
              <div className="inline-flex items-center p-1 rounded-lg bg-[#060B15] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setSelectedScope('gold')}
                  className={`min-h-[30px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                    selectedScope === 'gold'
                      ? 'bg-[#1A1E28] text-[#59F6DB]'
                      : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {specialistSymbol}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedScope('global')}
                  className={`min-h-[30px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                    selectedScope === 'global'
                      ? 'bg-[#1A1E28] text-[#59F6DB]'
                      : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {isEn ? 'Multi-Market' : 'Multi-Mercato'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => squad.setSimulatedNewsLockout(!squad.simulatedNewsLockout)}
                className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 whitespace-nowrap ${
                  squad.simulatedNewsLockout
                    ? 'bg-[#F59E0B]/15 border-[#F59E0B]/50 text-[#FCD34D]'
                    : 'bg-[#11141B] border-white/[0.1] text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {squad.simulatedNewsLockout
                    ? isEn
                      ? 'USD News Block: On'
                      : 'Blocco News USD: Attivo'
                    : isEn
                      ? 'Test USD News Block'
                      : 'Simula Blocco News USD'}
                </span>
              </button>
              {disabledAgentsCount > 0 && (
                <button
                  type="button"
                  onClick={() => squad.setAllAgentsEnabled(true)}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-xs font-medium text-[#6EE7B7] whitespace-nowrap"
                >
                  {isEn ? 'Enable All 12 Agents' : 'Riattiva Tutti i 12 Agenti'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8">
              <Suspense
                fallback={
                  <div className="h-[440px] rounded-xl bg-[#0E1728] border border-white/[0.08] flex flex-col items-center justify-center gap-2 text-xs text-[#8EA2BF]">
                    <div className="h-5 w-5 rounded-full border-2 border-[#59F6DB]/30 border-t-[#59F6DB] animate-spin" />
                    <span>{isEn ? 'Loading 3D Desk...' : 'Caricamento Sala 3D...'}</span>
                  </div>
                }
              >
                <BotOffice3D
                  decision={activeDecision}
                  selectedAgentId={selectedAgentId}
                  onSelectAgent={(role) => setSelectedAgentId(role)}
                />
              </Suspense>
            </div>

            <div className="xl:col-span-4 rounded-xl bg-[#0E1728] border border-white/[0.08] divide-y divide-white/[0.08]">
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#8EA2BF]">
                    {isEn ? 'Coordinator Decision' : 'Decisione Coordinatore'}
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      activeDecision.action === 'OPERARE'
                        ? 'text-[#4ADE80]'
                        : activeDecision.action === 'SIZE_RIDOTTA'
                          ? 'text-[#FCD34D]'
                          : 'text-[#FF8AA3]'
                    }`}
                  >
                    {activeDecision.action}
                  </span>
                </div>
                <p className="text-xs text-[#E8E6DF] leading-relaxed">
                  {activeDecision.summaryRationale}
                </p>
                {activeDecision.blockReason && (
                  <p className="text-xs text-[#FF8AA3]">{activeDecision.blockReason}</p>
                )}
                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/[0.06] text-xs font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] font-sans text-[#8EA2BF]">
                      {isEn ? 'Consensus' : 'Consenso'}
                    </div>
                    <div className="mt-0.5 font-semibold text-[#59F6DB]">
                      {activeDecision.agreeingCount}/12
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-[#8EA2BF]">R:R</div>
                    <div className="mt-0.5 font-semibold text-[#F1F6FF]">
                      1:{activeDecision.plannedRR.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-[#8EA2BF]">Spread</div>
                    <div className="mt-0.5 font-semibold text-[#F1F6FF]">
                      {activeDecision.spreadBps.toFixed(1)} bps
                    </div>
                  </div>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#8EA2BF]">
                  {activeDecision.sessionLabel} · In {activeDecision.entryPrice} · SL{' '}
                  {activeDecision.stopLoss} · TP {activeDecision.takeProfit}
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleApproveAndRecordDebate}
                    className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#59F6DB] hover:bg-[#E2C258] text-[#06070A] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Log Decision' : 'Salva nel Journal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleForceBlockDecision}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#11141B] border border-white/[0.12] hover:border-[#EF4444]/60 text-xs font-medium text-[#FF8AA3]"
                  >
                    {isEn ? 'Block' : 'Blocca'}
                  </button>
                </div>
              </div>

              {selectedVote && (
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#F1F6FF]">
                        {selectedVote.agentName}
                      </div>
                      <div className="text-xs text-[#8EA2BF]">
                        {selectedVote.roleTitle}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => squad.toggleAgentEnabled(selectedVote.agentId)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-white/[0.12] text-xs font-medium text-[#E5E3DC] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {selectedVote.enabled ? (
                        <PauseCircle className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
                      ) : (
                        <PlayCircle className="h-3.5 w-3.5 text-[#FF8AA3]" aria-hidden="true" />
                      )}
                      <span>
                        {selectedVote.enabled
                          ? isEn
                            ? 'Active'
                            : 'Attivo'
                          : isEn
                            ? 'Paused'
                            : 'In pausa'}
                      </span>
                    </button>
                  </div>
                  <div className="text-xs text-[#8EA2BF] font-mono tabular-nums">
                    <span
                      className={
                        selectedVote.vetoTriggered
                          ? 'text-[#FF8AA3] font-semibold'
                          : selectedVote.stance === 'FAVOREVOLE'
                            ? 'text-[#4ADE80] font-semibold'
                            : 'text-[#FCD34D] font-semibold'
                      }
                    >
                      {selectedVote.vetoTriggered ? 'Veto' : selectedVote.stance}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {isEn ? 'Conf.' : 'Conf.'} {selectedVote.confidencePct}%
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {isEn ? 'Acc.' : 'Acc.'} {selectedVote.historicalAccuracyPct}%
                    </span>
                  </div>
                  <p className="text-xs text-[#E8E6DF] leading-relaxed">
                    {selectedVote.rationale}
                  </p>
                  <p className="text-xs text-[#FCD34D]/90 leading-relaxed">
                    {selectedVote.risksSeen}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Flat 12-Agent Roster Grid */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-x divide-y divide-white/[0.06]">
              {activeDecision.agents.map((vote) => {
                const isSelected = selectedVote?.agentId === vote.agentId;
                return (
                  <button
                    key={vote.agentId}
                    type="button"
                    onClick={() => setSelectedAgentId(vote.agentId)}
                    className={`p-3.5 text-left transition-colors ${
                      isSelected ? 'bg-[#59F6DB]/10' : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#F1F6FF] truncate">
                      {vote.agentName}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span
                        className={
                          !vote.enabled
                            ? 'text-[#8EA2BF]'
                            : vote.vetoTriggered
                              ? 'text-[#FF8AA3]'
                              : vote.stance === 'FAVOREVOLE'
                                ? 'text-[#4ADE80]'
                                : 'text-[#FCD34D]'
                        }
                      >
                        {vote.enabled ? (vote.vetoTriggered ? 'Veto' : vote.stance) : 'Pausa'}
                      </span>
                      <span className="text-[#8EA2BF]">{vote.confidencePct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gold Structural Comparison Table */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="p-5 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h3 className="text-base font-display font-semibold text-[#F1F6FF]">
                  {isEn
                    ? 'Gold Benchmark: Before vs Aligned Architecture'
                    : 'Confronto Oro (XAUUSD): Prima vs Architettura Allineata'}
                </h3>
                <p className="mt-0.5 text-xs text-[#8EA2BF]">
                  {isEn
                    ? 'Simulated backtest summary comparing legacy Gold settings with volatility-aligned rules.'
                    : 'Confronto strutturale su volatilità, stop loss e gestione del rischio.'}
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#A3B4CD] shrink-0">
                <span className="text-[#FF8AA3]">
                  Prima: WR {comparativeBacktest.beforeOldGold.winRatePct}% · PF{' '}
                  {comparativeBacktest.beforeOldGold.profitFactor}
                </span>
                <span aria-hidden="true"> / </span>
                <span className="text-[#4ADE80]">
                  Dopo: WR {comparativeBacktest.afterAlignedSquad.winRatePct}% · PF{' '}
                  {comparativeBacktest.afterAlignedSquad.profitFactor}
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#080E1B] border-b border-white/[0.08] text-[#8EA2BF]">
                    <th className="py-2.5 px-4 font-medium">Parametro</th>
                    <th className="py-2.5 px-3 font-medium">Multi-Mercato</th>
                    <th className="py-2.5 px-3 font-medium">Vecchio Oro</th>
                    <th className="py-2.5 px-3 font-medium">Causa Perdite</th>
                    <th className="py-2.5 px-4 font-medium">Soluzione Attuale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {GOLD_DIAGNOSIS_COMPARISON.map((row) => (
                    <tr key={row.dimension} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 px-4 font-medium text-[#59F6DB] whitespace-nowrap">
                        {row.dimension}
                      </td>
                      <td className="py-2.5 px-3 text-[#A3B4CD]">{row.multiMarketBot}</td>
                      <td className="py-2.5 px-3 text-[#FF8AA3]/90">{row.oldGoldBot}</td>
                      <td className="py-2.5 px-3 text-[#FCD34D]/90">{row.causeOfLoss}</td>
                      <td className="py-2.5 px-4 text-[#6EE7B7]">{row.alignedFix}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: JOURNAL & PIPELINE */}
      {activeBotTab === 'journal' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-display font-semibold text-[#F1F6FF]">
                {isEn ? 'Weekly Squad Report' : 'Report Settimanale Squadra'}
              </h3>
              <span className="text-xs font-mono text-[#8EA2BF]">
                {squad.weeklyReport.periodLabel}
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
              <div className="px-5 py-4">
                <div className="text-[11px] text-[#8EA2BF]">Trade</div>
                <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-[#F1F6FF]">
                  {squad.weeklyReport.totalTrades}
                </div>
              </div>
              <div className="px-5 py-4">
                <div className="text-[11px] text-[#8EA2BF]">Win / PF</div>
                <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-[#4ADE80]">
                  {squad.weeklyReport.winRatePct}% · {squad.weeklyReport.profitFactor}
                </div>
              </div>
              <div className="px-5 py-4">
                <div className="text-[11px] text-[#8EA2BF]">Max Drawdown</div>
                <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-[#FF8AA3]">
                  -{squad.weeklyReport.maxDrawdownPct}%
                </div>
              </div>
              <div className="px-5 py-4">
                <div className="text-[11px] text-[#8EA2BF]">P&L Netto</div>
                <div
                  className={`mt-1 text-lg font-mono font-semibold tabular-nums ${
                    squad.weeklyReport.netPnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                  }`}
                >
                  {squad.weeklyReport.netPnlEur >= 0 ? '+' : ''}
                  {squad.weeklyReport.netPnlEur.toFixed(2)} €
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08]">
              <h3 className="text-base font-display font-semibold text-[#F1F6FF]">
                {isEn
                  ? 'Parameter Tuning Pipeline'
                  : 'Pipeline Ottimizzazione Parametri'}
              </h3>
              <p className="mt-0.5 text-xs text-[#8EA2BF]">
                {isEn
                  ? 'Every change passes backtest and shadow review before manual approval.'
                  : 'Nessuna auto-modifica silenziosa: ogni proposta richiede tua approvazione.'}
              </p>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {squad.proposals.map((prop) => (
                <div key={prop.id} className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[#F1F6FF]">
                      {prop.title}
                      <span className="ml-2 text-xs font-mono font-normal text-[#59F6DB]">
                        {prop.targetParam}: {prop.currentValue} → {prop.proposedValue}
                      </span>
                    </div>
                    <p className="text-xs text-[#8EA2BF]">{prop.evidenceSummary}</p>
                    <div className="text-[11px] font-mono tabular-nums text-[#A3B4CD]">
                      WR {prop.backtestWinRateBefore}% → {prop.backtestWinRateAfter}% · WF{' '}
                      {prop.walkForwardScoreBefore} → {prop.walkForwardScoreAfter} · DD -
                      {prop.drawdownBeforePct}% → -{prop.drawdownAfterPct}%
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-medium ${
                        prop.status === 'OWNER_APPROVED'
                          ? 'text-[#4ADE80]'
                          : prop.status === 'REJECTED'
                            ? 'text-[#FF8AA3]'
                            : 'text-[#59F6DB]'
                      }`}
                    >
                      {prop.status}
                    </span>
                    {prop.status === 'PROPOSED' && (
                      <button
                        type="button"
                        onClick={() => squad.advanceProposal(prop.id, 'BACKTESTED')}
                        className="min-h-[34px] px-3 py-1 rounded-lg border border-[#59F6DB]/40 text-xs font-medium text-[#59F6DB]"
                      >
                        {isEn ? 'Run Backtest' : 'Esegui Backtest'}
                      </button>
                    )}
                    {prop.status === 'BACKTESTED' && (
                      <button
                        type="button"
                        onClick={() => squad.advanceProposal(prop.id, 'SHADOW_DEMO')}
                        className="min-h-[34px] px-3 py-1 rounded-lg border border-[#59F6DB]/40 text-xs font-medium text-[#59F6DB]"
                      >
                        {isEn ? 'Shadow Demo' : 'Test Shadow'}
                      </button>
                    )}
                    {(prop.status === 'SHADOW_DEMO' || prop.status === 'BACKTESTED') && (
                      <button
                        type="button"
                        onClick={() => squad.advanceProposal(prop.id, 'OWNER_APPROVED')}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-xs font-semibold text-[#6EE7B7]"
                      >
                        {isEn ? 'Approve' : 'Approva'}
                      </button>
                    )}
                    {prop.status !== 'OWNER_APPROVED' && prop.status !== 'REJECTED' && (
                      <button
                        type="button"
                        onClick={() => squad.advanceProposal(prop.id, 'REJECTED')}
                        className="min-h-[34px] px-3 py-1 rounded-lg border border-white/[0.1] text-xs text-[#8EA2BF] hover:text-[#FF8AA3]"
                      >
                        {isEn ? 'Discard' : 'Scarta'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <h3 className="text-base font-display font-semibold text-[#F1F6FF]">
                {isEn ? 'Decision Log' : 'Registro Decisioni'} ({squad.debateJournal.length})
              </h3>
              <button
                type="button"
                onClick={handleApproveAndRecordDebate}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#11141B] border border-white/[0.12] hover:border-[#59F6DB]/50 text-xs font-medium text-[#59F6DB]"
              >
                {isEn ? 'Record Current State' : 'Registra Stato Attuale'}
              </button>
            </div>
            {squad.debateJournal.length === 0 ? (
              <div className="p-6 text-xs text-[#8EA2BF]">
                {isEn
                  ? 'No logged decisions yet. Save a snapshot from the 3D Desk or click Record Current State.'
                  : 'Nessuna decisione archiviata. Premi Registra Stato Attuale per salvare l’analisi corrente.'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-96 overflow-y-auto">
                {squad.debateJournal.map((entry) => (
                  <div key={entry.id} className="px-5 py-3.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
                      <span className="font-semibold text-[#59F6DB]">
                        {entry.symbol} · {entry.action} ({entry.agreeingCount}/12)
                      </span>
                      <span className="text-[#8EA2BF]">
                        {entry.timestampIso.replace('T', ' ').slice(0, 19)} UTC
                      </span>
                    </div>
                    <p className="text-[#E8E6DF]">{entry.summaryRationale}</p>
                    {entry.blockReason && (
                      <p className="text-[#FF8AA3]">{entry.blockReason}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: MT5 / AXI BRIDGE (Owner only) */}
      {!isProfileBot && activeBotTab === 'mt5bridge' && (
        <Mt5BridgeCard lang={lang} mt5={mt5} />
      )}

      {/* TAB 7: TELEGRAM HUB (Owner only) */}
      {!isProfileBot && activeBotTab === 'telegram' && (
        <OwnerAutoBotPanel
          lang={lang}
          assets={assets}
          botState={botState}
          liveMetrics={botMetrics}
          botError={botError}
          mt5={mt5}
          onToggleActive={onToggleBot}
          onScanNow={onScanBotNow}
          onUpdateConfig={onUpdateBotConfig}
          onResetCapital={onResetBotCapital}
          onCloseTrade={onCloseBotTrade}
          onCloseAllTrades={onCloseAllBotTrades}
          telegramOnly
        />
      )}

      {/* TAB 8: CONTENT STUDIO (Owner only) */}
      {!isProfileBot && activeBotTab === 'content_studio' && (
        <Suspense
          fallback={
            <div className="h-[360px] rounded-xl bg-[#0E1728] border border-white/[0.08] flex flex-col items-center justify-center gap-2 text-xs text-[#8EA2BF]">
              <div className="h-5 w-5 rounded-full border-2 border-[#59F6DB]/30 border-t-[#59F6DB] animate-spin" />
              <span>{isEn ? 'Loading Studio...' : 'Caricamento Studio...'}</span>
            </div>
          }
        >
          <ContentStudioPanel
            authUser={authUser}
            assets={assets}
            squadDecision={activeDecision}
            mt5Status={mt5.status}
          />
        </Suspense>
      )}

      {/* TAB 9: SOCIAL MONITOR AI & ACTION PLAN (Owner only) */}
      {!isProfileBot && activeBotTab === 'social_monitor' && (
        <Suspense
          fallback={
            <div className="h-[360px] rounded-xl bg-[#0E1728] border border-white/[0.08] flex flex-col items-center justify-center gap-2 text-xs text-[#8EA2BF]">
              <div className="h-5 w-5 rounded-full border-2 border-[#59F6DB]/30 border-t-[#59F6DB] animate-spin" />
              <span>{isEn ? 'Loading Social AI...' : 'Caricamento Radar Social AI...'}</span>
            </div>
          }
        >
          <SocialMonitorBotPanel
            authUser={authUser}
            lang={lang}
            onOpenContentStudio={() => setActiveBotTab('content_studio')}
          />
        </Suspense>
      )}

      {/* Live Unlock Explicit Risk Confirmation Modal (Owner only) */}
      {isOwner && liveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-labelledby="live-gate-title"
        >
          <form
            onSubmit={handleConfirmLiveMode}
            className="w-full max-w-md rounded-xl bg-[#0E1728] border border-[#F59E0B]/45 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#FCD34D]">
                <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h3 id="live-gate-title" className="text-base font-display font-semibold text-[#F1F6FF]">
                  {isEn ? 'Enable Live Mode (Real Risk)' : 'Sblocco Modalità Live (Rischio Reale)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLiveModalOpen(false)}
                className="text-[#8EA2BF] hover:text-[#F1F6FF]"
                aria-label={isEn ? 'Close dialog' : 'Chiudi'}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-[#8EA2BF] leading-relaxed">
              {isEn
                ? 'Set hard risk limits before unlocking live execution.'
                : 'Imposta limiti rigorosi di rischio prima di abilitare ordini reali.'}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#8EA2BF] mb-1">
                  {isEn ? 'Max Risk / Trade (%)' : 'Max Rischio / Trade (%)'}
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={2}
                  step={0.1}
                  value={riskTradeDraft}
                  onChange={(e) => setRiskTradeDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs font-mono tabular-nums text-[#F1F6FF]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8EA2BF] mb-1">
                  {isEn ? 'Max Daily Loss (%)' : 'Max Perdita Giorno (%)'}
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={dailyLossDraft}
                  onChange={(e) => setDailyLossDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#060B15] border border-white/[0.12] text-xs font-mono tabular-nums text-[#F1F6FF]"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#F1F6FF] cursor-pointer">
              <input
                type="checkbox"
                checked={liveConfirmCheck}
                onChange={(e) => setLiveConfirmCheck(e.target.checked)}
                className="mt-0.5 rounded border-white/25 bg-[#060B15]"
              />
              <span>
                {isEn
                  ? `I confirm enabling Live mode with max ${riskTradeDraft}%/trade and ${dailyLossDraft}% daily loss.`
                  : `Confermo l’attivazione Live con limiti ${riskTradeDraft}% per trade e ${dailyLossDraft}% giornaliero.`}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLiveModalOpen(false)}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#11141B] border border-white/[0.12] text-xs text-[#A3B4CD]"
              >
                {isEn ? 'Stay in Demo' : 'Resta in Demo'}
              </button>
              <button
                type="submit"
                disabled={!liveConfirmCheck}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#F59E0B] text-[#06070A] text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <Power className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Confirm & Unlock' : 'Conferma & Sblocca'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
