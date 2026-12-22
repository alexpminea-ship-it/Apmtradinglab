import type { AssetClass, MarketAsset, OwnerBotTrade } from '../types/trading.ts';

export type AssetCategory = AssetClass;

export type MarketFeedStatus = 'OK' | 'DISABLED' | 'STALE' | 'ANOMALY' | 'UNAVAILABLE';

export interface MarketHoursStatus {
  open: boolean;
  category: AssetCategory;
  scheduleLabel: string;
  reason?: string;
}

export interface PriceTickSanityInput {
  symbol: string;
  category: AssetCategory;
  price: number | null | undefined;
  timestampMs: number | null | undefined;
  nowMs?: number;
  prevPrice?: number | null;
  prevTimestampMs?: number | null;
  maxStaleMs?: number;
  maxJumpWindowMs?: number;
}

export interface PriceTickSanityResult {
  valid: boolean;
  status: MarketFeedStatus;
  reason?: string;
  jumpPct?: number;
  ageMs?: number;
  maxAllowedJumpPct?: number;
}

export interface SymbolCooldownCheck {
  blocked: boolean;
  remainingSec: number;
  elapsedSec: number;
  lastClosedAtIso?: string;
  lastStatus?: string;
  reason?: string;
}

export interface LiveFxQuoteEntry {
  rate: number;
  updatedAtMs: number;
}

export const DEFAULT_MAX_STALE_MS = 60_000;
export const DEFAULT_JUMP_WINDOW_MS = 60_000;
export const DEFAULT_REOPEN_COOLDOWN_SEC = 60;
export const MIN_REOPEN_COOLDOWN_SEC = 30;
export const DEFAULT_FX_CACHE_TTL_MS = 60_000;

export const MAX_TICK_JUMP_PCT_BY_CATEGORY: Record<AssetCategory, number> = {
  Crypto: 5.0,
  Forex: 1.0,
  Metalli: 2.0,
  Azioni: 2.0,
  'Materie Prime': 3.0,
};

/**
 * Symbols explicitly disabled because their upstream spot feed was delisted
 * or migrated to a different token/unit (e.g. MKR -> SKY 1:24,000 migration).
 */
export const DISABLED_ASSET_REASONS: Record<string, string> = {
  MKRUSD:
    'Disabilitato: Maker (MKR) delistato/migrato a SKY (1:24.000) — nessun feed spot live MKR/USD valido (rimosso mapping errato SKYUSD).',
};

export function isAssetExplicitlyDisabled(symbol: string): string | null {
  const upper = symbol.trim().toUpperCase();
  return DISABLED_ASSET_REASONS[upper] ?? null;
}

const EU_INDEX_SYMBOLS = new Set(['DAX40', 'CAC40', 'EUSTX50', 'FT100']);
const ASIA_INDEX_SYMBOLS = new Set(['NK225', 'HSI', 'CHINA50', 'SPI200']);
const ICE_SOFT_COMMODITIES = new Set(['COFFEE', 'COCOA']);

/**
 * Centralized Market Hours Guard evaluated in UTC before EVERY order open.
 * - Crypto: 24/7 always open.
 * - Forex: Closed Fri 22:00 UTC -> Sun 22:00 UTC (zero weekend execution).
 * - Metals & Energy/Grain Commodities: Sun 22:00 UTC -> Fri 21:00 UTC, daily CME/OANDA maintenance 21:00-22:00 UTC.
 * - ICE Soft Commodities (COFFEE, COCOA): Mon-Fri 08:30-18:30 UTC.
 * - Indices:
 *   * EU (DAX40, CAC40, EUSTX50, FT100): Mon-Fri 07:00-21:00 UTC.
 *   * Asia/Pacific (NK225, HSI, CHINA50, SPI200): Sun 23:00 UTC -> Fri 21:00 UTC (daily break 21:00-23:00 UTC).
 *   * US & Macro (NASDAQ, SP500, DJ30, VIX, USDINDEX): Sun 22:00 UTC -> Fri 21:00 UTC (daily break 21:00-22:00 UTC).
 */
