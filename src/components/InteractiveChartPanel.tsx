import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookMarked,
  CandlestickChart,
  ExternalLink,
  Layers,
  Folder,
  Search,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import { generateDeterministicCandles } from '../data/marketData';
import { localizeAsset } from '../i18n/localizedData';
import type {
  AppLanguage,
  CandleBar,
  JournalDraftPreset,
  MarketAsset,
  Timeframe,
} from '../types/trading';
import { getTranslations, tBias, tStructure } from '../i18n/translations';
import {
  calculateEMA,
  calculateRSI,
  calculateTradeFinancials,
  calculateVWAP,
} from '../utils/calculations';
import { roundToDecimals, syncAssetWithLiveData } from '../utils/liveMarketSync';

interface InteractiveChartPanelProps {
  assets: MarketAsset[];
  selectedAsset: MarketAsset;
  onSelectAsset: (asset: MarketAsset) => void;
  onOpenSearchModal?: () => void;
  onSendToJournal?: (preset: JournalDraftPreset) => void;
  feedStatus?: {
    connected: boolean;
    sourceLabel: string;
    updatedAtIso: string | null;
  };
  lang: AppLanguage;
}

const TIMEFRAMES: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily', '1W'];

function toTvInterval(tf: Timeframe): string {
  if (tf === '5m') return '5';
  if (tf === '15m') return '15';
  if (tf === '30m') return '30';
  if (tf === '1H') return '60';
  if (tf === '4H') return '240';
  if (tf === '1W') return 'W';
  return 'D';
}

