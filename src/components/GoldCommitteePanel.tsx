import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Coins,
  Cpu,
  Download,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { getTranslations, tBias, tMarket } from '../i18n/translations';
import type {
  AppLanguage,
  BotTradingStyle,
  MarketAsset,
  MarketCategory,
  OwnerBotConfig,
  OwnerBotState,
  OwnerBotTrade,
  Timeframe,
} from '../types/trading';
import { buildCsvDocument } from '../utils/admin';
import { evaluateLiveSlTpStatus } from '../utils/calculations';
import {
  TRADING_MODE_ORDER,
  TRADING_MODE_PROFILES,
  getStyleScanIntervalMs,
  getStyleTrailSummary,
  isTradeBreakevenProtected,
  summarizeMarketRegimes,
  type BotLiveMetrics,
} from '../utils/ownerBotEngine';
import type { GoldCommitteeDecision } from '../utils/goldCommitteeBot';
import { BotPerformanceCalendar } from './BotPerformanceCalendar';
import { BotPerformanceTelemetry } from './BotPerformanceTelemetry';
import { Mt5BridgeCard } from './Mt5BridgeCard';
import { TelegramHubCard } from './TelegramHubCard';
import type { OwnerMt5Controller } from '../hooks/useOwnerAutoBot';

interface GoldCommitteePanelProps {
  lang: AppLanguage;
  assets: MarketAsset[];
  botState: OwnerBotState;
  liveMetrics: BotLiveMetrics;
  decision: GoldCommitteeDecision;
  botError: string;
  mt5: OwnerMt5Controller;
  onToggleActive: () => void;
  onScanNow: () => void;
  onUpdateConfig: (patch: Partial<OwnerBotConfig>) => void;
  onResetCapital: (capitalEur: number) => void;
  onCloseTrade: (tradeId: string) => void;
  onCloseAllTrades: () => void;
  isProfileBot?: boolean;
}

const CAPITAL_PRESETS = [10, 25, 50, 100];
const MARKET_OPTIONS: MarketCategory[] = [
  'Tutti',
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
];

const FLAGSHIP_BY_CATEGORY: Record<Exclude<MarketCategory, 'Tutti'>, string> = {
  Forex: 'EURUSD',
  Metalli: 'XAUUSD',
  'Materie Prime': 'USOIL',
  Crypto: 'BTCUSD',
  Azioni: 'NASDAQ',
};

const AGGRESSIVENESS_OPTIONS: Array<{
  id: 'BALANCED' | 'AGGRESSIVE' | 'ULTRA';
  labelIt: string;
  labelEn: string;
  labelEs: string;
}> = [
  { id: 'BALANCED', labelIt: 'Bilanciato', labelEn: 'Balanced', labelEs: 'Equilibrado' },
  { id: 'AGGRESSIVE', labelIt: 'Aggressivo', labelEn: 'Aggressive', labelEs: 'Agresivo' },
  { id: 'ULTRA', labelIt: 'Ultra', labelEn: 'Ultra', labelEs: 'Ultra' },
];

const TRADING_STYLE_OPTIONS = TRADING_MODE_ORDER.map((id) => {
  const p = TRADING_MODE_PROFILES[id];
  return {
    id: p.id,
    labelIt: p.labelIt,
    labelEn: p.labelEn,
    labelEs: p.labelEs,
  };
});

const TIMEFRAME_OPTIONS: Array<Timeframe | 'Tutti'> = [
  'Tutti',
  '5m',
  '15m',
  '30m',
  '1H',
  '4H',
  'Daily',
  '1W',
];

