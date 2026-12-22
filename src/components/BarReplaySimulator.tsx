import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SkipBack,
  SkipForward,
  TrendingDown,
  TrendingUp,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { generateDeterministicCandles } from '../data/marketData';
import type { AppLanguage, CandleBar, MarketAsset, Timeframe } from '../types/trading';
import { tMarket } from '../i18n/translations';
import {
  calculateEMA,
  calculateTradeFinancials,
  getPipSize,
} from '../utils/calculations';

interface BarReplaySimulatorProps {
  assets: MarketAsset[];
  lang: AppLanguage;
}

interface ReplayTrade {
  id: string;
  symbol: string;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  lots: number;
  openedAtBar: number;
  status: 'OPEN' | 'TP_HIT' | 'SL_HIT' | 'CLOSED_MANUAL';
  exitPrice: number;
  pnlEur: number;
}

const REPLAY_TIMEFRAMES: Timeframe[] = ['15m', '1H', '4H', 'Daily'];
const ZOOM_WINDOWS = [35, 55, 85] as const;
const SPEED_OPTIONS = [
  { label: '0.5x', ms: 1600 },
  { label: '1x', ms: 900 },
  { label: '2x', ms: 450 },
  { label: '5x', ms: 180 },
] as const;
const TOTAL_HISTORY_BARS = 240;

function stitchDeepHistory(
  syntheticBars: CandleBar[],
  liveBars: CandleBar[] | undefined,
  decimals: number
): CandleBar[] {
  if (!liveBars || liveBars.length < 8) {
    return syntheticBars.slice(-TOTAL_HISTORY_BARS);
  }
  const tail = liveBars.slice(-TOTAL_HISTORY_BARS);
  const headNeeded = Math.max(0, TOTAL_HISTORY_BARS - tail.length);
  if (headNeeded === 0) {
    return tail;
  }
  const headSlice = syntheticBars.slice(0, headNeeded);
  const headLastClose = headSlice[headSlice.length - 1]?.close || tail[0].open;
  const anchorFactor = headLastClose > 0 ? tail[0].open / headLastClose : 1;

  const stitchedHead = headSlice.map((b) => ({
    ...b,
    open: Number((b.open * anchorFactor).toFixed(decimals)),
    high: Number((b.high * anchorFactor).toFixed(decimals)),
    low: Number((b.low * anchorFactor).toFixed(decimals)),
    close: Number((b.close * anchorFactor).toFixed(decimals)),
  }));

  return [...stitchedHead, ...tail];
}