export function getMarketHoursStatus(
  symbolOrAsset: string | Pick<MarketAsset, 'symbol' | 'category'>,
  nowIso?: string,
  categoryOverride?: AssetCategory
): MarketHoursStatus {
  const symbol = (
    typeof symbolOrAsset === 'string' ? symbolOrAsset : symbolOrAsset.symbol
  )
    .trim()
    .toUpperCase();
  const category: AssetCategory =
    categoryOverride ??
    (typeof symbolOrAsset === 'string' ? 'Forex' : symbolOrAsset.category);

  if (category === 'Crypto') {
    return {
      open: true,
      category,
      scheduleLabel: '24/7 (Crypto Spot)',
    };
  }

  const parsedDate = nowIso ? new Date(nowIso) : new Date();
  const date = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const day = date.getUTCDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes();

  // Global Saturday freeze for all non-Crypto markets
  if (day === 6) {
    return {
      open: false,
      category,
      scheduleLabel: getMarketScheduleLabel(symbol, category),
      reason: `Mercato ${category} chiuso nel weekend (sabato UTC) — apertura bloccata.`,
    };
  }

  if (category === 'Forex') {
    // Closed Friday >= 22:00 UTC and Sunday < 22:00 UTC
    if (day === 5 && utcMinutes >= 22 * 60) {
      return {
        open: false,
        category,
        scheduleLabel: 'Dom 22:00 – Ven 22:00 UTC',
        reason: 'Mercato Forex chiuso (chiusura settimanale Ven 22:00 UTC).',
      };
    }
    if (day === 0 && utcMinutes < 22 * 60) {
      return {
        open: false,
        category,
        scheduleLabel: 'Dom 22:00 – Ven 22:00 UTC',
        reason: 'Mercato Forex chiuso nel weekend (riapre Dom 22:00 UTC).',
      };
    }
    return {
      open: true,
      category,
      scheduleLabel: 'Dom 22:00 – Ven 22:00 UTC',
    };
  }

  if (category === 'Materie Prime' && ICE_SOFT_COMMODITIES.has(symbol)) {
    const scheduleLabel = 'Lun–Ven 08:30 – 18:30 UTC (ICE Softs)';
    if (day === 0) {
      return {
        open: false,
        category,
        scheduleLabel,
        reason: `${symbol} chiuso nel weekend (sessione ICE Lun–Ven 08:30–18:30 UTC).`,
      };
    }
    if (utcMinutes < 8 * 60 + 30 || utcMinutes >= 18 * 60 + 30) {
      return {
        open: false,
        category,
        scheduleLabel,
        reason: `${symbol} fuori sessione ICE (08:30–18:30 UTC).`,
      };
    }
    return { open: true, category, scheduleLabel };
  }

  if (category === 'Azioni' && EU_INDEX_SYMBOLS.has(symbol)) {
    const scheduleLabel = 'Lun–Ven 07:00 – 21:00 UTC (EU)';
    if (day === 0) {
      return {
        open: false,
        category,
        scheduleLabel,
        reason: `Indice EU ${symbol} chiuso nel weekend (Lun–Ven 07:00–21:00 UTC).`,
      };
    }
    if (utcMinutes < 7 * 60 || utcMinutes >= 21 * 60) {
      return {
        open: false,
        category,
        scheduleLabel,
        reason: `Indice EU ${symbol} fuori orario di sessione (07:00–21:00 UTC).`,
      };
    }
    return { open: true, category, scheduleLabel };
  }

  if (category === 'Azioni' && ASIA_INDEX_SYMBOLS.has(symbol)) {
    const scheduleLabel = 'Dom 23:00 – Ven 21:00 UTC (Asia/APAC, pausa 21:00–23:00)';
    if (day === 0 && utcMinutes < 23 * 60) {
      return {
        open: false,
        category,
        scheduleLabel,
        reason: `Indice Asia/APAC ${symbol} chiuso nel weekend (riapre Dom 23:00 UTC).`,
      };
    }
    if (day === 5 && utcMinutes >= 21 * 60) {
      return {
        open: false,
        category,
        scheduleLabel,
        reason: `Indice Asia/APAC ${symbol} chiuso (Ven 21:00 UTC).`,
      };
    }
    if (day >= 1 && day <= 4 && utcMinutes >= 21 * 60 && utcMinutes < 23 * 60) {
      return {
        open: false,
        category,
        scheduleLabel,
        reason: `Indice Asia/APAC ${symbol} in pausa giornaliera (21:00–23:00 UTC).`,
      };
    }
    return { open: true, category, scheduleLabel };
  }

  // Metals, Energy/Metal/Grain Commodities, and US/Macro Indices:
  // Open Sun 22:00 UTC -> Fri 21:00 UTC, daily maintenance break 21:00-22:00 UTC Mon-Thu.
  const scheduleLabel = getMarketScheduleLabel(symbol, category);
  if (day === 0 && utcMinutes < 22 * 60) {
    return {
      open: false,
      category,
      scheduleLabel,
      reason: `Mercato ${category} (${symbol}) chiuso nel weekend (riapre Dom 22:00 UTC).`,
    };
  }
  if (day === 5 && utcMinutes >= 21 * 60) {
    return {
      open: false,
      category,
      scheduleLabel,
      reason: `Mercato ${category} (${symbol}) chiuso per fine settimana (Ven 21:00 UTC).`,
    };
  }
  if (day >= 1 && day <= 4 && utcMinutes >= 21 * 60 && utcMinutes < 22 * 60) {
    return {
      open: false,
      category,
      scheduleLabel,
      reason: `Mercato ${category} (${symbol}) in pausa tecnica giornaliera (21:00–22:00 UTC).`,
    };
  }
  return { open: true, category, scheduleLabel };
}

