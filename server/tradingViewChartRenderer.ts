import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import type { CandleBar, Timeframe } from '../src/types/trading.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUNDLED_FONT_FILES = [
  path.join(__dirname, 'fonts', 'DejaVuSans.ttf'),
  path.join(__dirname, 'fonts', 'DejaVuSans-Bold.ttf'),
].filter((p) => fs.existsSync(p));

/**
 * Minimal guaranteed valid 1x1 dark PNG buffer (68 bytes) returned as fail-safe fallback
 * if native Resvg fails, preventing server crashes.
 */
const FALLBACK_1X1_DARK_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

function toSafeFinite(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export interface SignalChartCloseSummary {
  exitPrice: number;
  status: 'TP_HIT' | 'SL_HIT' | 'CLOSED_MANUAL';
  pnlPctStr: string;
  pipsStr: string;
  pnlEurStr: string;
  isProfit: boolean;
  isLoss: boolean;
}

export interface SignalChartRenderInput {
  symbol: string;
  timeframe: Timeframe;
  isLong: boolean;
  price: number;
  changeAbs: number;
  changePct: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  bars: CandleBar[];
  brokerLabel?: string;
  watermarkText?: string;
  openedAtIso?: string;
  closedAtIso?: string;
  closeSummary?: SignalChartCloseSummary;
}

export interface PositionBoxZones {
  /** Target profit outer boundary on the profit side of Entry (null if none) */
  profitTargetPrice: number | null;
  /** Risk stop outer boundary strictly on the loss side of Entry (null if SL trailed into profit) */
  riskStopPrice: number | null;
  /** Trailing SL price when SL moved onto the profit side of Entry */
  trailingSlInProfitPrice: number | null;
  /** Realized exit price in close mode (null in open mode) */
  realizedExitPrice: number | null;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function inferPriceDecimals(symbol: string, refPrice: number, levels: number[] = []): number {
  const upper = symbol.toUpperCase();
  if (upper.includes('JPY')) return 3;
  if (upper === 'XAUUSD' || upper === 'XAGUSD') return 2;

  let maxFrac = 0;
  for (const lvl of levels) {
    if (!Number.isFinite(lvl) || lvl <= 0) continue;
    const str = lvl.toFixed(5).replace(/0+$/, '');
    const dotIdx = str.indexOf('.');
    if (dotIdx !== -1) {
      maxFrac = Math.max(maxFrac, str.length - dotIdx - 1);
    }
  }

  if (refPrice < 1) return Math.max(5, Math.min(5, maxFrac));
  if (refPrice < 50) return Math.max(4, Math.min(5, maxFrac));
  if (refPrice < 500 && maxFrac >= 3) return Math.min(4, maxFrac);
  if (refPrice >= 1000) return 2;
  if (refPrice >= 50) return 2;
  return 4;
}

function formatPrice(val: number, decimals: number): string {
  if (!Number.isFinite(val)) return '0';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatMovePct(entry: number, target: number, isProfitSide: boolean): string {
  if (!Number.isFinite(entry) || entry <= 0 || !Number.isFinite(target) || target <= 0) return '';
  const pct = (Math.abs(target - entry) / entry) * 100;
  if (pct < 0.005) return '0.00%';
  return `${isProfitSide ? '+' : '-'}${pct.toFixed(2)}%`;
}

/**
 * Format candle timestamp on X-axis in Italy local time (Europe/Rome) so Telegram charts
 * match the user's TradingView clock instead of appearing 1-2 hours behind in UTC.
 */
function formatAxisTimeRome(bar: CandleBar, timeframe: Timeframe): string {
  if (typeof bar.timestampSec === 'number' && Number.isFinite(bar.timestampSec) && bar.timestampSec > 0) {
    try {
      const d = new Date(bar.timestampSec * 1000);
      if (timeframe === 'Daily' || timeframe === '1W') {
        return new Intl.DateTimeFormat('it-IT', {
          timeZone: 'Europe/Rome',
          day: '2-digit',
          month: '2-digit',
        }).format(d);
      }
      return new Intl.DateTimeFormat('it-IT', {
        timeZone: 'Europe/Rome',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d);
    } catch {
      // Fall back to existing timeLabel
    }
  }
  return bar.timeLabel.includes(' ') ? bar.timeLabel.split(' ')[1] : bar.timeLabel;
}

function getSymbolShortCode(symbol: string): string {
  const u = symbol.toUpperCase();
  if (u === 'XAUUSD' || u === 'XAUAUD' || u === 'XAUEUR' || u === 'XAUGBP') return 'AU';
  if (u === 'XAGUSD') return 'AG';
  if (u === 'XPTUSD') return 'PT';
  if (u.endsWith('USD') || u.endsWith('JPY')) return u.slice(0, 3);
  return u.slice(0, 3);
}

function getBadgeAccent(symbol: string): { bg: string; fg: string } {
  const u = symbol.toUpperCase();
  if (u.startsWith('XAU') || u.startsWith('XAG') || u.startsWith('XPT')) {
    return { bg: '#EAB308', fg: '#09090B' };
  }
  if (
    u.includes('BTC') ||
    u.includes('ETH') ||
    u.includes('SOL') ||
    u.includes('XRP') ||
    u.includes('LTC') ||
    u.includes('BCH') ||
    u.includes('BNB') ||
    u.includes('ADA') ||
    u.includes('DOGE') ||
    u.includes('AVAX') ||
    u.includes('LINK') ||
    u.includes('DOT') ||
    u.includes('UNI') ||
    u.includes('AAVE') ||
    u.includes('MKR') ||
    u.includes('CRV') ||
    u.includes('KSM') ||
    u.includes('BAT') ||
    u.includes('COMP') ||
    u.includes('LRC') ||
    u.includes('MANA') ||
    u.includes('SAND') ||
    u.includes('SUSHI') ||
    u.includes('XLM') ||
    u.includes('XTZ')
  ) {
    return { bg: '#8B5CF6', fg: '#FFFFFF' };
  }
  if (
    u.includes('OIL') ||
    u.includes('GAS') ||
    u === 'COPPER' ||
    u === 'SOYBEAN' ||
    u === 'COFFEE' ||
    u === 'COCOA'
  ) {
    return { bg: '#F97316', fg: '#09090B' };
  }
  if (
    u === 'NASDAQ' ||
    u === 'SP500' ||
    u === 'DAX40' ||
    u === 'DJ30' ||
    u === 'FT100' ||
    u === 'VIX' ||
    u === 'CAC40' ||
    u === 'CHINA50' ||
    u === 'EUSTX50' ||
    u === 'HSI' ||
    u === 'NK225' ||
    u === 'SPI200' ||
    u === 'USDINDEX'
  ) {
    return { bg: '#10B981', fg: '#09090B' };
  }
  return { bg: '#3B82F6', fg: '#FFFFFF' };
}

interface AxisTag {
  id: 'tp' | 'entry' | 'sl' | 'exit';
  rawY: number;
  y: number;
  prefix: string;
  priceText: string;
  subText?: string;
  bg: string;
  fg: string;
}

function resolveNonOverlappingTags(
  tags: AxisTag[],
  minY: number,
  maxY: number,
  minSpacing = 44
): AxisTag[] {
  const sorted = [...tags].sort((a, b) => a.rawY - b.rawY);
  for (let i = 0; i < sorted.length; i++) {
    sorted[i].y = Math.max(minY, Math.min(maxY, sorted[i].rawY));
  }
  for (let pass = 0; pass < 8; pass++) {
    for (let i = 1; i < sorted.length; i++) {
      const diff = sorted[i].y - sorted[i - 1].y;
      if (diff < minSpacing) {
        const push = (minSpacing - diff) / 2;
        sorted[i - 1].y -= push;
        sorted[i].y += push;
      }
    }
    if (sorted.length > 0 && sorted[0].y < minY) {
      const shift = minY - sorted[0].y;
      sorted[0].y += shift;
    }
    const last = sorted[sorted.length - 1];
    if (last && last.y > maxY) {
      const shift = last.y - maxY;
      last.y -= shift;
      for (let i = sorted.length - 2; i >= 0; i--) {
        if (sorted[i + 1].y - sorted[i].y < minSpacing) {
          sorted[i].y = sorted[i + 1].y - minSpacing;
        }
      }
    }
  }
  return sorted;
}

/**
 * Align candle series OHLC by the broker spread/futures basis between OANDA/TV and Axi
 * (capped at 3.5% to accommodate index futures CFD basis such as DJ30.fs vs US30 spot
 * without shifting mismatched or wrong-symbol charts).
 */
function alignBarsToAnchorPrice(bars: CandleBar[], anchorPrice: number): CandleBar[] {
  if (bars.length === 0 || !Number.isFinite(anchorPrice) || anchorPrice <= 0) {
    return bars;
  }
  const lastClose = bars[bars.length - 1].close;
  if (!Number.isFinite(lastClose) || lastClose <= 0) return bars;
  const diff = anchorPrice - lastClose;
  if (Math.abs(diff) / anchorPrice > 0.035) return bars;
  return bars.map((b) => ({
    ...b,
    open: b.open + diff,
    high: b.high + diff,
    low: b.low + diff,
    close: b.close + diff,
  }));
}

function parseIsoToSec(iso?: string): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

function barDistanceToPrice(bar: CandleBar, price: number): number {
  if (price >= bar.low && price <= bar.high) return 0;
  return Math.min(Math.abs(bar.high - price), Math.abs(bar.low - price));
}

export interface AnchoredChartBars {
  bars: CandleBar[];
  entryBarIndex: number;
  exitBarIndex: number;
}

/**
 * Select the visible candlestick window and anchor the TradingView Long/Short position box
 * onto the REAL candle where the trade opened (and closed) instead of an arbitrary center pixel.
 */
export function selectAnchoredChartBars(params: {
  allBars: CandleBar[];
  isCloseMode: boolean;
  entryPrice: number;
  exitPrice: number;
  openedAtIso?: string;
  closedAtIso?: string;
}): AnchoredChartBars {
  const { allBars, isCloseMode, entryPrice, exitPrice, openedAtIso, closedAtIso } = params;
  if (allBars.length === 0) {
    return { bars: [], entryBarIndex: 0, exitBarIndex: 0 };
  }

  if (!isCloseMode) {
    const sliced = alignBarsToAnchorPrice(allBars.slice(-28), entryPrice);
    const lastIdx = Math.max(0, sliced.length - 1);
    return { bars: sliced, entryBarIndex: lastIdx, exitBarIndex: lastIdx };
  }

  // Close mode: align full buffer slightly for broker basis before matching entry/exit candles
  const alignedAll = alignBarsToAnchorPrice(allBars, exitPrice);
  const len = alignedAll.length;

  const hasTimestamps = alignedAll.every(
    (b) => typeof b.timestampSec === 'number' && Number.isFinite(b.timestampSec) && b.timestampSec > 0
  );
  const openedSec = parseIsoToSec(openedAtIso);
  const closedSec = parseIsoToSec(closedAtIso);

  // 1. Locate exit candle index
  let rawExitIdx = len - 1;
  if (hasTimestamps && closedSec !== null) {
    let best = len - 1;
    for (let i = len - 1; i >= 0; i--) {
      if ((alignedAll[i].timestampSec as number) <= closedSec) {
        best = i;
        break;
      }
    }
    rawExitIdx = best;
  }

  // 2. Locate exact entry candle index (timestamp match first, then price-touch match)
  let rawEntryIdx = -1;
  if (hasTimestamps && openedSec !== null) {
    const firstTs = alignedAll[0].timestampSec as number;
    if (openedSec >= firstTs - 300) {
      let tsIdx = 0;
      for (let i = rawExitIdx; i >= 0; i--) {
        if ((alignedAll[i].timestampSec as number) <= openedSec) {
          tsIdx = i;
          break;
        }
      }
      // Refine within ±1 adjacent bar if an immediate neighbor strictly touched entryPrice
      let refined = tsIdx;
      let bestDist = barDistanceToPrice(alignedAll[tsIdx], entryPrice);
      for (const offset of [-1, 1]) {
        const cand = tsIdx + offset;
        if (cand >= 0 && cand <= rawExitIdx) {
          const d = barDistanceToPrice(alignedAll[cand], entryPrice);
          if (d < bestDist) {
            bestDist = d;
            refined = cand;
          }
        }
      }
      rawEntryIdx = refined;
    }
  }

  // Fallback when openedAtIso wasn't provided or fell outside the bar window:
  // scan backwards from exit candle for the most recent bar that actually traded at entryPrice
  if (rawEntryIdx === -1) {
    for (let i = rawExitIdx - 1; i >= 0; i--) {
      if (barDistanceToPrice(alignedAll[i], entryPrice) === 0) {
        rawEntryIdx = i;
        break;
      }
    }
  }

  // Secondary fallback: closest bar to entryPrice across the history before exit
  if (rawEntryIdx === -1) {
    let bestIdx = Math.max(0, rawExitIdx - 1);
    let bestDist = Number.POSITIVE_INFINITY;
    const searchEnd = rawExitIdx > 0 ? rawExitIdx - 1 : 0;
    for (let i = searchEnd; i >= 0; i--) {
      const d = barDistanceToPrice(alignedAll[i], entryPrice);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    rawEntryIdx = bestIdx;
  }

  // 3. Slice visible window around [entry - context .. exit]
  const desiredContextBefore = 8;
  let sliceStart = Math.max(0, rawEntryIdx - desiredContextBefore);
  const tradeSpanBars = rawExitIdx - rawEntryIdx + 1;
  const minVisibleBars = 18;
  if (rawExitIdx - sliceStart + 1 < minVisibleBars) {
    sliceStart = Math.max(0, rawExitIdx - minVisibleBars + 1);
  }
  const maxVisibleBars = 44;
  if (rawExitIdx - sliceStart + 1 > maxVisibleBars && tradeSpanBars < maxVisibleBars - 3) {
    sliceStart = Math.max(0, Math.min(rawEntryIdx - 2, rawExitIdx - maxVisibleBars + 1));
  }

  const visible = alignedAll.slice(sliceStart, rawExitIdx + 1).map((b) => ({ ...b }));
  const localEntryIdx = Math.max(0, Math.min(visible.length - 1, rawEntryIdx - sliceStart));
  const localExitIdx = Math.max(localEntryIdx, visible.length - 1);

  // If exit candle is within 0.35% broker spread of exitPrice, ensure its wick cleanly touches exitPrice
  const exitBar = visible[localExitIdx];
  if (exitBar && Number.isFinite(exitPrice) && exitPrice > 0) {
    const gapPct = barDistanceToPrice(exitBar, exitPrice) / exitPrice;
    if (gapPct > 0 && gapPct <= 0.0035) {
      exitBar.high = Math.max(exitBar.high, exitPrice);
      exitBar.low = Math.min(exitBar.low, exitPrice);
    }
  }

  return {
    bars: visible,
    entryBarIndex: localEntryIdx,
    exitBarIndex: localExitIdx,
  };
}

/**
 * Guarantee TradingView Long/Short box directional geometry:
 * - BUY (Long): TP strictly above Entry, SL strictly below Entry (unless SL trailed in profit on close).
 * - SELL (Short): SL strictly above Entry (unless SL trailed in profit on close), TP strictly below Entry.
 */
function normalizeDirectionalLevels(
  entryPrice: number,
  stopLoss: number,
  takeProfit: number,
  isLong: boolean,
  isCloseMode: boolean
): { stopLoss: number; takeProfit: number } {
  const defaultSlDist = Math.max(entryPrice * 0.0035, 0.0001);
  const defaultTpDist = defaultSlDist * 2.0;

  let tp = Number.isFinite(takeProfit) && takeProfit > 0 ? takeProfit : 0;
  let sl = Number.isFinite(stopLoss) && stopLoss > 0 ? stopLoss : 0;

  if (isLong) {
    if (tp <= entryPrice && !isCloseMode) {
      tp = entryPrice + defaultTpDist;
    }
    if (sl >= entryPrice && !isCloseMode) {
      sl = Math.max(entryPrice * 0.01, entryPrice - defaultSlDist);
    }
  } else {
    if (tp >= entryPrice && !isCloseMode) {
      tp = Math.max(entryPrice * 0.01, entryPrice - defaultTpDist);
    }
    if (sl <= entryPrice && !isCloseMode) {
      sl = entryPrice + defaultSlDist;
    }
  }

  return { stopLoss: sl, takeProfit: tp };
}

/**
 * Compute non-overlapping TradingView Position Box zones so Trailing SL in profit
 * NEVER draws a red risk box on top of the green profit zone.
 */
export function computePositionBoxZones(params: {
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  isLong: boolean;
  isCloseMode: boolean;
  exitPrice: number;
  isProfit: boolean;
  isLoss: boolean;
}): PositionBoxZones {
  const { entryPrice, stopLoss, takeProfit, isLong, isCloseMode, exitPrice, isProfit, isLoss } = params;
  const eps = Math.max(entryPrice * 1e-6, 1e-9);

  const tpOnProfitSide =
    takeProfit > 0 && (isLong ? takeProfit > entryPrice + eps : takeProfit < entryPrice - eps);
  const slOnLossSide =
    stopLoss > 0 && (isLong ? stopLoss < entryPrice - eps : stopLoss > entryPrice + eps);
  const slOnProfitSide =
    stopLoss > 0 && (isLong ? stopLoss >= entryPrice - eps : stopLoss <= entryPrice + eps);

  let profitTargetPrice: number | null = tpOnProfitSide ? takeProfit : null;
  let riskStopPrice: number | null = slOnLossSide ? stopLoss : null;
  let trailingSlInProfitPrice: number | null = null;

  if (isCloseMode && exitPrice > 0) {
    if (isProfit) {
      if (isLong) {
        if (exitPrice > entryPrice + eps) {
          profitTargetPrice = profitTargetPrice !== null ? Math.max(profitTargetPrice, exitPrice) : exitPrice;
        }
      } else if (exitPrice < entryPrice - eps) {
        profitTargetPrice = profitTargetPrice !== null ? Math.min(profitTargetPrice, exitPrice) : exitPrice;
      }

      if (slOnProfitSide) {
        trailingSlInProfitPrice = stopLoss;
        riskStopPrice = null;
      }
    } else if (isLoss) {
      if (isLong) {
        if (exitPrice < entryPrice - eps) {
          riskStopPrice = riskStopPrice !== null ? Math.min(riskStopPrice, exitPrice) : exitPrice;
        }
      } else if (exitPrice > entryPrice + eps) {
        riskStopPrice = riskStopPrice !== null ? Math.max(riskStopPrice, exitPrice) : exitPrice;
      }
    }
  }

  return {
    profitTargetPrice,
    riskStopPrice,
    trailingSlInProfitPrice,
    realizedExitPrice: isCloseMode && exitPrice > 0 ? exitPrice : null,
  };
}

function buildEmaPolylinePoints(
  bars: CandleBar[],
  candleCx: (idx: number) => number,
  priceToY: (p: number) => number,
  chartTop: number,
  chartBottom: number,
  period = 14
): string {
  if (bars.length < 4) return '';
  const k = 2 / (period + 1);
  let ema = bars[0].close;
  const pts: string[] = [];
  for (let i = 0; i < bars.length; i += 1) {
    ema = i === 0 ? bars[0].close : bars[i].close * k + ema * (1 - k);
    const x = toSafeFinite(candleCx(i), 0);
    const y = Math.max(chartTop + 4, Math.min(chartBottom - 4, priceToY(ema)));
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildArrowHeadPolygon(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  pullBack = 12,
  headLen = 11,
  headHalfW = 5.5
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < pullBack + headLen + 4) return '';
  const ux = dx / dist;
  const uy = dy / dist;
  const tipX = x2 - ux * pullBack;
  const tipY = y2 - uy * pullBack;
  const baseX = tipX - ux * headLen;
  const baseY = tipY - uy * headLen;
  const px = -uy * headHalfW;
  const py = ux * headHalfW;
  return `${tipX.toFixed(1)},${tipY.toFixed(1)} ${(baseX + px).toFixed(1)},${(baseY + py).toFixed(1)} ${(baseX - px).toFixed(1)},${(baseY - py).toFixed(1)}`;
}

export function buildTradingViewSignalChartSvg(input: SignalChartRenderInput): string {
  const W = 880;
  const H = 1120;
  const closeInfo = input.closeSummary;
  const isCloseMode = Boolean(closeInfo && Number.isFinite(closeInfo.exitPrice) && closeInfo.exitPrice > 0);
  const exitPrice = isCloseMode ? toSafeFinite(closeInfo!.exitPrice, 0) : 0;

  const chartLeft = 24;
  const chartRight = 682;
  const chartTop = isCloseMode ? 226 : 148;
  const chartBottom = 974;
  const chartHeight = chartBottom - chartTop;
  const chartWidth = chartRight - chartLeft;
  const chartCenterX = (chartLeft + chartRight) / 2;
  const chartCenterY = (chartTop + chartBottom) / 2;

  const rawEntry = toSafeFinite(input.entryPrice, 0);
  const rawPrice = toSafeFinite(input.price, 0);
  const safeEntry = rawEntry > 0 ? rawEntry : rawPrice > 0 ? rawPrice : 100;

  const normalizedLevels = normalizeDirectionalLevels(
    safeEntry,
    toSafeFinite(input.stopLoss, 0),
    toSafeFinite(input.takeProfit, 0),
    input.isLong,
    isCloseMode
  );
  const effSl = normalizedLevels.stopLoss;
  const effTp = normalizedLevels.takeProfit;

  const zones = computePositionBoxZones({
    entryPrice: safeEntry,
    stopLoss: effSl,
    takeProfit: effTp,
    isLong: input.isLong,
    isCloseMode,
    exitPrice,
    isProfit: Boolean(closeInfo?.isProfit),
    isLoss: Boolean(closeInfo?.isLoss),
  });

  const refPrice = isCloseMode
    ? exitPrice > 0
      ? exitPrice
      : safeEntry
    : rawPrice > 0
      ? rawPrice
      : safeEntry;

  const levelValues = [
    safeEntry,
    zones.profitTargetPrice ?? 0,
    zones.riskStopPrice ?? 0,
    zones.trailingSlInProfitPrice ?? 0,
    refPrice,
    ...(isCloseMode && exitPrice > 0 ? [exitPrice] : []),
  ].filter((v) => Number.isFinite(v) && v > 0);

  if (levelValues.length === 0) {
    levelValues.push(100);
  }

  const symbolText = (input.symbol || 'ASSET').trim().toUpperCase();
  const brokerText = (input.brokerLabel || 'FP Trading').trim();
  const decimals = inferPriceDecimals(symbolText, refPrice, levelValues);
  const accent = getBadgeAccent(symbolText);
  const shortCode = getSymbolShortCode(symbolText);
  const watermarkText = (input.watermarkText || 'APM TRADING LAB').trim().toUpperCase();

  // Sanitize input bars: exclude corrupted bars with <= 0 or NaN prices
  const sanitizedInputBars = (Array.isArray(input.bars) ? input.bars : []).filter(
    (b) =>
      b &&
      typeof b.open === 'number' && Number.isFinite(b.open) && b.open > 0 &&
      typeof b.high === 'number' && Number.isFinite(b.high) && b.high > 0 &&
      typeof b.low === 'number' && Number.isFinite(b.low) && b.low > 0 &&
      typeof b.close === 'number' && Number.isFinite(b.close) && b.close > 0
  );

  // Select visible bars anchored to the exact trade entry & exit candles
  const anchored = selectAnchoredChartBars({
    allBars: sanitizedInputBars,
    isCloseMode,
    entryPrice: safeEntry,
    exitPrice: isCloseMode ? exitPrice : refPrice,
    openedAtIso: input.openedAtIso,
    closedAtIso: input.closedAtIso,
  });
  const visibleBars = anchored.bars;

  const levelMin = Math.min(...levelValues);
  const levelMax = Math.max(...levelValues);
  const levelSpan = Math.max(levelMax - levelMin, refPrice * 0.0008 || 0.0005);

  let barMin = levelMin;
  let barMax = levelMax;
  for (const b of visibleBars) {
    // Ignore extreme corrupt outlier spikes when scaling Y-axis
    if (b.low > refPrice * 0.25 && b.low < barMin) barMin = b.low;
    if (b.high < refPrice * 4.0 && b.high > barMax) barMax = b.high;
  }

  // Clamp far-away historical swings so both candles and the TradingView Long/Short box stay crisp
  const effectiveMin = Math.min(levelMin, Math.max(barMin, levelMin - levelSpan * 0.55));
  const effectiveMax = Math.max(levelMax, Math.min(barMax, levelMax + levelSpan * 0.55));
  const span = Math.max(effectiveMax - effectiveMin, levelSpan, 0.0001);
  const paddedMin = effectiveMin - span * 0.14;
  const paddedMax = effectiveMax + span * 0.14;
  const paddedSpan = Math.max(paddedMax - paddedMin, 0.0001);

  const priceToY = (p: number): number => {
    if (!Number.isFinite(p) || p <= 0) return chartCenterY;
    const rawY = chartTop + ((paddedMax - p) / paddedSpan) * chartHeight;
    if (!Number.isFinite(rawY)) return chartCenterY;
    return Math.max(chartTop - 8, Math.min(chartBottom + 8, rawY));
  };
  const clampChartY = (y: number): number => {
    if (!Number.isFinite(y)) return chartCenterY;
    return Math.max(chartTop + 14, Math.min(chartBottom - 14, y));
  };

  const yEntry = clampChartY(priceToY(safeEntry));
  const yProfitOuter = zones.profitTargetPrice !== null ? clampChartY(priceToY(zones.profitTargetPrice)) : yEntry;
  const yRiskOuter = zones.riskStopPrice !== null ? clampChartY(priceToY(zones.riskStopPrice)) : yEntry;
  const yTrailSl = zones.trailingSlInProfitPrice !== null ? clampChartY(priceToY(zones.trailingSlInProfitPrice)) : yEntry;
  const yTpLine = effTp > 0 ? clampChartY(priceToY(effTp)) : yProfitOuter;
  const ySlLine = effSl > 0 ? clampChartY(priceToY(effSl)) : yRiskOuter;
  const yLive = clampChartY(priceToY(refPrice));
  const yExit = isCloseMode ? clampChartY(priceToY(exitPrice)) : yLive;

  const isProfitClose = Boolean(isCloseMode && closeInfo!.isProfit);
  const isLossClose = Boolean(isCloseMode && closeInfo!.isLoss);

  const exitAccentColor = !isCloseMode
    ? '#EAB308'
    : isProfitClose
      ? '#10B981'
      : isLossClose
        ? '#F23645'
        : '#F59E0B';
  const exitBadgeFill = !isCloseMode
    ? input.isLong
      ? '#089981'
      : '#F23645'
    : isProfitClose
      ? '#089981'
      : isLossClose
        ? '#F23645'
        : '#D97706';
  const exitTextColor = '#FFFFFF';
  const exitSubLabel = !isCloseMode
    ? input.timeframe
    : closeInfo!.status === 'TP_HIT'
      ? 'TP HIT'
      : closeInfo!.status === 'SL_HIT'
        ? isProfitClose
          ? 'TRAIL SL'
          : 'SL HIT'
        : isProfitClose
          ? 'PROFITTO'
          : isLossClose
            ? 'PERDITA'
            : 'PAREGGIO';

  // TradingView-style right Y-axis tags: Green TP, Crisp Entry, Red SL, Vivid Exit on close
  const rawTags: AxisTag[] = isCloseMode
    ? [
        {
          id: 'exit',
          rawY: yExit,
          y: yExit,
          prefix: 'EXIT',
          priceText: formatPrice(exitPrice, decimals),
          subText: exitSubLabel,
          bg: exitBadgeFill,
          fg: exitTextColor,
        },
        {
          id: 'entry',
          rawY: yEntry,
          y: yEntry,
          prefix: 'ENT',
          priceText: formatPrice(safeEntry, decimals),
          subText: input.timeframe,
          bg: '#E2E8F0',
          fg: '#090B10',
        },
        ...(zones.profitTargetPrice !== null &&
        Math.abs(zones.profitTargetPrice - exitPrice) / Math.max(1e-9, refPrice) > 0.00015
          ? [
              {
                id: 'tp' as const,
                rawY: yProfitOuter,
                y: yProfitOuter,
                prefix: 'TP',
                priceText: formatPrice(zones.profitTargetPrice, decimals),
                bg: '#064E3B',
                fg: '#A7F3D0',
              },
            ]
          : []),
        ...(zones.riskStopPrice !== null &&
        Math.abs(zones.riskStopPrice - exitPrice) / Math.max(1e-9, refPrice) > 0.00015
          ? [
              {
                id: 'sl' as const,
                rawY: yRiskOuter,
                y: yRiskOuter,
                prefix: 'SL',
                priceText: formatPrice(zones.riskStopPrice, decimals),
                bg: '#7F1D1D',
                fg: '#FECACA',
              },
            ]
          : []),
      ]
    : [
        {
          id: 'tp',
          rawY: yTpLine,
          y: yTpLine,
          prefix: 'TP',
          priceText: formatPrice(effTp, decimals),
          bg: '#089981',
          fg: '#FFFFFF',
        },
        {
          id: 'entry',
          rawY: yEntry,
          y: yEntry,
          prefix: 'ENT',
          priceText: formatPrice(safeEntry, decimals),
          subText: input.timeframe,
          bg: '#E2E8F0',
          fg: '#090B10',
        },
        {
          id: 'sl',
          rawY: ySlLine,
          y: ySlLine,
          prefix: 'SL',
          priceText: formatPrice(effSl, decimals),
          bg: '#F23645',
          fg: '#FFFFFF',
        },
      ];

  const axisTags = resolveNonOverlappingTags(rawTags, chartTop + 22, chartBottom - 22, 46);

  // Subtle TradingView dark grid lines & right Y-axis reference scale
  const gridParts: string[] = [];
  const tickCount = 6;
  for (let i = 0; i <= tickCount; i++) {
    const ratio = i / tickCount;
    const p = paddedMax - ratio * paddedSpan;
    const y = chartTop + ratio * chartHeight;
    gridParts.push(
      `<line x1="${chartLeft}" y1="${y.toFixed(1)}" x2="${chartRight}" y2="${y.toFixed(1)}" stroke="#141B29" stroke-width="1" />`
    );
    const collidesWithPill = axisTags.some((t) => Math.abs(t.y - y) < 28);
    if (!collidesWithPill) {
      gridParts.push(
        `<text x="${chartRight + 16}" y="${(y + 5).toFixed(1)}" fill="#64748B" font-family="DejaVu Sans, sans-serif" font-size="13">${escapeXml(formatPrice(p, decimals))}</text>`
      );
    }
  }

  // Candlesticks & Position Box X-Anchoring (guaranteed generous readable box width)
  const tradeCandleSpan = anchored.exitBarIndex - anchored.entryBarIndex;
  const isFastCloseScalp = isCloseMode && tradeCandleSpan <= 4;
  const candleStartX = chartLeft + 12;
  const candleEndX = !isCloseMode ? 464 : isFastCloseScalp ? 488 : chartRight - 18;

  let boxStartX = !isCloseMode ? 464 : 320;
  let boxEndX = chartRight - 8;
  let entryDotX = boxStartX;
  let exitDotX = boxEndX;

  const candleParts: string[] = [];
  const timeLabels: string[] = [];
  let emaPolyline = '';

  if (visibleBars.length > 0) {
    const stepX = (candleEndX - candleStartX) / Math.max(1, visibleBars.length);
    const bodyWidth = Math.max(5.5, Math.min(13.5, stepX * 0.66));
    const candleCx = (idx: number) => candleStartX + (idx + 0.5) * stepX;

    emaPolyline = buildEmaPolylinePoints(visibleBars, candleCx, priceToY, chartTop, chartBottom, 14);

    if (!isCloseMode) {
      // Open mode: anchor left edge of Position Tool right onto the live Entry candle
      entryDotX = candleCx(visibleBars.length - 1);
      boxStartX = entryDotX;
      boxEndX = chartRight - 8;
      exitDotX = boxEndX;
    } else {
      // Close mode: anchor left edge onto Entry candle and Exit marker onto Exit candle
      entryDotX = candleCx(anchored.entryBarIndex);
      exitDotX = candleCx(anchored.exitBarIndex);
      boxStartX = entryDotX;
      if (isFastCloseScalp) {
        boxEndX = Math.min(chartRight - 8, Math.max(exitDotX + 26, boxStartX + 186));
        if (anchored.entryBarIndex === anchored.exitBarIndex) {
          exitDotX = Math.min(boxEndX - 18, entryDotX + Math.max(48, (boxEndX - boxStartX) * 0.62));
        }
      } else {
        boxEndX = Math.min(chartRight - 8, Math.max(exitDotX + 12, boxStartX + 140));
      }
    }

    const labelIndices = new Set<number>([
      Math.min(2, visibleBars.length - 1),
      Math.floor(visibleBars.length * 0.35),
      Math.floor(visibleBars.length * 0.68),
      visibleBars.length - 1,
    ]);

    visibleBars.forEach((b, idx) => {
      const cx = toSafeFinite(candleCx(idx), chartLeft + 20);
      const yHigh = priceToY(b.high);
      const yLow = priceToY(b.low);
      const yOpen = priceToY(b.open);
      const yClose = priceToY(b.close);
      const isBull = b.close >= b.open;
      const fill = isBull ? '#F8FAFC' : '#F59E0B';
      const wickColor = isBull ? '#E2E8F0' : '#F59E0B';

      // Strictly clamp coordinates inside chart display boundary so elements NEVER cross layer limits
      const clampedYHigh = Math.max(chartTop + 3, Math.min(chartBottom - 3, Math.min(yHigh, yLow)));
      const clampedYLow = Math.max(chartTop + 3, Math.min(chartBottom - 3, Math.max(yHigh, yLow)));
      const rawTop = Math.min(yOpen, yClose);
      const rawBottom = Math.max(yOpen, yClose);
      const clampedTop = Math.max(chartTop + 3, Math.min(chartBottom - 6, rawTop));
      const clampedBottom = Math.max(clampedTop + 3.0, Math.min(chartBottom - 3, rawBottom));
      const bh = Math.max(3.0, clampedBottom - clampedTop);

      candleParts.push(
        `<line x1="${cx.toFixed(1)}" y1="${clampedYHigh.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${clampedYLow.toFixed(1)}" stroke="${wickColor}" stroke-width="1.8" />`
      );
      candleParts.push(
        `<rect x="${(cx - bodyWidth / 2).toFixed(1)}" y="${clampedTop.toFixed(1)}" width="${bodyWidth.toFixed(1)}" height="${bh.toFixed(1)}" fill="${fill}" rx="1.2" />`
      );

      if (labelIndices.has(idx)) {
        const label = formatAxisTimeRome(b, input.timeframe);
        timeLabels.push(
          `<text x="${cx.toFixed(1)}" y="${chartBottom + 26}" text-anchor="middle" fill="#64748B" font-family="DejaVu Sans, sans-serif" font-size="13">${escapeXml(label)}</text>`
        );
      }
    });
  } else {
    candleParts.push(
      `<line x1="${candleStartX}" y1="${yEntry.toFixed(1)}" x2="${boxStartX}" y2="${yEntry.toFixed(1)}" stroke="#94A3B8" stroke-width="2" />`
    );
  }

  // Exact Position Box coordinates (strictly separated profit vs risk zones, zero overlap!)
  const safeBoxStartX = Math.max(chartLeft + 4, Math.min(chartRight - 80, toSafeFinite(boxStartX, chartCenterX)));
  const safeBoxEndX = Math.max(safeBoxStartX + 70, Math.min(chartRight - 6, toSafeFinite(boxEndX, chartRight - 8)));
  const boxWidth = Math.max(70, safeBoxEndX - safeBoxStartX);

  const hasProfitZone = zones.profitTargetPrice !== null;
  const hasRiskZone = zones.riskStopPrice !== null;

  const profitTop = Math.max(chartTop + 6, Math.min(chartBottom - 6, Math.min(yEntry, yProfitOuter)));
  const profitBottom = Math.max(profitTop + 8, Math.min(chartBottom - 6, Math.max(yEntry, yProfitOuter)));
  const profitHeight = Math.max(8, profitBottom - profitTop);

  const riskTop = Math.max(chartTop + 6, Math.min(chartBottom - 6, Math.min(yEntry, yRiskOuter)));
  const riskBottom = Math.max(riskTop + 8, Math.min(chartBottom - 6, Math.max(yEntry, yRiskOuter)));
  const riskHeight = Math.max(8, riskBottom - riskTop);

  // Realized band (actual Entry -> Exit zone highlighted cleanly inside the box on Close)
  const realizedTop = Math.max(chartTop + 6, Math.min(chartBottom - 6, Math.min(yEntry, yExit)));
  const realizedBottom = Math.max(realizedTop + 4, Math.min(chartBottom - 6, Math.max(yEntry, yExit)));
  const realizedHeight = Math.max(4, realizedBottom - realizedTop);

  // Planned R:R ratio
  const riskSpan = zones.riskStopPrice !== null ? Math.abs(safeEntry - zones.riskStopPrice) : Math.abs(safeEntry - effSl);
  const rewardSpan = zones.profitTargetPrice !== null ? Math.abs(zones.profitTargetPrice - safeEntry) : Math.abs(effTp - safeEntry);
  const rrRatio = riskSpan > 0 && rewardSpan > 0 ? (rewardSpan / riskSpan).toFixed(2) : '2.00';

  // Build crisp inside-box TradingView labels (collision-free against Entry/Exit markers)
  const insideBoxLabelsSvgParts: string[] = [];
  if (boxWidth >= 130) {
    const pillW = Math.min(boxWidth - 24, 174);
    const avoidRightExit = isCloseMode && boxWidth >= pillW + 46;
    const pillX = avoidRightExit
      ? Math.max(safeBoxStartX + 12, Math.min(exitDotX - pillW - 24, safeBoxEndX - pillW - 10))
      : safeBoxEndX - pillW - 10;

    const placePillY = (zoneTop: number, zoneHeight: number): number => {
      let cy = zoneTop + zoneHeight / 2;
      if (isCloseMode && Math.abs(cy - yExit) < 24 && zoneHeight >= 66) {
        const upCy = zoneTop + 20;
        const downCy = zoneTop + zoneHeight - 20;
        cy = Math.abs(upCy - yExit) > Math.abs(downCy - yExit) ? upCy : downCy;
      }
      return Math.max(zoneTop + 5, Math.min(zoneTop + zoneHeight - 33, cy - 14));
    };

    if (hasProfitZone && profitHeight >= 40) {
      const pctText = isProfitClose
        ? closeInfo!.pnlPctStr
        : formatMovePct(safeEntry, zones.profitTargetPrice!, true);
      const label = isCloseMode
        ? isProfitClose
          ? `${exitSubLabel}  ${pctText}`
          : `TARGET  ${pctText}`
        : `TARGET  ${pctText}`;
      const targetBandTop = isProfitClose && realizedHeight >= 42 ? realizedTop : profitTop;
      const targetBandH = isProfitClose && realizedHeight >= 42 ? realizedHeight : profitHeight;
      const pillY = placePillY(targetBandTop, targetBandH);
      insideBoxLabelsSvgParts.push(`
  <rect x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="28" rx="6" fill="#05241C" fill-opacity="${isLossClose ? '0.68' : '0.94'}" stroke="#089981" stroke-opacity="${isLossClose ? '0.45' : '0.95'}" stroke-width="1.2" />
  <text x="${(pillX + pillW / 2).toFixed(1)}" y="${(pillY + 19).toFixed(1)}" text-anchor="middle" fill="${isLossClose ? '#6EE7B7' : '#D1FAE5'}" fill-opacity="${isLossClose ? '0.72' : '1'}" font-family="DejaVu Sans, sans-serif" font-size="12.5" font-weight="bold">${escapeXml(label)}</text>`);
    }
    if (hasRiskZone && riskHeight >= 40) {
      const pctText = isLossClose
        ? closeInfo!.pnlPctStr
        : formatMovePct(safeEntry, zones.riskStopPrice!, false);
      const label = isCloseMode
        ? isLossClose
          ? `${exitSubLabel}  ${pctText}`
          : `STOP  ${pctText}`
        : `STOP  ${pctText}`;
      const targetBandTop = isLossClose && realizedHeight >= 42 ? realizedTop : riskTop;
      const targetBandH = isLossClose && realizedHeight >= 42 ? realizedHeight : riskHeight;
      const pillY = placePillY(targetBandTop, targetBandH);
      insideBoxLabelsSvgParts.push(`
  <rect x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="28" rx="6" fill="#2A0B10" fill-opacity="${isProfitClose ? '0.68' : '0.94'}" stroke="#F23645" stroke-opacity="${isProfitClose ? '0.45' : '0.95'}" stroke-width="1.2" />
  <text x="${(pillX + pillW / 2).toFixed(1)}" y="${(pillY + 19).toFixed(1)}" text-anchor="middle" fill="${isProfitClose ? '#FCA5A5' : '#FFE4E6'}" fill-opacity="${isProfitClose ? '0.72' : '1'}" font-family="DejaVu Sans, sans-serif" font-size="12.5" font-weight="bold">${escapeXml(label)}</text>`);
    }
  }

  // Position Box SVG (drawn underneath candles so price action remains 100% crisp)
  const profitFillOpacity = !isCloseMode ? '0.26' : isProfitClose ? '0.18' : '0.10';
  const riskFillOpacity = !isCloseMode ? '0.26' : isLossClose ? '0.18' : '0.10';
  const profitBorderOpacity = !isCloseMode || isProfitClose ? '0.95' : '0.45';
  const riskBorderOpacity = !isCloseMode || isLossClose ? '0.95' : '0.45';

  const positionBoxSvg = `
  <!-- TradingView Position Tool Box (clean non-overlapping Profit & Risk zones) -->
  ${
    hasProfitZone
      ? `<rect x="${safeBoxStartX.toFixed(1)}" y="${profitTop.toFixed(1)}" width="${boxWidth.toFixed(1)}" height="${profitHeight.toFixed(1)}" fill="#089981" fill-opacity="${profitFillOpacity}" />
  <line x1="${safeBoxStartX.toFixed(1)}" y1="${yProfitOuter.toFixed(1)}" x2="${safeBoxEndX.toFixed(1)}" y2="${yProfitOuter.toFixed(1)}" stroke="#10B981" stroke-width="${isLossClose ? '1.3' : '2.0'}" stroke-opacity="${profitBorderOpacity}" ${isLossClose ? 'stroke-dasharray="5 4"' : ''} />`
      : ''
  }
  ${
    hasRiskZone
      ? `<rect x="${safeBoxStartX.toFixed(1)}" y="${riskTop.toFixed(1)}" width="${boxWidth.toFixed(1)}" height="${riskHeight.toFixed(1)}" fill="#F23645" fill-opacity="${riskFillOpacity}" />
  <line x1="${safeBoxStartX.toFixed(1)}" y1="${yRiskOuter.toFixed(1)}" x2="${safeBoxEndX.toFixed(1)}" y2="${yRiskOuter.toFixed(1)}" stroke="#F23645" stroke-width="${isProfitClose ? '1.3' : '2.0'}" stroke-opacity="${riskBorderOpacity}" ${isProfitClose ? 'stroke-dasharray="5 4"' : ''} />`
      : ''
  }
  ${
    isCloseMode && (isProfitClose || isLossClose) && Math.abs(yExit - yEntry) >= 3
      ? `<!-- Highlighted Realized Move Band (Entry -> Exit) -->
  <rect x="${safeBoxStartX.toFixed(1)}" y="${realizedTop.toFixed(1)}" width="${boxWidth.toFixed(1)}" height="${realizedHeight.toFixed(1)}" fill="${exitBadgeFill}" fill-opacity="0.30" />
  <rect x="${safeBoxStartX.toFixed(1)}" y="${realizedTop.toFixed(1)}" width="4.5" height="${realizedHeight.toFixed(1)}" fill="${exitAccentColor}" />`
      : ''
  }
  ${
    zones.trailingSlInProfitPrice !== null
      ? `<!-- Trailing SL Profit Lock Guide -->
  <line x1="${safeBoxStartX.toFixed(1)}" y1="${yTrailSl.toFixed(1)}" x2="${chartRight}" y2="${yTrailSl.toFixed(1)}" stroke="#F59E0B" stroke-width="1.6" stroke-dasharray="6 4" stroke-opacity="0.9" />`
      : ''
  }
  <!-- Horizontal Entry Guide + Box Entry Divider -->
  <line x1="${chartLeft}" y1="${yEntry.toFixed(1)}" x2="${chartRight}" y2="${yEntry.toFixed(1)}" stroke="#CBD5E1" stroke-width="1.2" stroke-dasharray="3 4" stroke-opacity="0.65" />
  <line x1="${safeBoxStartX.toFixed(1)}" y1="${yEntry.toFixed(1)}" x2="${safeBoxEndX.toFixed(1)}" y2="${yEntry.toFixed(1)}" stroke="#E2E8F0" stroke-width="1.8" />
  ${
    !isCloseMode
      ? `<line x1="${safeBoxEndX.toFixed(1)}" y1="${yTpLine.toFixed(1)}" x2="${chartRight}" y2="${yTpLine.toFixed(1)}" stroke="#089981" stroke-width="1.2" stroke-opacity="0.6" stroke-dasharray="3 3" />
  <line x1="${safeBoxEndX.toFixed(1)}" y1="${ySlLine.toFixed(1)}" x2="${chartRight}" y2="${ySlLine.toFixed(1)}" stroke="#F23645" stroke-width="1.2" stroke-opacity="0.6" stroke-dasharray="3 3" />`
      : `<line x1="${exitDotX.toFixed(1)}" y1="${yExit.toFixed(1)}" x2="${chartRight}" y2="${yExit.toFixed(1)}" stroke="${exitAccentColor}" stroke-width="2.0" stroke-opacity="0.92" />`
  }`;

  // Trajectory arrow & clear Entry / Exit markers drawn ABOVE candles
  const arrowPoly = isCloseMode ? buildArrowHeadPolygon(entryDotX, yEntry, exitDotX, yExit) : '';
  const entryPillX = Math.max(chartLeft + 6, Math.min(entryDotX - 66, safeBoxStartX - 64));
  const entryPillY = Math.max(chartTop + 8, Math.min(chartBottom - 28, yEntry - 11));

  const exitGlyphSvg = isProfitClose
    ? `<path d="M ${(exitDotX - 4.5).toFixed(1)} ${(yExit + 0.3).toFixed(1)} L ${(exitDotX - 1.2).toFixed(1)} ${(yExit + 3.6).toFixed(1)} L ${(exitDotX + 4.8).toFixed(1)} ${(yExit - 3.4).toFixed(1)}" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />`
    : isLossClose
      ? `<path d="M ${(exitDotX - 3.8).toFixed(1)} ${(yExit - 3.8).toFixed(1)} L ${(exitDotX + 3.8).toFixed(1)} ${(yExit + 3.8).toFixed(1)} M ${(exitDotX + 3.8).toFixed(1)} ${(yExit - 3.8).toFixed(1)} L ${(exitDotX - 3.8).toFixed(1)} ${(yExit + 3.8).toFixed(1)}" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round" />`
      : `<line x1="${(exitDotX - 4).toFixed(1)}" y1="${(yExit - 2).toFixed(1)}" x2="${(exitDotX + 4).toFixed(1)}" y2="${(yExit - 2).toFixed(1)}" stroke="#FFFFFF" stroke-width="2" /><line x1="${(exitDotX - 4).toFixed(1)}" y1="${(yExit + 2).toFixed(1)}" x2="${(exitDotX + 4).toFixed(1)}" y2="${(yExit + 2).toFixed(1)}" stroke="#FFFFFF" stroke-width="2" />`;

  const anchorsOverlaySvg = isCloseMode
    ? `
  <!-- Entry -> Exit Trajectory Line & Arrow -->
  <line x1="${entryDotX.toFixed(1)}" y1="${yEntry.toFixed(1)}" x2="${exitDotX.toFixed(1)}" y2="${yExit.toFixed(1)}" stroke="${exitAccentColor}" stroke-width="2.4" stroke-dasharray="6 4" stroke-opacity="0.92" />
  ${arrowPoly ? `<polygon points="${arrowPoly}" fill="${exitAccentColor}" />` : ''}
  <!-- Inside-Box Metric Pills -->
  ${insideBoxLabelsSvgParts.join('\n  ')}
  <!-- Crisp Entry Marker + Tag -->
  <rect x="${entryPillX.toFixed(1)}" y="${entryPillY.toFixed(1)}" width="54" height="22" rx="5" fill="#0F172A" fill-opacity="0.92" stroke="#CBD5E1" stroke-width="1.2" />
  <text x="${(entryPillX + 27).toFixed(1)}" y="${(entryPillY + 15).toFixed(1)}" text-anchor="middle" fill="#F8FAFC" font-family="DejaVu Sans, sans-serif" font-size="11" font-weight="bold">ENTRY</text>
  <circle cx="${entryDotX.toFixed(1)}" cy="${yEntry.toFixed(1)}" r="6" fill="#F8FAFC" stroke="#07090E" stroke-width="2.4" />
  <!-- High-Contrast Exit Result Marker (Check / Cross) -->
  <circle cx="${exitDotX.toFixed(1)}" cy="${yExit.toFixed(1)}" r="15" fill="${exitAccentColor}" fill-opacity="0.24" />
  <circle cx="${exitDotX.toFixed(1)}" cy="${yExit.toFixed(1)}" r="10.5" fill="${exitBadgeFill}" stroke="#07090E" stroke-width="2.2" />
  ${exitGlyphSvg}`
    : `
  <!-- Inside-Box Metric Pills -->
  ${insideBoxLabelsSvgParts.join('\n  ')}
  <!-- Live Entry Anchor Dot -->
  <circle cx="${entryDotX.toFixed(1)}" cy="${yEntry.toFixed(1)}" r="9" fill="#E2E8F0" fill-opacity="0.22" />
  <circle cx="${entryDotX.toFixed(1)}" cy="${yEntry.toFixed(1)}" r="5.5" fill="#F8FAFC" stroke="#07090E" stroke-width="2.2" />`;

  // Header dynamic layout (zero text collision for long symbols or 7-digit prices)
  const formattedRefPrice = formatPrice(refPrice, decimals);
  const symbolDotX = Math.min(435, Math.max(210, 86 + symbolText.length * 23.0 + 20));
  const metricStartX = Math.min(450, Math.max(205, 32 + formattedRefPrice.length * 20.5 + 18));
  const topAvatarFontSize = shortCode.length >= 3 ? 13 : 15;
  const bottomAvatarFontSize = shortCode.length >= 3 ? 11.5 : 13;

  const changePctSafe = toSafeFinite(input.changePct, 0);
  const changeAbsSafe = toSafeFinite(input.changeAbs, 0);
  const changeSign = changePctSafe >= 0 ? '+' : '';
  const changeColor = isCloseMode
    ? exitAccentColor
    : changePctSafe >= 0
      ? '#10B981'
      : '#F23645';
  const headerMetricText = isCloseMode
    ? `${closeInfo!.pnlPctStr}  (${closeInfo!.pipsStr})`
    : `${changeSign}${changeAbsSafe.toFixed(decimals > 2 ? Math.min(decimals, 4) : 2)} (${changeSign}${changePctSafe.toFixed(2)}%)`;

  const topRightBadgeText = isCloseMode
    ? `${isProfitClose ? '✓ ' : isLossClose ? '✕ ' : '= '}${exitSubLabel} · ${closeInfo!.pnlEurStr}`
    : `${input.isLong ? 'LONG · BUY' : 'SHORT · SELL'}  1:${rrRatio}`;

  const topRightBadgeSvg = isCloseMode
    ? `
  <rect x="556" y="28" width="300" height="46" rx="9" fill="${exitBadgeFill}" />
  <text x="706" y="57" text-anchor="middle" fill="#FFFFFF" font-family="DejaVu Sans, sans-serif" font-size="17" font-weight="bold">${escapeXml(topRightBadgeText)}</text>`
    : `
  <rect x="596" y="28" width="260" height="44" rx="9" fill="${input.isLong ? '#089981' : '#F23645'}" fill-opacity="0.18" stroke="${input.isLong ? '#10B981' : '#F23645'}" stroke-width="1.6" />
  <text x="726" y="56" text-anchor="middle" fill="${input.isLong ? '#34D399' : '#FCA5A5'}" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold">${escapeXml(topRightBadgeText)}</text>`;

  // Dedicated Close Summary Strip (makes profit/loss trades immediately clear on mobile Telegram!)
  const closeSummaryCardSvg = isCloseMode
    ? `
  <g>
    <rect x="24" y="136" width="832" height="72" rx="10" fill="#0E1420" stroke="#1E293B" stroke-width="1.2" />
    <rect x="24" y="136" width="6" height="72" rx="3" fill="${exitBadgeFill}" />
    <!-- Col 1: Direction -->
    <text x="44" y="160" fill="#64748B" font-family="DejaVu Sans, sans-serif" font-size="11.5" font-weight="bold">DIREZIONE</text>
    <text x="44" y="188" fill="${input.isLong ? '#34D399' : '#FB7185'}" font-family="DejaVu Sans, sans-serif" font-size="16.5" font-weight="bold">${escapeXml(input.isLong ? 'LONG · BUY' : 'SHORT · SELL')}</text>
    <line x1="196" y1="150" x2="196" y2="194" stroke="#1E293B" stroke-width="1" />
    <!-- Col 2: Entry -> Exit -->
    <text x="214" y="160" fill="#64748B" font-family="DejaVu Sans, sans-serif" font-size="11.5" font-weight="bold">ENTRY → EXIT</text>
    <text x="214" y="188" fill="#F8FAFC" font-family="DejaVu Sans, sans-serif" font-size="15.5" font-weight="bold">${escapeXml(`${formatPrice(safeEntry, decimals)} → ${formatPrice(exitPrice, decimals)}`)}</text>
    <line x1="452" y1="150" x2="452" y2="194" stroke="#1E293B" stroke-width="1" />
    <!-- Col 3: Pips & % -->
    <text x="470" y="160" fill="#64748B" font-family="DejaVu Sans, sans-serif" font-size="11.5" font-weight="bold">MOVIMENTO</text>
    <text x="470" y="188" fill="${exitAccentColor}" font-family="DejaVu Sans, sans-serif" font-size="15.5" font-weight="bold">${escapeXml(`${closeInfo!.pipsStr} (${closeInfo!.pnlPctStr})`)}</text>
    <line x1="706" y1="150" x2="706" y2="194" stroke="#1E293B" stroke-width="1" />
    <!-- Col 4: Net P&L -->
    <text x="722" y="160" fill="#64748B" font-family="DejaVu Sans, sans-serif" font-size="11.5" font-weight="bold">ESITO</text>
    <text x="722" y="189" fill="${exitAccentColor}" font-family="DejaVu Sans, sans-serif" font-size="19" font-weight="bold">${escapeXml(closeInfo!.pnlEurStr)}</text>
  </g>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- Deep TradingView Night Canvas -->
  <rect width="${W}" height="${H}" fill="#07090E" />

  <!-- Top Header -->
  <circle cx="52" cy="50" r="21" fill="${accent.bg}" />
  <text x="52" y="55.5" text-anchor="middle" fill="${accent.fg}" font-family="DejaVu Sans, sans-serif" font-size="${topAvatarFontSize}" font-weight="bold">${escapeXml(shortCode)}</text>

  <text x="86" y="58" fill="#F8FAFC" font-family="DejaVu Sans, sans-serif" font-size="29" font-weight="bold">${escapeXml(symbolText)}</text>
  <circle cx="${symbolDotX.toFixed(1)}" cy="49" r="10" fill="${isCloseMode ? exitAccentColor : '#10B981'}" fill-opacity="0.22" />
  <circle cx="${symbolDotX.toFixed(1)}" cy="49" r="5.5" fill="${isCloseMode ? exitAccentColor : '#10B981'}" />
  <text x="${(symbolDotX + 18).toFixed(1)}" y="55" fill="#94A3B8" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold">${escapeXml(`${input.timeframe} · ${brokerText}`)}</text>
  ${topRightBadgeSvg}

  <!-- Live Axi Price / Realized Exit Price -->
  <text x="32" y="110" fill="#F8FAFC" font-family="DejaVu Sans, sans-serif" font-size="31" font-weight="bold">${escapeXml(formattedRefPrice)}</text>
  <text x="${metricStartX.toFixed(1)}" y="109" fill="${changeColor}" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${escapeXml(headerMetricText)}</text>

  ${closeSummaryCardSvg}

  <!-- Chart Plot Container -->
  <rect x="${chartLeft}" y="${chartTop}" width="${chartWidth}" height="${chartHeight}" fill="#0A0E16" stroke="#1B2232" stroke-width="1" />

  <!-- Chart Grid & Uncollided Y-Axis Scale -->
  ${gridParts.join('\n  ')}

  <!-- Centered Subtle Site Watermark (APM TRADING LAB) Behind Candles -->
  <g pointer-events="none">
    <text x="${chartCenterX.toFixed(1)}" y="${(chartCenterY - 6).toFixed(1)}" text-anchor="middle" fill="#F5D77F" fill-opacity="0.09" font-family="DejaVu Sans, sans-serif" font-size="42" font-weight="bold" letter-spacing="5">${escapeXml(watermarkText)}</text>
    <text x="${chartCenterX.toFixed(1)}" y="${(chartCenterY + 24).toFixed(1)}" text-anchor="middle" fill="#CBD5E1" fill-opacity="0.075" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold" letter-spacing="4">${escapeXml(`${symbolText} · ${input.timeframe} · ${brokerText.toUpperCase()} REAL FEED`)}</text>
  </g>

  ${positionBoxSvg}

  ${
    emaPolyline
      ? `<!-- Smooth EMA-14 Trend Reference -->
  <polyline points="${emaPolyline}" fill="none" stroke="#38BDF8" stroke-width="1.6" stroke-opacity="0.45" stroke-linejoin="round" stroke-linecap="round" />`
      : ''
  }

  <!-- Candlesticks aligned to Real Broker Price (strictly clamped within chart area) -->
  <g>
    ${candleParts.join('\n    ')}
  </g>

  <!-- Trajectory Arrow, Inside-Box Pills & Entry/Exit Markers -->
  ${anchorsOverlaySvg}

  <!-- TradingView Pointer-Notch Right Price Axis Tags -->
  ${axisTags
    .map((tag) => {
      const boxH = tag.subText ? 42 : 30;
      const topY = tag.y - boxH / 2;
      const notchTipX = chartRight + 1;
      const labelX = chartRight + 10;
      const boxW = 180;
      const labelText = `${tag.prefix} ${tag.priceText}`;
      const mainY = tag.subText ? topY + 18 : topY + 20;
      const notchPoly = `${notchTipX.toFixed(1)},${tag.y.toFixed(1)} ${(labelX + 2).toFixed(1)},${(tag.y - 7).toFixed(1)} ${(labelX + 2).toFixed(1)},${(tag.y + 7).toFixed(1)}`;
      return `
  <line x1="${chartRight}" y1="${tag.rawY.toFixed(1)}" x2="${notchTipX}" y2="${tag.y.toFixed(1)}" stroke="${tag.bg}" stroke-width="1.5" />
  <polygon points="${notchPoly}" fill="${tag.bg}" />
  <rect x="${labelX}" y="${topY.toFixed(1)}" width="${boxW}" height="${boxH}" rx="4" fill="${tag.bg}" />
  <text x="${labelX + boxW / 2}" y="${mainY.toFixed(1)}" text-anchor="middle" fill="${tag.fg}" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold">${escapeXml(labelText)}</text>${
    tag.subText
      ? `<text x="${labelX + boxW / 2}" y="${(topY + 36).toFixed(1)}" text-anchor="middle" fill="${tag.fg}" font-family="DejaVu Sans, sans-serif" font-size="11.5" font-weight="bold">${escapeXml(tag.subText)}</text>`
      : ''
  }`;
    })
    .join('\n  ')}

  <!-- Bottom Chart Axis & TV Monogram -->
  <line x1="${chartLeft}" y1="${chartBottom}" x2="${chartRight}" y2="${chartBottom}" stroke="#1B2232" stroke-width="1" />
  ${timeLabels.join('\n  ')}

  <g transform="translate(36, 916) scale(1.05)">
    <path d="M2 6h14v6H10v16H4V12H2V6zm18 0h7l5 15 5-15h7l-8.5 22h-7L20 6z" fill="#F8FAFC" opacity="0.82" />
    <circle cx="17.5" cy="24.5" r="3.2" fill="#F8FAFC" opacity="0.82" />
  </g>

  <!-- Bottom Floating Asset Pill & Brand Signature -->
  <rect x="28" y="1028" width="396" height="60" rx="30" fill="#0E131D" stroke="#222C3E" stroke-width="1.4" />
  <circle cx="62" cy="1058" r="18" fill="${accent.bg}" />
  <text x="62" y="1062.5" text-anchor="middle" fill="${accent.fg}" font-family="DejaVu Sans, sans-serif" font-size="${bottomAvatarFontSize}" font-weight="bold">${escapeXml(shortCode)}</text>
  <text x="92" y="1065" fill="#F8FAFC" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">${escapeXml(symbolText)}</text>
  <text x="276" y="1065" fill="#94A3B8" font-family="DejaVu Sans, sans-serif" font-size="16">${escapeXml(`${input.timeframe} · ${brokerText}`)}</text>

  <text x="852" y="1064" text-anchor="end" fill="#D4AF37" fill-opacity="0.78" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold" letter-spacing="2">${escapeXml(watermarkText)}</text>
</svg>`;
}

export function renderTradingViewSignalChartPng(input: SignalChartRenderInput): Buffer {
  try {
    const svg = buildTradingViewSignalChartSvg(input);
    const resvg = new Resvg(svg, {
      fitTo: {
        mode: 'width',
        value: 880,
      },
      font: {
        fontFiles: BUNDLED_FONT_FILES,
        loadSystemFonts: false,
        defaultFontFamily: 'DejaVu Sans',
      },
    });
    const rendered = resvg.render();
    const png = rendered.asPng();
    if (Buffer.isBuffer(png) && png.length > 100) {
      return png;
    }
    return FALLBACK_1X1_DARK_PNG;
  } catch (err) {
    console.error('Safe chart rendering fallback engaged:', err);
    return FALLBACK_1X1_DARK_PNG;
  }
}

export { buildTradingViewSignalChartSvg as renderTradingViewSignalChartSvg };
