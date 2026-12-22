import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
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
  getAutonomousMaxPositions,
  getStyleScanIntervalMs,
  getStyleTrailSummary,
  isTradeBreakevenProtected,
  summarizeMarketRegimes,
  type BotLiveMetrics,
} from '../utils/ownerBotEngine';
import { BotPerformanceCalendar } from './BotPerformanceCalendar';
import { BotPerformanceTelemetry } from './BotPerformanceTelemetry';
import { Mt5BridgeCard } from './Mt5BridgeCard';
import { TelegramHubCard } from './TelegramHubCard';
import type { OwnerMt5Controller } from '../hooks/useOwnerAutoBot';

interface OwnerAutoBotPanelProps {
  lang: AppLanguage;
  assets: MarketAsset[];
  botState: OwnerBotState;
  liveMetrics: BotLiveMetrics;
  botError: string;
  mt5: OwnerMt5Controller;
  onToggleActive: () => void;
  onScanNow: () => void;
  onUpdateConfig: (patch: Partial<OwnerBotConfig>) => void;
  onResetCapital: (capitalEur: number) => void;
  onCloseTrade: (tradeId: string) => void;
  onCloseAllTrades: () => void;
  telegramOnly?: boolean;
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

const QUICK_WATCHLIST_SYMBOLS = [
  'XAUUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'BTCUSD',
  'NASDAQ',
  'USOIL',
  'XAGUSD',
];

const AGGRESSIVENESS_OPTIONS: Array<{
  id: 'BALANCED' | 'AGGRESSIVE' | 'ULTRA';
  labelIt: string;
  labelEn: string;
  labelEs: string;
  descIt: string;
}> = [
  { id: 'BALANCED', labelIt: 'Bilanciato', labelEn: 'Balanced', labelEs: 'Equilibrado', descIt: 'SL compatto, cooldown 45s, loop 1.2s.' },
  { id: 'AGGRESSIVE', labelIt: 'Aggressivo', labelEn: 'Aggressive', labelEs: 'Agresivo', descIt: 'SL stretto, +1 slot, cooldown 35s, loop 1.0s.' },
  { id: 'ULTRA', labelIt: 'Ultra', labelEn: 'Ultra', labelEs: 'Ultra', descIt: 'Entrate rapide, trail +32%, cooldown 20s, loop 0.9s.' },
];

const TRADING_STYLE_OPTIONS = TRADING_MODE_ORDER.map((id) => {
  const p = TRADING_MODE_PROFILES[id];
  return {
    id: p.id,
    labelIt: p.labelIt,
    labelEn: p.labelEn,
    labelEs: p.labelEs,
    descIt: p.summaryIt,
    descEn: p.summaryEn,
    descEs: p.summaryEs,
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

export const OwnerAutoBotPanel: React.FC<OwnerAutoBotPanelProps> = ({
  lang,
  assets,
  botState,
  liveMetrics,
  botError,
  mt5,
  onToggleActive,
  onScanNow,
  onUpdateConfig,
  onResetCapital,
  onCloseTrade,
  onCloseAllTrades,
  telegramOnly = false,
  isProfileBot = false,
}) => {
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
  const activeStyleMeta =
    TRADING_STYLE_OPTIONS.find((s) => s.id === activeStyle) ?? TRADING_STYLE_OPTIONS[1];
  const activeAggressiveness = botState.config.scalpAggressiveness ?? 'AGGRESSIVE';
  const effectiveMaxPositions = customRulesActive
    ? botState.config.maxOpenPositions
    : getAutonomousMaxPositions(botState.cashBalanceEur, activeStyle);
  const scanIntervalSec = (getStyleScanIntervalMs(botState.config) / 1000).toFixed(1);
  const trailSummary = getStyleTrailSummary(activeStyle, activeAggressiveness);
  const selectedSymbols = useMemo(
    () => (Array.isArray(botState.config.selectedSymbols) ? botState.config.selectedSymbols : []),
    [botState.config.selectedSymbols]
  );
  const activeTargetSymbol = (botState.config.targetSymbol || '').trim().toUpperCase();
  const marketScopeLabel =
    activeTargetSymbol && activeTargetSymbol !== 'TUTTI'
      ? activeTargetSymbol
      : selectedSymbols.length > 0
        ? `${selectedSymbols.length} asset`
        : botState.config.marketFilter === 'Tutti'
          ? lang === 'en'
            ? 'All markets'
            : lang === 'es'
              ? 'Todos'
              : 'Tutti i mercati'
          : tMarket(botState.config.marketFilter, lang);

  const toggleWatchlistSymbol = (sym: string) => {
    const upper = sym.toUpperCase();
    const exists = selectedSymbols.includes(upper);
    const next = exists
      ? selectedSymbols.filter((s) => s !== upper)
      : [...selectedSymbols, upper].slice(0, 30);
    onUpdateConfig({ selectedSymbols: next, targetSymbol: '' });
  };

  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.symbol, a])),
    [assets]
  );