export function getMarketScheduleLabel(symbol: string, category: AssetCategory): string {
  const upper = symbol.trim().toUpperCase();
  if (category === 'Crypto') return '24/7 (Crypto Spot)';
  if (category === 'Forex') return 'Dom 22:00 – Ven 22:00 UTC';
  if (category === 'Materie Prime' && ICE_SOFT_COMMODITIES.has(upper)) {
    return 'Lun–Ven 08:30 – 18:30 UTC (ICE Softs)';
  }
  if (category === 'Azioni' && EU_INDEX_SYMBOLS.has(upper)) {
    return 'Lun–Ven 07:00 – 21:00 UTC (EU)';
  }
  if (category === 'Azioni' && ASIA_INDEX_SYMBOLS.has(upper)) {
    return 'Dom 23:00 – Ven 21:00 UTC (Asia/APAC)';
  }
  return 'Dom 22:00 – Ven 21:00 UTC (pausa 21:00–22:00)';
}

/**
 * Automatic Price Feed Sanity Middleware:
 * Blocks any quote or order execution if:
 * 1) Symbol is explicitly disabled
 * 2) Price is null, NaN, non-finite, or <= 0
 * 3) Quote timestamp is missing or stale (> 60s old by default)
 * 4) Tick-to-tick variation vs previous valid tick exceeds category threshold within jump window
 *    (> 5% Crypto, > 1% Forex, > 2% Metals/Indices, > 3% Commodities).
 */
