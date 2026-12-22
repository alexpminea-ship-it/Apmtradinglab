import type { CandleBar } from '../types/trading';
import type { PromoAssetContext, PromoTradeOutcome } from './promoStudioEngine';

export interface SimulatedChartBar {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isProjection: boolean;
}

export interface TradeScenarioSeries {
  bars: SimulatedChartBar[];
  entryBarIndex: number;
  hitBarIndex: number | null;
  hitType: 'tp' | 'sl' | null;
  hitPrice: number | null;
  minPrice: number;
  maxPrice: number;
  hasLiveHistory: boolean;
}

function createSeededRandom(seedKey: string): () => number {
  let seed = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    seed ^= seedKey.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^= seed >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * Generates an honest, mathematically coherent candlestick series showing:
 * 1) Left side: real TradingView historical bars (or deterministic fallback) leading directly to ENTRY.
 * 2) Clear entry candle at `entryBarIndex` pinned cleanly to `asset.entry`.
 * 3) Right side (when outcome is 'tp_hit' or 'sl_hit'): realistic pullback + directional execution candles
 *    that physically reach and cross the exact Take Profit or Stop Loss level — never stalling at break-even.
 */
export function buildTradeScenarioSeries(
  asset: PromoAssetContext,
  liveBars?: CandleBar[],
  outcome: PromoTradeOutcome = 'tp_hit',
  options: { historyCount?: number; executionCount?: number } = {}
): TradeScenarioSeries {
  const historyCount = Math.max(10, options.historyCount ?? 15);
  const executionCount = Math.max(8, options.executionCount ?? 12);
  const rand = createSeededRandom(`${asset.symbol}_${asset.timeframe}_${outcome}`);

  const riskDist = Math.max(
    Math.abs(asset.entry - asset.stopLoss),
    Math.max(0.0001, asset.entry * 0.002)
  );
  const rewardDist = Math.max(Math.abs(asset.takeProfit - asset.entry), riskDist * 1.2);
  const dir = asset.isBullish ? 1 : -1;

  // Build left-hand historical candles ending cleanly at asset.entry
  const hasLiveHistory = Boolean(liveBars && liveBars.length >= 10);
  const history: SimulatedChartBar[] = [];

  if (hasLiveHistory && liveBars) {
    const slice = liveBars.slice(-historyCount);
    const lastClose = slice[slice.length - 1].close || asset.entry;
    // Scale extreme live history only if it dwarfs the SL/TP distance so Entry->TP remains clearly legible
    const rawSpan = Math.max(
      0.0001,
      Math.max(...slice.map((b) => b.high)) - Math.min(...slice.map((b) => b.low))
    );
    const maxAllowedHistSpan = Math.max(riskDist, rewardDist) * 1.65;
    const histScale = rawSpan > maxAllowedHistSpan ? maxAllowedHistSpan / rawSpan : 1;

    for (let i = 0; i < slice.length; i++) {
      const b = slice[i];
      const mapP = (v: number) => asset.entry + (v - lastClose) * histScale;
      const open = mapP(b.open);
      const close = i === slice.length - 1 ? asset.entry : mapP(b.close);
      const high = Math.max(open, close, mapP(b.high));
      const low = Math.min(open, close, mapP(b.low));
      history.push({
        open,
        high,
        low,
        close,
        volume:
          typeof b.volume === 'number' && b.volume > 0
            ? b.volume
            : Math.abs(high - low) * 100 + 18,
        isProjection: false,
      });
    }
  } else {
    // Coherent deterministic lead-in candles approaching Entry from the prior swing
    const step = riskDist * 0.24;
    let cursor = asset.entry - dir * riskDist * 0.72;
    for (let i = 0; i < historyCount; i++) {
      const isLast = i === historyCount - 1;
      const open = cursor;
      const wave = Math.sin(i * 0.75) * step * 0.55;
      const drift = (asset.entry - cursor) / Math.max(1, historyCount - i);
      const close = isLast
        ? asset.entry
        : open + drift * 0.85 + wave + (rand() - 0.5) * step * 0.9;
      const high = Math.max(open, close) + step * (0.2 + rand() * 0.65);
      const low = Math.min(open, close) - step * (0.2 + rand() * 0.65);
      history.push({
        open,
        high,
        low,
        close,
        volume: 22 + Math.abs(close - open) / Math.max(step, 0.0001) * 32 + rand() * 18,
        isProjection: false,
      });
      cursor = close;
    }
  }

  const entryBarIndex = history.length - 1;
  const bars: SimulatedChartBar[] = [...history];
  let hitBarIndex: number | null = null;
  let hitType: 'tp' | 'sl' | null = null;
  let hitPrice: number | null = null;

  if (outcome === 'tp_hit' || outcome === 'sl_hit') {
    const isWin = outcome === 'tp_hit';
    const targetPrice = isWin ? asset.takeProfit : asset.stopLoss;
    const totalMove = targetPrice - asset.entry;
    // Keyframes (normalized 0 -> 1 progress from Entry to exact TP or SL).
    // Note: small realistic retest dip first, then decisive drive piercing target around bar 9/12,
    // followed by 2 follow-through bars clearly PAST the hit level so it never looks stuck at BE!
    const pathProfile = isWin
      ? [0.08, -0.14, -0.06, 0.14, 0.28, 0.21, 0.44, 0.64, 0.84, 1.03, 1.09, 1.13]
      : [-0.07, 0.12, 0.05, -0.15, 0.18, 0.36, 0.55, 0.72, 0.88, 1.04, 1.11, 1.08];

    const actualExecLen = Math.min(executionCount, pathProfile.length);
    const wickAmp = Math.abs(totalMove) * 0.07;
    const avgHistVol =
      history.reduce((sum, b) => sum + b.volume, 0) / Math.max(1, history.length);
    let prevClose = asset.entry;

    for (let i = 0; i < actualExecLen; i++) {
      // Scale profile cleanly to executionCount
      const ratio = pathProfile[Math.round((i / Math.max(1, actualExecLen - 1)) * (pathProfile.length - 1))];
      const open = prevClose;
      const close = asset.entry + totalMove * ratio;
      const padUp = wickAmp * (0.45 + rand() * 0.8);
      const padDn = wickAmp * (0.45 + rand() * 0.8);
      let high = Math.max(open, close) + padUp;
      let low = Math.min(open, close) - padDn;

      // Guarantee the hit candle cleanly crosses targetPrice with zero overshoot clipping issues
      if (hitBarIndex === null) {
        const crossed =
          (targetPrice > asset.entry && (high >= targetPrice || close >= targetPrice)) ||
          (targetPrice < asset.entry && (low <= targetPrice || close <= targetPrice));
        if (crossed) {
          hitBarIndex = history.length + i;
          hitType = isWin ? 'tp' : 'sl';
          hitPrice = targetPrice;
          // Ensure wick visually pierces past the target line clearly
          if (targetPrice > asset.entry && high < targetPrice) high = targetPrice + wickAmp * 0.35;
          if (targetPrice < asset.entry && low > targetPrice) low = targetPrice - wickAmp * 0.35;
        }
      }

      const bodySize = Math.abs(close - open);
      const isImpulseBar = hitBarIndex === history.length + i || i === actualExecLen - 3;
      bars.push({
        open,
        high,
        low,
        close,
        volume:
          avgHistVol * (isImpulseBar ? 1.55 : 0.82 + (bodySize / Math.max(Math.abs(totalMove), 0.0001)) * 2.2),
        isProjection: true,
      });
      prevClose = close;
    }

    // Fallback safety: if rounding missed exact target crossing, snap final candle wick cleanly through target
    if (hitBarIndex === null && bars.length > history.length) {
      const lastIdx = bars.length - 1;
      const b = bars[lastIdx];
      b.close = targetPrice;
      if (targetPrice > asset.entry) b.high = Math.max(b.high, targetPrice + wickAmp * 0.4);
      else b.low = Math.min(b.low, targetPrice - wickAmp * 0.4);
      hitBarIndex = lastIdx;
      hitType = isWin ? 'tp' : 'sl';
      hitPrice = targetPrice;
    }
  }

  // Compute exact Y-axis bounds including Entry, SL, TP AND every candle wick — NEVER clips or pins!
  const allPrices = [
    asset.entry,
    asset.stopLoss,
    asset.takeProfit,
    ...bars.flatMap((b) => [b.high, b.low]),
  ].filter((v) => Number.isFinite(v));

  const rawMin = Math.min(...allPrices);
  const rawMax = Math.max(...allPrices);
  const rawRange = Math.max(0.0001, rawMax - rawMin);
  const pad = rawRange * 0.11;

  return {
    bars,
    entryBarIndex,
    hitBarIndex,
    hitType,
    hitPrice,
    minPrice: rawMin - pad,
    maxPrice: rawMax + pad,
    hasLiveHistory,
  };
}
