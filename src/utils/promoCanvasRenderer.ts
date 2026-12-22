import type { CandleBar } from '../types/trading';
import {
  APM_FULL_SITE_FEATURES,
  buildPromoFilename,
  buildPromoSafeMargins,
  formatPromoHashtags,
  PROMO_FORMAT_DIMS,
  replaceLegacyDomain,
  type FullSiteFeaturePillar,
  type PromoAssetContext,
  type PromoDraft,
  type PromoLanguage,
  type PromoTradeOutcome,
} from './promoStudioEngine';
import { buildTradeScenarioSeries } from './promoChartSimulation';
import { ensurePlatformPacks } from './reelBotAnalyzer';

export interface PromoRenderOptions {
  slideIndex?: number;
  elapsedSec?: number;
  showSafeGuides?: boolean;
  assetContext?: PromoAssetContext;
  liveBars?: CandleBar[];
  bgImage?: HTMLImageElement | null;
  logoImage?: HTMLImageElement | null;
  crownIconImage?: HTMLImageElement | null;
  forceDimensions?: { width: number; height: number };
}

export const APM_OFFICIAL_LOGO_URL = '/assets/aistudio/apm-trading-lab-avatar-1080.png';
export const APM_OFFICIAL_CROWN_URL = '/assets/aistudio/apm-icon-crown.webp';

let cachedLogoEl: HTMLImageElement | null = null;
let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;
let cachedCrownEl: HTMLImageElement | null = null;
let cachedCrownPromise: Promise<HTMLImageElement | null> | null = null;