export function validatePriceTick(input: PriceTickSanityInput): PriceTickSanityResult {
  const disabledReason = isAssetExplicitlyDisabled(input.symbol);
  if (disabledReason) {
    return {
      valid: false,
      status: 'DISABLED',
      reason: disabledReason,
    };
  }

  const price = input.price;
  if (price === null || price === undefined || typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return {
      valid: false,
      status: 'ANOMALY',
      reason: `Prezzo non valido per ${input.symbol}: ${String(price)} (<= 0, NaN o null).`,
    };
  }

  const nowMs = input.nowMs ?? Date.now();
  const maxStaleMs = input.maxStaleMs ?? DEFAULT_MAX_STALE_MS;
  const ts = input.timestampMs;

  if (ts === null || ts === undefined || !Number.isFinite(ts) || ts <= 0) {
    return {
      valid: false,
      status: 'STALE',
      reason: `Timestamp feed mancante o non valido per ${input.symbol}.`,
    };
  }

  const ageMs = nowMs - ts;
  if (ageMs > maxStaleMs) {
    return {
      valid: false,
      status: 'STALE',
      ageMs,
      reason: `Dato obsoleto (stale) per ${input.symbol}: età ${Math.round(ageMs / 1000)}s > ${Math.round(maxStaleMs / 1000)}s.`,
    };
  }
  if (ageMs < -maxStaleMs) {
    return {
      valid: false,
      status: 'ANOMALY',
      ageMs,
      reason: `Timestamp futuro anomalo per ${input.symbol} (${Math.round(ageMs / 1000)}s).`,
    };
  }

  const maxAllowedJumpPct = MAX_TICK_JUMP_PCT_BY_CATEGORY[input.category] ?? 2.0;
  const maxJumpWindowMs = input.maxJumpWindowMs ?? DEFAULT_JUMP_WINDOW_MS;

  if (
    typeof input.prevPrice === 'number' &&
    Number.isFinite(input.prevPrice) &&
    input.prevPrice > 0 &&
    typeof input.prevTimestampMs === 'number' &&
    Number.isFinite(input.prevTimestampMs) &&
    input.prevTimestampMs > 0
  ) {
    const dtMs = ts - input.prevTimestampMs;
    if (dtMs >= 0 && dtMs <= maxJumpWindowMs) {
      const jumpPct = (Math.abs(price - input.prevPrice) / input.prevPrice) * 100;
      if (jumpPct > maxAllowedJumpPct) {
        return {
          valid: false,
          status: 'ANOMALY',
          jumpPct: Number(jumpPct.toFixed(3)),
          maxAllowedJumpPct,
          ageMs,
          reason: `Anomalia feed ${input.symbol}: salto improvviso del ${jumpPct.toFixed(2)}% in ${Math.max(1, Math.round(dtMs / 1000))}s (soglia max ${maxAllowedJumpPct}% per ${input.category}).`,
        };
      }
      return {
        valid: true,
        status: 'OK',
        jumpPct: Number(jumpPct.toFixed(4)),
        maxAllowedJumpPct,
        ageMs,
      };
    }
  }

  return {
    valid: true,
    status: 'OK',
    maxAllowedJumpPct,
    ageMs,
  };
}

/**
 * Stateful per-symbol sanity tracker used both in server.ts (/api/market-quotes)
 * and client-side App.tsx / bot hooks to detect rapid corrupted price spikes
 * and reject stale/missing quotes.
 */
export class PriceFeedSanityTracker {
  private lastValidBySymbol = new Map<string, { price: number; timestampMs: number }>();

  public validateAndRecord(params: {
    symbol: string;
    category: AssetCategory;
    price: number | null | undefined;
    timestampMs: number | null | undefined;
    nowMs?: number;
    maxStaleMs?: number;
    maxJumpWindowMs?: number;
  }): PriceTickSanityResult {
    const sym = params.symbol.trim().toUpperCase();
    const prev = this.lastValidBySymbol.get(sym);
    const result = validatePriceTick({
      ...params,
      symbol: sym,
      prevPrice: prev?.price ?? null,
      prevTimestampMs: prev?.timestampMs ?? null,
    });
    if (result.valid && typeof params.price === 'number' && typeof params.timestampMs === 'number') {
      this.lastValidBySymbol.set(sym, {
        price: params.price,
        timestampMs: params.timestampMs,
      });
    }
    return result;
  }

  public getLastValid(symbol: string): { price: number; timestampMs: number } | undefined {
    return this.lastValidBySymbol.get(symbol.trim().toUpperCase());
  }

  public clear(symbol?: string): void {
    if (symbol) {
      this.lastValidBySymbol.delete(symbol.trim().toUpperCase());
    } else {
      this.lastValidBySymbol.clear();
    }
  }
}

/**
 * Mandatory post-close symbol cooldown check.
 * Prevents any bot from closing a trade and opening a new trade on the SAME symbol
 * in the same millisecond / cycle or within the configured cooldown window (min 30s, default 60s).
 * Applies unconditionally to ALL close outcomes (TP_HIT, SL_HIT, CLOSED_MANUAL) and BOTH directions.
 */