export const InteractiveChartPanel: React.FC<InteractiveChartPanelProps> = ({
  assets,
  selectedAsset,
  onSelectAsset,
  onOpenSearchModal,
  onSendToJournal,
  feedStatus,
  lang,
}) => {
  const t = getTranslations(lang);
  const [timeframe, setTimeframe] = useState<Timeframe>(selectedAsset.timeframe);
  const [showEma, setShowEma] = useState(true);
  const [showVwap, setShowVwap] = useState(true);
  const [showVolume, setShowVolume] = useState(true);
  const [showRsi, setShowRsi] = useState(true);
  const [chartMode, setChartMode] = useState<'terminal' | 'tradingview'>('tradingview');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoverPrice, setHoverPrice] = useState<number | null>(null);
  const [liveCandlesByKey, setLiveCandlesByKey] = useState<
    Record<string, CandleBar[]>
  >({});
  const tvContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTimeframe(selectedAsset.timeframe);
    setHoverIdx(null);
    setHoverPrice(null);
  }, [selectedAsset.symbol, selectedAsset.timeframe]);

  useEffect(() => {
    const cacheKey = `${selectedAsset.symbol}:${timeframe}`;
    const controller = new AbortController();
    let active = true;

    const loadCandles = async () => {
      try {
        const res = await fetch(
          `/api/market-candles?symbol=${encodeURIComponent(selectedAsset.symbol)}&timeframe=${encodeURIComponent(timeframe)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const json = (await res.json()) as { bars?: CandleBar[] };
        if (active && Array.isArray(json.bars) && json.bars.length >= 10) {
          const fetchedBars = json.bars;
          setLiveCandlesByKey((prev) => ({ ...prev, [cacheKey]: fetchedBars }));
        }
      } catch {
        // Keep deterministic anchored bars if network fails or request aborted
      }
    };

    void loadCandles();
    const timer = window.setInterval(() => {
      void loadCandles();
    }, 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller.abort();
    };
  }, [selectedAsset.symbol, timeframe]);

  // Mount official TradingView widget script only when the user explicitly toggles TradingView mode
  useEffect(() => {
    if (chartMode !== 'tradingview' || !tvContainerRef.current) return;
    const container = tvContainerRef.current;
    container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'tradingview-widget-container relative h-full w-full';

    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget-container__widget h-full w-full';
    wrapper.appendChild(widgetDiv);

    const script = document.createElement('script');
    script.src =
      'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;
    script.text = JSON.stringify({
      autosize: true,
      symbol: selectedAsset.tvSymbol,
      interval: toTvInterval(timeframe),
      timezone: 'Europe/Rome',
      theme: 'dark',
      style: '1',
      locale: lang,
      backgroundColor: 'rgba(5, 5, 7, 1)',
      gridColor: 'rgba(212, 175, 55, 0.06)',
      hide_top_toolbar: false,
      hide_legend: false,
      allow_symbol_change: true,
      save_image: false,
      studies: [
        ...(showEma ? ['MASimple@tv-basicstudies'] : []),
        ...(showRsi ? ['RSI@tv-basicstudies'] : []),
        ...(showVwap ? ['VWAP@tv-basicstudies'] : []),
      ],
      support_host: 'https://www.tradingview.com',
    });
    wrapper.appendChild(script);
    container.appendChild(wrapper);

    return () => {
      container.innerHTML = '';
    };
  }, [chartMode, selectedAsset.tvSymbol, timeframe, showEma, showRsi, showVwap, lang]);

  const candleKey = `${selectedAsset.symbol}:${timeframe}`;
  const bars = useMemo(() => {
    const live = liveCandlesByKey[candleKey];
    if (live && live.length >= 10) {
      return live;
    }
    return generateDeterministicCandles(selectedAsset, timeframe, 46);
  }, [liveCandlesByKey, candleKey, selectedAsset, timeframe]);

  const activeTfAsset = useMemo(() => {
    const synced = syncAssetWithLiveData(
      selectedAsset,
      {
        price: selectedAsset.price,
        changePct24h: selectedAsset.changePct24h,
        bars,
      },
      timeframe
    );
    return localizeAsset(synced, lang);
  }, [selectedAsset, bars, timeframe, lang]);

  const closes = useMemo(() => bars.map((b) => b.close), [bars]);
  const ema20 = useMemo(() => calculateEMA(closes, 20), [closes]);
  const ema50 = useMemo(() => calculateEMA(closes, 50), [closes]);
  const vwap = useMemo(() => calculateVWAP(bars), [bars]);
  const rsiSeries = useMemo(() => calculateRSI(closes, 14), [closes]);

  const safeHoverIdx =
    hoverIdx !== null && hoverIdx < bars.length ? hoverIdx : null;
  const activeIdx = safeHoverIdx !== null ? safeHoverIdx : bars.length - 1;
  const activeBar = bars[activeIdx];
  const activeRsi = rsiSeries[activeIdx] ?? activeTfAsset.rsi14;

  // SVG Geometry calculations
  const width = 920;
  const priceHeight = showRsi ? 290 : 360;
  const rsiHeight = showRsi ? 86 : 0;
  const xAxisH = 22;
  const totalHeight = priceHeight + (showRsi ? rsiHeight + 18 : 0) + xAxisH;
  const padLeft = 14;
  const padRight = 84;
  const padTop = 16;
  const volumeBandH = showVolume ? 42 : 0;
  const candleBottom = priceHeight - (showVolume ? volumeBandH + 10 : 12);
  const chartW = width - padLeft - padRight;

  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    let minP = activeTfAsset.price;
    let maxP = activeTfAsset.price;
    let maxV = 1;
    bars.forEach((b) => {
      if (b.low < minP) minP = b.low;
      if (b.high > maxP) maxP = b.high;
      if (b.volume > maxV) maxV = b.volume;
    });
    if (activeTfAsset.invalidationLevel > 0) {
      minP = Math.min(minP, activeTfAsset.invalidationLevel);
      maxP = Math.max(maxP, activeTfAsset.invalidationLevel);
    }
    if (activeTfAsset.targetZone > 0) {
      minP = Math.min(minP, activeTfAsset.targetZone);
      maxP = Math.max(maxP, activeTfAsset.targetZone);
    }
    const span = maxP - minP || activeTfAsset.price * 0.01;
    return { minPrice: minP - span * 0.12, maxPrice: maxP + span * 0.12, maxVol: maxV };
  }, [bars, activeTfAsset]);

  const yForPrice = (p: number) => {
    const ratio = (p - minPrice) / (maxPrice - minPrice || 1);
    return padTop + (1 - ratio) * (candleBottom - padTop);
  };

  const priceForY = (y: number) => {
    const spanY = Math.max(1, candleBottom - padTop);
    const ratio = 1 - (y - padTop) / spanY;
    return minPrice + ratio * (maxPrice - minPrice);
  };

  const xForIndex = (i: number) => {
    const step = chartW / bars.length;
    return padLeft + i * step + step / 2;
  };

  const buildLinePath = (series: number[]) =>
    series
      .map(
        (val, i) =>
          `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForPrice(val).toFixed(1)}`
      )
      .join(' ');

  const rsiTop = priceHeight + 18;
  const yForRsi = (val: number) =>
    rsiTop + (1 - Math.min(100, Math.max(0, val)) / 100) * (rsiHeight - 10);

  const rsiPath = rsiSeries
    .map(
      (val, i) =>
        `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForRsi(val).toFixed(1)}`
    )
    .join(' ');

  const fmt = (n: number) => n.toFixed(activeTfAsset.decimals);

  // Key Numbers calculation for trader cockpit (HUD)
  const isPosChange = activeTfAsset.changePct24h >= 0;
  const changePoints = (activeTfAsset.price * activeTfAsset.changePct24h) / 100;
  const dayHigh =
    bars.length > 0
      ? Math.max(...bars.map((b) => b.high), activeTfAsset.price)
      : activeTfAsset.price * 1.006;
  const dayLow =
    bars.length > 0
      ? Math.min(...bars.map((b) => b.low), activeTfAsset.price)
      : activeTfAsset.price * 0.994;
  const slDist = Math.abs(activeTfAsset.price - activeTfAsset.invalidationLevel);
  const slDistPct =
    activeTfAsset.price > 0 ? (slDist / activeTfAsset.price) * 100 : 0;
  const tpDist = Math.abs(activeTfAsset.targetZone - activeTfAsset.price);
  const tpDistPct =
    activeTfAsset.price > 0 ? (tpDist / activeTfAsset.price) * 100 : 0;
  const confluenceMetCount = activeTfAsset.conditions.filter((c) => c.met).length;

  // Multi-Timeframe Entry / Exit / TP / SL calculation
  const tradeDirection: 'Rialzista' | 'Ribassista' =
    activeTfAsset.bias === 'Ribassista' ? 'Ribassista' : 'Rialzista';
  const entryPrice = activeTfAsset.price;
  const stopLossPrice = activeTfAsset.invalidationLevel;
  const takeProfitPrice = activeTfAsset.targetZone;
  const partialExitPrice = roundToDecimals(
    entryPrice + (takeProfitPrice - entryPrice) * 0.55,
    activeTfAsset.decimals
  );

  const levelFinancials = useMemo(
    () =>
      calculateTradeFinancials({
        asset: activeTfAsset,
        direction: tradeDirection,
        entryPrice,
        comparePrice: takeProfitPrice,
        stopLoss: stopLossPrice,
        takeProfit: takeProfitPrice,
        lots: activeTfAsset.category === 'Forex' ? 0.1 : 1,
        assets,
      }),
    [activeTfAsset, tradeDirection, entryPrice, takeProfitPrice, stopLossPrice, assets]
  );

  const partialFinancials = useMemo(
    () =>
      calculateTradeFinancials({
        asset: activeTfAsset,
        direction: tradeDirection,
        entryPrice,
        comparePrice: partialExitPrice,
        stopLoss: stopLossPrice,
        takeProfit: partialExitPrice,
        lots: activeTfAsset.category === 'Forex' ? 0.1 : 1,
        assets,
      }),
    [activeTfAsset, tradeDirection, entryPrice, partialExitPrice, stopLossPrice, assets]
  );

  return (
    <section
      aria-label={t.chart.ariaLabel}
      className="obsidian-panel rounded-xl p-4 sm:p-5"
    >
      {/* Quick Symbol Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenSearchModal && (
            <button
              type="button"
              onClick={onOpenSearchModal}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 border border-[#59F6DB]/40 text-xs font-semibold text-[#59F6DB] flex items-center gap-1.5 shrink-0 transition-colors"
              title="Sfoglia Categorie & Simboli (MT5)"
            >
              <Folder className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Folders'
                  : lang === 'es'
                  ? 'Carpetas'
                  : 'Cartelle'}
              </span>
            </button>
          )}
          {(() => {
            const topSlice = assets.slice(0, 10);
            const stripAssets = topSlice.some(
              (a) => a.symbol === selectedAsset.symbol
            )
              ? topSlice
              : [selectedAsset, ...topSlice.slice(0, 9)];
            return stripAssets.map((asset) => {
              const isSelected = asset.symbol === selectedAsset.symbol;
              return (
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  key={asset.symbol}
                  type="button"
                  onClick={() => onSelectAsset(asset)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all flex items-center gap-2 ${
                    isSelected
                      ? 'bg-[#59F6DB]/18 text-[#59F6DB] border border-[#59F6DB]/60 '
                      : 'bg-[#080E1B] text-[#A3B4CD] border border-white/[0.08] hover:text-[#F1F6FF] hover:border-white/[0.12]'
                  }`}
                >
                  <span className="font-mono font-semibold">{asset.symbol}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      asset.changePct24h >= 0
                        ? 'text-[#22C55E]'
                        : 'text-[#EF4444]'
                    }`}
                  >
                    {asset.changePct24h >= 0 ? '+' : ''}
                    {asset.changePct24h.toFixed(2)}%
                  </span>
                </motion.button>
              );
            });
          })()}
        </div>

        {/* Chart Engine Switcher */}
        <div className="flex items-center gap-2 self-start lg:self-auto">
          <div className="inline-flex rounded-lg bg-[#080E1B] p-1 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setChartMode('terminal')}
              className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                chartMode === 'terminal'
                  ? 'bg-[#59F6DB]/20 text-[#59F6DB] border border-white/[0.12]'
                  : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              {t.chart.interactiveMode}
            </button>
            <button
              type="button"
              onClick={() => setChartMode('tradingview')}
              className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                chartMode === 'tradingview'
                  ? 'bg-[#59F6DB]/20 text-[#59F6DB] border border-white/[0.12]'
                  : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              <span>{t.chart.tvMode}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Asset Header + Timeframes + Indicators */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 py-4">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <div className="flex items-center gap-2">
            <CandlestickChart
              className="h-5 w-5 text-[#59F6DB] shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-lg sm:text-xl font-semibold text-[#F1F6FF] font-mono">
              {selectedAsset.symbol}
            </h2>
            {onOpenSearchModal && (
              <button
                type="button"
                onClick={onOpenSearchModal}
                className="p-1 rounded-md bg-[#59F6DB]/15 hover:bg-[#59F6DB]/30 text-[#59F6DB] border border-white/[0.12] transition-colors"
                title="Cerca o cambia simbolo"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <span className="text-sm text-[#A3B4CD]">{selectedAsset.name}</span>
          </div>
          <div className="flex items-baseline gap-2.5 text-sm">
            <span className="font-mono text-lg font-semibold text-[#59F6DB] tabular-nums">
              {fmt(selectedAsset.price)}
            </span>
            <span
              className={`font-mono text-xs font-medium tabular-nums ${
                selectedAsset.changePct24h >= 0
                  ? 'text-[#22C55E]'
                  : 'text-[#EF4444]'
              }`}
            >
              {selectedAsset.changePct24h >= 0 ? '+' : ''}
              {selectedAsset.changePct24h.toFixed(2)}%
            </span>
            <span className="text-xs text-[#A3B4CD]">·</span>
            <span className="text-xs text-[#A3B4CD]">
              {t.chart.scenarioPrefix} {tBias(activeTfAsset.bias, lang)}
            </span>
          </div>
          <div className="w-full flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-[#A3B4CD] pt-0.5">
            {feedStatus?.connected ? (
              <>
                <span className="text-[#4ADE80] font-semibold">DATI REALI</span>
                <span>· Fonte: {feedStatus.sourceLabel}</span>
                <span>
                  · Agg.:{' '}
                  {feedStatus.updatedAtIso
                    ? new Date(feedStatus.updatedAtIso).toLocaleTimeString('it-IT')
                    : '—'}
                </span>
                <span>· Ritardo indicativo ~5s</span>
                <span className="text-[#A3B4CD]">· Solo analisi/demo (soldi finti)</span>
              </>
            ) : (
              <span className="text-[#59F6DB]">
                SIMULAZIONE DIDATTICA · Feed di mercato reale non connesso (prezzi statici a scopo di studio)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Timeframe Selector */}
          <div
            className="inline-flex flex-wrap rounded-lg bg-[#080E1B] p-1 border border-white/[0.08]"
            role="group"
            aria-label={t.chart.timeframeAria}
          >
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`min-h-[36px] px-2.5 py-1 rounded-md text-xs font-mono font-medium whitespace-nowrap shrink-0 transition-all ${
                  timeframe === tf
                    ? 'gold-metallic-btn font-semibold'
                    : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Indicator Toggles */}
          <div
            className="inline-flex items-center gap-1 rounded-lg bg-[#080E1B] p-1 border border-white/[0.08]"
            role="group"
            aria-label={t.chart.indicatorsAria}
          >
            <Layers
              className="h-3.5 w-3.5 text-[#59F6DB] mx-1.5 shrink-0"
              aria-hidden="true"
            />
            <button
              type="button"
              aria-pressed={showEma}
              onClick={() => setShowEma((v) => !v)}
              className={`min-h-[36px] px-2.5 py-1 rounded-md text-xs font-mono whitespace-nowrap shrink-0 transition-colors ${
                showEma
                  ? 'bg-[#60A5FA]/15 text-[#93C5FD] border border-[#60A5FA]/30'
                  : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              EMA 20/50
            </button>
            <button
              type="button"
              aria-pressed={showVwap}
              onClick={() => setShowVwap((v) => !v)}
              className={`min-h-[36px] px-2.5 py-1 rounded-md text-xs font-mono whitespace-nowrap shrink-0 transition-colors ${
                showVwap
                  ? 'bg-[#59F6DB]/20 text-[#59F6DB] border border-[#59F6DB]/40'
                  : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              VWAP
            </button>
            <button
              type="button"
              aria-pressed={showVolume}
              onClick={() => setShowVolume((v) => !v)}
              className={`min-h-[36px] px-2.5 py-1 rounded-md text-xs font-mono whitespace-nowrap shrink-0 transition-colors ${
                showVolume
                  ? 'bg-[#94A3B8]/15 text-[#E2E8F0] border border-[#94A3B8]/30'
                  : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              VOL
            </button>
            <button
              type="button"
              aria-pressed={showRsi}
              onClick={() => setShowRsi((v) => !v)}
              className={`min-h-[36px] px-2.5 py-1 rounded-md text-xs font-mono whitespace-nowrap shrink-0 transition-colors ${
                showRsi
                  ? 'bg-[#22C55E]/15 text-[#4ADE80] border border-[#22C55E]/30'
                  : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              RSI(14)
            </button>
          </div>
        </div>
      </div>

      {/* Honest Data Transparency Strip */}
      <div className="mb-3 px-3 py-2 rounded-xl bg-[#07080D] border border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A3B4CD]">
        <span className="font-mono flex items-center gap-2">
          {chartMode === 'tradingview' ? (
            'Widget ufficiale TradingView · Dati live forniti direttamente da TradingView'
          ) : feedStatus?.connected ? (
            <>
              <span className="inline-block h-2 w-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
              <span>
                {`Fonte: ${feedStatus.sourceLabel} · Agg.: ${feedStatus.updatedAtIso ? new Date(feedStatus.updatedAtIso).toLocaleTimeString('it-IT') : '—'}`}
              </span>
            </>
          ) : (
            'Dati statici/didattici: candele e livelli generati a scopo formativo (per quotazioni live usa la scheda TradingView)'
          )}
        </span>
        <span className="text-[10px] font-mono text-[#59F6DB]">
          Studio Tecnico Didattico
        </span>
      </div>

      {/* Trader Key Numbers HUD (Heads-Up Display Cockpit) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 p-3 rounded-xl bg-[#07080D] border border-white/[0.08] mb-4">
        {/* Metric 1: Prezzo */}
        <div className="p-2.5 rounded-xl bg-[#040508] border border-white/[0.08]">
          <span className="text-[10px] font-mono text-[#A3B4CD] uppercase tracking-wider block">
            {feedStatus?.connected && feedStatus.sourceLabel.includes('TradingView')
              ? (lang === 'en' ? 'TradingView Price' : lang === 'es' ? 'Precio TradingView' : 'Prezzo TradingView')
              : (lang === 'en' ? 'Indicative Price' : lang === 'es' ? 'Precio Orientativo' : 'Prezzo Indicativo')}
          </span>
          <div className="mt-0.5 font-mono text-sm sm:text-base font-bold text-[#59F6DB] tabular-nums">
            {fmt(selectedAsset.price)}
          </div>
        </div>

        {/* Metric 2: 24h Change */}
        <div className="p-2.5 rounded-xl bg-[#040508] border border-white/[0.08]">
          <span className="text-[10px] font-mono text-[#A3B4CD] uppercase tracking-wider block">
            {lang === 'en' ? '24h Change' : lang === 'es' ? 'Variación 24h' : 'Variazione 24h'}
          </span>
          <div className={`font-mono text-xs sm:text-sm font-bold mt-0.5 tabular-nums ${isPosChange ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
            {isPosChange ? '+' : ''}{changePoints.toFixed(selectedAsset.decimals)} ({isPosChange ? '+' : ''}{selectedAsset.changePct24h.toFixed(2)}%)
          </div>
        </div>

        {/* Metric 3: Range 24h (Max / Min) */}
        <div className="p-2.5 rounded-xl bg-[#040508] border border-white/[0.08]">
          <span className="text-[10px] font-mono text-[#A3B4CD] uppercase tracking-wider block">
            {lang === 'en' ? 'Day Range (H / L)' : lang === 'es' ? 'Rango Día (H / L)' : 'Range 24h (Max / Min)'}
          </span>
          <div className="font-mono text-xs font-semibold mt-1 text-[#F1F6FF] tabular-nums flex items-center justify-between">
            <span className="text-[#22C55E]">H: {fmt(dayHigh)}</span>
            <span className="text-[#EF4444]">L: {fmt(dayLow)}</span>
          </div>
        </div>

        {/* Metric 4: Stop Loss (Invalidation) */}
        <div className="p-2.5 rounded-xl bg-[#040508] border border-[#EF4444]/25">
          <span className="text-[10px] font-mono text-[#EF4444] uppercase tracking-wider block">
            Stop Loss (SL)
          </span>
          <div className="font-mono text-xs sm:text-sm font-bold mt-0.5 text-[#FF8AA3] tabular-nums">
            {fmt(activeTfAsset.invalidationLevel)} <span className="text-[10px] text-[#A3B4CD] font-normal">(-{levelFinancials.slPips}p · -{slDistPct.toFixed(1)}%)</span>
          </div>
        </div>

        {/* Metric 5: Target Zone (Take Profit) */}
        <div className="p-2.5 rounded-xl bg-[#040508] border border-[#22C55E]/25">
          <span className="text-[10px] font-mono text-[#22C55E] uppercase tracking-wider block">
            Take Profit (TP)
          </span>
          <div className="font-mono text-xs sm:text-sm font-bold mt-0.5 text-[#57EDC4] tabular-nums">
            {fmt(activeTfAsset.targetZone)} <span className="text-[10px] text-[#A3B4CD] font-normal">(+{levelFinancials.tpPips}p · +{tpDistPct.toFixed(1)}%)</span>
          </div>
        </div>

        {/* Metric 6: R:R & Confluence */}
        <div className="p-2.5 rounded-xl bg-[#040508] border border-white/[0.08]">
          <span className="text-[10px] font-mono text-[#59F6DB] uppercase tracking-wider block">
            {lang === 'en' ? 'R:R & Confluence' : lang === 'es' ? 'R:R y Confluencia' : 'R:R & Confluenza'}
          </span>
          <div className="flex items-center justify-between mt-0.5 tabular-nums">
            <span className="font-mono text-xs sm:text-sm font-bold text-[#59F6DB]">
              1 : {activeTfAsset.theoreticalRR.toFixed(1)}
            </span>
            <span className="text-[11px] font-mono text-[#59F6DB]">
              {confluenceMetCount}/5 · {timeframe}
            </span>
          </div>
        </div>
      </div>

      {chartMode === 'tradingview' ? (
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.08] text-xs text-[#A3B4CD]">
            <span className="truncate">
              {t.chart.tvWidgetHeader} ({selectedAsset.tvSymbol} · {timeframe})
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <a
                href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(selectedAsset.tvSymbol)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#59F6DB] hover:underline font-medium inline-flex items-center gap-1"
              >
                <span>TradingView ↗</span>
              </a>
              <button
                type="button"
                onClick={() => setChartMode('terminal')}
                className="text-[#A3B4CD] hover:text-[#F1F6FF] font-medium"
              >
                {t.chart.backToInternal}
              </button>
            </div>
          </div>
          <div
            ref={tvContainerRef}
            className="h-[400px] w-full"
            data-testid="tradingview-widget-container"
          />
        </div>
      ) : (
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3">
          {/* OHLC Live Hover Bar + Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[#59F6DB]/10 text-xs font-mono tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[#A3B4CD]">
              <span className="text-[#F1F6FF]">{activeBar?.timeLabel}</span>
              <span>
                O <strong className="text-[#F1F6FF]">{fmt(activeBar.open)}</strong>
              </span>
              <span>
                H <strong className="text-[#22C55E]">{fmt(activeBar.high)}</strong>
              </span>
              <span>
                L <strong className="text-[#EF4444]">{fmt(activeBar.low)}</strong>
              </span>
              <span>
                C <strong className="text-[#F1F6FF]">{fmt(activeBar.close)}</strong>
              </span>
              {showVolume && (
                <span>
                  V <strong className="text-[#CBD5E1]">{activeBar.volume.toLocaleString()}</strong>
                </span>
              )}
              {showEma && (
                <span className="text-[#93C5FD]">
                  EMA20 {fmt(ema20[activeIdx] ?? activeBar.close)}
                </span>
              )}
              {showRsi && (
                <span>
                  RSI(14){' '}
                  <strong className="text-[#59F6DB]">
                    {activeRsi.toFixed(1)}
                  </strong>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
              <span className="text-[#59F6DB] whitespace-nowrap">
                {t.chart.observationLabel} {activeTfAsset.observationZone}
              </span>
              <span className="text-[#22C55E] whitespace-nowrap">
                TP: {fmt(activeTfAsset.targetZone)}
              </span>
              <span className="text-[#EF4444] whitespace-nowrap">
                SL: {fmt(activeTfAsset.invalidationLevel)}
              </span>
            </div>
          </div>

          {/* Interactive SVG Candlestick + Volume + Indicators Chart */}
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${width} ${totalHeight}`}
              className="w-full h-auto max-h-[430px] select-none cursor-crosshair"
              role="img"
              aria-label={`${t.chart.svgAria} ${selectedAsset.symbol} (${timeframe})`}
              data-testid="interactive-candlestick-svg"
              onMouseLeave={() => {
                setHoverIdx(null);
                setHoverPrice(null);
              }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) return;
                const svgX = ((e.clientX - rect.left) / rect.width) * width;
                const svgY = ((e.clientY - rect.top) / rect.height) * totalHeight;
                const relX = svgX - padLeft;
                if (relX >= 0 && relX <= chartW) {
                  const idx = Math.floor((relX / chartW) * bars.length);
                  const clamped = Math.max(0, Math.min(bars.length - 1, idx));
                  setHoverIdx(clamped);
                }
                if (svgY >= padTop && svgY <= candleBottom) {
                  setHoverPrice(priceForY(svgY));
                } else {
                  setHoverPrice(null);
                }
              }}
            >
              {/* Horizontal Grid Lines & Right Axis */}
              {[0, 0.25, 0.5, 0.75, 1].map((tStep) => {
                const p = minPrice + (1 - tStep) * (maxPrice - minPrice);
                const y = yForPrice(p);
                return (
                  <g key={tStep}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="rgba(212,175,55,0.08)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={width - padRight + 8}
                      y={y + 4}
                      fill="#8EA2BF"
                      fontSize="12"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {fmt(p)}
                    </text>
                  </g>
                );
              })}

              <motion.g
                key={`${selectedAsset.symbol}-${timeframe}`}
                initial={{ opacity: 0.35, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* Invalidation (SL), Key Level & Take Profit (TP) Technical Reference Lines */}
                {activeTfAsset.targetZone >= minPrice &&
                  activeTfAsset.targetZone <= maxPrice && (
                    <g>
                      <line
                        x1={padLeft}
                        y1={yForPrice(activeTfAsset.targetZone)}
                        x2={width - padRight}
                        y2={yForPrice(activeTfAsset.targetZone)}
                        stroke="#22C55E"
                        strokeOpacity="0.72"
                        strokeWidth="1.2"
                        strokeDasharray="5 4"
                      />
                      <text
                        x={padLeft + 6}
                        y={yForPrice(activeTfAsset.targetZone) - 4}
                        fill="#4ADE80"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        TP ({timeframe}): {fmt(activeTfAsset.targetZone)}
                      </text>
                    </g>
                  )}

                {activeTfAsset.invalidationLevel >= minPrice &&
                  activeTfAsset.invalidationLevel <= maxPrice && (
                    <g>
                      <line
                        x1={padLeft}
                        y1={yForPrice(activeTfAsset.invalidationLevel)}
                        x2={width - padRight}
                        y2={yForPrice(activeTfAsset.invalidationLevel)}
                        stroke="#EF4444"
                        strokeOpacity="0.72"
                        strokeWidth="1.2"
                        strokeDasharray="5 4"
                      />
                      <text
                        x={padLeft + 6}
                        y={yForPrice(activeTfAsset.invalidationLevel) - 4}
                        fill="#FF8AA3"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        SL ({timeframe}): {fmt(activeTfAsset.invalidationLevel)}
                      </text>
                    </g>
                  )}

                {activeTfAsset.staticResistance[0] >= minPrice &&
                  activeTfAsset.staticResistance[0] <= maxPrice && (
                    <g>
                      <line
                        x1={padLeft}
                        y1={yForPrice(activeTfAsset.staticResistance[0])}
                        x2={width - padRight}
                        y2={yForPrice(activeTfAsset.staticResistance[0])}
                        stroke="#59F6DB"
                        strokeOpacity="0.55"
                        strokeWidth="1"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={padLeft + 6}
                        y={yForPrice(activeTfAsset.staticResistance[0]) - 4}
                        fill="#59F6DB"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {t.chart.keyLevelLabel} {fmt(activeTfAsset.staticResistance[0])}
                      </text>
                    </g>
                  )}

                {/* VWAP & EMAs */}
                {showVwap && (
                  <path
                    d={buildLinePath(vwap)}
                    fill="none"
                    stroke="#59F6DB"
                    strokeWidth="1.6"
                    strokeOpacity="0.9"
                  />
                )}
                {showEma && (
                  <>
                    <path
                      d={buildLinePath(ema50)}
                      fill="none"
                      stroke="#C084FC"
                      strokeWidth="1.4"
                      strokeOpacity="0.72"
                    />
                    <path
                      d={buildLinePath(ema20)}
                      fill="none"
                      stroke="#60A5FA"
                      strokeWidth="1.6"
                      strokeOpacity="0.9"
                    />
                  </>
                )}

                {/* Volume Histogram inside Price Pane Footer */}
                {showVolume &&
                  bars.map((bar, i) => {
                    const cx = xForIndex(i);
                    const step = chartW / bars.length;
                    const barW = Math.max(3, Math.min(10, step * 0.52));
                    const isBull = bar.close >= bar.open;
                    const vH = Math.max(2, (bar.volume / maxVol) * volumeBandH);
                    const vY = priceHeight - 6 - vH;
                    return (
                      <rect
                        key={`vol-${i}`}
                        x={cx - barW / 2}
                        y={vY}
                        width={barW}
                        height={vH}
                        rx="1"
                        fill={isBull ? '#22C55E' : '#EF4444'}
                        fillOpacity={hoverIdx === i ? 0.55 : 0.24}
                      />
                    );
                  })}

                {/* Candlesticks */}
                {bars.map((bar, i) => {
                  const cx = xForIndex(i);
                  const step = chartW / bars.length;
                  const candleW = Math.max(4, Math.min(11, step * 0.58));
                  const isBull = bar.close >= bar.open;
                  const color = isBull ? '#22C55E' : '#EF4444';
                  const topY = yForPrice(Math.max(bar.open, bar.close));
                  const botY = yForPrice(Math.min(bar.open, bar.close));
                  const bodyH = Math.max(2, botY - topY);
                  const highY = yForPrice(bar.high);
                  const lowY = yForPrice(bar.low);
                  const isActive = hoverIdx === i;

                  return (
                    <g
                      key={bar.timeLabel + i}
                      onMouseEnter={() => setHoverIdx(i)}
                      className="cursor-crosshair"
                    >
                      {isActive && (
                        <line
                          x1={cx}
                          y1={padTop}
                          x2={cx}
                          y2={totalHeight - xAxisH}
                          stroke="rgba(245,215,127,0.38)"
                          strokeDasharray="3 3"
                        />
                      )}
                      <rect
                        x={cx - step / 2}
                        y={padTop}
                        width={step}
                        height={priceHeight - padTop}
                        fill="transparent"
                      />
                      <line
                        x1={cx}
                        y1={highY}
                        x2={cx}
                        y2={lowY}
                        stroke={color}
                        strokeWidth="1.3"
                      />
                      <rect
                        x={cx - candleW / 2}
                        y={topY}
                        width={candleW}
                        height={bodyH}
                        rx="1"
                        fill={color}
                        fillOpacity={isActive ? 1 : isBull ? 0.92 : 0.85}
                      />
                    </g>
                  );
                })}

                {/* Live Spot Price Horizontal Reference Line + Tag */}
                <g>
                  <line
                    x1={padLeft}
                    y1={yForPrice(selectedAsset.price)}
                    x2={width - padRight}
                    y2={yForPrice(selectedAsset.price)}
                    stroke="#59F6DB"
                    strokeOpacity="0.45"
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />
                  <rect
                    x={width - padRight + 2}
                    y={yForPrice(selectedAsset.price) - 9}
                    width={padRight - 6}
                    height={18}
                    rx="4"
                    fill="#59F6DB"
                  />
                  <text
                    x={width - padRight + 8}
                    y={yForPrice(selectedAsset.price) + 4}
                    fill="#060A14"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {fmt(selectedAsset.price)}
                  </text>
                </g>

                {/* Hover Horizontal Cursor Line + Cursor Right-Axis Tag */}
                {hoverPrice !== null && (
                  <g pointerEvents="none">
                    <line
                      x1={padLeft}
                      y1={yForPrice(hoverPrice)}
                      x2={width - padRight}
                      y2={yForPrice(hoverPrice)}
                      stroke="rgba(248,246,240,0.35)"
                      strokeDasharray="3 3"
                    />
                    <rect
                      x={width - padRight + 2}
                      y={yForPrice(hoverPrice) - 9}
                      width={padRight - 6}
                      height={18}
                      rx="4"
                      fill="#1E293B"
                      stroke="rgba(248,246,240,0.3)"
                    />
                    <text
                      x={width - padRight + 8}
                      y={yForPrice(hoverPrice) + 4}
                      fill="#F1F6FF"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {fmt(hoverPrice)}
                    </text>
                  </g>
                )}

                {/* RSI Sub-Panel */}
                {showRsi && (
                  <g>
                    <line
                      x1={padLeft}
                      y1={rsiTop - 6}
                      x2={width - padRight}
                      y2={rsiTop - 6}
                      stroke="rgba(212,175,55,0.14)"
                    />
                    {[70, 50, 30].map((lvl) => (
                      <g key={lvl}>
                        <line
                          x1={padLeft}
                          y1={yForRsi(lvl)}
                          x2={width - padRight}
                          y2={yForRsi(lvl)}
                          stroke="rgba(212,175,55,0.08)"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={width - padRight + 8}
                          y={yForRsi(lvl) + 3}
                          fill="#8EA2BF"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {lvl}
                        </text>
                      </g>
                    ))}
                    <path
                      d={rsiPath}
                      fill="none"
                      stroke="#59F6DB"
                      strokeWidth="1.6"
                    />
                    <text
                      x={padLeft + 4}
                      y={rsiTop + 10}
                      fill="#59F6DB"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      RSI(14): {activeRsi.toFixed(1)}
                    </text>
                  </g>
                )}

                {/* X-Axis Timestamps */}
                <g>
                  <line
                    x1={padLeft}
                    y1={totalHeight - xAxisH}
                    x2={width - padRight}
                    y2={totalHeight - xAxisH}
                    stroke="rgba(212,175,55,0.12)"
                  />
                  {[0, 0.25, 0.5, 0.75, 1].map((frac, tIdx) => {
                    const idx = Math.min(
                      bars.length - 1,
                      Math.round(frac * (bars.length - 1))
                    );
                    const b = bars[idx];
                    if (!b) return null;
                    return (
                      <text
                        key={`xt-${tIdx}`}
                        x={xForIndex(idx)}
                        y={totalHeight - 6}
                        textAnchor={
                          tIdx === 0 ? 'start' : tIdx === 4 ? 'end' : 'middle'
                        }
                        fill="#8EA2BF"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {b.timeLabel}
                      </text>
                    );
                  })}
                </g>
              </motion.g>
            </svg>
          </div>
        </div>
      )}

      {/* Multi-Timeframe Chart Reading: Entry · Exit · TP · SL */}
      <div
        data-testid="chart-levels-cockpit"
        className="mt-4 rounded-xl bg-[#08090F] border border-white/[0.08] p-4 space-y-3"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                tradeDirection === 'Rialzista'
                  ? 'bg-[#22C55E]/15 text-[#4ADE80] border-[#22C55E]/35'
                  : 'bg-[#EF4444]/15 text-[#FF8AA3] border-[#EF4444]/35'
              }`}
            >
              {tradeDirection === 'Rialzista' ? (
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {tradeDirection === 'Rialzista' ? 'LONG · RIALZISTA' : 'SHORT · RIBASSISTA'}
              </span>
            </span>
            <span className="text-xs font-mono px-2 py-1 rounded-lg bg-[#59F6DB]/15 text-[#59F6DB] border border-white/[0.12]">
              TF {timeframe}
            </span>
            <span className="text-xs text-[#A3B4CD]">
              {tStructure(activeTfAsset.structure, lang)} ·{' '}
              <span className="text-[#F1F6FF] font-mono">
                1 pip = {levelFinancials.pipValuePerLotEur.toFixed(2)}€/lotto
              </span>
            </span>
          </div>

          {onSendToJournal && (
            <button
              type="button"
              data-testid="send-chart-to-journal-btn"
              onClick={() =>
                onSendToJournal({
                  symbol: activeTfAsset.symbol,
                  market: activeTfAsset.category,
                  timeframe,
                  direction: tradeDirection,
                  entryPrice,
                  stopLoss: stopLossPrice,
                  takeProfit: takeProfitPrice,
                  exitPrice: takeProfitPrice,
                  notes: `Setup ${timeframe} (${tStructure(activeTfAsset.structure, lang)}) · Zona: ${activeTfAsset.observationZone}`,
                })
              }
              className="gold-metallic-btn min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 shrink-0"
            >
              <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Send to Trading Journal'
                  : lang === 'es'
                    ? 'Enviar al Trading Journal'
                    : 'Invia al Trading Journal'}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Card 1: Ingresso */}
          <div className="p-3 rounded-xl bg-[#060B15] border border-white/[0.08]">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#59F6DB] block">
              {lang === 'en' ? 'Entry Zone' : lang === 'es' ? 'Entrada' : 'Ingresso (Entry)'}
            </span>
            <div className="font-mono text-base font-bold text-[#F1F6FF] mt-0.5 tabular-nums">
              {fmt(entryPrice)}
            </div>
            <div className="text-[11px] text-[#A3B4CD] font-mono mt-0.5 truncate">
              Zona: {activeTfAsset.observationZone}
            </div>
          </div>

          {/* Card 2: Uscita / TP1 Parziale */}
          <div className="p-3 rounded-xl bg-[#060B15] border border-[#60A5FA]/30">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#93C5FD] block">
              {lang === 'en' ? 'Partial Exit (TP1)' : lang === 'es' ? 'Salida Parcial (TP1)' : 'Uscita / TP1'}
            </span>
            <div className="font-mono text-base font-bold text-[#93C5FD] mt-0.5 tabular-nums">
              {fmt(partialExitPrice)}
            </div>
            <div className="text-[11px] text-[#22C55E] font-mono mt-0.5 tabular-nums">
              +{Math.abs(partialFinancials.pips).toFixed(1)} pips · 1:{partialFinancials.plannedRR.toFixed(2)}
            </div>
          </div>

          {/* Card 3: Take Profit Finale (TP2) */}
          <div className="p-3 rounded-xl bg-[#060B15] border border-[#22C55E]/35">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#4ADE80] block">
              {lang === 'en' ? 'Final Target (TP)' : lang === 'es' ? 'Objetivo Final (TP)' : 'Take Profit (TP)'}
            </span>
            <div className="font-mono text-base font-bold text-[#4ADE80] mt-0.5 tabular-nums">
              {fmt(takeProfitPrice)}
            </div>
            <div className="text-[11px] text-[#4ADE80]/90 font-mono mt-0.5 tabular-nums">
              +{levelFinancials.tpPips.toFixed(1)} pips · R:R 1:{levelFinancials.plannedRR.toFixed(2)}
            </div>
          </div>

          {/* Card 4: Stop Loss (SL) */}
          <div className="p-3 rounded-xl bg-[#060B15] border border-[#EF4444]/35">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#FF8AA3] block">
              Stop Loss (SL)
            </span>
            <div className="font-mono text-base font-bold text-[#FF8AA3] mt-0.5 tabular-nums">
              {fmt(stopLossPrice)}
            </div>
            <div className="text-[11px] text-[#EF4444] font-mono mt-0.5 tabular-nums">
              -{levelFinancials.slPips.toFixed(1)} pips · EMA20 {fmt(activeTfAsset.dynamicEma20)}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-[#A3B4CD] leading-relaxed">
          <strong className="text-[#59F6DB] font-medium">Lettura {timeframe}:</strong>{' '}
          {activeTfAsset.educationalNote}
        </p>
      </div>
    </section>
  );
};
