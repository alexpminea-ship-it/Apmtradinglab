import React, { useMemo, useState } from 'react';
import {
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  BotTradingStyle,
  MarketAsset,
  OwnerBotConfig,
  OwnerBotState,
  OwnerBotTrade,
} from '../types/trading';
import { AXI_SUPPORTED_SYMBOLS } from '../data/marketData';
import {
  TRADING_MODE_ORDER,
  TRADING_MODE_PROFILES,
  evaluateAssetForTradingMode,
  getStyleTrailSummary,
  type BotLiveMetrics,
} from '../utils/ownerBotEngine';

type ApplyTarget = 'both' | 'autobot' | 'goldbot';
type ScannerFilter = 'all' | 'eligible' | 'waiting';

interface TradingModesDeskProps {
  lang: AppLanguage;
  assets: MarketAsset[];
  botState: OwnerBotState;
  botMetrics: BotLiveMetrics;
  goldState: OwnerBotState;
  goldMetrics: BotLiveMetrics;
  killSwitchActive: boolean;
  onToggleBot: () => void;
  onScanBotNow: () => void;
  onUpdateBotConfig: (patch: Partial<OwnerBotConfig>) => void;
  onCloseBotTrade: (tradeId: string) => void;
  onToggleGold: () => void;
  onScanGoldNow: () => void;
  onUpdateGoldConfig: (patch: Partial<OwnerBotConfig>) => void;
  onCloseGoldTrade: (tradeId: string) => void;
  onOpenTab: (tab: 'autobot' | 'goldbot') => void;
  onNotice: (message: string) => void;
}

const SCALP_INTENSITY_OPTIONS: Array<{
  id: 'BALANCED' | 'AGGRESSIVE' | 'ULTRA';
  labelIt: string;
  labelEn: string;
  cadence: string;
  cooldown: string;
  trail: string;
}> = [
  {
    id: 'BALANCED',
    labelIt: 'Bilanciato',
    labelEn: 'Balanced',
    cadence: '1.2s',
    cooldown: '45s',
    trail: '+40 / 56 / 72%',
  },
  {
    id: 'AGGRESSIVE',
    labelIt: 'Aggressivo',
    labelEn: 'Aggressive',
    cadence: '1.0s',
    cooldown: '35s',
    trail: '+36 / 52 / 68%',
  },
  {
    id: 'ULTRA',
    labelIt: 'Ultra',
    labelEn: 'Ultra',
    cadence: '0.9s',
    cooldown: '20s',
    trail: '+32 / 48 / 64%',
  },
];