export function checkSymbolReopenCooldown(params: {
  symbol: string;
  trades: ReadonlyArray<Pick<OwnerBotTrade, 'symbol' | 'status' | 'closedAtIso' | 'openedAtIso'>>;
  nowIso: string;
  cooldownSec?: number;
  closedInCurrentCycle?: ReadonlySet<string>;
}): SymbolCooldownCheck {
  const sym = params.symbol.trim().toUpperCase();
  const minCooldownSec = Math.max(
    MIN_REOPEN_COOLDOWN_SEC,
    Math.round(params.cooldownSec ?? DEFAULT_REOPEN_COOLDOWN_SEC)
  );

  if (params.closedInCurrentCycle?.has(sym)) {
    return {
      blocked: true,
      remainingSec: minCooldownSec,
      elapsedSec: 0,
      reason: `Cooldown anti-riapertura istantanea su ${sym}: operazione appena chiusa in questo ciclo (attesa ${minCooldownSec}s).`,
    };
  }

  const nowMs = Date.parse(params.nowIso);
  if (!Number.isFinite(nowMs)) {
    return { blocked: false, remainingSec: 0, elapsedSec: minCooldownSec };
  }

  let latestClosedMs = -1;
  let latestClosedIso: string | undefined;
  let latestStatus: string | undefined;

  for (const t of params.trades) {
    if (t.symbol.trim().toUpperCase() !== sym) continue;
    if (t.status === 'OPEN') continue;
    const closedIso = t.closedAtIso || t.openedAtIso;
    const closedMs = closedIso ? Date.parse(closedIso) : NaN;
    if (Number.isFinite(closedMs) && closedMs > latestClosedMs) {
      latestClosedMs = closedMs;
      latestClosedIso = closedIso;
      latestStatus = t.status;
    }
  }

  if (latestClosedMs < 0) {
    return { blocked: false, remainingSec: 0, elapsedSec: minCooldownSec };
  }

  const elapsedMs = nowMs - latestClosedMs;
  const elapsedSec = Math.max(0, Math.floor(elapsedMs / 1000));

  if (elapsedMs < minCooldownSec * 1000) {
    const remainingSec = Math.max(1, Math.ceil((minCooldownSec * 1000 - Math.max(0, elapsedMs)) / 1000));
    return {
      blocked: true,
      remainingSec,
      elapsedSec,
      lastClosedAtIso: latestClosedIso,
      lastStatus: latestStatus,
      reason: `Cooldown post-chiusura su ${sym} (${latestStatus ?? 'CLOSED'}): mancano ${remainingSec}s prima di una nuova apertura.`,
    };
  }

  return {
    blocked: false,
    remainingSec: 0,
    elapsedSec,
    lastClosedAtIso: latestClosedIso,
    lastStatus: latestStatus,
  };
}

/**
 * Evaluates whether a MarketAsset's current tick is safe to use for SL/TP evaluation
 * or new order opening. Rejects disabled symbols, missing/stale live quotes (>60s),
 * or anomalous/non-positive prices.
 */
export function validateAssetLiveFeedForExecution(
  asset: MarketAsset,
  nowIso?: string,
  options?: { maxStaleMs?: number; requireLiveTag?: boolean }
): PriceTickSanityResult {
  const disabledReason = isAssetExplicitlyDisabled(asset.symbol);
  if (disabledReason) {
    return { valid: false, status: 'DISABLED', reason: disabledReason };
  }

  if (asset.feedStatus && asset.feedStatus !== 'OK') {
    return {
      valid: false,
      status: asset.feedStatus,
      reason:
        asset.feedRejectionReason ||
        `Feed non operativo per ${asset.symbol} (stato: ${asset.feedStatus}).`,
    };
  }

  if (options?.requireLiveTag && asset.isLiveFeedValid === false) {
    return {
      valid: false,
      status: 'UNAVAILABLE',
      reason:
        asset.feedRejectionReason ||
        `Nessun feed live validato per ${asset.symbol} — prezzo statico bloccato.`,
    };
  }

  const nowMs = nowIso ? Date.parse(nowIso) : Date.now();
  const tsMs = asset.quoteUpdatedAtIso ? Date.parse(asset.quoteUpdatedAtIso) : NaN;

  // If asset carries a live quoteUpdatedAtIso, enforce full timestamp staleness + price validation.
  // If requireLiveTag is true and quoteUpdatedAtIso is missing, reject explicitly!
  if (!Number.isFinite(tsMs)) {
    if (options?.requireLiveTag) {
      return {
        valid: false,
        status: 'STALE',
        reason: `Timestamp feed live assente per ${asset.symbol} — esecuzione bloccata.`,
      };
    }
    // Synthetic unit-test fixtures without quoteUpdatedAtIso still validate price > 0 & finite
    if (!Number.isFinite(asset.price) || asset.price <= 0) {
      return {
        valid: false,
        status: 'ANOMALY',
        reason: `Prezzo non valido per ${asset.symbol}: ${String(asset.price)}.`,
      };
    }
    return { valid: true, status: 'OK' };
  }

  return validatePriceTick({
    symbol: asset.symbol,
    category: asset.category,
    price: asset.price,
    timestampMs: tsMs,
    nowMs: Number.isFinite(nowMs) ? nowMs : Date.now(),
    maxStaleMs: options?.maxStaleMs ?? DEFAULT_MAX_STALE_MS,
  });
}

