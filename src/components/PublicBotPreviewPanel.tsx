import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  Bot,
  CalendarDays,
  Download,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  fetchTelegramStatus,
  updateTelegramConfig,
  type TelegramSignalSource,
  type TelegramStatusResponse,
} from '../services/telegramService';
import type {
  AppLanguage,
  BotTradingStyle,
  MarketAsset,
  MarketCategory,
  OwnerBotTrade,
} from '../types/trading';
import type { PublicPreviewBotController } from '../hooks/usePublicPreviewBot';
import { buildCsvDocument } from '../utils/admin';
import {
  TRADING_MODE_ORDER,
  TRADING_MODE_PROFILES,
  getAutonomousMaxPositions,
  getStyleScanIntervalMs,
  getStyleTrailSummary,
  isTradeBreakevenProtected,
  summarizeMarketRegimes,
} from '../utils/ownerBotEngine';
import { BotPerformanceCalendar } from './BotPerformanceCalendar';
import { BotPerformanceTelemetry } from './BotPerformanceTelemetry';
import { BotAffiliateAccessCard } from './BotAffiliateAccessCard';
import { TelegramBrandIcon } from './SocialBrandIcons';

type PreviewTab = 'overview' | 'journal' | 'calendar' | 'unlock';
type JournalFilter = 'all' | 'open' | 'closed' | 'wins' | 'losses';

interface PublicBotPreviewPanelProps {
  authUser: User | null;
  userDisplayName?: string;
  lang: AppLanguage;
  assets: MarketAsset[];
  previewBot: PublicPreviewBotController;
  isOwner?: boolean;
  isDelegatedViewer?: boolean;
  affiliateUrl?: string;
  onPartnerClick?: (partnerName: string) => void;
  onGoToAccount?: () => void;
  onOpenSignalRoom?: () => void;
  telegramSyncEnabled?: boolean;
  onToggleTelegramSync?: (next: boolean) => void;
}