function triggerCsvDownload(filename: string, csvText: string): void {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatPrice(val: number, decimals: number): string {
  if (!Number.isFinite(val) || val <= 0) return '—';
  return val.toFixed(decimals);
}

export const GoldCommitteePanel: React.FC<GoldCommitteePanelProps> = ({
  lang,
  assets,
  botState,
  liveMetrics,
  decision,
  botError,
  mt5,
  onToggleActive,
  onScanNow,
  onUpdateConfig,
  onResetCapital,
  onCloseTrade,
  onCloseAllTrades,
  isProfileBot = false,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const t = getTranslations(lang);
  const bt = t.ownerBot;

  const [capitalDraft, setCapitalDraft] = useState(
    String(botState.config.initialCapitalEur)
  );
  const [rulesEditorOpen, setRulesEditorOpen] = useState(
    Boolean(botState.config.customRulesEnabled)
  );

  useEffect(() => {
    setCapitalDraft(String(botState.config.initialCapitalEur));
  }, [botState.config.initialCapitalEur]);

  useEffect(() => {
    if (!botState.config.customRulesEnabled) {
      setRulesEditorOpen(false);
    }
  }, [botState.config.customRulesEnabled]);

  const customRulesActive = Boolean(botState.config.customRulesEnabled);
  const activeStyle: BotTradingStyle = botState.config.tradingStyle ?? 'SCALP';
  const activeAggressiveness = botState.config.scalpAggressiveness ?? 'AGGRESSIVE';
  const effectiveMaxPositions = customRulesActive
    ? botState.config.maxOpenPositions
    : 1;
  const scanIntervalSec = (getStyleScanIntervalMs(botState.config) / 1000).toFixed(1);
  const trailSummary = getStyleTrailSummary(activeStyle, activeAggressiveness);

  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.symbol, a])),
    [assets]
  );

  const regimeCounts = useMemo(
    () => summarizeMarketRegimes(assets),
    [assets]
  );

  const openTrades = useMemo(
    () => botState.trades.filter((tr) => tr.status === 'OPEN'),
    [botState.trades]
  );

  const closedTrades = useMemo(() => {
    const getTradeTime = (tr: OwnerBotTrade) => {
      const ms = Date.parse(tr.closedAtIso || tr.openedAtIso);
      return Number.isFinite(ms) ? ms : 0;
    };
    return botState.trades
      .filter((tr) => tr.status !== 'OPEN')
      .sort((a, b) => getTradeTime(b) - getTradeTime(a));
  }, [botState.trades]);

  const goldDecimals = decision.asset?.decimals ?? 2;

  const [hoverEquityIdx, setHoverEquityIdx] = useState<number | null>(null);

  const equityChart = useMemo(() => {
    const pts = [...botState.equityCurve];
    if (openTrades.length > 0 && pts.length > 0) {
      pts.push({
        index: pts.length,
        equityEur: liveMetrics.currentEquityEur,
        label: 'Live',
        timestampIso: new Date().toISOString(),
      });
    }
    const vals = pts.map((p) => p.equityEur);
    const baseline = botState.config.initialCapitalEur;
    const minVal = Math.min(baseline * 0.9, ...vals);
    const maxVal = Math.max(baseline * 1.1, ...vals);
    const span = Math.max(0.5, maxVal - minVal);
    const w = 640;
    const h = 190;
    const padLeft = 14;
    const padRight = 64;
    const padY = 18;
    const plotW = w - padLeft - padRight;

    const coords = pts.map((p, idx) => {
      const x =
        pts.length <= 1
          ? padLeft
          : padLeft + (idx / (pts.length - 1)) * plotW;
      const y = h - padY - ((p.equityEur - minVal) / span) * (h - padY * 2);
      return { x, y, point: p };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(h - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(h - padY).toFixed(1)} Z`
        : '';
    const baseY = h - padY - ((baseline - minVal) / span) * (h - padY * 2);

    return { coords, linePath, areaPath, baseY, minVal, maxVal, w, h, padLeft, padRight, padY, plotW };
  }, [
    botState.equityCurve,
    botState.config.initialCapitalEur,
    openTrades.length,
    liveMetrics.currentEquityEur,
  ]);

  const handleExportBotCsv = () => {
    const csv = buildCsvDocument(
      [
        'ID',
        bt.colSymbol,
        bt.colDir,
        'Timeframe',
        'Entry',
        'Exit',
        'SL',
        'TP',
        'Lots',
        'Risk EUR',
        'Pips',
        'P&L EUR',
        bt.colStatus,
        bt.colRationale,
        'Opened',
        bt.colClosedAt,
      ],
      botState.trades.map((tr) => [
        tr.id,
        tr.symbol,
        tr.direction,
        tr.timeframe,
        tr.entryPrice,
        tr.exitPrice,
        tr.stopLoss,
        tr.takeProfit,
        tr.lots,
        tr.riskEur,
        tr.pips,
        tr.pnlEur,
        bt.statusLabels[tr.status],
        tr.rationale,
        tr.openedAtIso,
        tr.closedAtIso,
      ])
    );
    triggerCsvDownload(`apm-specialist-${activeTargetSymbol.toLowerCase()}-bot-trades.csv`, csv);
  };

  const applyResetCapital = (val: number) => {
    const clean = Math.max(1, Math.min(1_000_000, Number(val) || 10));
    setCapitalDraft(String(clean));
    onResetCapital(clean);
  };

  const activeTargetSymbol = (botState.config.targetSymbol || 'XAUUSD').toUpperCase();

  const handleSelectMarketCategory = (cat: MarketCategory) => {
    if (cat === 'Tutti') {
      onUpdateConfig({ marketFilter: 'Tutti' });
      return;
    }
    const currentAsset = assetMap.get(activeTargetSymbol);
    if (currentAsset && currentAsset.category === cat) {
      onUpdateConfig({ marketFilter: cat });
      return;
    }
    const flagshipSym = FLAGSHIP_BY_CATEGORY[cat];
    const nextAsset =
      (flagshipSym ? assetMap.get(flagshipSym) : undefined) ??
      assets.find((a) => a.category === cat);
    onUpdateConfig({
      marketFilter: cat,
      ...(nextAsset ? { targetSymbol: nextAsset.symbol } : {}),
    });
  };

  const groupedAxiAssets = useMemo(() => {
    const filter = botState.config.marketFilter;
    const filtered =
      filter === 'Tutti'
        ? assets
        : assets.filter(
            (a) => a.category === filter || a.symbol.toUpperCase() === activeTargetSymbol
          );
    const groups = new Map<string, MarketAsset[]>();
    for (const asset of filtered) {
      const list = groups.get(asset.category) ?? [];
      list.push(asset);
      groups.set(asset.category, list);
    }
    return Array.from(groups.entries());
  }, [assets, botState.config.marketFilter, activeTargetSymbol]);

  const titleText = isEn
    ? `Dedicated ${activeTargetSymbol} Specialist Bot (3/4 Consensus)`
    : isEs
      ? `Bot Dedicado ${activeTargetSymbol} Multi-Agente (Consenso 3/4)`
      : `Bot Dedicato ${activeTargetSymbol} · Comitato 3 su 4`;

  const subtitleText = isEn
    ? `Focused single-asset specialist powered by 4 complementary agents (Macro & Flow, SMC Structure, Quant Scalping, Risk Gatekeeper). Select any FP Trading instrument below to switch focus instantly.`
    : isEs
      ? `Bot especialista configurable en cualquier activo FP Trading con 4 agentes complementarios (consenso mínimo 3 de 4), scalping rápido y trailing stop.`
      : `Bot dedicato con 4 agenti complementari (Macro, Struttura SMC, Quant Scalping, Gatekeeper Rischio). Puoi scegliere liberamente su quale strumento FP Trading farlo operare.`;

  return (
    <div className="space-y-5">
      {/* Header + FP Trading Asset Selector + Primary Actions */}
      <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/30 p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#59F6DB]">
                <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? `Dedicated FP Trading Engine · ${activeTargetSymbol}`
                    : isEs
                      ? `Motor Dedicado FP Trading · ${activeTargetSymbol}`
                      : `Motore Dedicato FP Trading · ${activeTargetSymbol}`}
                </span>
              </span>
              <span className="text-[#8EA2BF]" aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#59F6DB]">
                {isEn ? 'Rule: 3/4 Agents Agree' : isEs ? 'Regla: 3/4 Agentes' : 'Regola: 3 su 4 D’Accordo'}
              </span>
              <span className="text-[#8EA2BF]" aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  customRulesActive ? 'text-[#59F6DB]' : 'text-[#6EE7B7]'
                }`}
              >
                {customRulesActive ? (
                  <SlidersHorizontal className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {customRulesActive ? bt.modeRulesBadge : bt.modeAutonomousBadge}
                </span>
              </span>
              <span className="text-[#8EA2BF]" aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  botState.drawdownHalted
                    ? 'text-[#FF8AA3]'
                    : botState.active
                      ? 'text-[#6EE7B7]'
                      : 'text-[#8EA2BF]'
                }`}
              >
                {botState.drawdownHalted
                  ? bt.statusHalted
                  : botState.active
                    ? bt.statusActive
                    : bt.statusPaused}
              </span>
            </div>
            <h3 className="text-lg font-semibold text-[#F1F6FF]">{titleText}</h3>
            <p className="text-xs text-[#8EA2BF] max-w-3xl leading-relaxed">
              {subtitleText}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleActive}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-all ${
                botState.active
                  ? 'bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF8AA3] hover:bg-[#EF4444]/25'
                  : 'gold-metallic-btn'
              }`}
            >
              {botState.active ? (
                <>
                  <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{bt.pauseBtn}</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn ? `Start ${activeTargetSymbol} Bot` : `Avvia Bot ${activeTargetSymbol}`}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onScanNow}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0C0D12] border border-[#59F6DB]/30 hover:border-[#59F6DB] text-xs font-medium text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{bt.scanNowBtn}</span>
            </button>

            {openTrades.length > 0 && (
              <button
                type="button"
                onClick={onCloseAllTrades}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0C0D12] border border-[#EF4444]/30 hover:border-[#EF4444]/60 text-xs font-medium text-[#FF8AA3] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{bt.closeAllBtn}</span>
              </button>
            )}
          </div>
        </div>

        {/* Selectable FP Trading Target Asset Bar */}
        <div className="pt-3 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="specialist-axi-symbol"
              className="text-xs font-medium text-[#A3B4CD] whitespace-nowrap"
            >
              {isEn ? 'Target FP Trading Asset:' : isEs ? 'Activo FP Trading Objetivo:' : 'Strumento FP Trading su cui operare:'}
            </label>
            <select
              id="specialist-axi-symbol"
              value={activeTargetSymbol}
              onChange={(e) => {
                const nextSym = e.target.value.toUpperCase();
                const picked = assetMap.get(nextSym);
                onUpdateConfig({
                  targetSymbol: nextSym,
                  ...(picked ? { marketFilter: picked.category } : {}),
                });
              }}
              className="min-h-[38px] rounded-xl bg-[#0C0D12] border border-[#59F6DB]/40 px-3 py-1.5 text-xs font-mono font-semibold text-[#59F6DB] focus:outline-none focus:border-[#59F6DB]"
            >
              {groupedAxiAssets.map(([cat, list]) => (
                <optgroup key={cat} label={cat}>
                  {list.map((a) => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol} — {a.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              {['XAUUSD', 'EURUSD', 'BTCUSD', 'NASDAQ', 'USOIL'].map((quickSym) => {
                if (!assetMap.has(quickSym)) return null;
                const active = activeTargetSymbol === quickSym;
                return (
                  <button
                    key={quickSym}
                    type="button"
                    onClick={() => {
                      const picked = assetMap.get(quickSym);
                      onUpdateConfig({
                        targetSymbol: quickSym,
                        ...(picked ? { marketFilter: picked.category } : {}),
                      });
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#59F6DB]/20 border-[#59F6DB] text-[#59F6DB]'
                        : 'bg-[#0C0D12] border-white/10 text-[#8EA2BF] hover:text-[#F1F6FF]'
                    }`}
                  >
                    {quickSym}
                  </button>
                );
              })}
            </div>
          </div>

          {decision.asset && (
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#A3B4CD] whitespace-nowrap">
              <span className="text-[#F1F6FF] font-semibold">
                {decision.asset.symbol}: {formatPrice(decision.asset.price, goldDecimals)}
              </span>
              <span
                className={
                  decision.asset.changePct24h >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                }
              >
                {decision.asset.changePct24h >= 0 ? '+' : ''}
                {decision.asset.changePct24h.toFixed(2)}%
              </span>
            </div>
          )}
        </div>
      </div>

      {botState.drawdownHalted && (
        <div
          role="alert"
          className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/35 px-4 py-3 text-xs text-[#FF8AA3] flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
          <span>{bt.ddHaltedBanner}</span>
        </div>
      )}

      {botError && (
        <div
          role="alert"
          className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-3 text-xs text-[#FF8AA3]"
        >
          {botError}
        </div>
      )}

      {/* KPI Metrics Row (Identical 6-KPI strip) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/20 p-4">
          <div className="text-[11px] text-[#8EA2BF]">{bt.kpiEquity}</div>
          <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#59F6DB]">
            {liveMetrics.currentEquityEur.toFixed(2)} €
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4">
          <div className="text-[11px] text-[#8EA2BF]">{bt.kpiBalance}</div>
          <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#F1F6FF]">
            {botState.cashBalanceEur.toFixed(2)} €
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4">
          <div className="text-[11px] text-[#8EA2BF]">{bt.kpiFloating}</div>
          <div
            className={`mt-1 text-xl font-mono font-bold tabular-nums ${
              liveMetrics.floatingPnlEur > 0
                ? 'text-[#10B981]'
                : liveMetrics.floatingPnlEur < 0
                  ? 'text-[#EF4444]'
                  : 'text-[#F1F6FF]'
            }`}
          >
            {liveMetrics.floatingPnlEur >= 0 ? '+' : ''}
            {liveMetrics.floatingPnlEur.toFixed(2)} €
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4">
          <div className="text-[11px] text-[#8EA2BF]">{bt.kpiNetReturn}</div>
          <div
            className={`mt-1 text-xl font-mono font-bold tabular-nums ${
              liveMetrics.netReturnPct > 0
                ? 'text-[#10B981]'
                : liveMetrics.netReturnPct < 0
                  ? 'text-[#EF4444]'
                  : 'text-[#F1F6FF]'
            }`}
          >
            {liveMetrics.netReturnPct >= 0 ? '+' : ''}
            {liveMetrics.netReturnPct.toFixed(2)}%
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4">
          <div className="text-[11px] text-[#8EA2BF]">{bt.kpiWinRate}</div>
          <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#F1F6FF]">
            {liveMetrics.winRatePct.toFixed(0)}%{' '}
            <span className="text-xs font-normal text-[#8EA2BF]">
              ({liveMetrics.winsCount}/{liveMetrics.closedTradesCount})
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4">
          <div className="text-[11px] text-[#8EA2BF]">{bt.kpiDrawdown}</div>
          <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#FF8AA3]">
            -{liveMetrics.maxDrawdownPct.toFixed(2)}%
          </div>
          <div className="text-[10px] text-[#8EA2BF] mt-0.5">
            {isEn ? 'from equity peak' : isEs ? 'desde pico de equity' : 'dal picco di equity'}
          </div>
        </div>
      </div>

      {/* Institutional Bot Telemetry & Per-Symbol Performance */}
      <BotPerformanceTelemetry
        lang={lang}
        metrics={liveMetrics}
        trades={botState.trades}
      />

      {/* 4 Complementary XAUUSD Agents Live Confrontation Desk */}
      <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/25 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-[#59F6DB]/15">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F6FF]">
              <Users className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? `${activeTargetSymbol} 4-Agent Debate & Consensus (3/4 Required)`
                  : isEs
                    ? `Debate 4 Agentes ${activeTargetSymbol} y Consenso (3/4)`
                    : `Confronto 4 Agenti Specialisti su ${activeTargetSymbol} (Soglia 3 su 4)`}
              </span>
            </div>
            <p className="text-xs text-[#8EA2BF]">
              {decision.summaryRationale}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums shrink-0">
            <span
              className={`font-bold ${
                decision.canExecute ? 'text-[#4ADE80]' : 'text-[#59F6DB]'
              }`}
            >
              {decision.agreeingVotes}/4 ({decision.consensusScore}%) ·{' '}
              {decision.canExecute
                ? `${decision.direction === 'Rialzista' ? 'LONG' : 'SHORT'} OK`
                : isEn
                  ? 'WAITING'
                  : 'IN ATTESA'}
            </span>
            <span className="text-[#8EA2BF]" aria-hidden="true">·</span>
            <span className="text-[#F1F6FF]">
              {activeTargetSymbol} {formatPrice(decision.entryPrice, goldDecimals)}
            </span>
            <span className="text-[#8EA2BF]" aria-hidden="true">·</span>
            <span className="text-[#FF8AA3]">
              SL {formatPrice(decision.stopLoss, goldDecimals)}
            </span>
            <span className="text-[#8EA2BF]" aria-hidden="true">·</span>
            <span className="text-[#4ADE80]">
              TP {formatPrice(decision.takeProfit, goldDecimals)}
            </span>
          </div>
        </div>

        {/* Unified Single-Elevation 4-Column Debate Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#59F6DB]/15 rounded-xl bg-[#060A14] border border-[#59F6DB]/15 overflow-hidden">
          {decision.agents.map((agent) => {
            const isLongVote = agent.directionVote === 'Rialzista';
            const isShortVote = agent.directionVote === 'Ribassista';
            const isVeto = agent.vote === 'VETO';

            return (
              <div key={agent.agentId} className="p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#F1F6FF]">
                      {agent.agentName}
                    </div>
                    <div className="text-[10px] text-[#8EA2BF]">
                      {agent.roleLabel}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-bold tabular-nums shrink-0 ${
                      isVeto
                        ? 'text-[#FF8AA3]'
                        : isLongVote
                          ? 'text-[#4ADE80]'
                          : isShortVote
                            ? 'text-[#FF8AA3]'
                            : 'text-[#8EA2BF]'
                    }`}
                  >
                    {isVeto
                      ? 'VETO'
                      : isLongVote
                        ? 'LONG'
                        : isShortVote
                          ? 'SHORT'
                          : 'HOLD'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8EA2BF]">
                  <span>
                    {agent.directionVote}
                  </span>
                  <span className="text-[#59F6DB]">
                    {agent.confidencePct}%
                  </span>
                </div>

                <p className="text-[11px] text-[#8EA2BF] leading-relaxed pt-1 border-t border-white/5">
                  {agent.rationale}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* MetaTrader 5 FP Trading Bridge (Owner only) */}
      {!isProfileBot && <Mt5BridgeCard lang={lang} mt5={mt5} />}

      {/* Config + Equity Curve Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Parameters Panel */}
        <div className="lg:col-span-5 rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#F1F6FF]">
              {bt.configTitle}
            </h4>
            <span className="text-[11px] font-mono text-[#8EA2BF] tabular-nums">
              {bt.kpiScans}: {botState.totalScans}
            </span>
          </div>

          {/* Starting Capital + Presets */}
          <div className="space-y-2">
            <label
              htmlFor="gold-bot-initial-capital"
              className="block text-xs font-medium text-[#8EA2BF]"
            >
              {bt.initialCapitalLabel}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="gold-bot-initial-capital"
                type="number"
                min={1}
                max={1000000}
                step={1}
                value={capitalDraft}
                onChange={(e) => setCapitalDraft(e.target.value)}
                className="w-28 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/25 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
              />
              {CAPITAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyResetCapital(preset)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-mono font-semibold whitespace-nowrap transition-colors ${
                    botState.config.initialCapitalEur === preset
                      ? 'gold-metallic-btn'
                      : 'bg-[#0C0D12] border border-[#59F6DB]/20 text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {preset} €
                </button>
              ))}
              <button
                type="button"
                onClick={() => applyResetCapital(Number(capitalDraft))}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0C0D12] border border-[#59F6DB]/30 hover:border-[#59F6DB] text-xs font-medium text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{bt.resetBtn}</span>
              </button>
            </div>
          </div>

          {/* Autonomous Quick Market Asset Class Selector (Works even without custom rules enabled!) */}
          <div className="space-y-2 pt-1 border-t border-white/5">
            <span className="block text-xs font-medium text-[#8EA2BF]">
              {isEn
                ? 'Target Asset Class for Bot'
                : isEs
                  ? 'Clase de Activo Objetivo para Bot'
                  : 'Mercati / Asset Class Target del Bot'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {MARKET_OPTIONS.map((cat) => {
                const active = botState.config.marketFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleSelectMarketCategory(cat)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'gold-metallic-btn font-bold'
                        : 'bg-[#060A14] border border-[#59F6DB]/20 text-[#8EA2BF] hover:text-white'
                    }`}
                  >
                    {tMarket(cat, lang)}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-[#8EA2BF]">
              {isEn
                ? 'Filters the FP Trading asset selector and switches target instrument instantly without manual rules.'
                : isEs
                  ? 'Filtra el selector de activos FP Trading y cambia el instrumento objetivo al instante.'
                  : 'Filtra istantaneamente lo strumento FP Trading target del bot senza dover attivare le regole manuali.'}
            </p>
          </div>

          {/* Autonomous Trading Style Selector (Scalp Aggressivo, Scalp, Day, Swing, Multi-Volume) */}
          <div className="space-y-2 pt-2 border-t border-white/5">
            <span className="block text-xs font-medium text-[#8EA2BF]">
              {isEn
                ? 'Bot Trading Style & Strategy Mode'
                : isEs
                  ? 'Estilo de Trading y Modo de Estrategia'
                  : 'Modalità di Trading & Logica del Bot'}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {TRADING_STYLE_OPTIONS.map((style) => {
                const active = activeStyle === style.id;
                const isAggrOpt = style.id === 'SCALP_AGGRESSIVE';
                return (
                  <button
                    key={style.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateConfig({ tradingStyle: style.id })}
                    className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium text-center transition-all ${
                      active
                        ? isAggrOpt
                          ? 'bg-[#EF4444]/20 border border-[#EF4444]/70 text-[#FF8AA3] font-bold shadow-md'
                          : 'gold-metallic-btn font-bold shadow-md'
                        : isAggrOpt
                          ? 'bg-[#060A14] border border-[#EF4444]/30 text-[#FF8AA3]/90 hover:border-[#EF4444]/60'
                          : 'bg-[#060A14] border border-[#59F6DB]/20 text-[#8EA2BF] hover:text-white hover:border-[#59F6DB]/40'
                    }`}
                  >
                    <div>
                      {isEn ? style.labelEn : isEs ? style.labelEs : style.labelIt}
                    </div>
                  </button>
                );
              })}
            </div>
            {activeStyle === 'SCALP_AGGRESSIVE' && (
              <div className="rounded-lg bg-[#EF4444]/[0.06] border border-[#EF4444]/25 p-2.5 space-y-2">
                <div className="text-[11px] font-medium text-[#FF8AA3]">
                  {isEn
                    ? 'Aggressive Scalp Intensity'
                    : isEs
                      ? 'Intensidad de Scalp Agresivo'
                      : 'Livello Aggressività Scalp'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {AGGRESSIVENESS_OPTIONS.map((lvl) => {
                    const selected = activeAggressiveness === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onUpdateConfig({ scalpAggressiveness: lvl.id })}
                        className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          selected
                            ? 'bg-[#EF4444]/25 border-[#EF4444] text-white'
                            : 'bg-[#060A14] border-white/10 text-[#8EA2BF] hover:text-white'
                        }`}
                      >
                        {isEn ? lvl.labelEn : isEs ? lvl.labelEs : lvl.labelIt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <p className="text-[10px] text-[#8EA2BF]">
              {isEn
                ? 'Switches execution geometry, SL breathing room and R:R targets instantly without manual rules.'
                : isEs
                  ? 'Cambia la geometría de ejecución y perfiles de riesgo instantáneamente.'
                  : 'Cambia istantaneamente la geometria di esecuzione, SL, trailing e R:R mantenendo il consenso 3/4.'}
            </p>
          </div>

          {/* Mode Toggle Card: Autonomous vs Attiva Regole */}
          <div
            className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
              customRulesActive
                ? 'bg-[#59F6DB]/[0.06] border-[#59F6DB]/35'
                : 'bg-[#10B981]/[0.05] border-[#10B981]/25'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                {customRulesActive ? (
                  <SlidersHorizontal className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
                ) : (
                  <Cpu className="h-4 w-4 text-[#6EE7B7] shrink-0" aria-hidden="true" />
                )}
                <span className="text-xs font-semibold text-[#F1F6FF]">
                  {customRulesActive ? bt.modeRulesBadge : bt.modeAutonomousBadge}
                </span>
              </div>

              {!customRulesActive ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateConfig({ customRulesEnabled: true });
                    setRulesEditorOpen(true);
                  }}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#0C0D12] border border-[#59F6DB]/40 hover:border-[#59F6DB] text-[11px] font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{bt.enableRulesBtn}</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRulesEditorOpen((prev) => !prev)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0C0D12] border border-[#59F6DB]/35 hover:border-[#59F6DB] text-[11px] font-semibold text-[#59F6DB] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <span>{rulesEditorOpen ? bt.hideRulesBtn : bt.editRulesBtn}</span>
                    {rulesEditorOpen ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateConfig({ customRulesEnabled: false });
                      setRulesEditorOpen(false);
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#10B981]/10 border border-[#10B981]/35 hover:border-[#10B981] text-[11px] font-semibold text-[#6EE7B7] whitespace-nowrap transition-colors"
                  >
                    {bt.disableRulesBtn}
                  </button>
                </div>
              )}
            </div>

            <p className="text-[11px] text-[#8EA2BF] leading-relaxed">
              {customRulesActive
                ? isEn
                  ? `Custom rules active on ${activeTargetSymbol}: 4 agents still require 3/4 agreement before opening.`
                  : `Regole personalizzate attive su ${activeTargetSymbol}: il comitato richiede comunque 3 su 4 agenti d’accordo prima di aprire.`
                : isEn
                  ? `Autonomous execution on ${activeTargetSymbol}: 4 agents evaluate live structure every 1.5s and execute whenever 3/4 agree.`
                  : `Operatività autonoma su ${activeTargetSymbol}: i 4 agenti si confrontano ogni 1.5s ed eseguono con almeno 3/4 d’accordo.`}
            </p>

            {!customRulesActive && (
              <div className="pt-1 space-y-2">
                <div className="text-[10px] font-medium uppercase tracking-wider text-[#8EA2BF]">
                  {bt.autoSummaryLabel}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-[#060A14]/80 border border-white/5 px-2.5 py-2">
                    <div className="text-[10px] text-[#8EA2BF]">{bt.autoSlotsLabel}</div>
                    <div className="text-xs font-mono font-semibold text-[#F1F6FF] tabular-nums">
                      Max {effectiveMaxPositions} · {activeTargetSymbol}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#060A14]/80 border border-white/5 px-2.5 py-2">
                    <div className="text-[10px] text-[#8EA2BF]">{bt.autoRiskLabel}</div>
                    <div className="text-xs font-mono font-semibold text-[#59F6DB] tabular-nums">
                      {activeStyle === 'SCALP_AGGRESSIVE' ? '1.0% – 5.5%' : '1.0% – 5.2%'} · DD 25%
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#060A14]/80 border border-white/5 px-2.5 py-2">
                    <div className="text-[10px] text-[#8EA2BF]">{bt.autoCadenceLabel}</div>
                    <div className="text-xs font-mono font-semibold text-[#6EE7B7] tabular-nums">
                      {scanIntervalSec}s · Consenso 3/4
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#060A14]/80 border border-white/5 px-2.5 py-2">
                    <div className="text-[10px] text-[#8EA2BF]">{bt.autoStrategyLabel}</div>
                    <div className="text-xs font-mono font-semibold text-[#F1F6FF] tabular-nums">
                      {trailSummary}
                    </div>
                  </div>
                </div>

                {/* Live Target Asset Adaptive Regime Readout */}
                {decision.regime && (
                  <div className="rounded-lg bg-[#060A14]/80 border border-[#59F6DB]/20 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                    <span className="text-[#59F6DB] font-semibold">
                      Regime {activeTargetSymbol}: {decision.regime.regime}
                    </span>
                    <span className="text-[#8EA2BF]">
                      {decision.regime.optimalStrategy} · R:R 1:{decision.regime.recommendedRR.toFixed(2)}
                    </span>
                  </div>
                )}

                {/* Live Market Regime Adaptive Radar */}
                <div className="rounded-lg bg-[#060A14]/80 border border-[#59F6DB]/20 px-3 py-2.5 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#59F6DB]">
                    {isEn
                      ? 'Adaptive Market Regime Radar (Live)'
                      : 'Radar Adattivo Regimi di Mercato (Live)'}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-mono tabular-nums">
                    <div className="text-[#4ADE80]">
                      Trend: {regimeCounts.STRONG_TREND}
                    </div>
                    <div className="text-[#59F6DB]">
                      Breakout: {regimeCounts.BREAKOUT_MOMENTUM}
                    </div>
                    <div className="text-[#60A5FA]">
                      Reversion: {regimeCounts.MEAN_REVERSION}
                    </div>
                    <div className="text-[#8EA2BF]">
                      Chop Guard: {regimeCounts.CHOPPY_RANGE}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {customRulesActive && rulesEditorOpen && (
            <>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="gold-bot-risk-pct"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.riskPctLabel}
                  </label>
                  <input
                    id="gold-bot-risk-pct"
                    type="number"
                    min={0.5}
                    max={25}
                    step={0.5}
                    value={botState.config.riskPerTradePct}
                    onChange={(e) =>
                      onUpdateConfig({
                        riskPerTradePct: Math.min(
                          25,
                          Math.max(0.5, Number(e.target.value) || 5)
                        ),
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gold-bot-max-pos"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.maxPositionsLabel}
                  </label>
                  <input
                    id="gold-bot-max-pos"
                    type="number"
                    min={1}
                    max={6}
                    step={1}
                    value={botState.config.maxOpenPositions}
                    onChange={(e) =>
                      onUpdateConfig({
                        maxOpenPositions: Math.min(
                          6,
                          Math.max(1, Math.round(Number(e.target.value) || 3))
                        ),
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gold-bot-min-conf"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.minConfluenceLabel}
                  </label>
                  <select
                    id="gold-bot-min-conf"
                    value={botState.config.minConfluence}
                    onChange={(e) =>
                      onUpdateConfig({ minConfluence: Number(e.target.value) })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  >
                    {[2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}/5
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="gold-bot-min-rr"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.minRRLabel}
                  </label>
                  <input
                    id="gold-bot-min-rr"
                    type="number"
                    min={1}
                    max={5}
                    step={0.1}
                    value={botState.config.minRR}
                    onChange={(e) =>
                      onUpdateConfig({
                        minRR: Math.min(5, Math.max(1, Number(e.target.value) || 1.8)),
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gold-bot-market-filter"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.marketFilterLabel}
                  </label>
                  <select
                    id="gold-bot-market-filter"
                    value={botState.config.marketFilter}
                    onChange={(e) =>
                      handleSelectMarketCategory(e.target.value as MarketCategory)
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  >
                    {MARKET_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {tMarket(m, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="gold-bot-tf-filter"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.tfFilterLabel}
                  </label>
                  <select
                    id="gold-bot-tf-filter"
                    value={botState.config.timeframeFilter}
                    onChange={(e) =>
                      onUpdateConfig({
                        timeframeFilter: e.target.value as Timeframe | 'Tutti',
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  >
                    {TIMEFRAME_OPTIONS.map((tf) => (
                      <option key={tf} value={tf}>
                        {tf === 'Tutti' ? bt.tfAll : tf}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-1">
                <label
                  htmlFor="gold-bot-dd-limit"
                  className="block text-[11px] text-[#8EA2BF] mb-1"
                >
                  {bt.dailyDdLimitLabel}
                </label>
                <input
                  id="gold-bot-dd-limit"
                  type="number"
                  min={5}
                  max={90}
                  step={5}
                  value={botState.config.dailyDrawdownLimitPct}
                  onChange={(e) =>
                    onUpdateConfig({
                      dailyDrawdownLimitPct: Math.min(
                        90,
                        Math.max(5, Number(e.target.value) || 20)
                      ),
                    })
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
            </>
          )}
        </div>

        {/* Equity Curve & Live Decision Log */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                <span>
                  {isEn
                    ? `${activeTargetSymbol} Autonomous Equity Curve`
                    : `Curva Equity Bot Dedicato (${activeTargetSymbol})`}
                </span>
              </h4>
              <span className="text-xs font-mono text-[#8EA2BF] tabular-nums">
                {(() => {
                  const activeCoord =
                    hoverEquityIdx !== null && equityChart.coords[hoverEquityIdx]
                      ? equityChart.coords[hoverEquityIdx]
                      : equityChart.coords[equityChart.coords.length - 1];
                  if (!activeCoord) return null;
                  const delta =
                    activeCoord.point.equityEur - botState.config.initialCapitalEur;
                  return (
                    <>
                      #{activeCoord.point.index} {activeCoord.point.label} ·{' '}
                      <strong className="text-[#59F6DB]">
                        {activeCoord.point.equityEur.toFixed(2)} €
                      </strong>{' '}
                      <span className={delta >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'}>
                        ({delta >= 0 ? '+' : ''}
                        {delta.toFixed(2)} €)
                      </span>
                    </>
                  );
                })()}
              </span>
            </div>

            <div className="rounded-xl bg-[#060A14] border border-[#59F6DB]/15 p-3">
              <svg
                viewBox={`0 0 ${equityChart.w} ${equityChart.h}`}
                className="w-full h-48 overflow-visible cursor-crosshair select-none"
                role="img"
                aria-label={bt.equityCurveTitle}
                onMouseLeave={() => setHoverEquityIdx(null)}
                onMouseMove={(e) => {
                  if (equityChart.coords.length <= 1) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (rect.width <= 0) return;
                  const svgX = ((e.clientX - rect.left) / rect.width) * equityChart.w;
                  const rel = (svgX - equityChart.padLeft) / Math.max(1, equityChart.plotW);
                  const idx = Math.max(
                    0,
                    Math.min(
                      equityChart.coords.length - 1,
                      Math.round(rel * (equityChart.coords.length - 1))
                    )
                  );
                  setHoverEquityIdx(idx);
                }}
              >
                <defs>
                  <linearGradient id="goldBotEquityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#59F6DB" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#59F6DB" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {[0, 0.5, 1].map((frac) => {
                  const val =
                    equityChart.minVal +
                    (1 - frac) * (equityChart.maxVal - equityChart.minVal);
                  const y =
                    equityChart.padY +
                    frac * (equityChart.h - equityChart.padY * 2);
                  return (
                    <g key={`gold-eq-grid-${frac}`}>
                      <line
                        x1={equityChart.padLeft}
                        x2={equityChart.w - equityChart.padRight}
                        y1={y}
                        y2={y}
                        stroke="rgba(212,175,55,0.08)"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={equityChart.w - equityChart.padRight + 6}
                        y={y + 3}
                        fill="#8EA2BF"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {val.toFixed(1)}€
                      </text>
                    </g>
                  );
                })}

                <line
                  x1={equityChart.padLeft}
                  x2={equityChart.w - equityChart.padRight}
                  y1={equityChart.baseY}
                  y2={equityChart.baseY}
                  stroke="rgba(212,175,55,0.28)"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />

                {equityChart.areaPath && (
                  <path d={equityChart.areaPath} fill="url(#goldBotEquityFill)" />
                )}

                {equityChart.linePath && (
                  <path
                    d={equityChart.linePath}
                    fill="none"
                    stroke="#59F6DB"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {hoverEquityIdx !== null && equityChart.coords[hoverEquityIdx] && (
                  <g pointerEvents="none">
                    <line
                      x1={equityChart.coords[hoverEquityIdx].x}
                      x2={equityChart.coords[hoverEquityIdx].x}
                      y1={equityChart.padY}
                      y2={equityChart.h - equityChart.padY}
                      stroke="rgba(245,215,127,0.45)"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={equityChart.coords[hoverEquityIdx].x}
                      cy={equityChart.coords[hoverEquityIdx].y}
                      r={6}
                      fill="none"
                      stroke="#59F6DB"
                      strokeWidth="1.5"
                    />
                  </g>
                )}

                {equityChart.coords.map((c, idx) => {
                  const isEdgeOrHovered =
                    idx === equityChart.coords.length - 1 ||
                    hoverEquityIdx === idx ||
                    equityChart.coords.length <= 35;
                  if (!isEdgeOrHovered) return null;
                  return (
                    <circle
                      key={c.point.index}
                      cx={c.x}
                      cy={c.y}
                      r={c.point.label === 'Live' || hoverEquityIdx === idx ? 4.2 : 2.6}
                      fill={
                        c.point.equityEur >= botState.config.initialCapitalEur
                          ? '#10B981'
                          : '#EF4444'
                      }
                      stroke="#060A14"
                      strokeWidth="1.2"
                    />
                  );
                })}
              </svg>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-[#8EA2BF] leading-relaxed pt-1">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#59F6DB] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{bt.disclaimer}</span>
            </div>
          </div>

          {/* Decision Log */}
          <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4 space-y-2.5">
            <h4 className="text-xs font-semibold text-[#F1F6FF] uppercase tracking-wider">
              {bt.decisionLogTitle}
            </h4>
            {botState.decisionLog.length === 0 ? (
              <p className="text-xs text-[#8EA2BF]">{bt.noLogs}</p>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {botState.decisionLog.slice(0, 12).map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="flex items-center justify-between gap-3 text-[11px] py-1.5 px-2.5 rounded-lg bg-[#060A14] border border-white/5"
                  >
                    <span
                      className={`font-mono truncate ${
                        item.action === 'CLOSE_TP'
                          ? 'text-[#10B981]'
                          : item.action === 'CLOSE_SL' ||
                              item.action === 'PAUSED_DD'
                            ? 'text-[#FF8AA3]'
                            : item.action === 'OPEN'
                              ? 'text-[#59F6DB]'
                              : 'text-[#F1F6FF]'
                      }`}
                    >
                      {item.message}
                    </span>
                    <span className="font-mono text-[#8EA2BF] shrink-0 tabular-nums">
                      {item.timestampIso.slice(11, 19)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Telegram Signal Bot & Broadcast Feedback Panel (Owner only) */}
          {!isProfileBot && (
            <TelegramHubCard
              assets={assets}
              closedTrades={closedTrades}
              mt5={mt5}
              testSymbol={activeTargetSymbol}
              inputIdPrefix="gold-telegram"
            />
          )}
        </div>
      </div>

      {/* Live Open Positions */}
      <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-[#F1F6FF]">
            {bt.openPositionsTitle} ({openTrades.length}/{effectiveMaxPositions})
          </h4>
        </div>

        {openTrades.length === 0 ? (
          <div className="rounded-xl bg-[#060A14] border border-[#59F6DB]/10 p-5 text-xs text-[#8EA2BF] text-center">
            {isEn
              ? `No open ${activeTargetSymbol} positions yet. Start the bot or scan now to run the 3/4 agent debate.`
              : `Nessuna posizione ${activeTargetSymbol} aperta al momento. Avvia il bot o esegui una scansione per il confronto 3 su 4 degli agenti.`}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {openTrades.map((trade, idx) => {
              const liveAsset = assetMap.get(trade.symbol) ?? decision.asset ?? undefined;
              const decimals = liveAsset?.decimals ?? 2;
              const slTp = liveAsset
                ? evaluateLiveSlTpStatus({
                    entry: {
                      symbol: trade.symbol,
                      market: trade.market,
                      direction: trade.direction,
                      entryPrice: trade.entryPrice,
                      stopLoss: trade.stopLoss,
                      takeProfit: trade.takeProfit,
                      sizeUnits: trade.lots,
                    },
                    asset: liveAsset,
                    assets,
                  })
                : null;

              const livePrice = slTp?.livePrice ?? trade.entryPrice;
              const livePips = slTp?.floatingPips ?? trade.pips;
              const livePnl = slTp?.floatingPnlEur ?? trade.pnlEur;
              const progressPct = slTp?.progressPct ?? 50;
              const isBeProtected = isTradeBreakevenProtected(trade);

              return (
                <div
                  key={`${trade.id}-${idx}`}
                  className="rounded-xl bg-[#060A14] border border-[#59F6DB]/20 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm text-[#F1F6FF]">
                          {trade.symbol}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            trade.direction === 'Rialzista'
                              ? 'text-[#10B981]'
                              : 'text-[#FF8AA3]'
                          }`}
                        >
                          {tBias(trade.direction, lang)}
                        </span>
                        <span className="text-[11px] font-mono text-[#8EA2BF]">
                          {trade.timeframe}
                        </span>
                        {isBeProtected && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-[#4ADE80]">
                            <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>BE PROT.</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8EA2BF] mt-0.5">
                        {trade.rationale}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCloseTrade(trade.id)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0C0D12] border border-[#EF4444]/30 hover:border-[#EF4444] text-[11px] font-medium text-[#FF8AA3] whitespace-nowrap transition-colors"
                    >
                      {bt.closeTradeBtn}
                    </button>
                  </div>

                  {/* Live SL -> Entry -> TP Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#8EA2BF] tabular-nums">
                      <span>SL {formatPrice(trade.stopLoss, decimals)}</span>
                      <span className="text-[#59F6DB]">
                        Live {formatPrice(livePrice, decimals)}
                      </span>
                      <span>TP {formatPrice(trade.takeProfit, decimals)}</span>
                    </div>
                    <div className="relative h-2 w-full rounded-full bg-white/5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          livePnl >= 0 ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/5 text-xs">
                    <div>
                      <div className="text-[10px] text-[#8EA2BF]">Entry</div>
                      <div className="font-mono text-[#F1F6FF] tabular-nums">
                        {formatPrice(trade.entryPrice, decimals)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#8EA2BF]">Size / Risk</div>
                      <div className="font-mono text-[#F1F6FF] tabular-nums">
                        {trade.lots} · {trade.riskEur.toFixed(2)}€
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-[#8EA2BF]">Pips / P&L</div>
                      <div
                        className={`font-mono font-bold tabular-nums ${
                          livePnl > 0
                            ? 'text-[#10B981]'
                            : livePnl < 0
                              ? 'text-[#EF4444]'
                              : 'text-[#F1F6FF]'
                        }`}
                      >
                        {livePips >= 0 ? '+' : ''}
                        {livePips}p · {livePnl >= 0 ? '+' : ''}
                        {livePnl.toFixed(2)}€
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Automated Bot Performance Calendar */}
      <BotPerformanceCalendar
        trades={botState.trades}
        lang={lang}
        realizedPnlEur={liveMetrics.realizedPnlEur}
      />

      {/* Closed History Table */}
      <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-sm font-semibold text-[#F1F6FF]">
            {bt.historyTitle} ({closedTrades.length})
          </h4>
          {botState.trades.length > 0 && (
            <button
              type="button"
              onClick={handleExportBotCsv}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#060A14] border border-[#59F6DB]/25 hover:border-[#59F6DB]/60 text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{bt.exportTradesCsv}</span>
            </button>
          )}
        </div>

        {closedTrades.length === 0 ? (
          <div className="rounded-xl bg-[#060A14] border border-[#59F6DB]/10 p-5 text-xs text-[#8EA2BF] text-center">
            {bt.noHistory}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#59F6DB]/15 bg-[#060A14]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#59F6DB]/15 text-[#8EA2BF]">
                  <th className="py-3 px-4">{bt.colSymbol}</th>
                  <th className="py-3 px-4">{bt.colDir}</th>
                  <th className="py-3 px-4">{bt.colEntryLive}</th>
                  <th className="py-3 px-4">{bt.colSlTp}</th>
                  <th className="py-3 px-4">{bt.colSizeRisk}</th>
                  <th className="py-3 px-4 text-right">{bt.colPnlPips}</th>
                  <th className="py-3 px-4">{bt.colStatus}</th>
                  <th className="py-3 px-4 text-right">{bt.colClosedAt}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#59F6DB]/10">
                {closedTrades.map((tr, idx) => {
                  const decimals = assetMap.get(tr.symbol)?.decimals ?? 2;
                  return (
                    <tr
                      key={`${tr.id}-${idx}`}
                      className="hover:bg-[#59F6DB]/[0.03] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#F1F6FF] whitespace-nowrap">
                        {tr.symbol}{' '}
                        <span className="text-[11px] font-normal text-[#8EA2BF]">
                          {tr.timeframe}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={
                            tr.direction === 'Rialzista'
                              ? 'text-[#10B981]'
                              : 'text-[#FF8AA3]'
                          }
                        >
                          {tBias(tr.direction, lang)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#F1F6FF] whitespace-nowrap tabular-nums">
                        {formatPrice(tr.entryPrice, decimals)} →{' '}
                        {formatPrice(tr.exitPrice, decimals)}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#8EA2BF] whitespace-nowrap tabular-nums">
                        {formatPrice(tr.stopLoss, decimals)} /{' '}
                        {formatPrice(tr.takeProfit, decimals)}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#8EA2BF] whitespace-nowrap tabular-nums">
                        {tr.lots} · {tr.riskEur.toFixed(2)}€
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                          tr.pnlEur > 0
                            ? 'text-[#10B981]'
                            : tr.pnlEur < 0
                              ? 'text-[#EF4444]'
                              : 'text-[#F1F6FF]'
                        }`}
                      >
                        {tr.pips >= 0 ? '+' : ''}
                        {tr.pips}p · {tr.pnlEur >= 0 ? '+' : ''}
                        {tr.pnlEur.toFixed(2)} €
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            tr.status === 'TP_HIT'
                              ? 'text-[#10B981]'
                              : tr.status === 'SL_HIT'
                                ? 'text-[#FF8AA3]'
                                : 'text-[#59F6DB]'
                          }`}
                        >
                          {bt.statusLabels[tr.status]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#8EA2BF] whitespace-nowrap tabular-nums">
                        {tr.closedAtIso
                          ? tr.closedAtIso.slice(0, 16).replace('T', ' ')
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