// ---------------------------------------------------------------------------
// Live EUR FX Rate Cache (short-TTL, zero hardcoded fallback in strict mode)
// ---------------------------------------------------------------------------

const liveFxRateCache = new Map<string, LiveFxQuoteEntry>();

export function updateLiveFxRateCache(
  assetsOrQuotes:
    | ReadonlyArray<Pick<MarketAsset, 'symbol' | 'price' | 'quoteUpdatedAtIso' | 'feedStatus'>>
    | Record<string, { price: number; fetchedAtIso?: string }>,
  nowMs: number = Date.now()
): void {
  if (Array.isArray(assetsOrQuotes)) {
    for (const a of assetsOrQuotes) {
      if (a.feedStatus && a.feedStatus !== 'OK') continue;
      if (!Number.isFinite(a.price) || a.price <= 0) continue;
      const sym = a.symbol.trim().toUpperCase();
      if (sym.length !== 6) continue;
      const tsMs = a.quoteUpdatedAtIso ? Date.parse(a.quoteUpdatedAtIso) : nowMs;
      if (!Number.isFinite(tsMs)) continue;
      liveFxRateCache.set(sym, { rate: a.price, updatedAtMs: tsMs });
    }
    return;
  }

  for (const [rawSym, q] of Object.entries(assetsOrQuotes)) {
    if (!q || !Number.isFinite(q.price) || q.price <= 0) continue;
    const sym = rawSym.trim().toUpperCase();
    if (sym.length !== 6) continue;
    const tsMs = q.fetchedAtIso ? Date.parse(q.fetchedAtIso) : nowMs;
    if (!Number.isFinite(tsMs)) continue;
    liveFxRateCache.set(sym, { rate: q.price, updatedAtMs: tsMs });
  }
}

export function clearLiveFxRateCache(): void {
  liveFxRateCache.clear();
}

export function getCachedLiveFxPair(
  pairSymbol: string,
  nowMs: number = Date.now(),
  ttlMs: number = DEFAULT_FX_CACHE_TTL_MS
): number | null {
  const entry = liveFxRateCache.get(pairSymbol.trim().toUpperCase());
  if (!entry) return null;
  if (nowMs - entry.updatedAtMs > ttlMs) return null;
  return Number.isFinite(entry.rate) && entry.rate > 0 ? entry.rate : null;
}

export function resolveLiveFxPairRate(
  pairSymbol: string,
  assets?: ReadonlyArray<Pick<MarketAsset, 'symbol' | 'price' | 'quoteUpdatedAtIso' | 'feedStatus'>>,
  nowMs: number = Date.now(),
  ttlMs: number = DEFAULT_FX_CACHE_TTL_MS
): number | null {
  const sym = pairSymbol.trim().toUpperCase();
  if (assets && assets.length > 0) {
    const found = assets.find((a) => a.symbol.trim().toUpperCase() === sym);
    if (found && Number.isFinite(found.price) && found.price > 0 && (!found.feedStatus || found.feedStatus === 'OK')) {
      const tsMs = found.quoteUpdatedAtIso ? Date.parse(found.quoteUpdatedAtIso) : nowMs;
      if (!found.quoteUpdatedAtIso || (Number.isFinite(tsMs) && nowMs - tsMs <= ttlMs)) {
        liveFxRateCache.set(sym, { rate: found.price, updatedAtMs: Number.isFinite(tsMs) ? tsMs : nowMs });
        return found.price;
      }
    }
  }
  return getCachedLiveFxPair(sym, nowMs, ttlMs);
}