export const BarReplaySimulator: React.FC<BarReplaySimulatorProps> = ({
  assets,
  lang,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    assets[0]?.symbol ?? 'XAUUSD'
  );
  const [timeframe, setTimeframe] = useState<Timeframe>('1H');
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(900);
  const [windowBars, setWindowBars] = useState<number>(55);
  const [replayIndex, setReplayIndex] = useState<number>(120);
  const [panOffset, setPanOffset] = useState<number>(0);

  const [tradeDirection, setTradeDirection] = useState<'Rialzista' | 'Ribassista'>(
    'Rialzista'
  );
  const [lots, setLots] = useState<number>(0.01);
  const [stopLossOffsetPips, setStopLossOffsetPips] = useState<number>(25);
  const [takeProfitOffsetPips, setTakeProfitOffsetPips] = useState<number>(60);
  const [manualTrades, setManualTrades] = useState<ReplayTrade[]>([]);
  const [simBalance, setSimBalance] = useState<number>(1000);

  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoverPrice, setHoverPrice] = useState<number | null>(null);
  const [liveTailByKey, setLiveTailByKey] = useState<Record<string, CandleBar[]>>({});
  const rollerDraggingRef = useRef(false);

  const currentAsset = assets.find((a) => a.symbol === selectedSymbol) ?? assets[0];
  const cacheKey = `${currentAsset?.symbol ?? 'XAUUSD'}:${timeframe}`;

  // Load real live candle tail when available
  useEffect(() => {
    if (!currentAsset) return;
    if (liveTailByKey[cacheKey]) return;
    const controller = new AbortController();
    let active = true;

    const loadTail = async () => {
      try {
        const res = await fetch(
          `/api/market-candles?symbol=${encodeURIComponent(currentAsset.symbol)}&timeframe=${encodeURIComponent(timeframe)}&bars=240`,
          { signal: controller.signal, cache: 'no-store' }
        );
        if (!res.ok) return;
        const payload = (await res.json()) as { bars?: CandleBar[] };
        if (active && Array.isArray(payload.bars) && payload.bars.length >= 8) {
          setLiveTailByKey((prev) => ({
            ...prev,
            [cacheKey]: payload.bars!,
          }));
        }
      } catch {
        // Fallback to deterministic 240-bar series silently
      }
    };

    void loadTail();
    return () => {
      active = false;
      controller.abort();
    };
  }, [cacheKey, currentAsset, timeframe, liveTailByKey]);

  // Prefer pure real TradingView historical bars whenever available (up to 240 bars)
  const allBars = useMemo(() => {
    if (!currentAsset) return [];
    const realTvBars = liveTailByKey[cacheKey];
    if (realTvBars && realTvBars.length >= 20) {
      return realTvBars;
    }
    const synthetic = generateDeterministicCandles(
      currentAsset,
      timeframe,
      TOTAL_HISTORY_BARS
    );
    return stitchDeepHistory(
      synthetic,
      realTvBars,
      currentAsset.decimals
    );
  }, [currentAsset, timeframe, liveTailByKey, cacheKey]);

  const ema20All = useMemo(
    () => calculateEMA(allBars.map((b) => b.close), 20),
    [allBars]
  );

  const clampedReplayIdx = Math.max(
    15,
    Math.min(Math.max(15, allBars.length - 1), replayIndex)
  );
  const playedBars = useMemo(
    () => allBars.slice(0, clampedReplayIdx + 1),
    [allBars, clampedReplayIdx]
  );
  const currentBar = playedBars[playedBars.length - 1] ?? allBars[0];

  // Zoomed & panned viewport window
  const maxPan = Math.max(0, playedBars.length - windowBars);
  const safePan = Math.min(panOffset, maxPan);
  const viewEnd = playedBars.length - safePan;
  const viewStart = Math.max(0, viewEnd - windowBars);
  const viewportBars = useMemo(
    () => playedBars.slice(viewStart, viewEnd),
    [playedBars, viewStart, viewEnd]
  );
  const viewportEma20 = useMemo(
    () => ema20All.slice(viewStart, viewEnd),
    [ema20All, viewStart, viewEnd]
  );

  // Auto-play timer
  const timerRef = useRef<number | null>(null);
  useEffect(() => {
    if (isPlaying) {
      timerRef.current = window.setInterval(() => {
        setReplayIndex((prev) => {
          if (prev >= allBars.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, speedMs);
    } else if (timerRef.current) {
      window.clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [isPlaying, speedMs, allBars.length]);

  // Evaluate open trades SL/TP on current bar progression
  useEffect(() => {
    if (!currentBar || !currentAsset) return;
    setManualTrades((prev) =>
      prev.map((t) => {
        if (t.status !== 'OPEN') return t;
        if (clampedReplayIdx <= t.openedAtBar) return t;
        const isLong = t.direction === 'Rialzista';
        const hitTp = isLong
          ? currentBar.high >= t.takeProfit
          : currentBar.low <= t.takeProfit;
        const hitSl = isLong
          ? currentBar.low <= t.stopLoss
          : currentBar.high >= t.stopLoss;

        if (hitTp || hitSl) {
          const exitPrice = hitSl ? t.stopLoss : t.takeProfit;
          const fin = calculateTradeFinancials({
            asset: currentAsset,
            direction: t.direction,
            entryPrice: t.entryPrice,
            comparePrice: exitPrice,
            stopLoss: t.stopLoss,
            takeProfit: t.takeProfit,
            lots: t.lots,
            assets,
          });
          setSimBalance((b) => Number((b + fin.pnlEur).toFixed(2)));
          return {
            ...t,
            status: hitSl ? 'SL_HIT' : 'TP_HIT',
            exitPrice,
            pnlEur: fin.pnlEur,
          };
        }
        return t;
      })
    );
  }, [clampedReplayIdx, currentBar, currentAsset, assets]);

  // Floating P&L on open trades at current bar
  const floatingByTradeId = useMemo(() => {
    const map = new Map<string, number>();
    if (!currentBar || !currentAsset) return map;
    for (const tr of manualTrades) {
      if (tr.status !== 'OPEN') continue;
      const fin = calculateTradeFinancials({
        asset: currentAsset,
        direction: tr.direction,
        entryPrice: tr.entryPrice,
        comparePrice: currentBar.close,
        stopLoss: tr.stopLoss,
        takeProfit: tr.takeProfit,
        lots: tr.lots,
        assets,
      });
      map.set(tr.id, fin.pnlEur);
    }
    return map;
  }, [manualTrades, currentBar, currentAsset, assets]);

  const totalFloatingEur = useMemo(
    () =>
      Number(
        Array.from(floatingByTradeId.values())
          .reduce((a, b) => a + b, 0)
          .toFixed(2)
      ),
    [floatingByTradeId]
  );

  const liveEquityEur = Number((simBalance + totalFloatingEur).toFixed(2));

  const cutToReplayBar = (targetBar: number) => {
    const clamped = Math.max(15, Math.min(allBars.length - 1, targetBar));
    setIsPlaying(false);
    setPanOffset(0);
    setReplayIndex(clamped);
    // Drop trades opened strictly after the cut point so timeline stays consistent
    setManualTrades((prev) => prev.filter((t) => t.openedAtBar <= clamped));
  };

  const handleOpenTrade = () => {
    if (!currentBar || !currentAsset) return;
    const entry = currentBar.close;
    const pip = getPipSize(currentAsset);
    const sl =
      tradeDirection === 'Rialzista'
        ? entry - stopLossOffsetPips * pip
        : entry + stopLossOffsetPips * pip;
    const tp =
      tradeDirection === 'Rialzista'
        ? entry + takeProfitOffsetPips * pip
        : entry - takeProfitOffsetPips * pip;

    const newTrade: ReplayTrade = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      symbol: currentAsset.symbol,
      direction: tradeDirection,
      entryPrice: Number(entry.toFixed(currentAsset.decimals)),
      stopLoss: Number(sl.toFixed(currentAsset.decimals)),
      takeProfit: Number(tp.toFixed(currentAsset.decimals)),
      lots: Math.max(0.01, lots),
      openedAtBar: clampedReplayIdx,
      status: 'OPEN',
      exitPrice: 0,
      pnlEur: 0,
    };

    setManualTrades((prev) => [newTrade, ...prev]);
  };

  const handleCloseManual = (id: string) => {
    if (!currentBar || !currentAsset) return;
    setManualTrades((prev) =>
      prev.map((t) => {
        if (t.id !== id || t.status !== 'OPEN') return t;
        const exitPrice = currentBar.close;
        const fin = calculateTradeFinancials({
          asset: currentAsset,
          direction: t.direction,
          entryPrice: t.entryPrice,
          comparePrice: exitPrice,
          stopLoss: t.stopLoss,
          takeProfit: t.takeProfit,
          lots: t.lots,
          assets,
        });
        setSimBalance((b) => Number((b + fin.pnlEur).toFixed(2)));
        return {
          ...t,
          status: 'CLOSED_MANUAL',
          exitPrice,
          pnlEur: fin.pnlEur,
        };
      })
    );
  };

  const handleResetReplay = () => {
    setIsPlaying(false);
    setPanOffset(0);
    setReplayIndex(Math.min(120, Math.max(15, allBars.length - 1)));
    setManualTrades([]);
    setSimBalance(1000);
  };

  // Main Candlestick SVG geometry
  const svgW = 860;
  const svgH = 340;
  const padLeft = 12;
  const padRight = 76;
  const padTop = 16;
  const xAxisH = 22;
  const volBandH = 40;
  const candleBottom = svgH - xAxisH - volBandH - 10;
  const chartW = svgW - padLeft - padRight;

  const openTrades = useMemo(
    () => manualTrades.filter((t) => t.status === 'OPEN'),
    [manualTrades]
  );

  const { minP, maxP, maxVol } = useMemo(() => {
    let mn = Infinity;
    let mx = -Infinity;
    let mv = 1;
    for (const b of viewportBars) {
      if (b.low < mn) mn = b.low;
      if (b.high > mx) mx = b.high;
      if (b.volume > mv) mv = b.volume;
    }
    for (const ot of openTrades) {
      mn = Math.min(mn, ot.stopLoss, ot.takeProfit, ot.entryPrice);
      mx = Math.max(mx, ot.stopLoss, ot.takeProfit, ot.entryPrice);
    }
    if (!Number.isFinite(mn) || !Number.isFinite(mx)) {
      const ref = currentAsset?.price ?? 100;
      mn = ref * 0.99;
      mx = ref * 1.01;
    }
    const span = Math.max(0.0001, mx - mn);
    return {
      minP: mn - span * 0.1,
      maxP: mx + span * 0.1,
      maxVol: mv,
    };
  }, [viewportBars, openTrades, currentAsset?.price]);

  const yForP = (p: number) => {
    const ratio = (p - minP) / Math.max(0.0001, maxP - minP);
    return padTop + (1 - ratio) * (candleBottom - padTop);
  };

  const pForY = (y: number) => {
    const ratio = 1 - (y - padTop) / Math.max(1, candleBottom - padTop);
    return minP + ratio * (maxP - minP);
  };

  const xForIdx = (i: number) => {
    const count = Math.max(1, viewportBars.length);
    const step = chartW / count;
    return padLeft + i * step + step / 2;
  };

  const emaPath = useMemo(() => {
    if (viewportEma20.length === 0) return '';
    return viewportEma20
      .map(
        (v, i) =>
          `${i === 0 ? 'M' : 'L'} ${xForIdx(i).toFixed(1)} ${yForP(v).toFixed(1)}`
      )
      .join(' ');
  }, [viewportEma20, minP, maxP, chartW]);

  // TradingView-style 240-bar Minimap Timeline Roller SVG geometry
  const rollerW = 860;
  const rollerH = 64;
  const rollerPadX = 10;
  const rollerPadY = 8;
  const rollerPlotW = rollerW - rollerPadX * 2;
  const rollerChart = useMemo(() => {
    if (allBars.length === 0) {
      return {
        playedPath: '',
        playedArea: '',
        futurePath: '',
        xAt: () => rollerPadX,
      };
    }
    let mn = Infinity;
    let mx = -Infinity;
    for (const b of allBars) {
      if (b.close < mn) mn = b.close;
      if (b.close > mx) mx = b.close;
    }
    const span = Math.max(0.0001, mx - mn);
    const xAt = (idx: number) =>
      allBars.length <= 1
        ? rollerPadX
        : rollerPadX + (idx / (allBars.length - 1)) * rollerPlotW;
    const yAt = (price: number) =>
      rollerPadY + (1 - (price - mn) / span) * (rollerH - rollerPadY * 2);

    const playedPts = allBars
      .slice(0, clampedReplayIdx + 1)
      .map((b, i) => `${xAt(i).toFixed(1)} ${yAt(b.close).toFixed(1)}`);
    const playedPath =
      playedPts.length > 0
        ? playedPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt}`).join(' ')
        : '';
    const playedArea =
      playedPts.length > 1
        ? `${playedPath} L ${xAt(clampedReplayIdx).toFixed(1)} ${(rollerH - rollerPadY).toFixed(1)} L ${xAt(0).toFixed(1)} ${(rollerH - rollerPadY).toFixed(1)} Z`
        : '';

    const futureSlice = allBars.slice(clampedReplayIdx);
    const futurePath =
      futureSlice.length > 1
        ? futureSlice
            .map(
              (b, offset) =>
                `${offset === 0 ? 'M' : 'L'} ${xAt(clampedReplayIdx + offset).toFixed(1)} ${yAt(b.close).toFixed(1)}`
            )
            .join(' ')
        : '';

    return { playedPath, playedArea, futurePath, xAt };
  }, [allBars, clampedReplayIdx, rollerPlotW]);

  const activeBar =
    hoverIdx !== null && viewportBars[hoverIdx]
      ? viewportBars[hoverIdx]
      : currentBar;
  const decimals = currentAsset?.decimals ?? 2;
  const fmt = (n: number) => n.toFixed(decimals);

  const cycleZoom = (dir: 'in' | 'out') => {
    const idx = ZOOM_WINDOWS.indexOf(windowBars as (typeof ZOOM_WINDOWS)[number]);
    if (dir === 'in' && idx > 0) setWindowBars(ZOOM_WINDOWS[idx - 1]);
    if (dir === 'out' && idx >= 0 && idx < ZOOM_WINDOWS.length - 1) {
      setWindowBars(ZOOM_WINDOWS[idx + 1]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="obsidian-panel rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold font-display text-[#F1F6FF]">
            {isEn
              ? 'TradingView-Style Bar Replay Simulator'
              : isEs
                ? 'Simulador Bar Replay con Historial Profundo'
                : 'Simulatore Bar Replay & Rullo Cronistoria'}
          </h3>
          <p className="text-xs text-[#8EA2BF] mt-1">
            {isEn
              ? `${allBars.length} historical bars loaded. Scrub anywhere on the bottom timeline roller, cut bars, zoom candles, and test live micro-lot execution.`
              : isEs
                ? `${allBars.length} velas históricas cargadas. Desliza el rodillo inferior, corta velas y prueba ejecución en vivo.`
                : `${allBars.length} candele storiche caricate. Usa il rullo inferiore per tagliare o scorrere la cronistoria e testare ordini micro-lotto.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSymbol}
            onChange={(e) => {
              setSelectedSymbol(e.target.value);
              setIsPlaying(false);
              setPanOffset(0);
              setReplayIndex(120);
              setManualTrades([]);
              setSimBalance(1000);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/30 text-xs font-mono text-[#59F6DB] outline-none"
          >
            {assets.map((a) => (
              <option key={a.symbol} value={a.symbol}>
                {a.symbol} ({tMarket(a.category, lang)})
              </option>
            ))}
          </select>

          <div
            className="inline-flex rounded-xl bg-[#060A14] p-1 border border-[#59F6DB]/20"
            role="group"
            aria-label="Replay Timeframe"
          >
            {REPLAY_TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => {
                  setTimeframe(tf);
                  setIsPlaying(false);
                  setPanOffset(0);
                  setManualTrades([]);
                }}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-colors ${
                  timeframe === tf
                    ? 'gold-metallic-btn'
                    : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <div className="px-3 py-2 rounded-xl bg-[#060A14] border border-[#59F6DB]/20 font-mono text-xs text-[#F1F6FF] tabular-nums">
            Equity:{' '}
            <span
              className={
                liveEquityEur >= 1000 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
              }
            >
              € {liveEquityEur.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Chart + Order Execution Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Playback, Order Ticket (4 cols) */}
        <div className="xl:col-span-4 obsidian-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#59F6DB]/15">
            <span className="text-xs font-semibold text-[#F1F6FF] font-mono tabular-nums">
              Barra #{clampedReplayIdx + 1} / {allBars.length}
            </span>
            <span className="text-xs font-mono text-[#59F6DB] tabular-nums">
              {currentBar?.timeLabel} · {currentBar ? fmt(currentBar.close) : '—'}
            </span>
          </div>

          {/* VCR Playback + Speed Controls */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-1.5 py-2 px-2.5 bg-[#060A14] rounded-xl border border-[#59F6DB]/15">
              <button
                type="button"
                onClick={handleResetReplay}
                title="Reset Replay"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#59F6DB]/20 text-[#8EA2BF] hover:text-[#F1F6FF]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => cutToReplayBar(clampedReplayIdx - 10)}
                title="-10 Bars"
                className="min-h-[36px] px-2 rounded-lg hover:bg-[#59F6DB]/20 text-xs font-mono text-[#8EA2BF] hover:text-[#F1F6FF]"
              >
                -10
              </button>
              <button
                type="button"
                onClick={() => cutToReplayBar(clampedReplayIdx - 1)}
                title="Step Back 1 Bar"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#59F6DB]/20 text-[#8EA2BF] hover:text-[#F1F6FF]"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanOffset(0);
                  setIsPlaying((p) => !p);
                }}
                title={isPlaying ? 'Pause' : 'Play'}
                className="min-h-[40px] min-w-[44px] flex items-center justify-center rounded-xl gold-metallic-btn text-[#060A14]"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanOffset(0);
                  setReplayIndex((i) => Math.min(allBars.length - 1, i + 1));
                }}
                title="Next Bar"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#59F6DB]/20 text-[#8EA2BF] hover:text-[#F1F6FF]"
              >
                <SkipForward className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanOffset(0);
                  setReplayIndex((i) => Math.min(allBars.length - 1, i + 5));
                }}
                title="+5 Bars"
                className="min-h-[36px] px-2 rounded-lg hover:bg-[#59F6DB]/20 text-xs font-mono text-[#8EA2BF] hover:text-[#F1F6FF]"
              >
                +5
              </button>
            </div>

            {/* Playback Speed Strip */}
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#8EA2BF] inline-flex items-center gap-1">
                <FastForward className="h-3.5 w-3.5 text-[#59F6DB]" />
                <span>{isEn ? 'Speed' : 'Velocità'}:</span>
              </span>
              <div className="inline-flex rounded-lg bg-[#060A14] p-0.5 border border-[#59F6DB]/15">
                {SPEED_OPTIONS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => setSpeedMs(sp.ms)}
                    className={`px-2 py-1 rounded-md font-mono transition-colors ${
                      speedMs === sp.ms
                        ? 'bg-[#59F6DB]/20 text-[#59F6DB] font-bold'
                        : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Manual Order Execution Form */}
          <div className="space-y-3 pt-2 border-t border-[#59F6DB]/15">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTradeDirection('Rialzista')}
                className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all ${
                  tradeDirection === 'Rialzista'
                    ? 'bg-[#22C55E]/20 border-[#22C55E] text-[#57EDC4]'
                    : 'bg-[#060A14] border-[#59F6DB]/15 text-[#8EA2BF]'
                }`}
              >
                <TrendingUp className="h-4 w-4" />
                <span>BUY (Long)</span>
              </button>
              <button
                type="button"
                onClick={() => setTradeDirection('Ribassista')}
                className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all ${
                  tradeDirection === 'Ribassista'
                    ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#FF8AA3]'
                    : 'bg-[#060A14] border-[#59F6DB]/15 text-[#8EA2BF]'
                }`}
              >
                <TrendingDown className="h-4 w-4" />
                <span>SELL (Short)</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-[#8EA2BF] block mb-1">
                  Lotti (0.01+)
                </label>
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  value={lots}
                  onChange={(e) =>
                    setLots(Math.max(0.01, Number(e.target.value) || 0.01))
                  }
                  className="w-full min-h-[38px] px-2 py-1 rounded-lg bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#8EA2BF] block mb-1">
                  SL (pips)
                </label>
                <input
                  type="number"
                  min={5}
                  value={stopLossOffsetPips}
                  onChange={(e) =>
                    setStopLossOffsetPips(Math.max(2, Number(e.target.value) || 10))
                  }
                  className="w-full min-h-[38px] px-2 py-1 rounded-lg bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#8EA2BF] block mb-1">
                  TP (pips)
                </label>
                <input
                  type="number"
                  min={10}
                  value={takeProfitOffsetPips}
                  onChange={(e) =>
                    setTakeProfitOffsetPips(Math.max(5, Number(e.target.value) || 20))
                  }
                  className="w-full min-h-[38px] px-2 py-1 rounded-lg bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#F1F6FF]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenTrade}
              className="w-full min-h-[44px] rounded-xl gold-metallic-btn text-xs font-semibold flex items-center justify-center gap-2"
            >
              <span>
                {isEn
                  ? `Execute Market Order (${lots} lots)`
                  : `Esegui Ordine a Mercato (${lots} lotti)`}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Professional OHLC Candlestick SVG + TradingView Timeline Roller (8 cols) */}
        <div className="xl:col-span-8 obsidian-panel rounded-2xl p-4 sm:p-5 space-y-3">
          {/* Chart Toolbar & OHLC Hover Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#59F6DB]/15">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#8EA2BF]">
              <span className="font-bold text-[#F1F6FF]">
                {currentAsset?.symbol} · {timeframe}
              </span>
              {activeBar && (
                <>
                  <span>{activeBar.timeLabel}</span>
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
                    C <strong className="text-[#59F6DB]">{fmt(activeBar.close)}</strong>
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {safePan > 0 && (
                <button
                  type="button"
                  onClick={() => setPanOffset(0)}
                  className="px-2.5 py-1 rounded-lg bg-[#59F6DB]/20 border border-[#59F6DB]/40 text-[11px] font-mono text-[#59F6DB]"
                >
                  {isEn ? 'Latest Bar' : 'Ultima Barra'}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setPanOffset((p) => Math.min(maxPan, p + Math.round(windowBars * 0.35)))
                }
                disabled={safePan >= maxPan}
                title="Scorri indietro"
                className="min-h-[32px] px-2 rounded-lg bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#8EA2BF] hover:text-[#F1F6FF] disabled:opacity-35"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() =>
                  setPanOffset((p) => Math.max(0, p - Math.round(windowBars * 0.35)))
                }
                disabled={safePan === 0}
                title="Scorri avanti"
                className="min-h-[32px] px-2 rounded-lg bg-[#060A14] border border-[#59F6DB]/20 text-xs font-mono text-[#8EA2BF] hover:text-[#F1F6FF] disabled:opacity-35"
              >
                →
              </button>
              <button
                type="button"
                onClick={() => cycleZoom('in')}
                disabled={windowBars === ZOOM_WINDOWS[0]}
                title="Zoom In"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg bg-[#060A14] border border-[#59F6DB]/20 text-[#8EA2BF] hover:text-[#F1F6FF] disabled:opacity-35"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => cycleZoom('out')}
                disabled={windowBars === ZOOM_WINDOWS[ZOOM_WINDOWS.length - 1]}
                title="Zoom Out"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg bg-[#060A14] border border-[#59F6DB]/20 text-[#8EA2BF] hover:text-[#F1F6FF] disabled:opacity-35"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Main SVG OHLC Candlestick + Volume + EMA20 Chart */}
          <div className="rounded-xl bg-[#060A14] border border-[#59F6DB]/15 p-2.5 overflow-hidden">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto max-h-[360px] select-none cursor-crosshair"
              role="img"
              aria-label={`Bar Replay Candlestick Chart ${currentAsset?.symbol}`}
              onMouseLeave={() => {
                setHoverIdx(null);
                setHoverPrice(null);
              }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0 || viewportBars.length === 0) return;
                const svgX = ((e.clientX - rect.left) / rect.width) * svgW;
                const svgY = ((e.clientY - rect.top) / rect.height) * svgH;
                const relX = svgX - padLeft;
                if (relX >= 0 && relX <= chartW) {
                  const idx = Math.floor((relX / chartW) * viewportBars.length);
                  setHoverIdx(Math.max(0, Math.min(viewportBars.length - 1, idx)));
                }
                if (svgY >= padTop && svgY <= candleBottom) {
                  setHoverPrice(pForY(svgY));
                } else {
                  setHoverPrice(null);
                }
              }}
            >
              {/* Horizontal Grid + Right Price Axis */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const p = minP + (1 - frac) * (maxP - minP);
                const y = yForP(p);
                return (
                  <g key={`rp-grid-${frac}`}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgW - padRight}
                      y2={y}
                      stroke="rgba(212,175,55,0.08)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={svgW - padRight + 6}
                      y={y + 4}
                      fill="#8EA2BF"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {fmt(p)}
                    </text>
                  </g>
                );
              })}

              {/* EMA 20 */}
              {emaPath && (
                <path
                  d={emaPath}
                  fill="none"
                  stroke="#60A5FA"
                  strokeWidth="1.5"
                  strokeOpacity="0.85"
                />
              )}

              {/* Open Replay Trade Levels (Entry / SL / TP) */}
              {openTrades.map((ot) => (
                <g key={`lvl-${ot.id}`}>
                  <line
                    x1={padLeft}
                    y1={yForP(ot.entryPrice)}
                    x2={svgW - padRight}
                    y2={yForP(ot.entryPrice)}
                    stroke="#59F6DB"
                    strokeDasharray="4 3"
                    strokeWidth="1"
                  />
                  <line
                    x1={padLeft}
                    y1={yForP(ot.stopLoss)}
                    x2={svgW - padRight}
                    y2={yForP(ot.stopLoss)}
                    stroke="#EF4444"
                    strokeDasharray="5 3"
                    strokeWidth="1.1"
                  />
                  <line
                    x1={padLeft}
                    y1={yForP(ot.takeProfit)}
                    x2={svgW - padRight}
                    y2={yForP(ot.takeProfit)}
                    stroke="#22C55E"
                    strokeDasharray="5 3"
                    strokeWidth="1.1"
                  />
                </g>
              ))}

              {/* Volume Bars */}
              {viewportBars.map((b, i) => {
                const cx = xForIdx(i);
                const step = chartW / Math.max(1, viewportBars.length);
                const barW = Math.max(2, Math.min(9, step * 0.55));
                const isBull = b.close >= b.open;
                const vH = Math.max(2, (b.volume / maxVol) * volBandH);
                const vY = svgH - xAxisH - 4 - vH;
                return (
                  <rect
                    key={`rv-${i}`}
                    x={cx - barW / 2}
                    y={vY}
                    width={barW}
                    height={vH}
                    rx="1"
                    fill={isBull ? '#22C55E' : '#EF4444'}
                    fillOpacity={hoverIdx === i ? 0.55 : 0.25}
                  />
                );
              })}

              {/* OHLC Candlesticks */}
              {viewportBars.map((b, i) => {
                const cx = xForIdx(i);
                const step = chartW / Math.max(1, viewportBars.length);
                const candleW = Math.max(3, Math.min(10, step * 0.62));
                const isBull = b.close >= b.open;
                const color = isBull ? '#22C55E' : '#EF4444';
                const topY = yForP(Math.max(b.open, b.close));
                const botY = yForP(Math.min(b.open, b.close));
                const bodyH = Math.max(2, botY - topY);
                const highY = yForP(b.high);
                const lowY = yForP(b.low);
                const isActiveReplayEdge =
                  safePan === 0 && i === viewportBars.length - 1;

                return (
                  <g key={`rc-${i}`}>
                    {hoverIdx === i && (
                      <line
                        x1={cx}
                        y1={padTop}
                        x2={cx}
                        y2={svgH - xAxisH}
                        stroke="rgba(245,215,127,0.35)"
                        strokeDasharray="3 3"
                      />
                    )}
                    <line
                      x1={cx}
                      y1={highY}
                      x2={cx}
                      y2={lowY}
                      stroke={color}
                      strokeWidth="1.2"
                    />
                    <rect
                      x={cx - candleW / 2}
                      y={topY}
                      width={candleW}
                      height={bodyH}
                      rx="1"
                      fill={color}
                      stroke={isActiveReplayEdge ? '#59F6DB' : 'none'}
                      strokeWidth={isActiveReplayEdge ? 1.2 : 0}
                    />
                  </g>
                );
              })}

              {/* Current Replay Close Price Line & Right-Axis Pill */}
              {currentBar && (
                <g>
                  <line
                    x1={padLeft}
                    y1={yForP(currentBar.close)}
                    x2={svgW - padRight}
                    y2={yForP(currentBar.close)}
                    stroke="#59F6DB"
                    strokeOpacity="0.55"
                    strokeDasharray="2 3"
                  />
                  <rect
                    x={svgW - padRight + 2}
                    y={yForP(currentBar.close) - 9}
                    width={padRight - 6}
                    height={18}
                    rx="4"
                    fill="#59F6DB"
                  />
                  <text
                    x={svgW - padRight + 6}
                    y={yForP(currentBar.close) + 4}
                    fill="#060A14"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {fmt(currentBar.close)}
                  </text>
                </g>
              )}

              {/* Hover Cursor Horizontal Price Line */}
              {hoverPrice !== null && (
                <g pointerEvents="none">
                  <line
                    x1={padLeft}
                    y1={yForP(hoverPrice)}
                    x2={svgW - padRight}
                    y2={yForP(hoverPrice)}
                    stroke="rgba(248,246,240,0.35)"
                    strokeDasharray="3 3"
                  />
                  <rect
                    x={svgW - padRight + 2}
                    y={yForP(hoverPrice) - 9}
                    width={padRight - 6}
                    height={18}
                    rx="4"
                    fill="#1E293B"
                    stroke="rgba(248,246,240,0.3)"
                  />
                  <text
                    x={svgW - padRight + 6}
                    y={yForP(hoverPrice) + 4}
                    fill="#F1F6FF"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {fmt(hoverPrice)}
                  </text>
                </g>
              )}

              {/* X-Axis Timestamps */}
              <g>
                <line
                  x1={padLeft}
                  y1={svgH - xAxisH}
                  x2={svgW - padRight}
                  y2={svgH - xAxisH}
                  stroke="rgba(212,175,55,0.12)"
                />
                {[0, 0.33, 0.66, 1].map((frac, tIdx) => {
                  const idx = Math.min(
                    viewportBars.length - 1,
                    Math.round(frac * (viewportBars.length - 1))
                  );
                  const b = viewportBars[idx];
                  if (!b) return null;
                  return (
                    <text
                      key={`rxt-${tIdx}`}
                      x={xForIdx(idx)}
                      y={svgH - 6}
                      textAnchor={tIdx === 0 ? 'start' : tIdx === 3 ? 'end' : 'middle'}
                      fill="#8EA2BF"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {b.timeLabel}
                    </text>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* TradingView-Style Timeline Roller ("Rullo Cronistoria 240 barre") */}
          <div className="rounded-xl bg-[#060A14] border border-[#59F6DB]/20 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#59F6DB]">
                <Scissors className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Timeline Roller (Click or drag to cut bar)'
                    : isEs
                      ? 'Rodillo de Historial (Clic o arrastra para cortar vela)'
                      : 'Rullo Cronistoria (Clicca o trascina per tagliare la barra)'}
                </span>
              </span>
              <span className="font-mono text-[#8EA2BF] tabular-nums">
                {allBars[0]?.timeLabel} →{' '}
                <strong className="text-[#F1F6FF]">{currentBar?.timeLabel}</strong> →{' '}
                {allBars[allBars.length - 1]?.timeLabel}
              </span>
            </div>

            {/* Interactive 240-bar Minimap Scrubber */}
            <svg
              viewBox={`0 0 ${rollerW} ${rollerH}`}
              className="w-full h-16 rounded-lg bg-[#07080D] border border-white/[0.06] cursor-ew-resize select-none"
              role="slider"
              aria-label="Timeline Roller Scrubber"
              aria-valuemin={15}
              aria-valuemax={Math.max(15, allBars.length - 1)}
              aria-valuenow={clampedReplayIdx}
              onPointerDown={(e) => {
                rollerDraggingRef.current = true;
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0) return;
                const frac = Math.max(
                  0,
                  Math.min(1, (e.clientX - rect.left - (rollerPadX / rollerW) * rect.width) / (rect.width * (rollerPlotW / rollerW)))
                );
                cutToReplayBar(Math.round(frac * (allBars.length - 1)));
              }}
              onPointerMove={(e) => {
                if (!rollerDraggingRef.current) return;
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0) return;
                const frac = Math.max(
                  0,
                  Math.min(1, (e.clientX - rect.left - (rollerPadX / rollerW) * rect.width) / (rect.width * (rollerPlotW / rollerW)))
                );
                cutToReplayBar(Math.round(frac * (allBars.length - 1)));
              }}
              onPointerUp={() => {
                rollerDraggingRef.current = false;
              }}
              onPointerLeave={() => {
                rollerDraggingRef.current = false;
              }}
            >
              <defs>
                <linearGradient id="rollerGoldFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#59F6DB" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#59F6DB" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Viewport Bracket Box */}
              <rect
                x={rollerChart.xAt(viewStart)}
                y={2}
                width={Math.max(
                  6,
                  rollerChart.xAt(Math.max(viewStart, viewEnd - 1)) -
                    rollerChart.xAt(viewStart)
                )}
                height={rollerH - 4}
                rx="3"
                fill="rgba(212,175,55,0.08)"
                stroke="rgba(212,175,55,0.35)"
                strokeWidth="1"
              />

              {/* Unplayed Future Path (dimmed dashed preview) */}
              {rollerChart.futurePath && (
                <path
                  d={rollerChart.futurePath}
                  fill="none"
                  stroke="rgba(156,154,148,0.28)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
              )}

              {/* Played Path & Fill */}
              {rollerChart.playedArea && (
                <path d={rollerChart.playedArea} fill="url(#rollerGoldFill)" />
              )}
              {rollerChart.playedPath && (
                <path
                  d={rollerChart.playedPath}
                  fill="none"
                  stroke="#59F6DB"
                  strokeWidth="1.8"
                />
              )}

              {/* Active Cut Marker Line & Handle */}
              <line
                x1={rollerChart.xAt(clampedReplayIdx)}
                y1={0}
                x2={rollerChart.xAt(clampedReplayIdx)}
                y2={rollerH}
                stroke="#59F6DB"
                strokeWidth="2"
              />
              <circle
                cx={rollerChart.xAt(clampedReplayIdx)}
                cy={rollerH / 2}
                r="5"
                fill="#59F6DB"
                stroke="#060A14"
                strokeWidth="1.5"
              />
            </svg>

            {/* Range Slider Complement for Precision Touch Scrubbing */}
            <input
              type="range"
              min={15}
              max={Math.max(15, allBars.length - 1)}
              value={clampedReplayIdx}
              onChange={(e) => cutToReplayBar(Number(e.target.value))}
              aria-label="Precision Bar Replay Slider"
              className="w-full accent-[#59F6DB] h-1.5 bg-[#07080D] rounded-lg cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Replay Trades Table */}
      <div className="obsidian-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-[#F1F6FF]">
            {isEn
              ? `Replay Orders (${manualTrades.length})`
              : `Operazioni Eseguite in Replay (${manualTrades.length})`}
          </h4>
          <div className="text-xs font-mono text-[#8EA2BF] tabular-nums">
            Realized:{' '}
            <strong className="text-[#F1F6FF]">€ {simBalance.toFixed(2)}</strong> ·
            Floating:{' '}
            <strong
              className={
                totalFloatingEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
              }
            >
              {totalFloatingEur >= 0 ? '+' : ''}
              {totalFloatingEur.toFixed(2)} €
            </strong>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#59F6DB]/15 text-[#8EA2BF]">
                <th className="py-2 px-3">Direzione</th>
                <th className="py-2 px-3">Ingresso</th>
                <th className="py-2 px-3">SL / TP</th>
                <th className="py-2 px-3">Lotti</th>
                <th className="py-2 px-3">Stato</th>
                <th className="py-2 px-3">P&L (€)</th>
                <th className="py-2 px-3">Azione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {manualTrades.map((t) => {
                const displayPnl =
                  t.status === 'OPEN'
                    ? (floatingByTradeId.get(t.id) ?? 0)
                    : t.pnlEur;
                return (
                  <tr key={t.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3">
                      <span
                        className={`font-semibold ${
                          t.direction === 'Rialzista'
                            ? 'text-[#22C55E]'
                            : 'text-[#EF4444]'
                        }`}
                      >
                        {t.direction === 'Rialzista' ? 'LONG' : 'SHORT'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-[#F1F6FF] tabular-nums">
                      {fmt(t.entryPrice)}
                    </td>
                    <td className="py-2 px-3 text-[#8EA2BF] tabular-nums">
                      {fmt(t.stopLoss)} / {fmt(t.takeProfit)}
                    </td>
                    <td className="py-2 px-3 text-[#59F6DB] tabular-nums">
                      {t.lots}
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          t.status === 'TP_HIT'
                            ? 'bg-[#22C55E]/15 text-[#57EDC4]'
                            : t.status === 'SL_HIT'
                              ? 'bg-[#EF4444]/15 text-[#FF8AA3]'
                              : t.status === 'CLOSED_MANUAL'
                                ? 'bg-[#59F6DB]/15 text-[#59F6DB]'
                                : 'bg-[#59F6DB]/15 text-[#59F6DB] border border-[#59F6DB]/30'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td
                      className={`py-2 px-3 font-semibold tabular-nums ${
                        displayPnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
                      }`}
                    >
                      {displayPnl >= 0 ? '+' : ''}€ {displayPnl.toFixed(2)}
                    </td>
                    <td className="py-2 px-3">
                      {t.status === 'OPEN' && (
                        <button
                          type="button"
                          onClick={() => handleCloseManual(t.id)}
                          className="px-2.5 py-1 rounded bg-[#EF4444]/20 hover:bg-[#EF4444]/40 text-[#FF8AA3] text-[10px]"
                        >
                          {isEn ? 'Close' : 'Chiudi'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