export const TradingModesDesk: React.FC<TradingModesDeskProps> = ({
  lang,
  assets,
  botState,
  botMetrics,
  goldState,
  goldMetrics,
  killSwitchActive,
  onToggleBot,
  onScanBotNow,
  onUpdateBotConfig,
  onCloseBotTrade,
  onToggleGold,
  onScanGoldNow,
  onUpdateGoldConfig,
  onCloseGoldTrade,
  onOpenTab,
  onNotice,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const [selectedMode, setSelectedMode] = useState<BotTradingStyle>(
    botState.config.tradingStyle ?? 'SCALP'
  );
  const [applyTarget, setApplyTarget] = useState<ApplyTarget>('both');
  const [scannerFilter, setScannerFilter] = useState<ScannerFilter>('all');
  const [scannerQuery, setScannerQuery] = useState('');

  const profile = TRADING_MODE_PROFILES[selectedMode];
  const currentIntensity = botState.config.scalpAggressiveness ?? 'AGGRESSIVE';
  const specialistSymbol = (goldState.config.targetSymbol || 'XAUUSD').toUpperCase();

  const applyModeConfig = (
    style: BotTradingStyle,
    intensity?: 'BALANCED' | 'AGGRESSIVE' | 'ULTRA',
    targetOverride?: ApplyTarget
  ) => {
    const target = targetOverride ?? applyTarget;
    const patch: Partial<OwnerBotConfig> = {
      tradingStyle: style,
      ...(intensity ? { scalpAggressiveness: intensity } : {}),
    };
    if (target === 'autobot' || target === 'both') {
      onUpdateBotConfig(patch);
    }
    if (target === 'goldbot' || target === 'both') {
      onUpdateGoldConfig(patch);
    }
    const modeLabel = isEn
      ? TRADING_MODE_PROFILES[style].labelEn
      : TRADING_MODE_PROFILES[style].labelIt;
    const targetLabel =
      target === 'both'
        ? isEn
          ? 'both bots'
          : 'entrambi i bot'
        : target === 'autobot'
          ? isEn
            ? 'Multi-Market Bot'
            : 'Bot Multi-Mercato'
          : `${isEn ? 'Specialist' : 'Specialista'} ${specialistSymbol}`;
    onNotice(
      isEn
        ? `Mode "${modeLabel}" applied to ${targetLabel}.`
        : `Modalità "${modeLabel}" applicata a ${targetLabel}.`
    );
  };

  const scannedAssets = useMemo(() => {
    const q = scannerQuery.trim().toUpperCase();
    const evalConfig: Pick<
      OwnerBotConfig,
      'tradingStyle' | 'scalpAggressiveness' | 'customRulesEnabled' | 'minConfluence' | 'minRR'
    > = {
      tradingStyle: selectedMode,
      scalpAggressiveness: currentIntensity,
      customRulesEnabled: false,
      minConfluence: botState.config.minConfluence,
      minRR: botState.config.minRR,
    };

    return assets
      .filter((a) => AXI_SUPPORTED_SYMBOLS.has(a.symbol))
      .map((asset) => ({
        asset,
        evaluation: evaluateAssetForTradingMode(asset, evalConfig, lang),
      }))
      .filter((row) => {
        if (scannerFilter === 'eligible' && !row.evaluation.eligible) return false;
        if (scannerFilter === 'waiting' && row.evaluation.eligible) return false;
        if (
          q &&
          !row.asset.symbol.toUpperCase().includes(q) &&
          !row.asset.name.toUpperCase().includes(q) &&
          !row.asset.category.toUpperCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.evaluation.eligible !== b.evaluation.eligible) {
          return a.evaluation.eligible ? -1 : 1;
        }
        return b.evaluation.score - a.evaluation.score;
      });
  }, [
    assets,
    selectedMode,
    currentIntensity,
    botState.config.minConfluence,
    botState.config.minRR,
    lang,
    scannerFilter,
    scannerQuery,
  ]);

  const totalEligible = useMemo(() => {
    const evalConfig: Pick<
      OwnerBotConfig,
      'tradingStyle' | 'scalpAggressiveness' | 'customRulesEnabled' | 'minConfluence' | 'minRR'
    > = {
      tradingStyle: selectedMode,
      scalpAggressiveness: currentIntensity,
      customRulesEnabled: false,
      minConfluence: botState.config.minConfluence,
      minRR: botState.config.minRR,
    };
    return assets.filter(
      (a) =>
        AXI_SUPPORTED_SYMBOLS.has(a.symbol) &&
        evaluateAssetForTradingMode(a, evalConfig, lang).eligible
    ).length;
  }, [
    assets,
    selectedMode,
    currentIntensity,
    botState.config.minConfluence,
    botState.config.minRR,
    lang,
  ]);

  const openTrades = useMemo(() => {
    const primaryOpen: Array<{ trade: OwnerBotTrade; source: 'autobot' | 'goldbot'; label: string }> =
      botState.trades
        .filter((t) => t.status === 'OPEN')
        .map((trade) => ({
          trade,
          source: 'autobot',
          label: isEn ? 'Multi-Market' : 'Multi-Mercato',
        }));
    const goldOpen: Array<{ trade: OwnerBotTrade; source: 'autobot' | 'goldbot'; label: string }> =
      goldState.trades
        .filter((t) => t.status === 'OPEN')
        .map((trade) => ({
          trade,
          source: 'goldbot',
          label: specialistSymbol,
        }));
    return [...primaryOpen, ...goldOpen];
  }, [botState.trades, goldState.trades, isEn, specialistSymbol]);

  const fleetRows = [
    {
      id: 'autobot' as const,
      name: isEn ? 'Multi-Market Bot' : 'Bot Multi-Mercato',
      scopeText:
        botState.config.selectedSymbols && botState.config.selectedSymbols.length > 0
          ? `${botState.config.selectedSymbols.length} asset`
          : botState.config.targetSymbol
            ? botState.config.targetSymbol.toUpperCase()
            : botState.config.marketFilter,
      active: botState.active,
      style: botState.config.tradingStyle ?? 'SCALP',
      metrics: botMetrics,
      onToggle: onToggleBot,
      onScan: onScanBotNow,
      onChangeStyle: (style: BotTradingStyle) => onUpdateBotConfig({ tradingStyle: style }),
    },
    {
      id: 'goldbot' as const,
      name: `${isEn ? 'Specialist Bot' : 'Bot Specialista'} ${specialistSymbol}`,
      scopeText: isEn ? '4-Agent Consensus' : 'Consenso 4 Agenti',
      active: goldState.active,
      style: goldState.config.tradingStyle ?? 'SCALP',
      metrics: goldMetrics,
      onToggle: onToggleGold,
      onScan: onScanGoldNow,
      onChangeStyle: (style: BotTradingStyle) => onUpdateGoldConfig({ tradingStyle: style }),
    },
  ];

  const multiMatches = (botState.config.tradingStyle ?? 'SCALP') === selectedMode;
  const goldMatches = (goldState.config.tradingStyle ?? 'SCALP') === selectedMode;

  return (
    <div className="space-y-6">
      {/* 1. Dual-Bot Live Control Strip (single-level surface, hairline divider) */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
        {fleetRows.map((bot) => {
          const modeLabel = isEn
            ? TRADING_MODE_PROFILES[bot.style].labelEn
            : TRADING_MODE_PROFILES[bot.style].labelIt;
          const pfText =
            bot.metrics.closedTradesCount === 0
              ? '—'
              : bot.metrics.profitFactor >= 99
                ? '∞'
                : bot.metrics.profitFactor.toFixed(2);
          return (
            <div key={bot.id} className="p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-[#8EA2BF]">
                    <span
                      className={
                        bot.active ? 'font-semibold text-[#4ADE80]' : 'font-medium text-[#8EA2BF]'
                      }
                    >
                      {bot.active
                        ? isEn
                          ? 'Active'
                          : 'Attivo'
                        : isEn
                          ? 'Paused'
                          : 'In pausa'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{bot.scopeText}</span>
                    <span aria-hidden="true">·</span>
                    <span>{modeLabel}</span>
                  </div>
                  <h3 className="mt-1 text-base font-display font-semibold text-[#F1F6FF] truncate">
                    {bot.name}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={bot.onToggle}
                    disabled={killSwitchActive && !bot.active}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                      bot.active
                        ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7] hover:bg-[#10B981]/25'
                        : 'bg-[#59F6DB] border-[#59F6DB] text-[#06070A] hover:bg-[#E2C258]'
                    }`}
                  >
                    {bot.active ? (
                      <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <PlayCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {bot.active
                        ? isEn
                          ? 'Pause'
                          : 'Pausa'
                        : isEn
                          ? 'Start'
                          : 'Avvia'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={bot.onScan}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#11141B] border border-white/[0.1] hover:border-white/25 text-xs font-medium text-[#E5E3DC] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Scan' : 'Scansiona'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenTab(bot.id)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-transparent border border-white/[0.1] hover:border-[#59F6DB]/50 text-xs font-medium text-[#59F6DB] transition-colors whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Configure' : 'Configura'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-white/[0.06]">
                <div>
                  <div className="text-[11px] text-[#8EA2BF]">Equity</div>
                  <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-[#59F6DB]">
                    {bot.metrics.currentEquityEur.toFixed(2)} €
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#8EA2BF]">
                    {isEn ? 'Win Rate / PF' : 'Win / PF'}
                  </div>
                  <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-[#F1F6FF]">
                    {bot.metrics.winRatePct.toFixed(0)}% · {pfText}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#8EA2BF]">
                    {isEn ? 'Expectancy' : 'Aspettativa'}
                  </div>
                  <div
                    className={`mt-0.5 text-sm font-mono font-semibold tabular-nums ${
                      bot.metrics.expectancyEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                    }`}
                  >
                    {bot.metrics.expectancyEur >= 0 ? '+' : ''}
                    {bot.metrics.expectancyEur.toFixed(2)} €
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#8EA2BF]">
                    {isEn ? 'Active Mode' : 'Modalità'}
                  </div>
                  <select
                    aria-label={isEn ? `Trading mode for ${bot.name}` : `Modalità per ${bot.name}`}
                    value={bot.style}
                    onChange={(e) => bot.onChangeStyle(e.target.value as BotTradingStyle)}
                    className="mt-0.5 w-full bg-[#11141B] border border-white/[0.12] rounded-md px-2 py-1 text-xs font-medium text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  >
                    {TRADING_MODE_ORDER.map((id) => (
                      <option key={id} value={id}>
                        {isEn
                          ? TRADING_MODE_PROFILES[id].labelEn
                          : TRADING_MODE_PROFILES[id].labelIt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Trading Modes Studio (Logic Blueprint + Apply Controls + Mode Switcher) */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h3 className="text-base sm:text-lg font-display font-semibold text-[#F1F6FF] flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Trading Modes & Execution Logic'
                  : 'Modalità di Trading & Logiche di Esecuzione'}
              </span>
            </h3>
            <p className="mt-1 text-xs text-[#8EA2BF] max-w-2xl">
              {isEn
                ? 'Inspect every mode’s exact entry filters, risk multipliers, stop geometry, and live market eligibility before applying it to one or both bots.'
                : 'Seleziona una modalità per esaminarne filtri di ingresso, gestione del rischio e asset idonei in tempo reale prima di applicarla ai bot.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center p-1 rounded-lg bg-[#060B15] border border-white/[0.08]"
              role="group"
              aria-label={isEn ? 'Target bot' : 'Bot destinazione'}
            >
              {(
                [
                  { id: 'both', label: isEn ? 'Both' : 'Entrambi' },
                  { id: 'autobot', label: isEn ? 'Multi' : 'Multi-Mercato' },
                  { id: 'goldbot', label: specialistSymbol },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setApplyTarget(opt.id)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    applyTarget === opt.id
                      ? 'bg-[#1A1E28] text-[#F1F6FF]'
                      : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => applyModeConfig(selectedMode)}
              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#59F6DB] hover:bg-[#E2C258] text-[#06070A] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {isEn ? 'Apply Mode' : 'Applica Modalità'}
            </button>
          </div>
        </div>

        {/* Interactive 5-Mode Wrapping Bar */}
        <div
          className="flex flex-wrap items-center gap-1.5 px-4 sm:px-6 py-3 border-b border-white/[0.06]"
          role="tablist"
          aria-label={isEn ? 'Select trading mode' : 'Seleziona modalità di trading'}
        >
          {TRADING_MODE_ORDER.map((id) => {
            const p = TRADING_MODE_PROFILES[id];
            const isSelected = selectedMode === id;
            const isActiveOnBot =
              (botState.config.tradingStyle ?? 'SCALP') === id ||
              (goldState.config.tradingStyle ?? 'SCALP') === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedMode(id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                  isSelected
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB]'
                    : 'bg-[#060B15] border-white/[0.07] text-[#C5CBD6] hover:text-[#F1F6FF] hover:border-white/[0.2]'
                }`}
              >
                <span>{isEn ? p.labelEn : p.labelIt}</span>
                {isActiveOnBot && (
                  <span className="ml-1.5 text-[11px] font-normal text-[#4ADE80]">
                    {isEn ? '· In use' : '· In uso'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Mode Logic Blueprint (flat 2-column hairline grid) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          <div className="lg:col-span-7 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h4 className="text-lg font-display font-semibold text-[#F1F6FF]">
                  {isEn ? profile.labelEn : profile.labelIt}
                </h4>
                <div className="mt-0.5 text-xs text-[#8EA2BF]">
                  Timeframe {profile.idealTimeframe}
                  <span aria-hidden="true"> · </span>
                  {isEn ? 'Scan' : 'Cadenza'} {profile.scanLabel}
                  <span aria-hidden="true"> · </span>
                  {totalEligible} {isEn ? 'assets eligible now' : 'asset idonei ora'}
                </div>
              </div>
              <div className="text-xs text-[#8EA2BF]">
                {multiMatches && goldMatches
                  ? isEn
                    ? 'Active on both bots'
                    : 'Attiva su entrambi i bot'
                  : multiMatches
                    ? isEn
                      ? 'Active on Multi-Market'
                      : 'Attiva su Multi-Mercato'
                    : goldMatches
                      ? `${isEn ? 'Active on' : 'Attiva su'} ${specialistSymbol}`
                      : isEn
                        ? 'Preview only'
                        : 'Solo anteprima'}
              </div>
            </div>

            <p className="text-sm text-[#D6D3CB] leading-relaxed">
              {isEn ? profile.summaryEn : isEs ? profile.summaryEs : profile.summaryIt}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/[0.06] text-xs">
              <div>
                <div className="text-[#8EA2BF] font-medium">
                  {isEn ? 'Entry Trigger Logic' : isEs ? 'Lógica de Entrada' : 'Logica di Ingresso'}
                </div>
                <p className="mt-1 text-[#E8E6DF] leading-relaxed">
                  {isEn ? profile.entryRuleEn : isEs ? profile.entryRuleEs : profile.entryRuleIt}
                </p>
              </div>
              <div>
                <div className="text-[#8EA2BF] font-medium">
                  {isEn ? 'Exit & Protection Logic' : isEs ? 'Salida y Protección' : 'Uscita & Protezione'}
                </div>
                <p className="mt-1 text-[#E8E6DF] leading-relaxed">
                  {isEn ? profile.exitRuleEn : isEs ? profile.exitRuleEs : profile.exitRuleIt}
                </p>
              </div>
            </div>

            {selectedMode === 'SCALP_AGGRESSIVE' && (
              <div className="pt-4 border-t border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#59F6DB]">
                    {isEn ? 'Scalp Aggressiveness Profile' : isEs ? 'Intensidad Scalp Agresivo' : 'Intensità Scalp Aggressivo'}
                  </span>
                  <span className="font-mono text-[#8EA2BF]">
                    {getStyleTrailSummary('SCALP_AGGRESSIVE', currentIntensity, lang)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SCALP_INTENSITY_OPTIONS.map((opt) => {
                    const active = currentIntensity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyModeConfig('SCALP_AGGRESSIVE', opt.id)}
                        className={`text-left px-3 py-2.5 rounded-lg border transition-colors ${
                          active
                            ? 'bg-[#59F6DB]/12 border-[#59F6DB] text-[#F1F6FF]'
                            : 'bg-[#080E1B] border-white/[0.08] text-[#8EA2BF] hover:text-[#F1F6FF] hover:border-white/20'
                        }`}
                      >
                        <div className="text-xs font-semibold">
                          {isEn ? opt.labelEn : opt.labelIt}
                        </div>
                        <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#8EA2BF]">
                          {opt.cadence} · CD {opt.cooldown}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Numeric Parameters Column */}
          <div className="lg:col-span-5 p-5 sm:p-6">
            <div className="text-xs font-medium text-[#8EA2BF] mb-3">
              {isEn ? 'Active Mode Parameters' : 'Parametri Tecnici Modalità'}
            </div>
            <dl className="divide-y divide-white/[0.06] text-xs">
              {[
                {
                  k: isEn ? 'Min Trend Strength' : 'Forza Trend Min.',
                  v: `${profile.minTrendStrength} / 100`,
                },
                {
                  k: isEn ? 'Min Confluence' : 'Confluenza Min.',
                  v: `${profile.minConfluence} / 5`,
                },
                {
                  k: isEn ? 'Min Relative Volume' : 'Volume Relativo Min.',
                  v: `${profile.minVolumeRatio.toFixed(2)}×`,
                },
                {
                  k: isEn ? 'Stop Loss Geometry' : 'Stop Loss',
                  v: profile.stopMultiplierLabel,
                },
                {
                  k: isEn ? 'Target Risk / Reward' : 'Target R:R',
                  v: profile.rrTargetLabel,
                },
                {
                  k: isEn ? 'Post-SL Cooldown' : 'Cooldown Post-SL',
                  v: profile.cooldownLabel,
                },
                {
                  k: isEn ? 'Trailing Schedule' : isEs ? 'Gestión de Trailing' : 'Gestione Trailing',
                  v: getStyleTrailSummary(selectedMode, currentIntensity, lang),
                },
                {
                  k: isEn ? 'Extra Open Slots' : 'Slot Extra',
                  v: profile.slotBonus > 0 ? `+${profile.slotBonus}` : 'Standard',
                },
              ].map((row) => (
                <div
                  key={row.k}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <dt className="text-[#8EA2BF]">{row.k}</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[#F1F6FF] text-right">
                    {row.v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* 3. Live Asset Eligibility Scanner (evaluates every Axi market with the selected mode!) */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
        <div className="p-5 border-b border-white/[0.08] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="text-base font-display font-semibold text-[#F1F6FF]">
              {isEn ? 'Live Mode Eligibility Scanner' : 'Scanner Live Idoneità Asset'}
            </h3>
            <div className="mt-0.5 text-xs text-[#8EA2BF]">
              {isEn ? profile.labelEn : profile.labelIt}
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums text-[#4ADE80]">{totalEligible}</span>{' '}
              {isEn ? 'ready' : 'idonei'}
              <span aria-hidden="true"> · </span>
              {isEn ? 'Real-time quotes' : 'Valutazione su dati reali'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-lg bg-[#060B15] border border-white/[0.08]">
              {(
                [
                  { id: 'all', label: isEn ? 'All' : 'Tutti' },
                  { id: 'eligible', label: isEn ? 'Eligible' : 'Idonei' },
                  { id: 'waiting', label: isEn ? 'Filtered' : 'In attesa' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setScannerFilter(f.id)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    scannerFilter === f.id
                      ? 'bg-[#1A1E28] text-[#F1F6FF]'
                      : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search
                className="h-3.5 w-3.5 text-[#8EA2BF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={scannerQuery}
                onChange={(e) => setScannerQuery(e.target.value)}
                placeholder={isEn ? 'Filter asset...' : 'Cerca asset...'}
                aria-label={isEn ? 'Search asset in scanner' : 'Cerca asset nello scanner'}
                className="min-h-[36px] pl-8 pr-3 rounded-lg bg-[#060B15] border border-white/[0.1] text-xs text-[#F1F6FF] placeholder:text-[#6B6A65] focus:outline-none focus:border-[#59F6DB] w-44"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#080E1B] border-b border-white/[0.08] text-[#8EA2BF]">
                <th className="py-2.5 px-4 font-medium">Asset</th>
                <th className="py-2.5 px-3 font-medium text-right">
                  {isEn ? 'Price' : 'Prezzo'}
                </th>
                <th className="py-2.5 px-3 font-medium text-right">Trend / RSI</th>
                <th className="py-2.5 px-3 font-medium text-right">Volume</th>
                <th className="py-2.5 px-3 font-medium">
                  {isEn ? 'Direction' : 'Direzione'}
                </th>
                <th className="py-2.5 px-3 font-medium text-right">R:R</th>
                <th className="py-2.5 px-3 font-medium text-right">Score</th>
                <th className="py-2.5 px-4 font-medium">
                  {isEn ? 'Rule Outcome' : 'Esito Regole'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {scannedAssets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-[#8EA2BF]">
                    {isEn
                      ? 'No assets match the current filter. Try switching to "All" or another trading mode.'
                      : 'Nessun asset corrisponde al filtro attivo. Prova a selezionare "Tutti" o un’altra modalità.'}
                  </td>
                </tr>
              ) : (
                scannedAssets.slice(0, 14).map(({ asset, evaluation }) => (
                  <tr
                    key={asset.symbol}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-semibold text-[#F1F6FF]">{asset.symbol}</span>
                      <span className="ml-2 text-[#8EA2BF]">{asset.category}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#E8E6DF] whitespace-nowrap">
                      {asset.price.toFixed(asset.decimals)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#A3B4CD] whitespace-nowrap">
                      {asset.trendStrength} · {asset.rsi14.toFixed(0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#A3B4CD] whitespace-nowrap">
                      {asset.volumeRatio.toFixed(2)}×
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={
                          evaluation.direction === 'Rialzista'
                            ? 'text-[#4ADE80] font-medium'
                            : 'text-[#FF8AA3] font-medium'
                        }
                      >
                        {evaluation.direction === 'Rialzista' ? 'Long' : 'Short'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#E8E6DF] whitespace-nowrap">
                      1:{evaluation.plannedRR.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#59F6DB] whitespace-nowrap">
                      {evaluation.score}
                    </td>
                    <td className="py-2.5 px-4 max-w-[260px]">
                      <span
                        className={
                          evaluation.eligible
                            ? 'font-semibold text-[#4ADE80]'
                            : 'font-medium text-[#8EA2BF]'
                        }
                      >
                        {evaluation.eligible
                          ? isEn
                            ? 'Eligible'
                            : 'Idoneo'
                          : isEn
                            ? 'Waiting'
                            : 'In attesa'}
                      </span>
                      <span className="ml-2 text-[#8EA2BF]">
                        {isEn ? evaluation.reasonEn : evaluation.reasonIt}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Mode Comparison Matrix + Active Open Positions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.08]">
            <h3 className="text-sm font-display font-semibold text-[#F1F6FF]">
              {isEn ? 'Mode Comparison Matrix' : 'Confronto Rapido delle 5 Modalità'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080E1B] border-b border-white/[0.08] text-[#8EA2BF]">
                  <th className="py-2.5 px-4 font-medium">
                    {isEn ? 'Mode' : 'Modalità'}
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right">TF</th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    {isEn ? 'Scan' : 'Scan'}
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right">Conf.</th>
                  <th className="py-2.5 px-3 font-medium text-right">SL</th>
                  <th className="py-2.5 px-4 font-medium text-right">R:R</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {TRADING_MODE_ORDER.map((id) => {
                  const p = TRADING_MODE_PROFILES[id];
                  const active = selectedMode === id;
                  return (
                    <tr
                      key={id}
                      onClick={() => setSelectedMode(id)}
                      className={`cursor-pointer transition-colors ${
                        active ? 'bg-[#59F6DB]/[0.08]' : 'hover:bg-white/[0.02]'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-medium text-[#F1F6FF] whitespace-nowrap">
                        {isEn ? p.labelEn : p.labelIt}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#A3B4CD] whitespace-nowrap">
                        {p.idealTimeframe}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#A3B4CD] whitespace-nowrap">
                        {p.scanLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#A3B4CD] whitespace-nowrap">
                        {p.minConfluence}/5
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#A3B4CD] whitespace-nowrap">
                        {p.stopMultiplierLabel}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#59F6DB] whitespace-nowrap">
                        {p.rrTargetLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <h3 className="text-sm font-display font-semibold text-[#F1F6FF]">
              {isEn ? 'Open Positions' : 'Posizioni Aperte'}
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#8EA2BF]">
              {openTrades.length}
            </span>
          </div>

          {openTrades.length === 0 ? (
            <div className="p-6 text-xs text-[#8EA2BF] leading-relaxed">
              {isEn
                ? 'No open positions across your bots right now. Start a bot or run a scan cycle to evaluate live setups.'
                : 'Nessuna posizione aperta al momento. Avvia un bot o premi Scansiona per valutare i setup live.'}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {openTrades.map(({ trade, source, label }) => (
                <div
                  key={trade.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#F1F6FF]">{trade.symbol}</span>
                      <span
                        className={
                          trade.direction === 'Rialzista'
                            ? 'text-[#4ADE80] font-medium'
                            : 'text-[#FF8AA3] font-medium'
                        }
                      >
                        {trade.direction === 'Rialzista' ? 'Long' : 'Short'}
                      </span>
                      <span className="text-[#8EA2BF]">· {label}</span>
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums text-[11px] text-[#8EA2BF] truncate">
                      In {trade.entryPrice} · SL {trade.stopLoss} · TP {trade.takeProfit}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        trade.pnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                      }`}
                    >
                      {trade.pnlEur >= 0 ? '+' : ''}
                      {trade.pnlEur.toFixed(2)} €
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        source === 'autobot'
                          ? onCloseBotTrade(trade.id)
                          : onCloseGoldTrade(trade.id)
                      }
                      aria-label={`${isEn ? 'Close' : 'Chiudi'} ${trade.symbol}`}
                      className="h-7 w-7 rounded-md border border-white/[0.1] hover:border-[#EF4444]/60 text-[#8EA2BF] hover:text-[#FF8AA3] inline-flex items-center justify-center transition-colors"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