function loadImageOnce(url: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function loadApmLogoImage(): Promise<HTMLImageElement | null> {
  if (cachedLogoEl && cachedLogoEl.complete && cachedLogoEl.naturalWidth > 0) {
    return Promise.resolve(cachedLogoEl);
  }
  if (!cachedLogoPromise) {
    cachedLogoPromise = loadImageOnce(APM_OFFICIAL_LOGO_URL).then((img) => {
      if (img) cachedLogoEl = img;
      return img;
    });
  }
  return cachedLogoPromise;
}

export function loadApmCrownIconImage(): Promise<HTMLImageElement | null> {
  if (cachedCrownEl && cachedCrownEl.complete && cachedCrownEl.naturalWidth > 0) {
    return Promise.resolve(cachedCrownEl);
  }
  if (!cachedCrownPromise) {
    cachedCrownPromise = loadImageOnce(APM_OFFICIAL_CROWN_URL).then((img) => {
      if (img) cachedCrownEl = img;
      return img;
    });
  }
  return cachedCrownPromise;
}

function drawOfficialApmLogo(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  size: number,
  auraAlpha = 0.34
) {
  ctx.save();
  // Soft radial brass aura behind official gold mark
  if (auraAlpha > 0) {
    const aura = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.72);
    aura.addColorStop(0, `rgba(245, 215, 127, ${auraAlpha})`);
    aura.addColorStop(0.55, `rgba(212, 175, 55, ${auraAlpha * 0.38})`);
    aura.addColorStop(1, 'rgba(5, 6, 9, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  if (img && img.complete && img.naturalWidth > 0) {
    // Official APM Trading Lab logo sits on pure #000000 black; 'screen' lifts pure gold with zero box edges!
    ctx.globalCompositeOperation = 'screen';
    const aspect = img.naturalWidth / img.naturalHeight;
    const drawW = aspect >= 1 ? size : size * aspect;
    const drawH = aspect >= 1 ? size / aspect : size;
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  } else {
    // Minimal clean typographic fallback only if asset hasn't loaded yet
    ctx.fillStyle = '#F5D77F';
    ctx.font = `800 ${Math.round(size * 0.24)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('APM', cx, cy);
  }
  ctx.restore();
}

function drawHeaderBrandLockup(
  ctx: CanvasRenderingContext2D,
  crownImg: HTMLImageElement | null,
  logoImg: HTMLImageElement | null,
  x: number,
  centerY: number,
  scale: number
) {
  const sx = (v: number) => Math.round(v * scale);
  const iconSource =
    crownImg && crownImg.complete && crownImg.naturalWidth > 0 ? crownImg : logoImg;
  const boxW = sx(74);
  const boxH = sx(52);

  if (iconSource && iconSource.complete && iconSource.naturalWidth > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const aspect = iconSource.naturalWidth / iconSource.naturalHeight;
    const dw = aspect >= boxW / boxH ? boxW : boxH * aspect;
    const dh = aspect >= boxW / boxH ? boxW / aspect : boxH;
    ctx.drawImage(iconSource, x + (boxW - dw) / 2, centerY - dh / 2, dw, dh);
    ctx.restore();
  }

  ctx.fillStyle = '#F5D77F';
  ctx.font = `700 ${sx(26)}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('APM TRADING LAB', x + boxW + sx(14), centerY + sx(9));
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function formatAxisPrice(val: number): string {
  if (val >= 10000) return val.toFixed(0);
  if (val >= 100) return val.toFixed(1);
  if (val >= 10) return val.toFixed(2);
  return val.toFixed(4);
}

function drawProCandleChart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  asset: PromoAssetContext,
  options: {
    liveBars?: CandleBar[];
    revealRatio: number;
    pulsePhase: number;
    outcome?: PromoTradeOutcome;
    showLevels?: boolean;
    showVolume?: boolean;
    showAxis?: boolean;
    showMarkers?: boolean;
    alpha?: number;
    scale: number;
    language?: 'it' | 'en' | 'es';
  }
) {
  const { scale, revealRatio, pulsePhase } = options;
  const sx = (v: number) => v * scale;
  const outcome: PromoTradeOutcome = options.outcome ?? 'tp_hit';
  const showMarkers = options.showMarkers ?? options.showLevels ?? false;
  const lang = options.language ?? 'it';

  const series = buildTradeScenarioSeries(asset, options.liveBars, outcome, {
    historyCount: options.showLevels ? 14 : 26,
    executionCount: 12,
  });
  const bars = series.bars;
  const minVisible = options.showLevels ? Math.min(bars.length, series.entryBarIndex + 1) : 6;
  const visibleCount = Math.max(
    minVisible,
    Math.round(bars.length * Math.max(0.28, Math.min(1, revealRatio)))
  );

  const axisW = options.showAxis ? sx(114) : 0;
  const plotW = w - axisW;
  const volH = options.showVolume ? h * 0.16 : 0;
  const plotH = h - volH - sx(10);

  // When showLevels=true we fit Entry/SL/TP + every wick; when showLevels=false (showcase charts)
  // we frame tightly to the VISIBLE candles' actual high/low so candlesticks render bold & tall (never flat!).
  let lo = series.minPrice;
  let hi = series.maxPrice;
  if (!options.showLevels) {
    const slice = bars.slice(0, visibleCount);
    if (slice.length > 0) {
      let minBar = Infinity;
      let maxBar = -Infinity;
      for (const b of slice) {
        if (b.low < minBar) minBar = b.low;
        if (b.high > maxBar) maxBar = b.high;
      }
      if (Number.isFinite(minBar) && Number.isFinite(maxBar)) {
        const rawSpan = Math.max(asset.price * 0.0008, maxBar - minBar);
        lo = minBar - rawSpan * 0.14;
        hi = maxBar + rawSpan * 0.14;
      }
    }
  }
  const span = Math.max(0.0001, hi - lo);
  const toY = (v: number) => y + plotH - ((v - lo) / span) * plotH;

  const maxVol = Math.max(1, ...bars.map((b) => b.volume));
  const reservedTagYs: number[] = options.showLevels
    ? [toY(asset.entry), toY(asset.stopLoss), toY(asset.takeProfit)]
    : [];

  ctx.save();
  ctx.globalAlpha = options.alpha ?? 1;

  // Background grid + non-overlapping Y-axis price labels
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = Math.max(1, sx(1.4));
  const gridLines = 4;
  for (let g = 0; g <= gridLines; g++) {
    const gy = y + (plotH / gridLines) * g;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + plotW, gy);
    ctx.stroke();

    if (options.showAxis) {
      // Skip numeric tick when a level tag (ENTRY/SL/TP) occupies this Y slot
      const collides = reservedTagYs.some((ty) => Math.abs(ty - gy) < sx(26));
      if (!collides) {
        const priceVal = hi - (span / gridLines) * g;
        ctx.fillStyle = 'rgba(201, 198, 190, 0.78)';
        ctx.font = `600 ${Math.round(sx(19))}px monospace`;
        ctx.textAlign = 'left';
        ctx.fillText(formatAxisPrice(priceVal), x + plotW + sx(10), gy + sx(6));
      }
    }
  }

  // TP / SL tinted zones (accurate true heights from Entry!)
  if (options.showLevels) {
    const entryY = toY(asset.entry);
    const tpY = toY(asset.takeProfit);
    const slY = toY(asset.stopLoss);

    ctx.fillStyle = 'rgba(22, 199, 132, 0.12)';
    ctx.fillRect(x, Math.min(entryY, tpY), plotW, Math.abs(tpY - entryY));
    ctx.fillStyle = 'rgba(234, 57, 67, 0.12)';
    ctx.fillRect(x, Math.min(entryY, slY), plotW, Math.abs(slY - entryY));
  }

  // Vertical time grid
  const vSteps = 5;
  for (let i = 1; i < vSteps; i++) {
    const gx = x + (plotW / vSteps) * i;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }

  const slot = plotW / bars.length;
  const bodyW = Math.max(sx(9), slot * 0.62);

  // Subtle vertical Entry trigger divider separating history from simulated execution
  if (showMarkers && series.entryBarIndex >= 0) {
    const ex = x + series.entryBarIndex * slot + slot / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 215, 127, 0.42)';
    ctx.lineWidth = Math.max(1.5, sx(1.8));
    ctx.setLineDash([sx(6), sx(6)]);
    ctx.beginPath();
    ctx.moveTo(ex, y);
    ctx.lineTo(ex, y + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Volume histogram
  if (options.showVolume) {
    const volBaseY = y + h;
    for (let i = 0; i < visibleCount; i++) {
      const b = bars[i];
      const cx = x + i * slot + slot / 2;
      const vh = Math.max(sx(4), (b.volume / maxVol) * volH * 0.9);
      const isUp = b.close >= b.open;
      ctx.fillStyle = isUp ? 'rgba(22, 199, 132, 0.36)' : 'rgba(234, 57, 67, 0.36)';
      ctx.fillRect(cx - bodyW * 0.42, volBaseY - vh, bodyW * 0.84, vh);
    }
  }

  // Bold Japanese candlesticks with high-contrast wicks & subtle glow
  for (let i = 0; i < visibleCount; i++) {
    const b = bars[i];
    const cx = x + i * slot + slot / 2;
    const isUp = b.close >= b.open;
    const fillCol = isUp ? '#16C784' : '#EA3943';
    const wickCol = isUp ? '#5EF0B6' : '#FF7B82';

    const hy = toY(b.high);
    const ly = toY(b.low);
    const oy = toY(b.open);
    const cy = toY(b.close);
    const top = Math.min(oy, cy);
    const bh = Math.max(sx(5), Math.abs(cy - oy));

    // Crisp thick wick
    ctx.strokeStyle = wickCol;
    ctx.lineWidth = Math.max(sx(2.2), 1.8);
    ctx.beginPath();
    ctx.moveTo(cx, hy);
    ctx.lineTo(cx, ly);
    ctx.stroke();

    // Glowing candle body
    ctx.save();
    ctx.shadowColor = isUp ? 'rgba(22, 199, 132, 0.48)' : 'rgba(234, 57, 67, 0.48)';
    ctx.shadowBlur = sx(b.isProjection ? 12 : 8);
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.roundRect(cx - bodyW / 2, top, bodyW, bh, sx(2.2));
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = wickCol;
    ctx.lineWidth = Math.max(1, sx(1.1));
    ctx.strokeRect(cx - bodyW / 2, top, bodyW, bh);
  }

  // Smooth EMA curve
  ctx.beginPath();
  for (let i = 0; i < visibleCount; i++) {
    const cx = x + i * slot + slot / 2;
    const slice = bars.slice(Math.max(0, i - 5), i + 1);
    const avg = slice.reduce((acc, b) => acc + b.close, 0) / slice.length;
    const py = toY(avg);
    if (i === 0) ctx.moveTo(cx, py);
    else ctx.lineTo(cx, py);
  }
  ctx.save();
  ctx.shadowColor = 'rgba(245, 215, 127, 0.55)';
  ctx.shadowBlur = sx(8);
  ctx.strokeStyle = 'rgba(245, 215, 127, 0.9)';
  ctx.lineWidth = Math.max(2, sx(3));
  ctx.stroke();
  ctx.restore();

  // Horizontal Level Lines & Right-Axis Badges (TRUE exact Y coordinates — zero clamping!)
  const drawLevelTag = (
    price: number,
    label: string,
    lineColor: string,
    bgColor: string,
    textColor: string,
    dashed: boolean
  ) => {
    const ly = toY(price);
    ctx.save();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = Math.max(1.8, sx(2.2));
    if (dashed) ctx.setLineDash([sx(10), sx(7)]);
    ctx.beginPath();
    ctx.moveTo(x, ly);
    ctx.lineTo(x + plotW, ly);
    ctx.stroke();
    ctx.setLineDash([]);

    if (options.showAxis) {
      const pillW = sx(106);
      const pillH = sx(28);
      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.roundRect(x + plotW + sx(4), ly - pillH / 2, pillW, pillH, sx(6));
      ctx.fill();
      ctx.fillStyle = textColor;
      ctx.font = `800 ${Math.round(sx(16))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(label, x + plotW + sx(4) + pillW / 2, ly + sx(5.5));
      ctx.textAlign = 'left';
    }
    ctx.restore();
  };

  if (options.showLevels) {
    drawLevelTag(asset.takeProfit, 'TP', '#16C784', '#16C784', '#050608', true);
    drawLevelTag(asset.stopLoss, 'SL', '#EA3943', '#EA3943', '#FFFFFF', true);
    drawLevelTag(asset.entry, 'ENTRY', '#F5D77F', '#D4AF37', '#050608', false);
  }

  // Clear Entry trigger marker + directional arrow showing EXACTLY how/where to enter
  if (showMarkers && series.entryBarIndex >= 0 && series.entryBarIndex < visibleCount) {
    const ex = x + series.entryBarIndex * slot + slot / 2;
    const ey = toY(asset.entry);
    const arrowDir = asset.isBullish ? 1 : -1; // +1 = arrow below pointing UP; -1 = arrow above pointing DOWN

    ctx.save();
    // Gold glowing Entry dot
    ctx.fillStyle = 'rgba(245, 215, 127, 0.32)';
    ctx.beginPath();
    ctx.arc(ex, ey, sx(12), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5D77F';
    ctx.strokeStyle = '#050608';
    ctx.lineWidth = sx(2);
    ctx.beginPath();
    ctx.arc(ex, ey, sx(6), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Directional Entry tag ("INGRESSO") placed cleanly opposite trade target direction
    const tagText = lang === 'en' ? 'ENTRY' : lang === 'es' ? 'ENTRADA' : 'INGRESSO';
    ctx.font = `800 ${Math.round(sx(15))}px monospace`;
    const tw = ctx.measureText(tagText).width + sx(16);
    const th = sx(24);
    const rawTagY = ey + arrowDir * sx(32) - th / 2;
    const clampedTagY = Math.max(y + sx(6), Math.min(y + plotH - th - sx(6), rawTagY));
    const clampedTagX = Math.max(x + sx(6), Math.min(x + plotW - tw - sx(6), ex - tw / 2));

    ctx.fillStyle = '#D4AF37';
    ctx.beginPath();
    ctx.roundRect(clampedTagX, clampedTagY, tw, th, sx(6));
    ctx.fill();
    ctx.fillStyle = '#050608';
    ctx.textAlign = 'center';
    ctx.fillText(tagText, clampedTagX + tw / 2, clampedTagY + th * 0.72);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // Hit badge when candles physically touch/cross TP or SL!
  const hitVisible =
    showMarkers &&
    series.hitBarIndex !== null &&
    series.hitPrice !== null &&
    series.hitType !== null &&
    visibleCount > series.hitBarIndex;

  if (hitVisible && series.hitBarIndex !== null && series.hitPrice !== null) {
    const isTp = series.hitType === 'tp';
    const hx = x + series.hitBarIndex * slot + slot / 2;
    const hy = toY(series.hitPrice);
    const ringCol = isTp ? '#16C784' : '#EA3943';
    const pulse = sx(15) + Math.sin(pulsePhase * 7) * sx(4);

    ctx.save();
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = sx(3);
    ctx.fillStyle = isTp ? 'rgba(22, 199, 132, 0.25)' : 'rgba(234, 57, 67, 0.28)';
    ctx.beginPath();
    ctx.arc(hx, hy, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8F6F0';
    ctx.beginPath();
    ctx.arc(hx, hy, sx(5), 0, Math.PI * 2);
    ctx.fill();

    // Crisp TP RAGGIUNTO / SL COLPITO badge anchored right next to the hit candle
    const hitLabel = isTp
      ? lang === 'en'
        ? `✓ TP HIT · ${asset.rrStr}`
        : lang === 'es'
          ? `✓ TP TOCADO · ${asset.rrStr}`
          : `✓ TP RAGGIUNTO · ${asset.rrStr}`
      : lang === 'en'
        ? '✕ SL HIT · -1% RISK'
        : lang === 'es'
          ? '✕ SL TOCADO · -1%'
          : '✕ SL COLPITO · -1%';

    ctx.font = `900 ${Math.round(sx(17))}px monospace`;
    const bw = ctx.measureText(hitLabel).width + sx(22);
    const bh = sx(30);
    // Place badge slightly to the left of the hit candle so it stays safely inside plotW
    const bx = Math.max(x + sx(8), Math.min(x + plotW - bw - sx(8), hx - bw * 0.72));
    const offsetY = series.hitPrice < asset.entry ? -bh - sx(18) : sx(18);
    const by = Math.max(y + sx(6), Math.min(y + plotH - bh - sx(6), hy + offsetY));

    ctx.shadowColor = isTp ? 'rgba(22, 199, 132, 0.55)' : 'rgba(234, 57, 67, 0.55)';
    ctx.shadowBlur = sx(14);
    ctx.fillStyle = ringCol;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, sx(8));
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = isTp ? '#050608' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(hitLabel, bx + bw / 2, by + bh * 0.69);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // Animated pulsing live price dot at rightmost visible candle
  const lastBar = bars[visibleCount - 1];
  const lastX = x + (visibleCount - 1) * slot + slot / 2;
  const lastY = toY(lastBar.close);
  const pulseRadius = sx(9) + Math.sin(pulsePhase * 6) * sx(3.5);
  ctx.save();
  ctx.fillStyle = lastBar.close >= lastBar.open ? 'rgba(22, 199, 132, 0.35)' : 'rgba(234, 57, 67, 0.35)';
  ctx.beginPath();
  ctx.arc(lastX, lastY, pulseRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F8F6F0';
  ctx.beginPath();
  ctx.arc(lastX, lastY, sx(4.8), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawSafeGuidesOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  draft: PromoDraft
) {
  const m = buildPromoSafeMargins(width, height, draft.format);
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 215, 127, 0.52)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([12, 10]);
  ctx.strokeRect(m.padX, m.top, width - m.padX * 2, height - m.top - m.bottom);
  ctx.fillStyle = 'rgba(245, 215, 127, 0.9)';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('AREA SICURA IG / TIKTOK / SHORTS', m.padX + 10, m.top - 14);
  ctx.restore();
}

function draw3DGlassPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
  opts: {
    radius?: number;
    depth?: number;
    fillTop?: string;
    fillBottom?: string;
    borderColor?: string;
    sideColor?: string;
    accentColor?: string;
    sheenPhase?: number;
    shadowAlpha?: number;
  } = {}
) {
  const sx = (v: number) => v * scale;
  const r = sx(opts.radius ?? 18);
  const depth = sx(opts.depth ?? 10);

  ctx.save();
  // Deep ambient drop shadow grounding the 3D slab
  ctx.fillStyle = `rgba(0, 0, 0, ${opts.shadowAlpha ?? 0.58})`;
  ctx.beginPath();
  ctx.roundRect(x + sx(4), y + depth + sx(8), w, h, r);
  ctx.fill();

  // Extruded 3D metallic bottom/bevel slab
  const sideGrad = ctx.createLinearGradient(x, y + h - r, x, y + h + depth);
  sideGrad.addColorStop(0, opts.sideColor ?? 'rgba(138, 106, 26, 0.72)');
  sideGrad.addColorStop(1, 'rgba(30, 22, 6, 0.92)');
  ctx.fillStyle = sideGrad;
  ctx.beginPath();
  ctx.roundRect(x, y + depth, w, h, r);
  ctx.fill();

  // Main glossy glass face
  const faceGrad = ctx.createLinearGradient(x, y, x + w * 0.25, y + h);
  faceGrad.addColorStop(0, opts.fillTop ?? 'rgba(24, 29, 39, 0.96)');
  faceGrad.addColorStop(0.55, opts.fillBottom ?? 'rgba(10, 13, 19, 0.97)');
  faceGrad.addColorStop(1, 'rgba(6, 8, 12, 0.98)');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Subtle top specular glass reflection strip
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();

  const topReflect = ctx.createLinearGradient(x, y, x, y + h * 0.34);
  topReflect.addColorStop(0, 'rgba(255, 244, 210, 0.10)');
  topReflect.addColorStop(1, 'rgba(255, 244, 210, 0)');
  ctx.fillStyle = topReflect;
  ctx.fillRect(x, y, w, h * 0.34);

  // Animated diagonal metallic light sweep across card face
  if (typeof opts.sheenPhase === 'number') {
    const sweep = ((opts.sheenPhase % 1) + 1) % 1;
    const sxPos = x - w * 0.5 + sweep * (w * 2.0);
    const sheenGrad = ctx.createLinearGradient(sxPos, y, sxPos + w * 0.36, y + h);
    sheenGrad.addColorStop(0, 'rgba(245, 215, 127, 0)');
    sheenGrad.addColorStop(0.5, 'rgba(245, 215, 127, 0.12)');
    sheenGrad.addColorStop(1, 'rgba(245, 215, 127, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  // Crisp gold rim border + top bright bevel highlight
  ctx.strokeStyle = opts.borderColor ?? 'rgba(212, 175, 55, 0.56)';
  ctx.lineWidth = Math.max(1.4, sx(2.2));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 232, 166, 0.48)';
  ctx.lineWidth = Math.max(1, sx(1.6));
  ctx.beginPath();
  ctx.moveTo(x + r, y + sx(1));
  ctx.lineTo(x + w - r, y + sx(1));
  ctx.stroke();

  if (opts.accentColor) {
    ctx.fillStyle = opts.accentColor;
    ctx.beginPath();
    ctx.roundRect(x + sx(1), y + r * 0.75, sx(5), Math.max(sx(18), h - r * 1.5), sx(3));
    ctx.fill();
  }
  ctx.restore();
}

function draw3DCtaButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  scale: number,
  elapsed = 0
) {
  const sx = (v: number) => Math.round(v * scale);
  const r = sx(18);
  const depth = sx(8);
  const text = label.trim().toUpperCase();

  ctx.save();
  // Ambient gold glow under button
  ctx.shadowColor = 'rgba(212, 175, 55, 0.55)';
  ctx.shadowBlur = sx(28);
  ctx.fillStyle = '#5E450D';
  ctx.beginPath();
  ctx.roundRect(x, y + depth, w, h, r);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Brushed gold metallic face
  const face = ctx.createLinearGradient(x, y, x + w, y + h);
  face.addColorStop(0, '#FFE79A');
  face.addColorStop(0.28, '#E6C255');
  face.addColorStop(0.62, '#C89B2B');
  face.addColorStop(1, '#F2D273');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Animated diagonal specular shimmer sweep
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  const phase = (elapsed * 0.55) % 1.4;
  if (phase <= 1) {
    const lx = x - w * 0.35 + phase * (w * 1.7);
    const shimmer = ctx.createLinearGradient(lx, y, lx + w * 0.24, y + h);
    shimmer.addColorStop(0, 'rgba(255,255,255,0)');
    shimmer.addColorStop(0.5, 'rgba(255,255,255,0.48)');
    shimmer.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shimmer;
    ctx.fillRect(x, y, w, h);
  }
  // Top bright inner highlight
  ctx.fillStyle = 'rgba(255, 252, 232, 0.34)';
  ctx.fillRect(x, y, w, h * 0.22);
  ctx.restore();

  // Sharp rim stroke
  ctx.strokeStyle = 'rgba(255, 244, 198, 0.85)';
  ctx.lineWidth = Math.max(1.2, sx(2));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  // Smart auto-fit font so button text NEVER gets sliced mid-word!
  const maxTextW = w - sx(48);
  let fontPx = sx(30);
  const minFontPx = sx(18);
  while (fontPx > minFontPx) {
    ctx.font = `900 ${fontPx}px sans-serif`;
    if (ctx.measureText(text).width <= maxTextW) break;
    fontPx -= sx(1.5);
  }
  ctx.font = `900 ${fontPx}px sans-serif`;
  ctx.fillStyle = '#07080B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + sx(1), maxTextW);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.restore();
}

function draw3DRotatingOrbitRings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  scale: number,
  elapsed: number,
  alpha = 0.72
) {
  const sx = (v: number) => v * scale;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Volumetric radial core halo
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, radius * 1.4);
  halo.addColorStop(0, 'rgba(245, 215, 127, 0.28)');
  halo.addColorStop(0.45, 'rgba(212, 175, 55, 0.09)');
  halo.addColorStop(1, 'rgba(5, 6, 9, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Ring 1 — tilted 3D ellipse with glowing orbital node
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(elapsed * 0.45) * 0.14 - 0.18);
  ctx.strokeStyle = 'rgba(245, 215, 127, 0.50)';
  ctx.lineWidth = Math.max(1.5, sx(2.6));
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();

  const a1 = elapsed * 1.35;
  const nx1 = Math.cos(a1) * radius;
  const ny1 = Math.sin(a1) * radius * 0.34;
  ctx.fillStyle = '#FFE9A3';
  ctx.shadowColor = '#F5D77F';
  ctx.shadowBlur = sx(18);
  ctx.beginPath();
  ctx.arc(nx1, ny1, sx(7.5), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Ring 2 — counter-tilted brass dashed ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.cos(elapsed * 0.4) * 0.16 + 0.22);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.34)';
  ctx.lineWidth = Math.max(1.2, sx(2));
  ctx.setLineDash([sx(16), sx(12)]);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.18, radius * 0.46, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const a2 = -elapsed * 0.95 + Math.PI * 0.7;
  const nx2 = Math.cos(a2) * radius * 1.18;
  const ny2 = Math.sin(a2) * radius * 0.46;
  ctx.fillStyle = '#16C784';
  ctx.shadowColor = '#16C784';
  ctx.shadowBlur = sx(16);
  ctx.beginPath();
  ctx.arc(nx2, ny2, sx(6), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawBackgroundBase(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  draft: PromoDraft,
  bgImage?: HTMLImageElement | null,
  elapsed = 0
) {
  const scale = width / 1080;
  const sx = (v: number) => v * scale;

  ctx.fillStyle = '#040508';
  ctx.fillRect(0, 0, width, height);

  // Subtle camera-breathing radial keylight
  const swayX = width * (0.5 + Math.sin(elapsed * 0.5) * 0.08);
  const topAura = ctx.createRadialGradient(swayX, height * 0.16, sx(20), swayX, height * 0.22, width * 0.98);
  if (draft.themeId === 'signal_card') {
    topAura.addColorStop(0, 'rgba(22, 199, 132, 0.20)');
    topAura.addColorStop(0.45, 'rgba(212, 175, 55, 0.10)');
  } else if (draft.themeId === 'market_terminal') {
    topAura.addColorStop(0, 'rgba(212, 175, 55, 0.20)');
    topAura.addColorStop(0.48, 'rgba(22, 199, 132, 0.10)');
  } else {
    topAura.addColorStop(0, 'rgba(245, 215, 127, 0.26)');
    topAura.addColorStop(0.45, 'rgba(182, 138, 30, 0.09)');
  }
  topAura.addColorStop(1, 'rgba(4, 5, 8, 0)');
  ctx.fillStyle = topAura;
  ctx.fillRect(0, 0, width, height);

  // Volumetric diagonal spotlight beams (cinema stage lighting)
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const dir = i === 0 ? -1 : 1;
    const beamX = width * (0.5 + dir * 0.26) + Math.sin(elapsed * 0.6 + i * 2) * sx(42);
    const beamGrad = ctx.createLinearGradient(beamX, 0, width * 0.5, height * 0.72);
    beamGrad.addColorStop(0, 'rgba(245, 215, 127, 0.09)');
    beamGrad.addColorStop(0.65, 'rgba(212, 175, 55, 0.02)');
    beamGrad.addColorStop(1, 'rgba(4, 5, 8, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(beamX - sx(90), 0);
    ctx.lineTo(beamX + sx(90), 0);
    ctx.lineTo(width * 0.5 + dir * sx(240), height * 0.76);
    ctx.lineTo(width * 0.5 - dir * sx(240), height * 0.76);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Animated 3D Perspective Studio Floor Grid converging to a glowing golden horizon!
  const horizonY = height * 0.74;
  ctx.save();
  // Horizon flare
  const hFlare = ctx.createRadialGradient(width * 0.5, horizonY, sx(10), width * 0.5, horizonY, width * 0.7);
  hFlare.addColorStop(0, 'rgba(245, 215, 127, 0.20)');
  hFlare.addColorStop(0.5, 'rgba(212, 175, 55, 0.05)');
  hFlare.addColorStop(1, 'rgba(4, 5, 8, 0)');
  ctx.fillStyle = hFlare;
  ctx.fillRect(0, horizonY - sx(160), width, sx(320));

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.16)';
  ctx.lineWidth = Math.max(1, sx(1.6));
  const vLines = 12;
  for (let i = -vLines / 2; i <= vLines / 2; i++) {
    const bx = width * 0.5 + i * width * 0.18;
    const tx = width * 0.5 + i * width * 0.018;
    ctx.beginPath();
    ctx.moveTo(tx, horizonY);
    ctx.lineTo(bx, height);
    ctx.stroke();
  }
  const drift = (elapsed * 0.42) % 1;
  for (let r = 0; r < 9; r++) {
    const t = Math.pow((r + drift) / 9, 2.0);
    const gy = horizonY + t * (height - horizonY);
    ctx.strokeStyle = `rgba(212, 175, 55, ${0.05 + t * 0.19})`;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Floating 3D depth-layered gold bokeh particles & embers
  ctx.save();
  for (let p = 0; p < 22; p++) {
    const seed = p * 1.6180339;
    const speed = 0.035 + (p % 5) * 0.012;
    const pyNorm = (1 - (((seed * 3.7 + elapsed * speed) % 1) + 1) % 1);
    const px =
      ((seed * 271.3) % width) + Math.sin(elapsed * 0.9 + seed * 5) * sx(22);
    const py = pyNorm * height;
    const r = sx(2.2 + (p % 4) * 1.6);
    const a = (0.18 + (p % 3) * 0.14) * Math.sin(pyNorm * Math.PI);
    if (a <= 0.02) continue;
    ctx.fillStyle = p % 5 === 0 ? `rgba(101, 240, 186, ${a * 0.85})` : `rgba(245, 215, 127, ${a})`;
    ctx.shadowColor = p % 5 === 0 ? 'rgba(22, 199, 132, 0.5)' : 'rgba(245, 215, 127, 0.6)';
    ctx.shadowBlur = r * 2.5;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (draft.themeId === 'split_impact') {
    const topH = Math.round(height * 0.095);
    const band = ctx.createLinearGradient(0, 0, width, topH);
    band.addColorStop(0, '#FFE48E');
    band.addColorStop(0.55, '#D4AF37');
    band.addColorStop(1, '#9A7214');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, width, topH);
  }

  // Optional custom background image under strong scrim
  if (bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
    const imgScale = Math.max(width / bgImage.naturalWidth, height / bgImage.naturalHeight);
    const dw = bgImage.naturalWidth * imgScale;
    const dh = bgImage.naturalHeight * imgScale;
    ctx.drawImage(bgImage, (width - dw) / 2, (height - dh) / 2, dw, dh);
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, 'rgba(4, 5, 8, 0.82)');
    scrim.addColorStop(0.5, 'rgba(4, 5, 8, 0.72)');
    scrim.addColorStop(1, 'rgba(4, 5, 8, 0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }

  // Luxury brushed-gold outer frame + crisp 3D HUD corner brackets
  const inset = Math.round(width * 0.026);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.24)';
  ctx.lineWidth = Math.max(1.2, sx(1.8));
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

  const arm = Math.round(sx(42));
  ctx.strokeStyle = '#F5D77F';
  ctx.lineWidth = Math.max(2.4, sx(3.4));
  const corners: Array<[number, number, number, number]> = [
    [inset, inset, 1, 1],
    [width - inset, inset, -1, 1],
    [inset, height - inset, 1, -1],
    [width - inset, height - inset, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * arm);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * arm, cy);
    ctx.stroke();
  }
}

function drawBrandedFooterSignature(
  ctx: CanvasRenderingContext2D,
  width: number,
  y: number,
  scale: number
) {
  const sx = (v: number) => Math.round(v * scale);
  const label = 'APM-TRADING-LAB.AI.STUDIO  ·  @APMTRADINGLAB  ·  IG · TT · YT · TG';
  ctx.save();
  ctx.font = `800 ${sx(15)}px monospace`;
  const pillW = Math.min(width - sx(96), ctx.measureText(label).width + sx(34));
  const pillH = sx(32);
  const pillX = width / 2 - pillW / 2;
  const pillY = y - pillH / 2;

  // Solid obsidian frosted backing so background 3D floor grid never intersects the brand signature
  ctx.fillStyle = 'rgba(4, 5, 8, 0.90)';
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.30)';
  ctx.lineWidth = Math.max(1, sx(1.4));
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, sx(10));
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(245, 215, 127, 0.92)';
  ctx.fillText(label, width / 2, y + sx(0.5));
  ctx.restore();
}

function sanitizeFullSiteHook(raw: string, lang: PromoLanguage): string {
  const cleaned = raw
    .replace(/\b[A-Z]{3,8}\s+\d+(?:[.,]\d+)?\s*\([+-]?\d+(?:[.,]\d+)?%\)\s*[•·\-|]?\s*/g, '')
    .trim();
  if (!cleaned || cleaned.length < 8) {
    return lang === 'en'
      ? '10 Trading Tools. One Desk.'
      : lang === 'es'
        ? '10 Herramientas. Un Solo Desk.'
        : '10 Strumenti. Un Solo Desk.';
  }
  return cleaned;
}

function sanitizeFullSiteSceneTitle(
  raw: string | undefined,
  range: '01-06' | '07-10',
  lang: PromoLanguage
): string {
  const badPattern = /\b(1\s*[-–]\s*5|6\s*[-–]\s*10)\b|[•·]\s*[A-Z]+\s*[•·]/;
  if (!raw || raw.trim().length < 5 || badPattern.test(raw)) {
    if (range === '01-06') {
      return lang === 'en'
        ? 'Charts, Risk Calc & Academy'
        : lang === 'es'
          ? 'Gráficos, Riesgo y Academia'
          : 'Analisi, Calcoli & Academy';
    }
    return lang === 'en'
      ? 'Bot Demo, Telegram & Credits'
      : lang === 'es'
        ? 'Bot Demo, Telegram y Créditos'
        : 'Bot Demo, Telegram & Crediti';
  }
  return raw;
}

function drawFullSiteFeatureGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  features: FullSiteFeaturePillar[],
  cols: number,
  scale: number,
  lang: PromoLanguage,
  options: { compact?: boolean; animProgress?: number; elapsed?: number } = {}
) {
  if (features.length === 0 || h <= 0 || w <= 0) return;
  const sx = (v: number) => Math.round(v * scale);
  const rows = Math.ceil(features.length / cols);
  const gapX = sx(options.compact ? 16 : 20);
  const gapY = sx(options.compact ? 14 : 20);
  const cardW = (w - gapX * (cols - 1)) / cols;
  const cardH = (h - gapY * (rows - 1)) / rows;
  const ultraCompact = cardH < sx(96);
  const animP = options.animProgress ?? 1;
  const elapsed = options.elapsed ?? 0;

  ctx.save();
  features.forEach((feat, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const stagger = Math.max(0, Math.min(1, (animP - i * 0.085) / 0.48));
    const ease = easeOutCubic(stagger);
    const liftY = (1 - ease) * sx(32);
    const cardScale = 0.94 + ease * 0.06;

    const baseCx = x + col * (cardW + gapX);
    const baseCy = y + row * (cardH + gapY);

    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.15 + ease * 0.85);
    ctx.translate(baseCx + cardW / 2, baseCy + cardH / 2 + liftY);
    ctx.scale(cardScale, cardScale);

    const cx = -cardW / 2;
    const cy = -cardH / 2;

    draw3DGlassPanel(ctx, cx, cy, cardW, cardH, scale, {
      radius: ultraCompact ? 10 : 16,
      depth: ultraCompact ? 3 : 8,
      accentColor: '#D4AF37',
      borderColor: 'rgba(245, 215, 127, 0.50)',
      sheenPhase: elapsed * 0.28 + i * 0.16,
      shadowAlpha: 0.55,
    });

    const padL = sx(ultraCompact ? 18 : 24);
    const padR = sx(16);
    const innerW = cardW - padL - padR;

    if (ultraCompact) {
      ctx.fillStyle = '#F5D77F';
      ctx.font = `800 ${sx(16)}px monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(feat.num, cx + padL, cy + cardH * 0.36);

      ctx.fillStyle = 'rgba(245, 215, 127, 0.76)';
      ctx.font = `700 ${sx(12)}px monospace`;
      ctx.textAlign = 'right';
      ctx.fillText(feat.tag[lang], cx + cardW - padR, cy + cardH * 0.36);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#F8F6F0';
      ctx.font = `800 ${sx(19)}px sans-serif`;
      const titleLine = wrapText(ctx, feat.title[lang], innerW)[0] ?? feat.title[lang];
      ctx.fillText(titleLine, cx + padL, cy + cardH * 0.76);
    } else {
      const topY = cy + sx(options.compact ? 25 : 31);
      ctx.fillStyle = '#F5D77F';
      ctx.font = `800 ${sx(options.compact ? 19 : 22)}px monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(feat.num, cx + padL, topY);

      ctx.fillStyle = 'rgba(245, 215, 127, 0.78)';
      ctx.font = `700 ${sx(options.compact ? 14 : 15)}px monospace`;
      ctx.textAlign = 'right';
      ctx.fillText(feat.tag[lang], cx + cardW - padR, topY - sx(1));
      ctx.textAlign = 'left';

      const titleSize = sx(options.compact ? 22 : cardH >= sx(195) ? 27 : 24);
      ctx.fillStyle = '#F8F6F0';
      ctx.font = `800 ${titleSize}px sans-serif`;
      const titleLines = wrapText(ctx, feat.title[lang], innerW).slice(0, cardH >= sx(185) ? 2 : 1);
      let ty = topY + sx(options.compact ? 28 : 35);
      for (const ln of titleLines) {
        ctx.fillText(ln, cx + padL, ty);
        ty += Math.round(titleSize * 1.16);
      }

      const descRoom = cy + cardH - sx(12) - ty;
      if (descRoom >= sx(24)) {
        const descSize = sx(options.compact ? 16 : cardH >= sx(195) ? 20 : 17);
        ctx.fillStyle = '#D4D2CA';
        ctx.font = `500 ${descSize}px sans-serif`;
        const maxDescLines = Math.max(1, Math.min(3, Math.floor(descRoom / Math.round(descSize * 1.28))));
        const dLines = wrapText(ctx, feat.shortDesc[lang], innerW).slice(0, maxDescLines);
        dLines.forEach((dl, di) => {
          ctx.fillText(dl, cx + padL, ty + sx(3) + di * Math.round(descSize * 1.28));
        });
      }
    }
    ctx.restore();
  });
  ctx.restore();
}

function drawReelViralScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  draft: PromoDraft,
  options: PromoRenderOptions,
  context: {
    beatIdx: number;
    beatCount: number;
    beatProgress: number;
    elapsed: number;
    totalDur: number;
    scale: number;
    logoImg: HTMLImageElement | null;
    crownImg: HTMLImageElement | null;
  }
) {
  const { beatIdx, beatCount, beatProgress, elapsed, totalDur, scale, logoImg, crownImg } = context;
  const sx = (v: number) => Math.round(v * scale);
  const m = buildPromoSafeMargins(width, height, draft.format);
  const contentW = width - m.padX * 2;
  const asset = options.assetContext;
  const activeBeat = draft.reelBeats[beatIdx] ?? draft.reelBeats[0];
  const enterAnim = easeOutCubic(beatProgress * 3.4);
  const sceneKey = Math.min(3, Math.max(0, beatIdx));

  // Scene-specific full-bleed background candlestick drama for Scene 1 (Hook!)
  if (sceneKey === 0 && asset) {
    ctx.save();
    drawProCandleChart(
      ctx,
      -sx(24),
      height * 0.16,
      width + sx(48),
      height * 0.68,
      asset,
      {
        liveBars: options.liveBars,
        revealRatio: 0.48 + beatProgress * 0.35,
        pulsePhase: elapsed * 1.4,
        showLevels: false,
        showVolume: true,
        showAxis: false,
        alpha: 0.46,
        scale: scale * 1.12,
      }
    );
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.46,
      sx(80),
      width * 0.5,
      height * 0.46,
      height * 0.62
    );
    vig.addColorStop(0, 'rgba(5, 6, 9, 0.88)');
    vig.addColorStop(0.55, 'rgba(5, 6, 9, 0.64)');
    vig.addColorStop(1, 'rgba(5, 6, 9, 0.94)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Segmented top scene progress bars (native Reels / Shorts look)
  const segGap = sx(10);
  const segW = (contentW - segGap * (beatCount - 1)) / beatCount;
  const segY = m.top - sx(20);
  for (let i = 0; i < beatCount; i++) {
    const bx = m.padX + i * (segW + segGap);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.roundRect(bx, segY, segW, sx(6), sx(3));
    ctx.fill();
    const fill = i < beatIdx ? 1 : i === beatIdx ? beatProgress : 0;
    if (fill > 0) {
      ctx.fillStyle = '#F5D77F';
      ctx.beginPath();
      ctx.roundRect(bx, segY, segW * fill, sx(6), sx(3));
      ctx.fill();
    }
  }

  // Compact official header lockup (on Scene 4 we present the huge centered APM logo instead)
  const headerY = m.top + sx(36);
  if (sceneKey !== 3) {
    drawHeaderBrandLockup(ctx, crownImg, logoImg, m.padX, headerY, scale * 0.96);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#D4AF37';
    ctx.font = `700 ${sx(22)}px monospace`;
    ctx.fillText(`0${sceneKey + 1} / 0${beatCount}`, width - m.padX, headerY + sx(8));
    ctx.textAlign = 'left';

    const ruleY = headerY + sx(46);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.30)';
    ctx.lineWidth = Math.max(1.5, sx(2));
    ctx.beginPath();
    ctx.moveTo(m.padX, ruleY);
    ctx.lineTo(width - m.padX, ruleY);
    ctx.stroke();
  }

  const footerBottomY = height - m.bottom;

  // SCENE 1: 3D BRANDED HERO INTRO (0–25%) — Official 3D Logo, rotating gold rings, floating ecosystem chips & live candles!
  if (sceneKey === 0) {
    const isFull = draft.promoGoal === 'full_site';
    const hookTag = isFull
      ? 'APM TRADING LAB · 10 IN 1'
      : (draft.hookTag || `${draft.assetSymbol} · FERMATI 3 SECONDI`).toUpperCase();
    const statBadge = isFull
      ? 'LIVE CHARTS · ACADEMY · BOT DEMO'
      : draft.statBadge ||
        (asset ? `R:R ${asset.rrStr} · STOP LOSS DEFINITO` : 'DATI REALI TRADINGVIEW LIVE');

    ctx.save();
    ctx.globalAlpha = 0.25 + enterAnim * 0.75;
    ctx.translate(0, (1 - enterAnim) * sx(38));

    // Dramatic 3D orbiting brass rings + Official APM Trading Lab Hero Logo!
    const heroLogoCy = height * (isFull ? 0.31 : 0.285);
    const heroLogoSize = Math.round(sx(isFull ? 320 : 230) * (0.94 + enterAnim * 0.06));
    draw3DRotatingOrbitRings(ctx, width / 2, heroLogoCy, sx(isFull ? 250 : 195), scale, elapsed, isFull ? 0.88 : 0.62);
    drawOfficialApmLogo(ctx, logoImg, width / 2, heroLogoCy, heroLogoSize, 0.44);

    // Floating 3D depth-parallax glass chips flanking the hero logo on Full Site
    if (isFull) {
      const chips: Array<{ x: number; y: number; text: string; col: string; phase: number }> = [
        { x: m.padX, y: heroLogoCy - sx(108), text: 'CHARTS LIVE', col: '#65F0BA', phase: 0 },
        { x: width - m.padX - sx(210), y: heroLogoCy - sx(76), text: 'ACADEMY', col: '#F5D77F', phase: 1.8 },
        { x: m.padX + sx(8), y: heroLogoCy + sx(64), text: 'BOT DEMO', col: '#F5D77F', phase: 3.1 },
        { x: width - m.padX - sx(214), y: heroLogoCy + sx(76), text: 'CROWN CREDITS', col: '#65F0BA', phase: 4.5 },
      ];
      for (const ch of chips) {
        const bob = Math.sin(elapsed * 2.1 + ch.phase) * sx(10);
        const cw = sx(210);
        const chH = sx(48);
        draw3DGlassPanel(ctx, ch.x, ch.y + bob, cw, chH, scale, {
          radius: 12,
          depth: 6,
          borderColor: 'rgba(245, 215, 127, 0.56)',
          sheenPhase: elapsed * 0.35 + ch.phase * 0.2,
          shadowAlpha: 0.50,
        });
        ctx.fillStyle = ch.col;
        ctx.font = `800 ${sx(18)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(ch.text, ch.x + cw / 2, ch.y + bob + sx(30));
      }
      ctx.textAlign = 'left';
    }

    ctx.textAlign = 'center';

    // Crisp 3D Kicker Tag
    ctx.font = `800 ${sx(22)}px monospace`;
    const tagW = Math.min(contentW, ctx.measureText(hookTag).width + sx(48));
    const tagY = heroLogoCy + heroLogoSize * 0.56 + sx(32);
    draw3DGlassPanel(ctx, width / 2 - tagW / 2, tagY, tagW, sx(48), scale, {
      radius: 12,
      depth: 5,
      borderColor: 'rgba(245, 215, 127, 0.78)',
      fillTop: 'rgba(40, 32, 12, 0.92)',
      fillBottom: 'rgba(18, 14, 6, 0.95)',
    });
    ctx.fillStyle = '#FFE89E';
    ctx.fillText(hookTag, width / 2, tagY + sx(31));

    // Giant scroll-stopping branded headline
    const rawHeadline = activeBeat?.visualText || draft.hook;
    const headline = isFull ? sanitizeFullSiteHook(rawHeadline, draft.language) : rawHeadline;
    const headFont = sx(isFull ? 64 : 68);
    ctx.font = `900 ${headFont}px sans-serif`;
    const lines = wrapText(ctx, headline, contentW - sx(10)).slice(0, 3);
    let cy = tagY + sx(122);
    const step = Math.round(headFont * 1.15);
    for (let i = 0; i < lines.length; i++) {
      ctx.save();
      if (i === lines.length - 1 || lines[i].includes(draft.assetSymbol)) {
        ctx.fillStyle = '#F7DA82';
        ctx.shadowColor = 'rgba(245, 215, 127, 0.42)';
        ctx.shadowBlur = sx(22);
      } else {
        ctx.fillStyle = '#F8F6F0';
      }
      ctx.fillText(lines[i], width / 2, cy);
      ctx.restore();
      cy += step;
    }

    // 3D beveled metric badge strip
    const badgeY = Math.max(cy + sx(20), height * 0.695);
    const badgeW = Math.min(contentW, sx(720));
    draw3DGlassPanel(ctx, width / 2 - badgeW / 2, badgeY, badgeW, sx(62), scale, {
      radius: 14,
      depth: 6,
      borderColor: 'rgba(22, 199, 132, 0.68)',
      sideColor: 'rgba(10, 92, 60, 0.78)',
      sheenPhase: elapsed * 0.42,
    });
    ctx.fillStyle = '#86EFAC';
    ctx.font = `800 ${sx(23)}px monospace`;
    ctx.fillText(statBadge.toUpperCase(), width / 2, badgeY + sx(39), badgeW - sx(32));

    // Accurate dynamic retention cue
    const cuePulse = 0.65 + 0.35 * Math.sin(elapsed * 7);
    ctx.globalAlpha = cuePulse * enterAnim;
    ctx.fillStyle = '#F5D77F';
    ctx.font = `700 ${sx(22)}px sans-serif`;
    const cueText = isFull
      ? draft.language === 'en'
        ? 'EXPLORE ALL 10 TOOLS ↓'
        : draft.language === 'es'
          ? 'DESCUBRE LAS 10 SECCIONES ↓'
          : 'SCOPRI TUTTI I 10 STRUMENTI ↓'
      : draft.language === 'en'
        ? 'WATCH THE LIVE SETUP ↓'
        : draft.language === 'es'
          ? 'MIRA EL SETUP EN VIVO ↓'
          : 'GUARDA IL CONFRONTO ↓';
    ctx.fillText(cueText, width / 2, footerBottomY - sx(92));
    ctx.restore();
  }

  // SCENE 2: 3D ECOSYSTEM GRID 01–06 + BOLD LIVE CANDLES (25–50%)
  else if (sceneKey === 1 && draft.promoGoal === 'full_site') {
    const startY = headerY + sx(84);
    const lang = draft.language;

    ctx.save();
    ctx.globalAlpha = 0.25 + enterAnim * 0.75;
    ctx.translate(0, (1 - enterAnim) * sx(24));

    ctx.fillStyle = '#F5D77F';
    ctx.font = `800 ${sx(20)}px monospace`;
    ctx.fillText(
      lang === 'en'
        ? '● APM ECOSYSTEM · SECTIONS 01–06'
        : lang === 'es'
          ? '● ECOSISTEMA APM · SECCIONES 01–06'
          : '● ECOSISTEMA APM · SEZIONI 01–06',
      m.padX,
      startY
    );

    ctx.fillStyle = '#F8F6F0';
    ctx.font = `900 ${sx(50)}px sans-serif`;
    const s2Title = sanitizeFullSiteSceneTitle(activeBeat?.visualText, '01-06', lang);
    const s2Lines = wrapText(ctx, s2Title, contentW).slice(0, 2);
    let yCur = startY + sx(56);
    for (const ln of s2Lines) {
      ctx.fillText(ln, m.padX, yCur);
      yCur += sx(56);
    }

    const gridTop = yCur + sx(18);
    const stripH = asset ? sx(276) : 0;
    const gridH = Math.max(sx(390), footerBottomY - sx(64) - (stripH > 0 ? stripH + sx(24) : 0) - gridTop);

    drawFullSiteFeatureGrid(
      ctx,
      m.padX,
      gridTop,
      contentW,
      gridH,
      APM_FULL_SITE_FEATURES.slice(0, 6),
      2,
      scale,
      lang,
      { animProgress: Math.min(1, beatProgress * 1.9), elapsed }
    );

    if (asset && stripH >= sx(150)) {
      const stripTop = gridTop + gridH + sx(24);
      draw3DGlassPanel(ctx, m.padX, stripTop, contentW, stripH, scale, {
        radius: 20,
        depth: 10,
        borderColor: 'rgba(245, 215, 127, 0.54)',
        sheenPhase: elapsed * 0.25,
      });

      ctx.fillStyle = '#F5D77F';
      ctx.font = `800 ${sx(19)}px monospace`;
      ctx.fillText(
        `TRADINGVIEW LIVE · ${asset.symbol}`,
        m.padX + sx(24),
        stripTop + sx(34)
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = asset.isBullish ? '#65F0BA' : '#FF858C';
      ctx.fillText(
        `${asset.price}  ${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%`,
        width - m.padX - sx(24),
        stripTop + sx(34)
      );
      ctx.textAlign = 'left';

      drawProCandleChart(
        ctx,
        m.padX + sx(20),
        stripTop + sx(52),
        contentW - sx(40),
        stripH - sx(68),
        asset,
        {
          liveBars: options.liveBars,
          revealRatio: Math.min(1, 0.62 + beatProgress * 0.38),
          pulsePhase: elapsed,
          showLevels: false,
          showMarkers: false,
          showVolume: true,
          showAxis: true,
          scale,
          language: lang,
        }
      );
    }
    ctx.restore();
  } else if (sceneKey === 1) {
    const startY = headerY + sx(92);
    const mistake =
      draft.mistakeLine ||
      (draft.language === 'en'
        ? 'Chasing green candles with no Stop Loss'
        : 'Entrare sull’impulso senza Stop Loss né livello chiaro');
    const pro =
      draft.proLine ||
      (asset
        ? `Entry ${asset.entry} · SL ${asset.stopLoss} · R:R ${asset.rrStr}`
        : 'Livelli precisi, Stop Loss fisso e max 1% rischio');

    ctx.save();
    ctx.globalAlpha = 0.25 + enterAnim * 0.75;
    ctx.translate(0, (1 - enterAnim) * sx(32));

    ctx.fillStyle = '#F5D77F';
    ctx.font = `700 ${sx(22)}px monospace`;
    ctx.fillText(
      draft.language === 'en'
        ? 'WHY MOST TRADERS LOSE'
        : draft.language === 'es'
          ? 'ERROR VS MÉTODO'
          : 'CONFRONTO DIRETTO',
      m.padX,
      startY
    );

    ctx.fillStyle = '#F8F6F0';
    ctx.font = `900 ${sx(56)}px sans-serif`;
    const s2Lines = wrapText(ctx, activeBeat?.visualText || draft.hook, contentW).slice(0, 2);
    let yCur = startY + sx(66);
    for (const ln of s2Lines) {
      ctx.fillText(ln, m.padX, yCur);
      yCur += sx(66);
    }

    // 3D Red comparison card: ERRORE COMUNE
    const cardGap = sx(22);
    const cardTop = yCur + sx(28);
    const cardH = sx(206);
    draw3DGlassPanel(ctx, m.padX, cardTop, contentW, cardH, scale, {
      radius: 22,
      depth: 10,
      accentColor: '#EA3943',
      borderColor: 'rgba(234, 57, 67, 0.72)',
      fillTop: 'rgba(38, 12, 17, 0.96)',
      fillBottom: 'rgba(18, 6, 9, 0.98)',
      sideColor: 'rgba(72, 18, 25, 0.92)',
      sheenPhase: elapsed * 0.24,
      shadowAlpha: 0.62,
    });

    ctx.fillStyle = '#EA3943';
    ctx.beginPath();
    ctx.arc(m.padX + sx(52), cardTop + sx(52), sx(22), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = `900 ${sx(26)}px sans-serif`;
    ctx.fillText('✕', m.padX + sx(52), cardTop + sx(61));
    ctx.textAlign = 'left';

    ctx.fillStyle = '#FF9096';
    ctx.font = `800 ${sx(24)}px monospace`;
    ctx.fillText(
      draft.language === 'en' ? 'COMMON MISTAKE' : draft.language === 'es' ? 'ERROR COMÚN' : 'ERRORE COMUNE',
      m.padX + sx(92),
      cardTop + sx(60)
    );
    ctx.fillStyle = '#F8F6F0';
    ctx.font = `700 ${sx(32)}px sans-serif`;
    const mLines = wrapText(ctx, mistake, contentW - sx(72)).slice(0, 3);
    mLines.forEach((ln, i) => ctx.fillText(ln, m.padX + sx(36), cardTop + sx(112) + i * sx(40)));

    // 3D Emerald & Gold comparison card: METODO APM
    const proTop = cardTop + cardH + cardGap;
    draw3DGlassPanel(ctx, m.padX, proTop, contentW, cardH, scale, {
      radius: 22,
      depth: 10,
      accentColor: '#16C784',
      borderColor: 'rgba(22, 199, 132, 0.85)',
      fillTop: 'rgba(9, 32, 24, 0.96)',
      fillBottom: 'rgba(5, 16, 12, 0.98)',
      sideColor: 'rgba(10, 68, 46, 0.92)',
      sheenPhase: elapsed * 0.24 + 0.4,
      shadowAlpha: 0.62,
    });

    ctx.fillStyle = '#16C784';
    ctx.beginPath();
    ctx.arc(m.padX + sx(52), proTop + sx(52), sx(22), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#050608';
    ctx.textAlign = 'center';
    ctx.font = `900 ${sx(26)}px sans-serif`;
    ctx.fillText('✓', m.padX + sx(52), proTop + sx(61));
    ctx.textAlign = 'left';

    ctx.fillStyle = '#65F0BA';
    ctx.font = `800 ${sx(24)}px monospace`;
    ctx.fillText(
      draft.language === 'en' ? 'APM METHOD' : draft.language === 'es' ? 'MÉTODO APM' : 'METODO APM',
      m.padX + sx(92),
      proTop + sx(60)
    );
    ctx.fillStyle = '#F8F6F0';
    ctx.font = `700 ${sx(32)}px sans-serif`;
    const pLines = wrapText(ctx, pro, contentW - sx(72)).slice(0, 3);
    pLines.forEach((ln, i) => ctx.fillText(ln, m.padX + sx(36), proTop + sx(112) + i * sx(40)));

    // 3D Bottom live candlestick strip keeping chart energy alive
    const stripTop = proTop + cardH + sx(30);
    const stripH = Math.max(sx(180), footerBottomY - sx(72) - stripTop);
    if (asset && stripH >= sx(150)) {
      draw3DGlassPanel(ctx, m.padX, stripTop, contentW, stripH, scale, {
        radius: 20,
        depth: 10,
        borderColor: 'rgba(245, 215, 127, 0.56)',
        sheenPhase: elapsed * 0.2,
      });

      drawProCandleChart(
        ctx,
        m.padX + sx(18),
        stripTop + sx(18),
        contentW - sx(36),
        stripH - sx(34),
        asset,
        {
          liveBars: options.liveBars,
          outcome: draft.tradeOutcome ?? 'tp_hit',
          revealRatio: Math.min(1, 0.56 + beatProgress * 0.72),
          pulsePhase: elapsed,
          showLevels: true,
          showMarkers: true,
          showVolume: true,
          showAxis: true,
          scale,
          language: draft.language,
        }
      );
    }
    ctx.restore();
  }

  // SCENE 3: 3D ECOSYSTEM 07–10 + HERO 3D LIVE TERMINAL (50–75%)
  else if (sceneKey === 2 && draft.promoGoal === 'full_site') {
    const startY = headerY + sx(84);
    const lang = draft.language;
    ctx.save();
    ctx.globalAlpha = 0.25 + enterAnim * 0.75;
    ctx.translate(0, (1 - enterAnim) * sx(24));

    ctx.fillStyle = '#65F0BA';
    ctx.font = `800 ${sx(20)}px monospace`;
    ctx.fillText(
      lang === 'en'
        ? '● COMMUNITY, CREDITS & LIVE · SECTIONS 07–10'
        : lang === 'es'
          ? '● COMUNIDAD, CRÉDITOS Y LIVE · SECCIONES 07–10'
          : '● COMMUNITY, CREDITI & LIVE · SEZIONI 07–10',
      m.padX,
      startY
    );

    ctx.fillStyle = '#F8F6F0';
    ctx.font = `900 ${sx(50)}px sans-serif`;
    const s3Title = sanitizeFullSiteSceneTitle(activeBeat?.visualText, '07-10', lang);
    const tLines = wrapText(ctx, s3Title, contentW).slice(0, 2);
    let yCur = startY + sx(56);
    for (const ln of tLines) {
      ctx.fillText(ln, m.padX, yCur);
      yCur += sx(56);
    }

    const gridTop = yCur + sx(18);
    const gridH = sx(342);
    drawFullSiteFeatureGrid(
      ctx,
      m.padX,
      gridTop,
      contentW,
      gridH,
      APM_FULL_SITE_FEATURES.slice(6, 10),
      2,
      scale,
      lang,
      { animProgress: Math.min(1, beatProgress * 2.0), elapsed }
    );

    const termTop = gridTop + gridH + sx(24);
    const termH = Math.max(sx(300), footerBottomY - sx(64) - termTop);
    draw3DGlassPanel(ctx, m.padX, termTop, contentW, termH, scale, {
      radius: 22,
      depth: 12,
      borderColor: 'rgba(245, 215, 127, 0.62)',
      sheenPhase: elapsed * 0.22,
    });

    if (asset) {
      ctx.fillStyle = '#F8F6F0';
      ctx.font = `800 ${sx(26)}px monospace`;
      ctx.fillText(
        `TRADINGVIEW LIVE · ${asset.symbol}  ${asset.price}`,
        m.padX + sx(24),
        termTop + sx(42)
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = asset.isBullish ? '#65F0BA' : '#FF858C';
      ctx.font = `800 ${sx(24)}px monospace`;
      ctx.fillText(
        `${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%`,
        width - m.padX - sx(24),
        termTop + sx(42)
      );
      ctx.textAlign = 'left';

      drawProCandleChart(
        ctx,
        m.padX + sx(20),
        termTop + sx(66),
        contentW - sx(40),
        termH - sx(88),
        asset,
        {
          liveBars: options.liveBars,
          revealRatio: Math.min(1, 0.58 + beatProgress * 0.42),
          pulsePhase: elapsed * 1.2,
          showLevels: false,
          showMarkers: false,
          showVolume: true,
          showAxis: true,
          scale: scale * 1.02,
          language: lang,
        }
      );
    }
    ctx.restore();
  } else if (sceneKey === 2) {
    const startY = headerY + sx(88);
    ctx.save();
    ctx.globalAlpha = 0.25 + enterAnim * 0.75;
    ctx.translate(0, (1 - enterAnim) * sx(24));

    const sceneOutcome: PromoTradeOutcome = draft.tradeOutcome ?? 'tp_hit';
    const kickerCol =
      sceneOutcome === 'sl_hit' ? '#FF9096' : '#65F0BA';
    const kickerLabel =
      sceneOutcome === 'sl_hit'
        ? draft.language === 'en'
          ? '● EDUCATIONAL DEMO · DISCIPLINED SL HIT'
          : draft.language === 'es'
            ? '● EJEMPLO EDUCATIVO · SL RESPETADO'
            : '● ESEMPIO DIDATTICO · STOP LOSS RISPETTATO'
        : sceneOutcome === 'setup_only'
          ? '● TRADINGVIEW LIVE · LIVELLI OPERATIVI'
          : draft.language === 'en'
            ? '● EDUCATIONAL DEMO · FULL EXECUTION TO TP'
            : draft.language === 'es'
              ? '● EJEMPLO EDUCATIVO · LLEGADA A TP'
              : '● ESEMPIO DIDATTICO · ESECUZIONE FINO A TP';

    ctx.fillStyle = kickerCol;
    ctx.font = `800 ${sx(21)}px monospace`;
    ctx.fillText(kickerLabel, m.padX, startY);

    ctx.fillStyle = '#F8F6F0';
    ctx.font = `900 ${sx(52)}px sans-serif`;
    const s3Title = activeBeat?.visualText || `${draft.assetSymbol} · Live Levels`;
    const tLines = wrapText(ctx, s3Title, contentW).slice(0, 2);
    let yCur = startY + sx(60);
    for (const ln of tLines) {
      ctx.fillText(ln, m.padX, yCur);
      yCur += sx(62);
    }

    // Giant 3D Hero Candlestick Terminal Stage
    const statsH = sx(138);
    const termTop = yCur + sx(20);
    const termH = Math.max(sx(360), footerBottomY - sx(74) - statsH - sx(20) - termTop);

    draw3DGlassPanel(ctx, m.padX, termTop, contentW, termH, scale, {
      radius: 22,
      depth: 12,
      borderColor:
        sceneOutcome === 'sl_hit'
          ? 'rgba(234, 57, 67, 0.62)'
          : 'rgba(245, 215, 127, 0.62)',
      sideColor:
        sceneOutcome === 'sl_hit'
          ? 'rgba(72, 18, 25, 0.88)'
          : 'rgba(66, 48, 12, 0.88)',
      sheenPhase: elapsed * 0.22,
    });

    if (asset) {
      ctx.fillStyle = '#F8F6F0';
      ctx.font = `800 ${sx(32)}px monospace`;
      ctx.fillText(`${asset.symbol}  ${asset.isBullish ? 'LONG' : 'SHORT'}  ${asset.price}`, m.padX + sx(26), termTop + sx(48));

      ctx.textAlign = 'right';
      ctx.fillStyle = asset.isBullish ? '#16C784' : '#EA3943';
      ctx.font = `800 ${sx(26)}px monospace`;
      ctx.fillText(
        `${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%`,
        width - m.padX - sx(26),
        termTop + sx(48)
      );
      ctx.textAlign = 'left';

      // Reach exact TP/SL by 60% of Scene 3 and hold the hit badge so viewers clearly see the outcome!
      const execProgress = Math.min(1, 0.52 + (beatProgress / 0.6) * 0.48);

      drawProCandleChart(
        ctx,
        m.padX + sx(20),
        termTop + sx(76),
        contentW - sx(40),
        termH - sx(100),
        asset,
        {
          liveBars: options.liveBars,
          outcome: sceneOutcome,
          revealRatio: execProgress,
          pulsePhase: elapsed * 1.2,
          showLevels: true,
          showMarkers: true,
          showVolume: true,
          showAxis: true,
          scale: scale * 1.04,
          language: draft.language,
        }
      );

      // Bold 3D 4-column Entry / SL / TP / R:R strip underneath the terminal
      const statsTop = termTop + termH + sx(20);
      draw3DGlassPanel(ctx, m.padX, statsTop, contentW, statsH, scale, {
        radius: 18,
        depth: 8,
        borderColor: 'rgba(245, 215, 127, 0.58)',
        sheenPhase: elapsed * 0.3 + 0.25,
      });

      const cols = [
        { k: 'ENTRY', v: String(asset.entry), c: '#F8F6F0' },
        { k: 'STOP LOSS', v: String(asset.stopLoss), c: '#FF858C' },
        { k: 'TAKE PROFIT', v: String(asset.takeProfit), c: '#65F0BA' },
        { k: 'R:R', v: asset.rrStr, c: '#F5D77F' },
      ];
      const cw = contentW / 4;
      cols.forEach((item, i) => {
        const cx = m.padX + i * cw + cw / 2;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#9C9A94';
        ctx.font = `700 ${sx(18)}px monospace`;
        ctx.fillText(item.k, cx, statsTop + sx(52));
        ctx.fillStyle = item.c;
        ctx.font = `900 ${sx(30)}px monospace`;
        ctx.fillText(item.v, cx, statsTop + sx(102));
      });
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  // SCENE 4: CINEMA 3D GOLD FINALE — ROTATING RINGS, OFFICIAL LOGO, SHIMMERING 3D CTA & BRAND SIGNATURE!
  else {
    const isFull = draft.promoGoal === 'full_site';
    ctx.save();
    ctx.globalAlpha = 0.25 + enterAnim * 0.75;
    const scalePop = 0.92 + enterAnim * 0.08 + Math.sin(elapsed * 2.2) * 0.015;

    // Rotating 3D brass orbit rings behind massive Official APM Trading Lab Logo
    const logoSize = Math.round(sx(450) * scalePop);
    const logoCy = height * 0.305;
    draw3DRotatingOrbitRings(ctx, width / 2, logoCy, sx(305), scale, elapsed, 0.92);
    drawOfficialApmLogo(ctx, logoImg, width / 2, logoCy, logoSize, 0.48);

    ctx.textAlign = 'center';
    const rawClosing =
      activeBeat?.visualText ||
      (draft.language === 'en'
        ? 'All Your Trading In One Desk'
        : draft.language === 'es'
          ? 'Todo Tu Trading en Un Solo Desk'
          : 'Tutto il Trading in Un Solo Desk');
    const closingHeadline =
      isFull && rawClosing.length > 44
        ? draft.language === 'en'
          ? '10 Tools. One Official Desk.'
          : draft.language === 'es'
            ? '10 Herramientas. Un Solo Desk.'
            : '10 Strumenti. Un Solo Desk.'
        : rawClosing;

    ctx.fillStyle = '#F8F6F0';
    ctx.font = `900 ${sx(52)}px sans-serif`;
    const cLines = wrapText(ctx, closingHeadline, contentW - sx(20)).slice(0, 2);
    let cy = logoCy + logoSize * 0.50 + sx(34);
    for (const ln of cLines) {
      ctx.fillText(ln, width / 2, cy);
      cy += sx(62);
    }

    // 3D Glass Branded Domain Badge
    const domW = Math.min(contentW, sx(640));
    const domH = sx(58);
    const domY = cy + sx(8);
    draw3DGlassPanel(ctx, width / 2 - domW / 2, domY, domW, domH, scale, {
      radius: 14,
      depth: 6,
      borderColor: 'rgba(245, 215, 127, 0.72)',
      sheenPhase: elapsed * 0.4,
    });
    ctx.fillStyle = '#FFE79A';
    ctx.font = `800 ${sx(24)}px monospace`;
    ctx.fillText('APM-TRADING-LAB.AI.STUDIO', width / 2, domY + sx(38), domW - sx(28));

    // Social handles strip
    ctx.fillStyle = '#D4D2CA';
    ctx.font = `700 ${sx(20)}px monospace`;
    ctx.fillText('IG · TIKTOK · YT · TELEGRAM @APMTRADINGLAB', width / 2, domY + domH + sx(46));

    // 3D Extruded Shimmering Gold CTA button with smart auto-fit font (ZERO truncation & NO legacy .com!)
    const ctaY = footerBottomY - sx(268);
    const rawCtaLabel =
      draft.ctaText && draft.ctaText.trim().length <= 40
        ? draft.ctaText
        : isFull
          ? draft.language === 'en'
            ? 'Explore apm-trading-lab.ai.studio'
            : draft.language === 'es'
              ? 'Explora apm-trading-lab.ai.studio'
              : 'Scopri apm-trading-lab.ai.studio'
          : draft.ctaText;
    const ctaLabel = replaceLegacyDomain(rawCtaLabel);
    draw3DCtaButton(ctx, m.padX, ctaY, contentW, sx(92), ctaLabel, scale, elapsed);

    // Loop / save prompt
    ctx.fillStyle = '#E6E2D8';
    ctx.font = `600 ${sx(22)}px sans-serif`;
    const loopPrompt =
      draft.language === 'en'
        ? '↻ Save & replay before your next session'
        : draft.language === 'es'
          ? '↻ Guarda y revisa antes de operar'
          : '↻ Salva & riguarda prima della prossima sessione';
    ctx.fillText(loopPrompt, width / 2, ctaY + sx(136));

    // Quiet compliance disclaimer
    ctx.fillStyle = '#9C9A94';
    ctx.font = `400 ${sx(18)}px sans-serif`;
    const dLines = wrapText(ctx, draft.disclaimer, contentW).slice(0, 2);
    dLines.forEach((dl, di) => {
      ctx.fillText(dl, width / 2, ctaY + sx(174) + di * sx(24));
    });
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // Smooth bottom overall progress line anchored cleanly inside safe zone
  const barY = height - m.bottom - sx(8);

  // Persistent branded signature pill cleanly elevated ABOVE the progress line
  if (sceneKey !== 3) {
    drawBrandedFooterSignature(ctx, width, barY - sx(28), scale);
  }

  ctx.fillStyle = 'rgba(212, 175, 55, 0.22)';
  ctx.fillRect(m.padX, barY, contentW, sx(6));
  const barGrad = ctx.createLinearGradient(m.padX, 0, width - m.padX, 0);
  barGrad.addColorStop(0, '#F6DA84');
  barGrad.addColorStop(1, '#16C784');
  ctx.fillStyle = barGrad;
  ctx.fillRect(m.padX, barY, Math.max(sx(18), contentW * (elapsed / totalDur)), sx(6));
}

export function drawPromoStudioFrame(
  canvas: HTMLCanvasElement,
  draft: PromoDraft,
  options: PromoRenderOptions = {}
) {
  const baseDims = PROMO_FORMAT_DIMS[draft.format];
  const width = options.forceDimensions?.width ?? baseDims.width;
  const height = options.forceDimensions?.height ?? baseDims.height;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const logoImg = options.logoImage ?? cachedLogoEl;
  const crownImg = options.crownIconImage ?? cachedCrownEl;
  const isVertical = draft.format === 'reel' || draft.format === 'story';
  const m = buildPromoSafeMargins(width, height, draft.format);
  const scale = width / 1080;
  const sx = (v: number) => Math.round(v * scale);

  drawBackgroundBase(ctx, width, height, draft, options.bgImage, options.elapsedSec ?? 0);

  // Reel uses the redesigned 4-scene distinct viral retention choreography!
  if (draft.format === 'reel') {
    const totalDur = draft.durationSec || 12;
    const elapsed = Math.max(0, Math.min(totalDur - 0.01, options.elapsedSec ?? 0));
    const beats = draft.reelBeats.length > 0 ? draft.reelBeats : [];
    const activeBeat =
      beats.find((b) => elapsed >= b.startSec && elapsed < b.endSec) ?? beats[beats.length - 1];
    const beatIdx = activeBeat ? beats.indexOf(activeBeat) : 0;
    const beatCount = Math.max(1, beats.length || 4);
    const beatDur = activeBeat ? Math.max(0.5, activeBeat.endSec - activeBeat.startSec) : 3;
    const beatProgress = activeBeat ? Math.max(0, Math.min(1, (elapsed - activeBeat.startSec) / beatDur)) : 1;

    drawReelViralScene(ctx, width, height, draft, options, {
      beatIdx,
      beatCount,
      beatProgress,
      elapsed,
      totalDur,
      scale,
      logoImg,
      crownImg,
    });

    if (options.showSafeGuides) {
      drawSafeGuidesOverlay(ctx, width, height, draft);
    }
    return;
  }

  // Static Formats (Carousel, Post, Story) — upgraded with real official APM logo!
  const slideIdx = Math.max(0, Math.min((draft.slides.length || 1) - 1, options.slideIndex ?? 0));
  const slide = draft.slides[slideIdx];
  const contentW = width - m.padX * 2;
  const elapsed = options.elapsedSec ?? 0;

  // Header brand lockup using real official APM crown logo
  const headerY = m.top + sx(38);
  drawHeaderBrandLockup(ctx, crownImg, logoImg, m.padX, headerY, scale * 0.98);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#D4AF37';
  ctx.font = `700 ${sx(22)}px monospace`;
  const rightTag =
    draft.format === 'carousel'
      ? `${String(slideIdx + 1).padStart(2, '0')} / ${String(draft.slides.length || 1).padStart(2, '0')}`
      : '@APMTRADINGLAB';
  ctx.fillText(rightTag, width - m.padX, headerY + sx(8));
  ctx.textAlign = 'left';

  const ruleY = headerY + sx(54);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.32)';
  ctx.lineWidth = Math.max(1.5, sx(2));
  ctx.beginPath();
  ctx.moveTo(m.padX, ruleY);
  ctx.lineTo(width - m.padX, ruleY);
  ctx.stroke();

  // Headline + subhead content
  let kicker = draft.hookTag || draft.assetSymbol;
  let headline = draft.hook;
  let bodyCopy = draft.subtitle;
  if (draft.format === 'carousel' && slide) {
    kicker = slide.kicker;
    headline = slide.heading;
    bodyCopy = slide.body;
  }

  const kickerY = ruleY + sx(50);
  ctx.fillStyle = '#F5D77F';
  ctx.font = `700 ${sx(22)}px monospace`;
  ctx.fillText(kicker.toUpperCase(), m.padX, kickerY);

  const headSize = isVertical ? sx(58) : sx(54);
  ctx.font = `800 ${headSize}px sans-serif`;
  ctx.fillStyle = '#F8F6F0';
  const headLines = wrapText(ctx, headline, contentW).slice(0, 3);
  let cursorY = kickerY + sx(68);
  const headStep = Math.round(headSize * 1.16);
  for (const ln of headLines) {
    ctx.fillText(ln, m.padX, cursorY);
    cursorY += headStep;
  }

  const bodySize = isVertical ? sx(29) : sx(27);
  ctx.font = `500 ${bodySize}px sans-serif`;
  ctx.fillStyle = '#D4D2CA';
  const bodyLines = wrapText(ctx, bodyCopy, contentW).slice(0, 2);
  const bodyStartY = cursorY + sx(18);
  bodyLines.forEach((ln, i) => {
    ctx.fillText(ln, m.padX, bodyStartY + i * Math.round(bodySize * 1.32));
  });

  // Prominent Chart & Signal Stage!
  const footerBaseY = height - m.bottom - sx(122);
  const stageTop = bodyStartY + bodyLines.length * Math.round(bodySize * 1.32) + sx(28);
  const stageBottom = footerBaseY - sx(34);
  const stageH = Math.max(sx(220), stageBottom - stageTop);
  const asset = options.assetContext;

  if (draft.format === 'carousel' && slideIdx === draft.slides.length - 1) {
    // Final carousel slide showcases the official APM Trading Lab logo hero lockup!
    drawOfficialApmLogo(ctx, logoImg, width / 2, stageTop + stageH * 0.48, Math.min(stageH * 0.85, sx(420)), 0.4);
  } else if (draft.promoGoal === 'full_site' && draft.format === 'post') {
    // Single Post visibly displays ALL 10 real website modules + live TradingView candle strip
    const stripH = asset && stageH >= sx(580) ? sx(140) : 0;
    const gridH = stageH - (stripH > 0 ? stripH + sx(18) : 0);
    drawFullSiteFeatureGrid(
      ctx,
      m.padX,
      stageTop,
      contentW,
      gridH,
      APM_FULL_SITE_FEATURES,
      2,
      scale,
      draft.language,
      { compact: true }
    );
    if (asset && stripH > 0) {
      const stripTop = stageTop + gridH + sx(18);
      ctx.fillStyle = 'rgba(8, 11, 16, 0.94)';
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.36)';
      ctx.lineWidth = sx(2);
      ctx.beginPath();
      ctx.roundRect(m.padX, stripTop, contentW, stripH, sx(16));
      ctx.fill();
      ctx.stroke();

      drawProCandleChart(
        ctx,
        m.padX + sx(16),
        stripTop + sx(14),
        contentW - sx(32),
        stripH - sx(26),
        asset,
        {
          liveBars: options.liveBars,
          revealRatio: 1,
          pulsePhase: elapsed,
          showLevels: false,
          showMarkers: false,
          showVolume: true,
          showAxis: true,
          scale: scale * 0.92,
          language: draft.language,
        }
      );
    }
  } else if (draft.promoGoal === 'full_site' && draft.format === 'carousel') {
    // Dedicated slide-by-slide showcase covering ALL 10 pillars of APM Trading Lab
    const sliceMap: Record<number, [number, number]> = {
      1: [0, 2],
      2: [2, 4],
      3: [4, 6],
      4: [6, 10],
    };
    const range = sliceMap[slideIdx];
    if (range) {
      const subset = APM_FULL_SITE_FEATURES.slice(range[0], range[1]);
      const showMiniChart = Boolean(asset && subset.length <= 2 && stageH >= sx(360));
      const chartH = showMiniChart ? Math.min(sx(220), Math.round(stageH * 0.44)) : 0;
      const gridH = stageH - (chartH > 0 ? chartH + sx(18) : 0);

      drawFullSiteFeatureGrid(
        ctx,
        m.padX,
        stageTop,
        contentW,
        gridH,
        subset,
        subset.length === 4 ? 2 : 1,
        scale,
        draft.language,
        { compact: showMiniChart && gridH < sx(260) }
      );

      if (showMiniChart && asset) {
        const chartTop = stageTop + gridH + sx(18);
        ctx.fillStyle = 'rgba(8, 11, 16, 0.95)';
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
        ctx.lineWidth = sx(2);
        ctx.beginPath();
        ctx.roundRect(m.padX, chartTop, contentW, chartH, sx(20));
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F5D77F';
        ctx.font = `700 ${sx(18)}px monospace`;
        ctx.fillText(`TRADINGVIEW LIVE · ${asset.symbol}`, m.padX + sx(22), chartTop + sx(30));
        ctx.textAlign = 'right';
        ctx.fillStyle = asset.isBullish ? '#16C784' : '#EA3943';
        ctx.fillText(
          `${asset.price}  ${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%`,
          width - m.padX - sx(22),
          chartTop + sx(30)
        );
        ctx.textAlign = 'left';

        drawProCandleChart(
          ctx,
          m.padX + sx(18),
          chartTop + sx(46),
          contentW - sx(36),
          chartH - sx(60),
          asset,
          {
            liveBars: options.liveBars,
            revealRatio: 1,
            pulsePhase: elapsed,
            showLevels: false,
            showMarkers: false,
            showVolume: true,
            showAxis: true,
            scale: scale * 0.95,
            language: draft.language,
          }
        );
      }
    } else {
      // Slide 0 overview: 3D 10-pillar badge bar + 3D live market terminal
      const barH = sx(74);
      draw3DGlassPanel(ctx, m.padX, stageTop, contentW, barH, scale, {
        radius: 16,
        depth: 6,
        borderColor: 'rgba(245, 215, 127, 0.56)',
        sheenPhase: elapsed * 0.28,
      });
      ctx.fillStyle = '#F5D77F';
      ctx.font = `800 ${sx(21)}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(
        draft.language === 'en'
          ? '01–10 · DASHBOARD · CHARTS · JOURNAL · ACADEMY · BOT · CREDITS'
          : draft.language === 'es'
            ? '01–10 · DASHBOARD · GRÁFICOS · DIARIO · ACADEMIA · BOT · CRÉDITOS'
            : '01–10 · DASHBOARD · GRAFICI · JOURNAL · ACADEMY · BOT · CREDITI',
        width / 2,
        stageTop + sx(44)
      );
      ctx.textAlign = 'left';

      const chartTop = stageTop + barH + sx(20);
      const chartH = Math.max(sx(240), stageBottom - chartTop);
      if (asset) {
        draw3DGlassPanel(ctx, m.padX, chartTop, contentW, chartH, scale, {
          radius: 22,
          depth: 10,
          borderColor: 'rgba(245, 215, 127, 0.58)',
          sheenPhase: elapsed * 0.22 + 0.3,
        });

        ctx.fillStyle = '#F8F6F0';
        ctx.font = `800 ${sx(28)}px monospace`;
        ctx.fillText(`${asset.symbol}  ${asset.price}`, m.padX + sx(26), chartTop + sx(44));
        ctx.textAlign = 'right';
        ctx.fillStyle = asset.isBullish ? '#16C784' : '#EA3943';
        ctx.fillText(
          `${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%`,
          width - m.padX - sx(26),
          chartTop + sx(44)
        );
        ctx.textAlign = 'left';

        drawProCandleChart(
          ctx,
          m.padX + sx(20),
          chartTop + sx(66),
          contentW - sx(40),
          chartH - sx(90),
          asset,
          {
            liveBars: options.liveBars,
            revealRatio: 1,
            pulsePhase: elapsed,
            showLevels: false,
            showMarkers: false,
            showVolume: true,
            showAxis: true,
            scale,
            language: draft.language,
          }
        );
      }
    }
  } else if (draft.format === 'story') {
    const pollH = sx(240);
    const pollY = stageBottom - pollH;

    if (draft.promoGoal === 'full_site') {
      const topAvail = Math.max(sx(220), pollY - sx(24) - stageTop);
      const miniChartH = asset && topAvail >= sx(520) ? sx(160) : 0;
      const gridH = topAvail - (miniChartH > 0 ? miniChartH + sx(16) : 0);

      drawFullSiteFeatureGrid(
        ctx,
        m.padX,
        stageTop,
        contentW,
        gridH,
        APM_FULL_SITE_FEATURES,
        2,
        scale,
        draft.language,
        { compact: true }
      );

      if (asset && miniChartH > 0) {
        const mcTop = stageTop + gridH + sx(16);
        ctx.fillStyle = 'rgba(10, 13, 19, 0.92)';
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.36)';
        ctx.lineWidth = sx(2);
        ctx.beginPath();
        ctx.roundRect(m.padX, mcTop, contentW, miniChartH, sx(18));
        ctx.fill();
        ctx.stroke();

        drawProCandleChart(
          ctx,
          m.padX + sx(16),
          mcTop + sx(14),
          contentW - sx(32),
          miniChartH - sx(28),
          asset,
          {
            liveBars: options.liveBars,
            revealRatio: 1,
            pulsePhase: elapsed,
            showLevels: false,
            showMarkers: false,
            showVolume: true,
            showAxis: true,
            scale: scale * 0.92,
            language: draft.language,
          }
        );
      }
    } else if (asset && stageH > sx(360)) {
      const miniH = sx(200);
      ctx.fillStyle = 'rgba(10, 13, 19, 0.92)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = sx(2);
      ctx.beginPath();
      ctx.roundRect(m.padX, stageTop, contentW, miniH, sx(20));
      ctx.fill();
      ctx.stroke();

      drawProCandleChart(
        ctx,
        m.padX + sx(18),
        stageTop + sx(20),
        contentW - sx(36),
        miniH - sx(40),
        asset,
        {
          liveBars: options.liveBars,
          outcome: draft.tradeOutcome ?? 'tp_hit',
          revealRatio: 1,
          pulsePhase: elapsed,
          showLevels: true,
          showMarkers: true,
          showVolume: true,
          showAxis: true,
          scale,
          language: draft.language,
        }
      );
    }

    ctx.fillStyle = 'rgba(11, 14, 21, 0.96)';
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.7)';
    ctx.lineWidth = sx(3);
    ctx.beginPath();
    ctx.roundRect(m.padX, pollY, contentW, pollH, sx(26));
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F5D77F';
    ctx.font = `700 ${sx(30)}px sans-serif`;
    const qLines = wrapText(ctx, draft.pollQuestion, contentW - sx(56)).slice(0, 2);
    qLines.forEach((ql, qi) => ctx.fillText(ql, width / 2, pollY + sx(64) + qi * sx(38)));

    const btnW = (contentW - sx(72)) / 2;
    draft.pollOptions.forEach((opt, oi) => {
      const bx = m.padX + sx(24) + oi * (btnW + sx(24));
      const by = pollY + sx(140);
      ctx.fillStyle = oi === 0 ? '#D4AF37' : '#181D27';
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, sx(68), sx(14));
      ctx.fill();
      ctx.fillStyle = oi === 0 ? '#06070A' : '#F8F6F0';
      ctx.font = `700 ${sx(24)}px sans-serif`;
      ctx.fillText(opt.slice(0, 22), bx + btnW / 2, by + sx(42));
    });
    ctx.textAlign = 'left';
  } else if (asset && draft.themeId === 'signal_card') {
    const cardH = Math.min(sx(230), stageH * 0.42);
    ctx.fillStyle = 'rgba(10, 14, 20, 0.96)';
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.5)';
    ctx.lineWidth = sx(2.4);
    ctx.beginPath();
    ctx.roundRect(m.padX, stageTop, contentW, cardH, sx(22));
    ctx.fill();
    ctx.stroke();

    const pad = sx(28);
    ctx.fillStyle = asset.isBullish ? '#16C784' : '#EA3943';
    ctx.font = `800 ${sx(28)}px monospace`;
    ctx.fillText(asset.isBullish ? 'BUY · LONG' : 'SELL · SHORT', m.padX + pad, stageTop + pad + sx(16));

    ctx.textAlign = 'right';
    ctx.fillStyle = '#F8F6F0';
    ctx.font = `800 ${sx(28)}px monospace`;
    ctx.fillText(`${asset.symbol} (${asset.timeframe})`, width - m.padX - pad, stageTop + pad + sx(16));
    ctx.textAlign = 'left';

    const cols = [
      { k: 'ENTRY', v: String(asset.entry), c: '#F8F6F0' },
      { k: 'STOP LOSS', v: String(asset.stopLoss), c: '#FF858C' },
      { k: 'TAKE PROFIT', v: String(asset.takeProfit), c: '#65F0BA' },
      { k: 'R:R', v: asset.rrStr, c: '#F5D77F' },
    ];
    const colW = (contentW - pad * 2) / 4;
    const gridY = stageTop + cardH * 0.58;
    cols.forEach((item, i) => {
      const cx = m.padX + pad + i * colW;
      ctx.fillStyle = '#9C9A94';
      ctx.font = `600 ${sx(18)}px monospace`;
      ctx.fillText(item.k, cx, gridY);
      ctx.fillStyle = item.c;
      ctx.font = `800 ${sx(26)}px monospace`;
      ctx.fillText(item.v, cx, gridY + sx(34));
    });

    const chartTop = stageTop + cardH + sx(20);
    const chartH = Math.max(sx(180), stageBottom - chartTop);
    ctx.fillStyle = 'rgba(8, 11, 16, 0.96)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = sx(2);
    ctx.beginPath();
    ctx.roundRect(m.padX, chartTop, contentW, chartH, sx(22));
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#D4D2CA';
    ctx.font = `600 ${sx(20)}px monospace`;
    ctx.fillText(
      `TRADINGVIEW LIVE · ${asset.symbol} · ${options.liveBars && options.liveBars.length >= 10 ? 'CANDELE REALI' : 'FEED'}`,
      m.padX + sx(24),
      chartTop + sx(34)
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = asset.isBullish ? '#16C784' : '#EA3943';
    ctx.font = `700 ${sx(22)}px monospace`;
    ctx.fillText(
      `${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%`,
      width - m.padX - sx(24),
      chartTop + sx(34)
    );
    ctx.textAlign = 'left';

    drawProCandleChart(
      ctx,
      m.padX + sx(18),
      chartTop + sx(54),
      contentW - sx(36),
      chartH - sx(74),
      asset,
      {
        liveBars: options.liveBars,
        outcome: draft.tradeOutcome ?? 'tp_hit',
        revealRatio: 1,
        pulsePhase: elapsed,
        showLevels: true,
        showMarkers: true,
        showVolume: true,
        showAxis: true,
        alpha: 1,
        scale,
        language: draft.language,
      }
    );
  } else if (asset) {
    ctx.fillStyle = 'rgba(8, 11, 16, 0.96)';
    ctx.strokeStyle =
      draft.themeId === 'editorial_gold' || draft.themeId === 'split_impact'
        ? 'rgba(212, 175, 55, 0.45)'
        : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = sx(2.2);
    ctx.beginPath();
    ctx.roundRect(m.padX, stageTop, contentW, stageH, sx(24));
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8F6F0';
    ctx.font = `800 ${sx(30)}px monospace`;
    ctx.fillText(`${asset.symbol}  ${asset.price}`, m.padX + sx(26), stageTop + sx(46));

    ctx.textAlign = 'right';
    ctx.fillStyle = asset.isBullish ? '#16C784' : '#EA3943';
    ctx.font = `800 ${sx(26)}px monospace`;
    ctx.fillText(
      `${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%  ·  R:R ${asset.rrStr}`,
      width - m.padX - sx(26),
      stageTop + sx(44)
    );
    ctx.textAlign = 'left';

    drawProCandleChart(
      ctx,
      m.padX + sx(22),
      stageTop + sx(72),
      contentW - sx(44),
      stageH - sx(102),
      asset,
      {
        liveBars: options.liveBars,
        outcome: draft.tradeOutcome ?? 'tp_hit',
        revealRatio: 1,
        pulsePhase: elapsed,
        showLevels: true,
        showMarkers: true,
        showVolume: true,
        showAxis: true,
        alpha: 1,
        scale,
        language: draft.language,
      }
    );
  }

  // 3D Extruded Gold CTA button with smart auto-fit text
  draw3DCtaButton(ctx, m.padX, footerBaseY, contentW, sx(80), replaceLegacyDomain(draft.ctaText), scale, elapsed);

  // Compliance disclaimer
  ctx.fillStyle = '#A8A59E';
  ctx.font = `400 ${sx(19)}px sans-serif`;
  const dLines = wrapText(ctx, draft.disclaimer, contentW).slice(0, 2);
  dLines.forEach((dl, di) => {
    ctx.fillText(dl, m.padX, footerBaseY + sx(112) + di * sx(25));
  });

  if (options.showSafeGuides) {
    drawSafeGuidesOverlay(ctx, width, height, draft);
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportPromoPng(
  draft: PromoDraft,
  opts: {
    slideIndex?: number;
    elapsedSec?: number;
    assetContext?: PromoAssetContext;
    liveBars?: CandleBar[];
    bgImage?: HTMLImageElement | null;
    logoImage?: HTMLImageElement | null;
    crownIconImage?: HTMLImageElement | null;
    coverOnly?: boolean;
  } = {}
): Promise<string> {
  const [logoImage, crownIconImage] = await Promise.all([
    opts.logoImage ? Promise.resolve(opts.logoImage) : loadApmLogoImage(),
    opts.crownIconImage ? Promise.resolve(opts.crownIconImage) : loadApmCrownIconImage(),
  ]);
  const canvas = document.createElement('canvas');
  const forceDims = opts.coverOnly ? { width: 1080, height: 1920 } : undefined;
  drawPromoStudioFrame(canvas, draft, {
    slideIndex: opts.slideIndex ?? 0,
    elapsedSec: opts.elapsedSec ?? 0,
    showSafeGuides: false,
    assetContext: opts.assetContext,
    liveBars: opts.liveBars,
    bgImage: opts.bgImage,
    logoImage,
    crownIconImage,
    forceDimensions: forceDims,
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Impossibile esportare immagine PNG.'));
    }, 'image/png');
  });

  const suffix = opts.coverOnly
    ? 'copertina_1080x1920'
    : draft.format === 'carousel'
      ? `slide_${String((opts.slideIndex ?? 0) + 1).padStart(2, '0')}`
      : 'hd';
  const filename = buildPromoFilename(draft.format, draft.topic, suffix, 'png');
  triggerDownload(blob, filename);
  return filename;
}

export async function exportPromoCarouselAllPng(
  draft: PromoDraft,
  opts: {
    assetContext?: PromoAssetContext;
    liveBars?: CandleBar[];
    bgImage?: HTMLImageElement | null;
    logoImage?: HTMLImageElement | null;
    crownIconImage?: HTMLImageElement | null;
  } = {}
): Promise<string[]> {
  const [logoImage, crownIconImage] = await Promise.all([
    opts.logoImage ? Promise.resolve(opts.logoImage) : loadApmLogoImage(),
    opts.crownIconImage ? Promise.resolve(opts.crownIconImage) : loadApmCrownIconImage(),
  ]);
  const total = Math.max(1, draft.slides.length);
  const files: string[] = [];
  for (let i = 0; i < total; i++) {
    const file = await exportPromoPng(draft, {
      slideIndex: i,
      assetContext: opts.assetContext,
      liveBars: opts.liveBars,
      bgImage: opts.bgImage,
      logoImage,
      crownIconImage,
    });
    files.push(file);
    await new Promise((r) => window.setTimeout(r, 200));
  }
  return files;
}

export async function exportPromoReelVideo(
  draft: PromoDraft,
  opts: {
    assetContext?: PromoAssetContext;
    liveBars?: CandleBar[];
    bgImage?: HTMLImageElement | null;
    logoImage?: HTMLImageElement | null;
    crownIconImage?: HTMLImageElement | null;
    onProgress?: (pct: number) => void;
  } = {}
): Promise<{ filename: string; durationSec: number; mimeType: string }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Esportazione video non supportata da questo browser.');
  }
  const preferredMime = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ].find((m) => MediaRecorder.isTypeSupported(m));

  if (!preferredMime) {
    throw new Error('Nessun codec video disponibile nel browser.');
  }

  const [logoImage, crownIconImage] = await Promise.all([
    opts.logoImage ? Promise.resolve(opts.logoImage) : loadApmLogoImage(),
    opts.crownIconImage ? Promise.resolve(opts.crownIconImage) : loadApmCrownIconImage(),
  ]);

  const canvas = document.createElement('canvas');
  const dims = { width: 720, height: 1280 };
  canvas.width = dims.width;
  canvas.height = dims.height;

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: preferredMime,
    videoBitsPerSecond: 5_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const durationSec = draft.durationSec || 12;
  const fps = 30;

  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: preferredMime }));
  });

  recorder.start(200);
  const startMs = performance.now();
  let lastPct = -1;
  while (true) {
    const elapsedSec = Math.min(durationSec, (performance.now() - startMs) / 1000);
    drawPromoStudioFrame(canvas, draft, {
      elapsedSec,
      showSafeGuides: false,
      assetContext: opts.assetContext,
      liveBars: opts.liveBars,
      bgImage: opts.bgImage,
      logoImage,
      crownIconImage,
      forceDimensions: dims,
    });
    const pct = Math.min(100, Math.round((elapsedSec / durationSec) * 100));
    if (opts.onProgress && pct >= lastPct + 2) {
      lastPct = pct;
      opts.onProgress(pct);
    }
    if (elapsedSec >= durationSec) break;
    await new Promise((r) => window.setTimeout(r, 1000 / fps));
  }

  recorder.stop();
  const blob = await stopped;
  stream.getTracks().forEach((t) => t.stop());

  const ext = preferredMime.includes('mp4') ? 'mp4' : 'webm';
  const filename = buildPromoFilename(draft.format, draft.topic, `${durationSec}s`, ext);
  triggerDownload(blob, filename);
  return { filename, durationSec, mimeType: preferredMime };
}

export function exportPromoCopyKitTxt(
  draft: PromoDraft,
  assetContext?: PromoAssetContext
): string {
  const packs = ensurePlatformPacks(draft, assetContext);
  const lines = [
    '====================================================',
    'APM TRADING LAB — KIT MULTI-PIATTAFORMA ANTI-BAN',
    '====================================================',
    `Formato: ${PROMO_FORMAT_DIMS[draft.format].ratioLabel}`,
    `Lingua: ${draft.language.toUpperCase()}`,
    `Obiettivo: ${draft.promoGoal.toUpperCase()}`,
    `Tema: ${draft.topic}`,
    '',
    '=== 1. INSTAGRAM REELS / POST ===',
    packs.instagram.caption,
    `Commento fissato: ${packs.instagram.pinnedComment}`,
    '',
    '=== 2. TIKTOK ===',
    packs.tiktok.caption,
    `Commento fissato: ${packs.tiktok.pinnedComment}`,
    '',
    '=== 3. YOUTUBE SHORTS ===',
    `Titolo SEO: ${packs.youtube.title ?? draft.hook}`,
    packs.youtube.caption,
    `Commento fissato: ${packs.youtube.pinnedComment}`,
    '',
    '=== 4. X (TWITTER) ===',
    `Post 1 (${packs.x.caption.length}/280):`,
    packs.x.caption,
    `Risposta Thread 2 (Disclaimer + Link):`,
    packs.x.threadReply ?? packs.x.disclaimer,
    '',
    ...(draft.format === 'reel'
      ? [
          `=== SCRIPT REEL (${draft.durationSec}s) & VOICEOVER ===`,
          ...draft.reelBeats.map(
            (b, i) =>
              `${i + 1}. [${b.secondRange}] Schermo: ${b.visualText}\n   Sottotitolo: ${b.action}\n   Voiceover: ${b.voiceover || '—'}`
          ),
          '',
        ]
      : []),
    ...(draft.format === 'carousel'
      ? [
          '=== SLIDE CAROSELLO ===',
          ...draft.slides.map(
            (s) => `Slide ${s.slideNumber} [${s.kicker}]: ${s.heading}\n   ${s.body}`
          ),
          '',
        ]
      : []),
    '=== HASHTAG BASE ===',
    formatPromoHashtags(draft.hashtags),
    '',
    '=== NOTA AUDIO ===',
    draft.audioNote,
    '====================================================',
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const filename = buildPromoFilename(draft.format, draft.topic, 'kit_4_social', 'txt');
  triggerDownload(blob, filename);
  return filename;
}