const CAPITAL_PRESETS = [100, 300, 500, 1000];
const MARKET_OPTIONS: MarketCategory[] = [
  'Tutti',
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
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

function formatPrice(val: number, decimals = 4): string {
  if (!Number.isFinite(val) || val <= 0) return '—';
  return val.toFixed(decimals);
}

function formatShortTime(iso: string, lang: AppLanguage = 'it'): string {
  if (!iso || iso.startsWith('1970-')) return '—';
  const locale = lang === 'en' ? 'en-GB' : lang === 'es' ? 'es-ES' : 'it-IT';
  try {
    return new Date(iso).toLocaleString(locale, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso.slice(5, 19).replace('T', ' ');
  }
}

function getTradeStatusLabel(
  status: OwnerBotTrade['status'],
  lang: AppLanguage,
  pnlEur?: number
): string {
  if (status === 'OPEN') return lang === 'en' ? 'Open' : lang === 'es' ? 'Abierta' : 'Aperta';
  if (status === 'TP_HIT') return 'Take Profit';
  if (status === 'SL_HIT') {
    if (typeof pnlEur === 'number' && pnlEur > 0) {
      return lang === 'en' ? 'Trailing Profit' : lang === 'es' ? 'Ganancia Trail' : 'Profitto Trail';
    }
    if (typeof pnlEur === 'number' && pnlEur === 0) {
      return 'Break-Even';
    }
    return 'Stop Loss';
  }
  return lang === 'en' ? 'Manual Close' : lang === 'es' ? 'Cierre Manual' : 'Chiusa Manuale';
}

export const PublicBotPreviewPanel: React.FC<PublicBotPreviewPanelProps> = ({
  authUser,
  userDisplayName,
  lang,
  assets,
  previewBot,
  isOwner = false,
  isDelegatedViewer = false,
  affiliateUrl,
  onPartnerClick,
  onGoToAccount,
  onOpenSignalRoom,
  telegramSyncEnabled = false,
  onToggleTelegramSync,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const { botState, liveMetrics, canControl, isSynced, lastSyncedAtIso, syncError, actionBusy } = previewBot;

  const [activeTab, setActiveTab] = useState<PreviewTab>('overview');
  const [journalFilter, setJournalFilter] = useState<JournalFilter>('all');
  const [journalSearch, setJournalSearch] = useState('');
  const [resetMenuOpen, setResetMenuOpen] = useState(false);
  const [ownerTgStatus, setOwnerTgStatus] = useState<TelegramStatusResponse | null>(null);
  const [ownerTgNotice, setOwnerTgNotice] = useState('');

  React.useEffect(() => {
    if (!isOwner) return;
    let active = true;
    const load = () => {
      void fetchTelegramStatus().then((st) => {
        if (active) setOwnerTgStatus(st);
      });
    };
    load();
    const timer = window.setInterval(load, 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isOwner]);

  const handleSetOwnerSignalSource = async (mode: TelegramSignalSource) => {
    try {
      const updated = await updateTelegramConfig({ signalSource: mode });
      setOwnerTgStatus((prev) => (prev ? { ...prev, config: updated } : prev));
      setOwnerTgNotice(
        mode === 'preview_only'
          ? 'Filtro attivo: Telegram riceve solo questo pannello.'
          : mode === 'owner_bots'
            ? 'Filtro attivo: solo Bot Owner.'
            : 'Filtro attivo: tutti i bot.'
      );
      window.setTimeout(() => setOwnerTgNotice(''), 3500);
    } catch (err) {
      setOwnerTgNotice(err instanceof Error ? err.message : String(err));
    }
  };

  const assetMap = useMemo(() => {
    const map = new Map<string, MarketAsset>();
    for (const a of assets) {
      map.set(a.symbol.toUpperCase(), a);
    }
    return map;
  }, [assets]);

  const activeStyle: BotTradingStyle = botState.config.tradingStyle ?? 'SCALP';
  const styleProfile = TRADING_MODE_PROFILES[activeStyle] ?? TRADING_MODE_PROFILES.SCALP;
  const activeAggressiveness = botState.config.scalpAggressiveness ?? 'AGGRESSIVE';
  const scanIntervalSec = (Math.max(1500, getStyleScanIntervalMs(botState.config)) / 1000).toFixed(1);
  const trailSummary = getStyleTrailSummary(activeStyle, activeAggressiveness, lang);
  const effectiveMaxPositions = getAutonomousMaxPositions(botState.cashBalanceEur, activeStyle);

  const regimeSummary = useMemo(() => summarizeMarketRegimes(assets), [assets]);

  const openTrades = useMemo(
    () =>
      botState.trades
        .filter((tr) => tr.status === 'OPEN')
        .sort((a, b) => b.openedAtIso.localeCompare(a.openedAtIso)),
    [botState.trades]
  );

  const closedTrades = useMemo(
    () =>
      botState.trades
        .filter((tr) => tr.status !== 'OPEN')
        .sort((a, b) => (b.closedAtIso || b.openedAtIso).localeCompare(a.closedAtIso || a.openedAtIso)),
    [botState.trades]
  );

  const filteredJournalTrades = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    return botState.trades
      .filter((tr) => {
        if (journalFilter === 'open' && tr.status !== 'OPEN') return false;
        if (journalFilter === 'closed' && tr.status === 'OPEN') return false;
        if (journalFilter === 'wins' && (tr.status === 'OPEN' || tr.pnlEur <= 0)) return false;
        if (journalFilter === 'losses' && (tr.status === 'OPEN' || tr.pnlEur >= 0)) return false;
        if (
          q &&
          !tr.symbol.toLowerCase().includes(q) &&
          !tr.market.toLowerCase().includes(q) &&
          !tr.rationale.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.closedAtIso || b.openedAtIso).localeCompare(a.closedAtIso || a.openedAtIso)
      );
  }, [botState.trades, journalFilter, journalSearch]);

  const equitySeries = useMemo(() => {
    const points = botState.equityCurve.map((pt) => pt.equityEur);
    const liveEq = liveMetrics.currentEquityEur;
    if (points.length === 0) {
      return [botState.config.initialCapitalEur, liveEq];
    }
    const last = points[points.length - 1];
    if (Math.abs(last - liveEq) > 0.005 || points.length === 1) {
      return [...points, liveEq];
    }
    return points;
  }, [botState.equityCurve, botState.config.initialCapitalEur, liveMetrics.currentEquityEur]);

  const equityChartGeometry = useMemo(() => {
    const width = 640;
    const height = 190;
    const padX = 14;
    const padY = 18;
    const base = botState.config.initialCapitalEur;
    const minVal = Math.min(base, ...equitySeries);
    const maxVal = Math.max(base, ...equitySeries);
    const range = Math.max(maxVal - minVal, Math.max(1, base * 0.02));
    const paddedMin = minVal - range * 0.12;
    const paddedMax = maxVal + range * 0.12;
    const denom = Math.max(0.0001, paddedMax - paddedMin);

    const toY = (v: number) =>
      height - padY - ((v - paddedMin) / denom) * (height - padY * 2);

    const stepX =
      equitySeries.length > 1
        ? (width - padX * 2) / (equitySeries.length - 1)
        : 0;

    const coords = equitySeries.map((val, i) => ({
      x: padX + i * stepX,
      y: toY(val),
      val,
    }));

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      coords.length >= 2
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
        : '';

    const baseY = toY(base);
    const lastCoord = coords[coords.length - 1] ?? { x: padX, y: baseY, val: base };

    return {
      width,
      height,
      linePath,
      areaPath,
      baseY,
      lastCoord,
      minVal,
      maxVal,
    };
  }, [equitySeries, botState.config.initialCapitalEur]);

  const totalReturnEur = liveMetrics.currentEquityEur - botState.config.initialCapitalEur;
  const totalReturnPct =
    botState.config.initialCapitalEur > 0
      ? (totalReturnEur / botState.config.initialCapitalEur) * 100
      : 0;

  const handleExportJournalCsv = () => {
    const csv = buildCsvDocument(
      [
        'Data Apertura',
        'Data Chiusura',
        'Asset',
        'Mercato',
        'Direzione',
        'Stato',
        'Ingresso',
        'Uscita',
        'Stop Loss',
        'Take Profit',
        'Lotti',
        'Pips',
        'P&L EUR',
        'Confluenza',
        'Motivazione',
      ],
      filteredJournalTrades.map((tr) => [
        tr.openedAtIso,
        tr.closedAtIso || 'OPEN',
        tr.symbol,
        tr.market,
        tr.direction,
        tr.status,
        String(tr.entryPrice),
        String(tr.exitPrice || ''),
        String(tr.stopLoss),
        String(tr.takeProfit),
        String(tr.lots),
        String(tr.pips),
        String(tr.pnlEur),
        `${tr.confluenceScore}/5`,
        tr.rationale,
      ])
    );
    triggerCsvDownload('apm-bot-preview-journal.csv', csv);
  };

  const tabs: Array<{ id: PreviewTab; label: string }> = [
    {
      id: 'overview',
      label: isEn ? 'Live Performance' : isEs ? 'Rendimiento Live' : 'Andamento Live',
    },
    {
      id: 'journal',
      label: `Journal Bot (${botState.trades.length})`,
    },
    {
      id: 'calendar',
      label: isEn ? 'Calendar' : isEs ? 'Calendario' : 'Calendario',
    },
    {
      id: 'unlock',
      label: isEn ? 'MT5 Bot (Early Access)' : isEs ? 'Bot MT5 (Acceso Anticipado)' : 'Bot MT5 (Pre-Lancio)',
    },
  ];

  return (
    <section
      aria-label={
        isEn
          ? 'APM Bot Demo Preview'
          : isEs
            ? 'Vista previa del Bot Demo APM'
            : 'Anteprima Bot Demo APM'
      }
      className="space-y-6"
    >
      {/* Unified Header, Controls & 4-Column KPI Strip */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
        <div className="px-5 sm:px-6 pt-5 pb-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#59F6DB]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    botState.active ? 'bg-[#22C55E] animate-pulse' : 'bg-[#A3B4CD]'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {botState.active
                    ? isEn
                      ? 'PAPER DEMO · READ-ONLY'
                      : isEs
                        ? 'PAPER DEMO · SOLO LECTURA'
                        : 'PAPER DEMO · SOLA LETTURA'
                    : isEn
                      ? 'PAPER DEMO PAUSED'
                      : isEs
                        ? 'PAPER DEMO EN PAUSA'
                        : 'PAPER DEMO IN PAUSA'}
                </span>
              </span>
              <span className="hidden sm:inline text-white/25" aria-hidden="true">·</span>
              <span className="text-[#4ADE80]">
                {isEn
                  ? 'Shared Live Feed · Identical Data for Everyone'
                  : isEs
                    ? 'Feed Compartido en Vivo · Mismos Datos para Todos'
                    : 'Stato Condiviso Live · Stessi Dati per Tutti'}
              </span>
              {isSynced && lastSyncedAtIso && (
                <>
                  <span className="hidden sm:inline text-white/25" aria-hidden="true">·</span>
                  <span className="font-mono text-[#8EA2BF]">
                    Sync {formatShortTime(lastSyncedAtIso, lang)}
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-display font-semibold tracking-tight text-[#F1F6FF] flex items-center gap-2.5">
              <Bot className="h-6 w-6 text-[#59F6DB] shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? 'APM Trading Bot — Paper Demo'
                  : isEs
                    ? 'APM Trading Bot — Paper Demo'
                    : 'Anteprima Bot APM — Paper Demo'}
              </span>
            </h1>
            <p className="mt-1 text-xs text-[#8EA2BF] max-w-3xl leading-relaxed">
              {isEn
                ? 'Watch one single synchronized demo engine operate 24/7 on real-time TradingView quotes. Every visitor sees the exact same balance, open positions, win rate, and Bot Journal in real time.'
                : isEs
                  ? 'Observa un único motor demo sincronizado operando 24/7 sobre precios reales de TradingView. Todos los visitantes ven exactamente el mismo saldo, operaciones y Journal en tiempo real.'
                  : 'Osserva un unico motore demo condiviso e sincronizzato in diretta su prezzi reali TradingView. Tutti gli utenti vedono esattamente lo stesso saldo, le stesse posizioni aperte e lo stesso Journal in tempo reale.'}
            </p>
            {syncError && (
              <p className="mt-2 text-xs text-[#FF8AA3] font-medium" role="alert">
                {syncError}
              </p>
            )}
            {botState.drawdownHalted && (
              <p className="mt-2 text-xs text-[#59F6DB] font-medium" role="status">
                {isEn
                  ? 'Daily drawdown protection active: new entries paused until equity recovers or the next UTC session starts.'
                  : isEs
                    ? 'Protección de drawdown diario activa: nuevas entradas en pausa hasta recuperar el equity o el próximo día UTC.'
                    : 'Protezione drawdown giornaliero attiva: nuovi ingressi in pausa fino al recupero dell’equity o al cambio giornata UTC.'}
              </p>
            )}
          </div>

          {/* Interactive Preview Controls (Owner controls global shared state; visitors can refresh live) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canControl ? (
              <>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={previewBot.toggleActive}
                  className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border whitespace-nowrap transition-colors disabled:opacity-50 ${
                    botState.active
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#57EDC4] hover:bg-[#22C55E]/25'
                      : 'gold-metallic-btn border-transparent'
                  }`}
                >
                  {botState.active ? (
                    <>
                      <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isEn
                          ? 'Pause Shared Bot'
                          : isEs
                            ? 'Pausar Bot Compartido'
                            : 'Metti in Pausa'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isEn
                          ? 'Start Shared Bot'
                          : isEs
                            ? 'Iniciar Bot Demo'
                            : 'Avvia Bot Demo'}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={previewBot.scanNow}
                  className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#11141B] border border-white/[0.12] hover:border-[#59F6DB]/60 text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
                  <span>
                    {isEn ? 'Scan Now' : isEs ? 'Escanear Ahora' : 'Scansiona Ora'}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={previewBot.refreshNow}
                className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#11141B] border border-white/[0.12] hover:border-[#59F6DB]/60 text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Refresh Live' : isEs ? 'Actualizar Live' : 'Aggiorna Live'}</span>
              </button>
            )}

            {isOwner && onToggleTelegramSync && (
              <button
                type="button"
                onClick={() => onToggleTelegramSync(!telegramSyncEnabled)}
                className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap transition-colors ${
                  telegramSyncEnabled
                    ? 'bg-[#10B981]/15 border-[#10B981]/45 text-[#6EE7B7] hover:bg-[#10B981]/25'
                    : 'bg-[#11141B] border-white/[0.12] text-[#8EA2BF] hover:text-[#F1F6FF]'
                }`}
              >
                <TelegramBrandIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{telegramSyncEnabled ? 'Telegram: ON' : 'Telegram: OFF'}</span>
              </button>
            )}

            {onOpenSignalRoom && (
              <button
                type="button"
                onClick={onOpenSignalRoom}
                className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#59F6DB]/12 border border-[#59F6DB]/45 hover:border-[#59F6DB]/80 text-xs font-semibold text-[#59F6DB] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <TelegramBrandIcon className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {isEn
                    ? 'MIDAS MARKET Room'
                    : isEs
                      ? 'Sala MIDAS MARKET'
                      : 'Sala MIDAS MARKET'}
                </span>
              </button>
            )}

            {canControl && (
              <div className="relative">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => setResetMenuOpen((v) => !v)}
                  className="min-h-[38px] px-3 py-2 rounded-lg bg-[#11141B] border border-white/[0.12] hover:border-white/25 text-xs font-medium text-[#8EA2BF] hover:text-[#F1F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isEn ? 'Reset Demo' : 'Reset Demo'}</span>
                </button>

                {resetMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl bg-[#0E1728] border border-white/[0.12] shadow-2xl p-2 z-30 space-y-1">
                    <div className="px-2 py-1 text-[10px] font-mono uppercase text-[#8EA2BF]">
                      {isEn
                        ? 'Restart shared capital'
                        : isEs
                          ? 'Reiniciar capital compartido'
                          : 'Riavvia capitale condiviso'}
                    </div>
                    {CAPITAL_PRESETS.map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => {
                          previewBot.resetDemo(cap);
                          setResetMenuOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-xs font-mono text-[#F1F6FF] flex items-center justify-between"
                      >
                        <span>{cap} € Demo</span>
                        {cap === 300 && (
                          <span className="text-[10px] text-[#59F6DB]">Standard</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Visible Wrapping Sub-navigation */}
        <nav
          className="flex flex-wrap items-center gap-1.5 px-4 sm:px-6 py-2.5 border-y border-white/[0.08] bg-[#080E1B]"
          role="tablist"
          aria-label={
            isEn
              ? 'Bot preview sections'
              : isEs
                ? 'Secciones de vista previa del bot'
                : 'Sezioni anteprima bot'
          }
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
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
              {isEn ? 'Demo Equity' : isEs ? 'Equity Demo' : 'Equity Demo'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-mono font-semibold tabular-nums text-[#59F6DB]">
                {liveMetrics.currentEquityEur.toFixed(2)} €
              </span>
              <span
                className={`text-xs font-mono font-semibold tabular-nums ${
                  totalReturnPct >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                }`}
              >
                {totalReturnPct >= 0 ? '+' : ''}
                {totalReturnPct.toFixed(2)}%
              </span>
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-[11px] text-[#8EA2BF]">
              {isEn ? 'Realized Balance' : isEs ? 'Saldo Realizado' : 'Saldo Realizzato'}
            </div>
            <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#F1F6FF]">
              {botState.cashBalanceEur.toFixed(2)} €
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-[11px] text-[#8EA2BF]">
              {isEn ? 'Floating P&L' : isEs ? 'P&L Flotante' : 'P&L Flottante'}
            </div>
            <div
              className={`mt-1 text-xl font-mono font-semibold tabular-nums ${
                liveMetrics.floatingPnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
              }`}
            >
              {liveMetrics.floatingPnlEur >= 0 ? '+' : ''}
              {liveMetrics.floatingPnlEur.toFixed(2)} €
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-[11px] text-[#8EA2BF]">
              {isEn ? 'Open / Win Rate' : isEs ? 'Abiertas / Win Rate' : 'Aperte / Win Rate'}
            </div>
            <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#F1F6FF]">
              {liveMetrics.openTradesCount}
              <span className="text-xs font-normal text-[#8EA2BF]">
                /{effectiveMaxPositions} ·{' '}
                {liveMetrics.closedTradesCount > 0
                  ? `${liveMetrics.winRatePct.toFixed(0)}%`
                  : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Owner-only Telegram Preview Bridge Status Strip */}
      {isOwner && (
        <div className="rounded-xl bg-[#070B10] border border-[#38BDF8]/30 px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#BAE6FD]">
              <TelegramBrandIcon className="h-3.5 w-3.5 shrink-0" />
              <span>
                Collegamento Telegram (Solo Owner) · Canale{' '}
                <code className="font-mono text-[#59F6DB]">
                  {ownerTgStatus?.config?.channelId || '@apmtradinglab'}
                </code>
              </span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                  telegramSyncEnabled && ownerTgStatus?.connected
                    ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7]'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                }`}
              >
                {telegramSyncEnabled
                  ? ownerTgStatus?.connected
                    ? 'INVIO ATTIVO'
                    : 'VERIFICA BOT...'
                  : 'INVIO IN PAUSA'}
              </span>
            </div>
            <p className="text-[11px] text-[#8EA2BF] leading-relaxed">
              {ownerTgNotice ||
                ((ownerTgStatus?.config?.signalSource ?? 'preview_only') === 'preview_only'
                  ? 'Attenzione: nessun segnale automatico viene mai inviato nella sala privata MIDAS MARKET (blocco attivo lato server). Il Bot Telegram gestisce solo verifica e invio link privato per MIDAS MARKET.'
                  : 'Attenzione: nessun segnale automatico viene mai inviato nella sala privata MIDAS MARKET (blocco attivo lato server).')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {(
              [
                { id: 'preview_only', label: 'Solo Anteprima' },
                { id: 'owner_bots', label: 'Solo Bot Owner' },
                { id: 'all', label: 'Tutti' },
              ] as Array<{ id: TelegramSignalSource; label: string }>
            ).map((opt) => {
              const currentMode = ownerTgStatus?.config?.signalSource ?? 'preview_only';
              const active = currentMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void handleSetOwnerSignalSource(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
                    active
                      ? 'bg-[#38BDF8]/20 border-[#38BDF8]/65 text-[#BAE6FD]'
                      : 'bg-[#0E1728] border-white/[0.08] text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mode & Market Selector Bar (Visible on Overview & Journal) */}
      {(activeTab === 'overview' || activeTab === 'journal') && (
        <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[#8EA2BF] flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Active Strategy Logic (Same Engine as Full Bot)'
                    : 'Logica Operativa Attiva (Stesso Motore del Bot Completo)'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {TRADING_MODE_ORDER.map((styleId) => {
                  const p = TRADING_MODE_PROFILES[styleId];
                  const selected = activeStyle === styleId;
                  if (!canControl && !selected) return null;
                  return canControl ? (
                    <button
                      key={styleId}
                      type="button"
                      disabled={actionBusy}
                      onClick={() => previewBot.updateConfig({ tradingStyle: styleId })}
                      className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 ${
                        selected
                          ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB] font-semibold'
                          : 'bg-[#080E1B] border-white/[0.08] text-[#8EA2BF] hover:text-[#F1F6FF]'
                      }`}
                    >
                      {isEn ? p.labelEn : isEs ? p.labelEs : p.labelIt}
                    </button>
                  ) : (
                    <span
                      key={styleId}
                      className="min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold border bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB] inline-flex items-center"
                    >
                      {isEn ? p.labelEn : isEs ? p.labelEs : p.labelIt}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[#8EA2BF]">
                {isEn ? 'Market Filter' : isEs ? 'Filtro Mercado' : 'Filtro Mercato'}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {MARKET_OPTIONS.map((mkt) => {
                  const selected = botState.config.marketFilter === mkt;
                  if (!canControl && !selected) return null;
                  return canControl ? (
                    <button
                      key={mkt}
                      type="button"
                      disabled={actionBusy}
                      onClick={() => previewBot.updateConfig({ marketFilter: mkt })}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors disabled:opacity-50 ${
                        selected
                          ? 'bg-white/[0.1] border-[#59F6DB]/50 text-[#F1F6FF]'
                          : 'bg-[#080E1B] border-white/[0.06] text-[#8EA2BF] hover:text-[#F1F6FF]'
                      }`}
                    >
                      {mkt}
                    </button>
                  ) : (
                    <span
                      key={mkt}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium border bg-white/[0.1] border-[#59F6DB]/50 text-[#F1F6FF] inline-flex items-center"
                    >
                      {mkt}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8EA2BF] min-w-0">
            <span className="min-w-0">
              <strong className="text-[#E8E6DF]">
                {isEn ? styleProfile.labelEn : isEs ? styleProfile.labelEs : styleProfile.labelIt}:
              </strong>{' '}
              {isEn ? styleProfile.entryRuleEn : isEs ? styleProfile.entryRuleEs : styleProfile.entryRuleIt}
            </span>
            <span className="font-mono text-[#59F6DB] break-words min-w-0">
              {trailSummary} · Scan {scanIntervalSec}s · {botState.totalScans} scans
            </span>
          </div>
        </div>
      )}

      {/* TAB 1: LIVE PERFORMANCE & EQUITY */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Equity Curve & Regime Snapshot */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 rounded-xl bg-[#0E1728] border border-white/[0.08] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#F1F6FF]">
                    {isEn
                      ? 'Live Demo Equity Curve'
                      : isEs
                        ? 'Curva de Equity Demo en Vivo'
                        : 'Andamento Curva Equity Live'}
                  </h2>
                  <p className="text-[11px] text-[#8EA2BF]">
                    {isEn
                      ? `Base capital ${botState.config.initialCapitalEur} € · Real-time mark-to-market`
                      : isEs
                        ? `Capital inicial ${botState.config.initialCapitalEur} € · Actualización en tiempo real`
                        : `Capitale iniziale ${botState.config.initialCapitalEur} € · Aggiornamento in tempo reale`}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span className="text-[#8EA2BF]">
                    Min <strong className="text-[#F1F6FF]">{equityChartGeometry.minVal.toFixed(2)} €</strong>
                  </span>
                  <span className="text-[#8EA2BF]">
                    Max <strong className="text-[#59F6DB]">{equityChartGeometry.maxVal.toFixed(2)} €</strong>
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#080E1B] border border-white/[0.06] p-3">
                <svg
                  viewBox={`0 0 ${equityChartGeometry.width} ${equityChartGeometry.height}`}
                  className="w-full h-[180px] overflow-visible"
                  role="img"
                  aria-label={
                    isEn
                      ? 'Demo bot equity chart'
                      : isEs
                        ? 'Gráfico de equity del bot demo'
                        : 'Grafico andamento equity bot demo'
                  }
                >
                  <defs>
                    <linearGradient id="previewBotEqGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor={totalReturnEur >= 0 ? '#22C55E' : '#EF4444'}
                        stopOpacity="0.28"
                      />
                      <stop
                        offset="100%"
                        stopColor={totalReturnEur >= 0 ? '#22C55E' : '#EF4444'}
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {/* Baseline reference */}
                  <line
                    x1="14"
                    x2={equityChartGeometry.width - 14}
                    y1={equityChartGeometry.baseY}
                    y2={equityChartGeometry.baseY}
                    stroke="rgba(212, 175, 55, 0.35)"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />

                  {equityChartGeometry.areaPath && (
                    <path d={equityChartGeometry.areaPath} fill="url(#previewBotEqGrad)" />
                  )}

                  {equityChartGeometry.linePath && (
                    <path
                      d={equityChartGeometry.linePath}
                      fill="none"
                      stroke={totalReturnEur >= 0 ? '#4ADE80' : '#FF8AA3'}
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )}

                  <circle
                    cx={equityChartGeometry.lastCoord.x}
                    cy={equityChartGeometry.lastCoord.y}
                    r="4"
                    fill={totalReturnEur >= 0 ? '#4ADE80' : '#FF8AA3'}
                    stroke="#080E1B"
                    strokeWidth="2"
                  />
                </svg>
              </div>
            </div>

            {/* Live Market Regime & Telemetry Summary */}
            <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F1F6FF] flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Live Engine Telemetry'
                      : isEs
                        ? 'Telemetría del Motor en Vivo'
                        : 'Telemetria Motore Live'}
                  </span>
                </h2>
                <span className="text-[11px] font-mono text-[#8EA2BF]">
                  {assets.length} asset
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-[#080E1B] border border-white/[0.06] p-3">
                  <div className="text-[11px] text-[#8EA2BF]">Trend / Breakout</div>
                  <div className="mt-1 font-mono font-bold text-base text-[#4ADE80]">
                    {regimeSummary.STRONG_TREND + regimeSummary.BREAKOUT_MOMENTUM}
                  </div>
                </div>
                <div className="rounded-lg bg-[#080E1B] border border-white/[0.06] p-3">
                  <div className="text-[11px] text-[#8EA2BF]">Range / Mean-Rev</div>
                  <div className="mt-1 font-mono font-bold text-base text-[#59F6DB]">
                    {regimeSummary.MEAN_REVERSION + regimeSummary.CHOPPY_RANGE}
                  </div>
                </div>
                <div className="rounded-lg bg-[#080E1B] border border-white/[0.06] p-3">
                  <div className="text-[11px] text-[#8EA2BF]">Profit Factor</div>
                  <div className="mt-1 font-mono font-bold text-base text-[#F1F6FF]">
                    {liveMetrics.closedTradesCount === 0
                      ? '—'
                      : liveMetrics.profitFactor >= 99
                        ? '∞'
                        : liveMetrics.profitFactor.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#080E1B] border border-white/[0.06] p-3">
                  <div className="text-[11px] text-[#8EA2BF]">Max Drawdown</div>
                  <div className="mt-1 font-mono font-bold text-base text-[#FF8AA3]">
                    -{liveMetrics.maxDrawdownPct.toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
                <span className="text-[#8EA2BF]">
                  {isEn
                    ? 'Closed trades'
                    : isEs
                      ? 'Operaciones cerradas'
                      : 'Operazioni chiuse'}
                  :{' '}
                  <strong className="text-[#F1F6FF] font-mono">{closedTrades.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('journal')}
                  className="font-medium text-[#59F6DB] hover:text-white transition-colors"
                >
                  {isEn
                    ? 'Open Bot Journal →'
                    : isEs
                      ? 'Abrir Journal del Bot →'
                      : 'Apri Journal Bot →'}
                </button>
              </div>
            </div>
          </div>

          {/* Open Live Demo Positions */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[#F1F6FF]">
                  {isEn
                    ? `Active Open Positions (${openTrades.length})`
                    : isEs
                      ? `Posiciones Abiertas en Vivo (${openTrades.length})`
                      : `Posizioni Aperte in Diretta (${openTrades.length})`}
                </h2>
                {liveMetrics.protectedOpenCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#22C55E]/15 border border-[#22C55E]/30 text-[10px] font-medium text-[#57EDC4]">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    {liveMetrics.protectedOpenCount} Breakeven
                  </span>
                )}
              </div>

              {canControl && openTrades.length > 0 && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={previewBot.closeAllTrades}
                  className="min-h-[32px] px-3 py-1 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 hover:bg-[#EF4444]/20 text-xs font-medium text-[#FF8AA3] inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Close All Demo'
                      : isEs
                        ? 'Cerrar Todas'
                        : 'Chiudi Tutte'}
                  </span>
                </button>
              )}
            </div>

            {openTrades.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-[#8EA2BF]">
                  {botState.active
                    ? isEn
                      ? 'The shared preview bot is scanning live quotes for high-confluence setups that meet risk & R:R rules.'
                      : isEs
                        ? 'El bot demo compartido está escaneando precios en vivo en busca de configuraciones con confluencia y R:R válidos.'
                        : 'Il bot anteprima condiviso sta scansionando i prezzi live alla ricerca di setup con confluenza e R:R validi.'
                    : isEn
                      ? 'The shared simulation is currently paused by the operator.'
                      : isEs
                        ? 'La simulación compartida está temporalmente en pausa.'
                        : 'La simulazione condivisa è momentaneamente in pausa.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#080E1B] text-[11px] uppercase tracking-wider text-[#8EA2BF] border-b border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Asset</th>
                      <th className="px-4 py-2.5 font-semibold">Dir</th>
                      <th className="px-4 py-2.5 font-semibold">Entry / Live</th>
                      <th className="px-4 py-2.5 font-semibold">SL / TP</th>
                      <th className="px-4 py-2.5 font-semibold">P&L Live</th>
                      {canControl && (
                        <th className="px-4 py-2.5 font-semibold text-right">
                          {isEn ? 'Action' : isEs ? 'Acción' : 'Azione'}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {openTrades.map((tr) => {
                      const liveAsset = assetMap.get(tr.symbol.toUpperCase());
                      const decimals = liveAsset?.decimals ?? 4;
                      const currentPrice = liveAsset?.price ?? tr.entryPrice;
                      const isBe = isTradeBreakevenProtected(tr);
                      return (
                        <tr key={tr.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#F1F6FF] flex items-center gap-1.5">
                              <span>{tr.symbol}</span>
                              {isBe && (
                                <ShieldCheck
                                  className="h-3.5 w-3.5 text-[#4ADE80]"
                                  aria-label="Breakeven protected"
                                />
                              )}
                            </div>
                            <div className="text-[11px] text-[#8EA2BF]">
                              {tr.market} · {tr.timeframe} · {tr.lots} lot
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-semibold text-[11px] ${
                                tr.direction === 'Rialzista'
                                  ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                                  : 'bg-[#EF4444]/15 text-[#FF8AA3]'
                              }`}
                            >
                              {tr.direction === 'Rialzista' ? (
                                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <TrendingDown className="h-3 w-3" aria-hidden="true" />
                              )}
                              {tr.direction === 'Rialzista' ? 'LONG' : 'SHORT'}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                            <div className="text-[#F1F6FF]">
                              {formatPrice(tr.entryPrice, decimals)}
                            </div>
                            <div className="text-[11px] text-[#59F6DB]">
                              → {formatPrice(currentPrice, decimals)}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap text-[11px]">
                            <div className="text-[#FF8AA3]">SL {formatPrice(tr.stopLoss, decimals)}</div>
                            <div className="text-[#4ADE80]">TP {formatPrice(tr.takeProfit, decimals)}</div>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                            <div
                              className={`font-semibold ${
                                tr.pnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                              }`}
                            >
                              {tr.pnlEur >= 0 ? '+' : ''}
                              {tr.pnlEur.toFixed(2)} €
                            </div>
                            <div className="text-[11px] text-[#8EA2BF]">
                              {tr.pips >= 0 ? '+' : ''}
                              {tr.pips.toFixed(1)} pips
                            </div>
                          </td>
                          {canControl && (
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => previewBot.closeSingleTrade(tr.id)}
                                className="px-2.5 py-1 rounded-lg bg-[#11141B] border border-white/[0.1] hover:border-[#EF4444]/60 text-[11px] text-[#FF8AA3] disabled:opacity-50"
                              >
                                {isEn ? 'Close' : isEs ? 'Cerrar' : 'Chiudi'}
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Live Engine Decision Feed */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#F1F6FF]">
                  {isEn
                    ? 'Live Bot Decision Log'
                    : isEs
                      ? 'Registro de Decisiones en Vivo'
                      : 'Registro Decisioni Motore in Diretta'}
                </h2>
                <p className="text-[11px] text-[#8EA2BF]">
                  {isEn
                    ? 'Every entry trigger, trailing stop move, defense cut, and skip reason.'
                    : isEs
                      ? 'Cada señal de entrada, trailing stop, recorte defensivo y motivo técnico.'
                      : 'Ogni ingresso, aggiornamento trailing stop, taglio difensivo e motivazione tecnica.'}
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#8EA2BF]">
                {botState.decisionLog.length}{' '}
                {isEn ? 'events' : isEs ? 'eventos' : 'eventi'}
              </span>
            </div>

            {botState.decisionLog.length === 0 ? (
              <div className="p-5 text-xs text-[#8EA2BF]">
                {isEn
                  ? 'Waiting for first scan cycle...'
                  : isEs
                    ? 'Esperando el primer ciclo de escaneo...'
                    : 'In attesa del primo ciclo di scansione...'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05] max-h-72 overflow-y-auto">
                {botState.decisionLog.slice(0, 20).map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold shrink-0 ${
                          log.action === 'OPEN'
                            ? 'bg-[#59F6DB]/20 text-[#59F6DB]'
                            : log.action === 'CLOSE_TP'
                              ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                              : log.action === 'CLOSE_SL'
                                ? 'bg-[#EF4444]/15 text-[#FF8AA3]'
                                : 'bg-white/[0.05] text-[#8EA2BF]'
                        }`}
                      >
                        {log.action}
                      </span>
                      <span className="font-mono font-semibold text-[#F1F6FF] shrink-0">
                        {log.symbol}
                      </span>
                      <span className="text-[#A3B4CD] leading-snug">{log.message}</span>
                    </div>
                    <span className="text-[10px] font-mono text-[#8EA2BF] shrink-0">
                      {formatShortTime(log.timestampIso, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COMPLETE BOT JOURNAL */}
      {activeTab === 'journal' && (
        <div className="space-y-4">
          <BotPerformanceTelemetry
            lang={lang}
            metrics={liveMetrics}
            trades={botState.trades}
          />

          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F1F6FF]">
                  {isEn
                    ? 'Preview Bot Trade Journal'
                    : isEs
                      ? 'Journal de Operaciones del Bot'
                      : 'Journal Operazioni Bot (Anteprima)'}
                </h2>
                <p className="text-xs text-[#8EA2BF]">
                  {isEn
                    ? 'Full transparent history of all demo trades executed by this preview engine.'
                    : isEs
                      ? 'Historial completo y transparente de todas las operaciones demo ejecutadas por este motor.'
                      : 'Storico completo e trasparente di tutte le operazioni demo eseguite da questo motore anteprima.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="h-3.5 w-3.5 text-[#8EA2BF] absolute left-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={journalSearch}
                    onChange={(e) => setJournalSearch(e.target.value)}
                    placeholder={
                      isEn ? 'Filter asset...' : isEs ? 'Filtrar activo...' : 'Filtra asset...'
                    }
                    className="min-h-[34px] pl-8 pr-3 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] placeholder-[#8EA2BF]/70 focus:outline-none focus:border-[#59F6DB]"
                  />
                </div>

                <button
                  type="button"
                  disabled={filteredJournalTrades.length === 0}
                  onClick={handleExportJournalCsv}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/50 text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="px-5 py-2.5 border-b border-white/[0.06] bg-[#080E1B] flex flex-wrap items-center gap-1.5">
              {(
                [
                  {
                    id: 'all',
                    label: isEn
                      ? `All (${botState.trades.length})`
                      : isEs
                        ? `Todas (${botState.trades.length})`
                        : `Tutte (${botState.trades.length})`,
                  },
                  {
                    id: 'open',
                    label: isEn
                      ? `Open (${openTrades.length})`
                      : isEs
                        ? `Abiertas (${openTrades.length})`
                        : `Aperte (${openTrades.length})`,
                  },
                  {
                    id: 'closed',
                    label: isEn
                      ? `Closed (${closedTrades.length})`
                      : isEs
                        ? `Cerradas (${closedTrades.length})`
                        : `Chiuse (${closedTrades.length})`,
                  },
                  { id: 'wins', label: isEn ? 'Profits' : isEs ? 'Ganancias' : 'Profitti' },
                  { id: 'losses', label: isEn ? 'Losses' : isEs ? 'Pérdidas' : 'Perdite' },
                ] as Array<{ id: JournalFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setJournalFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    journalFilter === f.id
                      ? 'bg-[#59F6DB]/20 text-[#59F6DB] border border-[#59F6DB]/45'
                      : 'text-[#8EA2BF] hover:text-[#F1F6FF] border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredJournalTrades.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8EA2BF]">
                {isEn
                  ? 'No trades recorded for this filter yet. Keep the preview bot running or click "Scan Now".'
                  : isEs
                    ? 'Aún no hay operaciones registradas para este filtro. Mantén el bot activo o pulsa "Escanear Ahora".'
                    : 'Nessuna operazione registrata per questo filtro. Lascia il bot demo attivo o premi "Scansiona Ora".'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#080E1B] text-[11px] uppercase tracking-wider text-[#8EA2BF] border-b border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">
                        {isEn ? 'Time' : isEs ? 'Hora' : 'Orario'}
                      </th>
                      <th className="px-4 py-3 font-semibold">Asset</th>
                      <th className="px-4 py-3 font-semibold">Dir</th>
                      <th className="px-4 py-3 font-semibold">Entry → Exit</th>
                      <th className="px-4 py-3 font-semibold">Pips / P&L</th>
                      <th className="px-4 py-3 font-semibold">
                        {isEn ? 'Status' : isEs ? 'Estado' : 'Esito'}
                      </th>
                      <th className="px-4 py-3 font-semibold">
                        {isEn
                          ? 'Engine Rationale'
                          : isEs
                            ? 'Motivo del Motor'
                            : 'Motivazione Motore'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredJournalTrades.map((tr) => {
                      const liveAsset = assetMap.get(tr.symbol.toUpperCase());
                      const decimals = liveAsset?.decimals ?? 4;
                      const exitDisplay =
                        tr.status === 'OPEN'
                          ? liveAsset?.price ?? tr.entryPrice
                          : tr.exitPrice;
                      return (
                        <tr key={tr.id} className="hover:bg-white/[0.02] align-top">
                          <td className="px-4 py-3 font-mono text-[11px] text-[#8EA2BF] whitespace-nowrap">
                            <div>{formatShortTime(tr.openedAtIso, lang)}</div>
                            {tr.closedAtIso && (
                              <div className="text-[10px] text-[#6B707B]">
                                → {formatShortTime(tr.closedAtIso, lang)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-semibold text-[#F1F6FF]">{tr.symbol}</div>
                            <div className="text-[11px] text-[#8EA2BF]">
                              {tr.market} · {tr.lots} lot · {tr.confluenceScore}/5
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded font-mono font-semibold text-[11px] ${
                                tr.direction === 'Rialzista'
                                  ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                                  : 'bg-[#EF4444]/15 text-[#FF8AA3]'
                              }`}
                            >
                              {tr.direction === 'Rialzista' ? 'LONG' : 'SHORT'}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap text-[11px]">
                            <div className="text-[#F1F6FF]">
                              {formatPrice(tr.entryPrice, decimals)} →{' '}
                              {formatPrice(exitDisplay, decimals)}
                            </div>
                            <div className="text-[#8EA2BF]">
                              SL {formatPrice(tr.stopLoss, decimals)} · TP{' '}
                              {formatPrice(tr.takeProfit, decimals)}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                            <div
                              className={`font-semibold ${
                                tr.pnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                              }`}
                            >
                              {tr.pnlEur >= 0 ? '+' : ''}
                              {tr.pnlEur.toFixed(2)} €
                            </div>
                            <div className="text-[11px] text-[#8EA2BF]">
                              {tr.pips >= 0 ? '+' : ''}
                              {tr.pips.toFixed(1)} pips
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                                tr.status === 'OPEN'
                                  ? 'bg-[#59F6DB]/15 border-[#59F6DB]/40 text-[#59F6DB]'
                                  : tr.pnlEur >= 0
                                    ? 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#57EDC4]'
                                    : 'bg-[#EF4444]/15 border-[#EF4444]/35 text-[#FF8AA3]'
                              }`}
                            >
                              {getTradeStatusLabel(tr.status, lang, tr.pnlEur)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[11px] text-[#A3B4CD] max-w-xs leading-relaxed">
                            {tr.rationale}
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
      )}

      {/* TAB 3: BOT CALENDAR */}
      {activeTab === 'calendar' && (
        <div className="space-y-4">
          <BotPerformanceCalendar
            trades={botState.trades}
            lang={lang}
            realizedPnlEur={liveMetrics.realizedPnlEur}
          />
        </div>
      )}

      {/* TAB 4: UNLOCK REAL MT5 BOT VIA FP TRADING AFFILIATE */}
      {activeTab === 'unlock' && (
        <BotAffiliateAccessCard
          authUser={authUser}
          userDisplayName={userDisplayName}
          lang={lang}
          isOwner={isOwner}
          isDelegatedViewer={isDelegatedViewer}
          affiliateUrl={affiliateUrl}
          onPartnerClick={onPartnerClick}
          onGoToAccount={onGoToAccount}
        />
      )}

      {/* Subtle Bottom CTA on Overview/Journal/Calendar to Unlock Real Bot */}
      {activeTab !== 'unlock' && (
        <div className="rounded-xl bg-gradient-to-r from-[#59F6DB]/12 via-[#0E1728] to-[#0E1728] border border-[#59F6DB]/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-[#F1F6FF] flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
              <span>
                {isEn
                  ? 'APM Bot for MetaTrader 5 — Temporarily Locked'
                  : isEs
                    ? 'Bot APM para MetaTrader 5 — Bloqueado Temporalmente'
                    : 'Bot APM per MetaTrader 5 — Bloccato Momentaneamente'}
              </span>
            </div>
            <p className="text-xs text-[#8EA2BF]">
              {isEn
                ? 'The downloadable .mq5 Expert Advisor is temporarily locked pending release. You still need to register on PU Prime via the official affiliate link to reserve priority access.'
                : isEs
                  ? 'El Expert Advisor .mq5 descargable está temporalmente bloqueado. Igualmente debes registrarte en PU Prime mediante el enlace afiliado oficial para reservar acceso prioritario.'
                  : 'Il download del file .mq5 è momentaneamente bloccato in attesa del rilascio ufficiale. Devi comunque registrarti su PU Prime dal link affiliato per restare in lista prioritaria (nessun deposito minimo richiesto dal sito).'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('unlock')}
            className="min-h-[40px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {isEn
              ? 'Register & Bot Info →'
              : isEs
                ? 'Registro e Info Bot →'
                : 'Registrati & Info Bot →'}
          </button>
        </div>
      )}
    </section>
  );
};