  const filteredAxiOptions = useMemo(() => {
    if (botState.config.marketFilter === 'Tutti') return assets;
    return assets.filter((a) => a.category === botState.config.marketFilter);
  }, [assets, botState.config.marketFilter]);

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

  const [hoverEquityIdx, setHoverEquityIdx] = useState<number | null>(null);

  const equityChart = useMemo(() => {
    const pts = [...botState.equityCurve];
    // Append live current equity as trailing point if open positions exist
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
  }, [botState.equityCurve, botState.config.initialCapitalEur, openTrades.length, liveMetrics.currentEquityEur]);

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
    triggerCsvDownload('apm-owner-autobot-trades.csv', csv);
  };

  const applyResetCapital = (val: number) => {
    const clean = Math.max(1, Math.min(1_000_000, Number(val) || 10));
    setCapitalDraft(String(clean));
    onResetCapital(clean);
  };

  const telegramHubPanel = (
    <TelegramHubCard
      assets={assets}
      closedTrades={closedTrades}
      mt5={mt5}
      testSymbol="XAUUSD"
      inputIdPrefix="owner-telegram"
    />
  );

  if (telegramOnly) {
    return isProfileBot ? null : <div className="space-y-5">{telegramHubPanel}</div>;
  }

  return (
    <div className="space-y-5">
      {/* Header + Primary Actions */}
      <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/25 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#59F6DB]">
              <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{bt.badge}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${
                customRulesActive
                  ? 'bg-[#59F6DB]/15 text-[#59F6DB] border border-[#59F6DB]/30'
                  : 'bg-[#10B981]/15 text-[#6EE7B7] border border-[#10B981]/30'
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
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${
                botState.drawdownHalted
                  ? 'bg-[#EF4444]/15 text-[#FF8AA3] border border-[#EF4444]/30'
                  : botState.active
                    ? 'bg-[#10B981]/15 text-[#6EE7B7] border border-[#10B981]/30'
                    : 'bg-white/5 text-[#8EA2BF] border border-white/10'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  botState.drawdownHalted
                    ? 'bg-[#EF4444]'
                    : botState.active
                      ? 'bg-[#10B981]'
                      : 'bg-[#8EA2BF]'
                }`}
              />
              {botState.drawdownHalted
                ? bt.statusHalted
                : botState.active
                  ? bt.statusActive
                  : bt.statusPaused}
            </span>
          </div>
          <h3 className="text-lg font-semibold text-[#F1F6FF]">{bt.title}</h3>
          <p className="text-xs text-[#8EA2BF] max-w-3xl leading-relaxed">
            {bt.subtitle}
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
                <span>{bt.startBtn}</span>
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

      {/* KPI Metrics Row */}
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
            {lang === 'en' ? 'from equity peak' : lang === 'es' ? 'desde pico de equity' : 'dal picco di equity'}
          </div>
        </div>
      </div>

      {/* Institutional Bot Telemetry & Per-Symbol Performance */}
      <BotPerformanceTelemetry
        lang={lang}
        metrics={liveMetrics}
        trades={botState.trades}
      />

      {/* MetaTrader 5 Demo Account Bridge (Owner only) */}
      {!isProfileBot && <Mt5BridgeCard lang={lang} mt5={mt5} />}

      {/* Config + Equity Curve Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Parameters Panel */}
        <div className="lg:col-span-5 rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#F1F6FF]">
              {bt.configTitle}
            </h4>
            <span className="text-[11px] font-mono text-[#8EA2BF]">
              {bt.kpiScans}: {botState.totalScans}
            </span>
          </div>

          {/* Starting Capital + Presets */}
          <div className="space-y-2">
            <label
              htmlFor="bot-initial-capital"
              className="block text-xs font-medium text-[#8EA2BF]"
            >
              {bt.initialCapitalLabel}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="bot-initial-capital"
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
            <label
              htmlFor="bot-autonomous-market-filter"
              className="block text-xs font-medium text-[#8EA2BF]"
            >
              {lang === 'en'
                ? 'Target Asset Class for Bot'
                : lang === 'es'
                  ? 'Clase de Activo Objetivo para Bot'
                  : 'Mercati / Asset Class Target del Bot'}
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {MARKET_OPTIONS.map((cat) => {
                const active = botState.config.marketFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onUpdateConfig({ marketFilter: cat })}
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
              {lang === 'en'
                ? 'Filters the asset universe for autonomous scanning instantly without enabling manual risk rules.'
                : lang === 'es'
                  ? 'Filtra el universo de activos para escaneo autónomo sin activar reglas manuales.'
                  : 'Filtra istantaneamente l’universo di scansione del bot senza dover attivare le regole manuali.'}
            </p>
          </div>

          {/* Single Symbol / Multi-Asset Watchlist Selector */}
          <div className="space-y-2 pt-2 border-t border-white/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="bot-target-symbol-select"
                className="block text-xs font-medium text-[#8EA2BF]"
              >
                {lang === 'en'
                  ? 'Specific Market / Watchlist (optional)'
                  : lang === 'es'
                    ? 'Mercado Específico / Watchlist (opcional)'
                    : 'Strumento Singolo / Watchlist Mercati'}
              </label>
              {(activeTargetSymbol || selectedSymbols.length > 0) && (
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ targetSymbol: '', selectedSymbols: [] })}
                  className="text-[10px] font-medium text-[#59F6DB] hover:underline"
                >
                  {lang === 'en' ? 'Clear filter' : lang === 'es' ? 'Limpiar filtro' : 'Usa tutti'}
                </button>
              )}
            </div>
            <select
              id="bot-target-symbol-select"
              value={activeTargetSymbol}
              onChange={(e) => {
                const val = e.target.value.trim().toUpperCase();
                onUpdateConfig({
                  targetSymbol: val,
                  selectedSymbols: [],
                });
              }}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/25 text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              <option value="">
                {lang === 'en'
                  ? 'All assets in selected class'
                  : lang === 'es'
                    ? 'Todos los activos de la clase'
                    : 'Tutti gli asset della categoria'}
              </option>
              {filteredAxiOptions.map((a) => (
                <option key={a.symbol} value={a.symbol}>
                  {a.symbol} — {a.name} ({tMarket(a.category, lang)})
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_WATCHLIST_SYMBOLS.filter((sym) => assetMap.has(sym)).map((sym) => {
                const isSelected = selectedSymbols.includes(sym) || activeTargetSymbol === sym;
                return (
                  <button
                    key={sym}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleWatchlistSymbol(sym)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
                      isSelected
                        ? 'bg-[#59F6DB]/20 border-[#59F6DB] text-[#59F6DB]'
                        : 'bg-[#060A14] border-white/10 text-[#8EA2BF] hover:text-[#F1F6FF]'
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-[#8EA2BF]">
              {selectedSymbols.length > 0
                ? `${lang === 'en' ? 'Active watchlist' : lang === 'es' ? 'Watchlist activa' : 'Watchlist attiva'}: ${selectedSymbols.join(', ')}`
                : activeTargetSymbol
                  ? `${lang === 'en' ? 'Locked on' : lang === 'es' ? 'Fijado en' : 'Bloccato su'} ${activeTargetSymbol}.`
                  : lang === 'en'
                    ? 'Pick one asset from the menu or tap multiple tickers to build a custom watchlist.'
                    : lang === 'es'
                      ? 'Elige un activo o toca varios tickers para crear una watchlist.'
                      : 'Scegli un singolo strumento dal menu oppure tocca più ticker per limitare il bot.'}
            </p>
          </div>

          {/* Autonomous Trading Style Selector (Scalp Aggressivo, Scalp, Day, Swing, Multi-Volume) */}
          <div className="space-y-2 pt-2 border-t border-white/5">
            <label className="block text-xs font-medium text-[#8EA2BF]">
              {lang === 'en'
                ? 'Bot Trading Style & Strategy Mode'
                : lang === 'es'
                  ? 'Estilo de Trading y Modo de Estrategia'
                  : 'Modalità di Trading & Logica del Bot'}
            </label>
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
                    <div>{lang === 'en' ? style.labelEn : lang === 'es' ? style.labelEs : style.labelIt}</div>
                  </button>
                );
              })}
            </div>
            {activeStyle === 'SCALP_AGGRESSIVE' && (
              <div className="rounded-lg bg-[#EF4444]/[0.06] border border-[#EF4444]/25 p-2.5 space-y-2">
                <div className="text-[11px] font-medium text-[#FF8AA3]">
                  {lang === 'en'
                    ? 'Aggressive Scalp Intensity'
                    : lang === 'es'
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
                        {lang === 'en' ? lvl.labelEn : lang === 'es' ? lvl.labelEs : lvl.labelIt}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-[#FF8AA3]/80">
                  {AGGRESSIVENESS_OPTIONS.find((l) => l.id === activeAggressiveness)?.descIt}
                </p>
              </div>
            )}
            <p className="text-[10px] text-[#8EA2BF]">
              {lang === 'en'
                ? activeStyleMeta.descEn
                : lang === 'es'
                  ? activeStyleMeta.descEs
                  : activeStyleMeta.descIt}
            </p>
          </div>

          {/* Mode Toggle Card: Autonomous Rule-Free Fast Scalping vs Attiva Regole */}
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
              {customRulesActive ? bt.modeRulesDesc : bt.modeAutonomousDesc}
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
                      Max {effectiveMaxPositions} · {marketScopeLabel}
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
                      {scanIntervalSec}s Live Loop
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#060A14]/80 border border-white/5 px-2.5 py-2">
                    <div className="text-[10px] text-[#8EA2BF]">{bt.autoStrategyLabel}</div>
                    <div className="text-xs font-mono font-semibold text-[#F1F6FF] tabular-nums">
                      {trailSummary}
                    </div>
                  </div>
                </div>

                {/* Live Market Regime Adaptive Radar */}
                <div className="rounded-lg bg-[#060A14]/80 border border-[#59F6DB]/20 px-3 py-2.5 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#59F6DB]">
                    {lang === 'en'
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
                    htmlFor="bot-risk-pct"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.riskPctLabel}
                  </label>
                  <input
                    id="bot-risk-pct"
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
                    htmlFor="bot-max-pos"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.maxPositionsLabel}
                  </label>
                  <input
                    id="bot-max-pos"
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
                    htmlFor="bot-min-conf"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.minConfluenceLabel}
                  </label>
                  <select
                    id="bot-min-conf"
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
                    htmlFor="bot-min-rr"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.minRRLabel}
                  </label>
                  <input
                    id="bot-min-rr"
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
                    htmlFor="bot-market-filter"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.marketFilterLabel}
                  </label>
                  <select
                    id="bot-market-filter"
                    value={botState.config.marketFilter}
                    onChange={(e) =>
                      onUpdateConfig({
                        marketFilter: e.target.value as MarketCategory,
                      })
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
                    htmlFor="bot-tf-filter"
                    className="block text-[11px] text-[#8EA2BF] mb-1"
                  >
                    {bt.tfFilterLabel}
                  </label>
                  <select
                    id="bot-tf-filter"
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
                  htmlFor="bot-dd-limit"
                  className="block text-[11px] text-[#8EA2BF] mb-1"
                >
                  {bt.dailyDdLimitLabel}
                </label>
                <input
                  id="bot-dd-limit"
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

        {/* Equity Curve & Live Log */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                <span>{bt.equityCurveTitle}</span>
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
                  <linearGradient id="botEquityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#59F6DB" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#59F6DB" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid & Right Y-Axis */}
                {[0, 0.5, 1].map((frac) => {
                  const val =
                    equityChart.minVal +
                    (1 - frac) * (equityChart.maxVal - equityChart.minVal);
                  const y =
                    equityChart.padY +
                    frac * (equityChart.h - equityChart.padY * 2);
                  return (
                    <g key={`eq-grid-${frac}`}>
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

                {/* Baseline Start Capital */}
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
                  <path d={equityChart.areaPath} fill="url(#botEquityFill)" />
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
                    <span className="font-mono text-[#8EA2BF] shrink-0">
                      {item.timestampIso.slice(11, 19)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Telegram Signal Bot & Broadcast Feedback Panel (Owner only) */}
          {!isProfileBot && telegramHubPanel}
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
            {bt.noOpenPositions}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {openTrades.map((trade, idx) => {
              const liveAsset = assetMap.get(trade.symbol);
              const decimals = liveAsset?.decimals ?? 4;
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
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#8EA2BF]">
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
                  const decimals = assetMap.get(tr.symbol)?.decimals ?? 4;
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
                      <td className="py-3 px-4 text-right font-mono text-[#8EA2BF] whitespace-nowrap">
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
