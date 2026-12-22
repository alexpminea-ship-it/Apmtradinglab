import type {
  AppLanguage,
  CandleBar,
  JournalEntry,
  MarketAsset,
  MarketCategory,
  OwnerBotTrade,
  TechnicalCondition,
  TechnicalStructure,
  Timeframe,
} from '../types/trading.ts';
import { getTranslations } from '../i18n/translations.ts';
import {
  DEFAULT_FX_CACHE_TTL_MS,
  resolveLiveFxPairRate,
  updateLiveFxRateCache,
} from './marketGuard.ts';

export interface PositionCalculationInput {
  capitalEur: number;
  riskPct: number;
  entryPrice: number;
  stopLossPrice: number;
  targetPrice: number;
  assetCategory: MarketAsset['category'];
  contractSize: number;
  lang?: AppLanguage;
  quoteToEurRate?: number;
  pipSize?: number;
}

export interface PositionCalculationResult {
  valid: boolean;
  error?: string;
  direction: 'Rialzista' | 'Ribassista';
  riskAmountEur: number;
  stopDistance: number;
  stopDistancePct: number;
  rewardDistance: number;
  rrRatio: number;
  units: number;
  standardLots: number;
  microLots: number;
  potentialProfitEur: number;
  breakevenWinRatePct: number;
  stopPips?: number;
  targetPips?: number;
  pipValuePerLotEur?: number;
  positionPipValueEur?: number;
}

export function calculatePositionSize(
  input: PositionCalculationInput
): PositionCalculationResult {
  const {
    capitalEur,
    riskPct,
    entryPrice,
    stopLossPrice,
    targetPrice,
    contractSize,
    lang = 'it',
    quoteToEurRate = 1,
    pipSize,
  } = input;
  const errs = getTranslations(lang).calculator.errors;

  if (!Number.isFinite(capitalEur) || capitalEur <= 0) {
    return {
      valid: false,
      error: errs.invalidCapital,
      direction: 'Rialzista',
      riskAmountEur: 0,
      stopDistance: 0,
      stopDistancePct: 0,
      rewardDistance: 0,
      rrRatio: 0,
      units: 0,
      standardLots: 0,
      microLots: 0,
      potentialProfitEur: 0,
      breakevenWinRatePct: 0,
    };
  }

  if (!Number.isFinite(riskPct) || riskPct <= 0 || riskPct > 100) {
    return {
      valid: false,
      error: errs.invalidRisk,
      direction: 'Rialzista',
      riskAmountEur: 0,
      stopDistance: 0,
      stopDistancePct: 0,
      rewardDistance: 0,
      rrRatio: 0,
      units: 0,
      standardLots: 0,
      microLots: 0,
      potentialProfitEur: 0,
      breakevenWinRatePct: 0,
    };
  }

  if (
    !Number.isFinite(entryPrice) ||
    !Number.isFinite(stopLossPrice) ||
    !Number.isFinite(targetPrice) ||
    entryPrice <= 0 ||
    stopLossPrice <= 0 ||
    targetPrice <= 0
  ) {
    return {
      valid: false,
      error: errs.invalidPrices,
      direction: 'Rialzista',
      riskAmountEur: 0,
      stopDistance: 0,
      stopDistancePct: 0,
      rewardDistance: 0,
      rrRatio: 0,
      units: 0,
      standardLots: 0,
      microLots: 0,
      potentialProfitEur: 0,
      breakevenWinRatePct: 0,
    };
  }

  const stopDistance = Math.abs(entryPrice - stopLossPrice);
  if (stopDistance === 0) {
    return {
      valid: false,
      error: errs.zeroStopDistance,
      direction: 'Rialzista',
      riskAmountEur: 0,
      stopDistance: 0,
      stopDistancePct: 0,
      rewardDistance: 0,
      rrRatio: 0,
      units: 0,
      standardLots: 0,
      microLots: 0,
      potentialProfitEur: 0,
      breakevenWinRatePct: 0,
    };
  }

  const direction: 'Rialzista' | 'Ribassista' =
    entryPrice > stopLossPrice ? 'Rialzista' : 'Ribassista';

  if (direction === 'Rialzista' && targetPrice <= entryPrice) {
    return {
      valid: false,
      error: errs.invalidBullishTarget,
      direction,
      riskAmountEur: 0,
      stopDistance: 0,
      stopDistancePct: 0,
      rewardDistance: 0,
      rrRatio: 0,
      units: 0,
      standardLots: 0,
      microLots: 0,
      potentialProfitEur: 0,
      breakevenWinRatePct: 0,
    };
  }

  if (direction === 'Ribassista' && targetPrice >= entryPrice) {
    return {
      valid: false,
      error: errs.invalidBearishTarget,
      direction,
      riskAmountEur: 0,
      stopDistance: 0,
      stopDistancePct: 0,
      rewardDistance: 0,
      rrRatio: 0,
      units: 0,
      standardLots: 0,
      microLots: 0,
      potentialProfitEur: 0,
      breakevenWinRatePct: 0,
    };
  }

  const riskAmountEur = (capitalEur * riskPct) / 100;
  const rewardDistance = Math.abs(targetPrice - entryPrice);
  const rrRatio = rewardDistance / stopDistance;
  const stopDistancePct = (stopDistance / entryPrice) * 100;

  const safeQuoteToEur =
    Number.isFinite(quoteToEurRate) && quoteToEurRate > 0 ? quoteToEurRate : 1;
  const riskAmountQuote = riskAmountEur / safeQuoteToEur;
  const units = riskAmountQuote / stopDistance;
  const safeContract = contractSize > 0 ? contractSize : 1;
  const standardLots = units / safeContract;
  const microLots = standardLots * 100;
  const potentialProfitEur = riskAmountEur * rrRatio;
  const breakevenWinRatePct = (1 / (1 + rrRatio)) * 100;

  const safePipSize =
    pipSize && Number.isFinite(pipSize) && pipSize > 0
      ? pipSize
      : input.assetCategory === 'Forex'
        ? entryPrice >= 20
          ? 0.01
          : 0.0001
        : Math.max(0.0001, Math.pow(10, -Math.min(4, Math.max(0, 2))));

  const stopPips = Number((stopDistance / safePipSize).toFixed(1));
  const targetPips = Number((rewardDistance / safePipSize).toFixed(1));
  const pipValuePerLotEur = safePipSize * safeContract * safeQuoteToEur;
  const positionPipValueEur = pipValuePerLotEur * standardLots;

  return {
    valid: true,
    direction,
    riskAmountEur,
    stopDistance,
    stopDistancePct,
    rewardDistance,
    rrRatio,
    units,
    standardLots,
    microLots,
    potentialProfitEur,
    breakevenWinRatePct,
    stopPips,
    targetPips,
    pipValuePerLotEur,
    positionPipValueEur,
  };
}

export interface SimulationPoint {
  tradeIndex: number;
  capital: number;
  outcome: 'start' | 'win' | 'loss';
  drawdownPct: number;
}

export interface TradeSimulationResult {
  points: SimulationPoint[];
  finalCapital: number;
  netReturnPct: number;
  maxDrawdownPct: number;
  winsCount: number;
  lossesCount: number;
  expectancyR: number;
  maxConsecutiveLosses: number;
}

/**
 * Deterministic PRNG (Mulberry32) so 50-trade educational simulation is reproducible
 * for identical inputs while showing realistic win/loss sequence variance.
 */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function runTradeSimulation(params: {
  initialCapital: number;
  riskPct: number;
  winRatePct: number;
  avgRR: number;
  tradesCount?: number;
  seed?: number;
}): TradeSimulationResult {
  const {
    initialCapital,
    riskPct,
    winRatePct,
    avgRR,
    tradesCount = 50,
    seed = 42,
  } = params;

  const safeCapital = Math.max(1, initialCapital);
  const safeRisk = Math.min(25, Math.max(0.1, riskPct));
  const safeWinRate = Math.min(95, Math.max(5, winRatePct));
  const safeRR = Math.min(15, Math.max(0.2, avgRR));

  const rng = mulberry32(
    Math.round(seed + safeWinRate * 13 + safeRR * 37 + safeRisk * 7)
  );

  let capital = safeCapital;
  let peak = safeCapital;
  let maxDrawdownPct = 0;
  let winsCount = 0;
  let lossesCount = 0;
  let consecutiveLosses = 0;
  let maxConsecutiveLosses = 0;

  const points: SimulationPoint[] = [
    { tradeIndex: 0, capital: safeCapital, outcome: 'start', drawdownPct: 0 },
  ];

  // Build balanced shuffled sequence matching exact target win count
  const targetWins = Math.round((safeWinRate / 100) * tradesCount);
  const outcomes: Array<'win' | 'loss'> = [];
  for (let i = 0; i < tradesCount; i++) {
    outcomes.push(i < targetWins ? 'win' : 'loss');
  }
  for (let i = outcomes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = outcomes[i];
    outcomes[i] = outcomes[j];
    outcomes[j] = tmp;
  }

  for (let i = 0; i < tradesCount; i++) {
    const outcome = outcomes[i];
    const riskEur = capital * (safeRisk / 100);
    if (outcome === 'win') {
      capital += riskEur * safeRR;
      winsCount += 1;
      consecutiveLosses = 0;
    } else {
      capital = Math.max(0, capital - riskEur);
      lossesCount += 1;
      consecutiveLosses += 1;
      if (consecutiveLosses > maxConsecutiveLosses) {
        maxConsecutiveLosses = consecutiveLosses;
      }
    }
    if (capital > peak) {
      peak = capital;
    }
    const drawdownPct = peak > 0 ? ((peak - capital) / peak) * 100 : 0;
    if (drawdownPct > maxDrawdownPct) {
      maxDrawdownPct = drawdownPct;
    }
    points.push({
      tradeIndex: i + 1,
      capital,
      outcome,
      drawdownPct,
    });
  }

  const pWin = safeWinRate / 100;
  const expectancyR = pWin * safeRR - (1 - pWin) * 1;
  const netReturnPct = ((capital - safeCapital) / safeCapital) * 100;

  return {
    points,
    finalCapital: capital,
    netReturnPct,
    maxDrawdownPct,
    winsCount,
    lossesCount,
    expectancyR,
    maxConsecutiveLosses,
  };
}

export function computeConfluenceScore(
  conditions: TechnicalCondition[],
  lang: AppLanguage = 'it'
): {
  metCount: number;
  totalCount: number;
  label: string;
} {
  const totalCount = conditions.length;
  const metCount = conditions.filter((c) => c.met).length;
  const tr = getTranslations(lang).confluence;
  let label = tr.lowConfluence;
  if (metCount >= 4) {
    label = tr.highConfluence;
  } else if (metCount === 3) {
    label = tr.modConfluence;
  }
  return { metCount, totalCount, label };
}

export function filterScannerAssets(
  assets: MarketAsset[],
  filters: {
    market: MarketCategory;
    timeframe: Timeframe | 'Tutti';
    structure: TechnicalStructure | 'Tutte';
    searchQuery?: string;
  }
): MarketAsset[] {
  const q = (filters.searchQuery ?? '').trim().toLowerCase();
  return assets.filter((asset) => {
    if (filters.market !== 'Tutti' && asset.category !== filters.market) {
      return false;
    }
    if (filters.timeframe !== 'Tutti' && asset.timeframe !== filters.timeframe) {
      return false;
    }
    if (filters.structure !== 'Tutte' && asset.structure !== filters.structure) {
      return false;
    }
    if (q.length > 0) {
      const matchSymbol = asset.symbol.toLowerCase().includes(q);
      const matchName = asset.name.toLowerCase().includes(q);
      if (!matchSymbol && !matchName) {
        return false;
      }
    }
    return true;
  });
}

export function calculateEMA(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const ema: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    ema.push(values[i] * k + ema[i - 1] * (1 - k));
  }
  return ema;
}

export function calculateVWAP(bars: CandleBar[]): number[] {
  let cumulativePV = 0;
  let cumulativeVol = 0;
  return bars.map((bar) => {
    const typicalPrice = (bar.high + bar.low + bar.close) / 3;
    cumulativePV += typicalPrice * bar.volume;
    cumulativeVol += bar.volume;
    return cumulativeVol > 0 ? cumulativePV / cumulativeVol : bar.close;
  });
}

export function calculateRSI(closes: number[], period = 14): number[] {
  if (closes.length === 0) return [];
  const rsi: number[] = new Array(closes.length).fill(50);
  if (closes.length <= period) return rsi;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss += Math.abs(diff);
  }
  avgGain /= period;
  avgLoss /= period;

  rsi[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    rsi[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }

  return rsi;
}

export function getPipSize(
  asset: Pick<MarketAsset, 'symbol' | 'category' | 'decimals'>
): number {
  const sym = asset.symbol.toUpperCase();
  if (asset.category === 'Forex') {
    return sym.includes('JPY') ? 0.01 : 0.0001;
  }
  if (asset.category === 'Metalli') {
    if (sym === 'XAGUSD') return 0.01;
    return 0.1;
  }
  if (asset.category === 'Materie Prime') {
    if (sym === 'COCOA' || asset.decimals === 0) return 1;
    if (asset.decimals >= 3) return 0.001;
    if (asset.decimals === 2) return 0.01;
    return 0.1;
  }
  if (asset.category === 'Crypto') {
    if (sym === 'BTCUSD' || sym === 'BTCJPY' || sym === 'ETHJPY' || sym === 'BCHJPY' || sym === 'LTCJPY') {
      return 1;
    }
    if (sym === 'ETHUSD') return 0.1;
    if (asset.decimals <= 1) return 1;
    if (asset.decimals === 2) return 0.01;
    if (asset.decimals === 3) return 0.001;
    if (asset.decimals === 4) return 0.0001;
    return 0.00001;
  }
  // Azioni & Indici
  if (sym === 'VIX' || sym === 'USDINDEX') {
    return 0.01;
  }
  if (
    asset.decimals === 0 ||
    sym === 'US500' ||
    sym === 'SP500' ||
    sym === 'NAS100' ||
    sym === 'NASDAQ' ||
    sym === 'US30' ||
    sym === 'DJ30' ||
    sym === 'DAX40' ||
    sym === 'FT100' ||
    sym === 'CAC40' ||
    sym === 'CHINA50' ||
    sym === 'EUSTX50' ||
    sym === 'HSI' ||
    sym === 'NK225' ||
    sym === 'SPI200'
  ) {
    return 1;
  }
  return 0.01;
}

export function getQuoteCurrency(symbol: string): string {
  const sym = symbol.toUpperCase();
  if (sym === 'COFFEE') return 'USX';
  if (sym === 'DAX40' || sym === 'CAC40' || sym === 'EUSTX50') return 'EUR';
  if (sym === 'FT100') return 'GBP';
  if (sym === 'SPI200') return 'AUD';
  if (sym === 'NK225') return 'JPY';
  if (sym === 'HSI') return 'HKD';

  if (sym.length === 6 && /^[A-Z]{6}$/.test(sym)) {
    const knownFiat = [
      'USD',
      'EUR',
      'GBP',
      'JPY',
      'CHF',
      'CAD',
      'AUD',
      'NZD',
      'HKD',
      'SGD',
      'CNH',
      'MXN',
      'NOK',
      'SEK',
      'ZAR',
      'TRY',
      'PLN',
    ];
    const base = sym.slice(0, 3);
    const quote = sym.slice(3, 6);
    if (
      knownFiat.includes(quote) &&
      (knownFiat.includes(base) ||
        base === 'XAU' ||
        base === 'XAG' ||
        base === 'XPT' ||
        base === 'XPD' ||
        quote === 'JPY')
    ) {
      return quote;
    }
  }
  return 'USD';
}

export interface LiveQuoteToEurResolution {
  ok: boolean;
  rate: number | null;
  quoteCurrency: string;
  source: 'identity' | 'live_feed' | 'live_cache' | 'missing';
  reason?: string;
}

/**
 * Resolves the live quote-currency -> EUR conversion rate ONLY from live feed quotes
 * or the short-TTL live FX cache (60s). Zero hardcoded static exchange rates.
 */
export function getLiveQuoteToEurRateStrict(
  symbol: string,
  assets: ReadonlyArray<Pick<MarketAsset, 'symbol' | 'price' | 'quoteUpdatedAtIso' | 'feedStatus'>> = [],
  nowMs: number = Date.now(),
  ttlMs: number = DEFAULT_FX_CACHE_TTL_MS
): LiveQuoteToEurResolution {
  const quoteCcy = getQuoteCurrency(symbol);
  if (quoteCcy === 'EUR') {
    return { ok: true, rate: 1, quoteCurrency: 'EUR', source: 'identity' };
  }

  if (assets.length > 0) {
    updateLiveFxRateCache(assets, nowMs);
  }

  const hasDirectLive = (pair: string) =>
    assets.some(
      (a) =>
        a.symbol.toUpperCase() === pair &&
        Number.isFinite(a.price) &&
        a.price > 0 &&
        (!a.feedStatus || a.feedStatus === 'OK')
    );

  const pairRate = (pair: string): { val: number | null; fromLive: boolean } => {
    const val = resolveLiveFxPairRate(pair, assets, nowMs, ttlMs);
    return { val, fromLive: val !== null && hasDirectLive(pair) };
  };

  const eurUsd = pairRate('EURUSD');

  if (quoteCcy === 'USD' || quoteCcy === 'USDT' || quoteCcy === 'USDC') {
    if (eurUsd.val && eurUsd.val > 0) {
      return {
        ok: true,
        rate: 1 / eurUsd.val,
        quoteCurrency: quoteCcy,
        source: eurUsd.fromLive ? 'live_feed' : 'live_cache',
      };
    }
    return {
      ok: false,
      rate: null,
      quoteCurrency: quoteCcy,
      source: 'missing',
      reason: 'Tasso di cambio live EURUSD non disponibile o obsoleto (>60s).',
    };
  }

  if (quoteCcy === 'USX') {
    if (eurUsd.val && eurUsd.val > 0) {
      return {
        ok: true,
        rate: 0.01 / eurUsd.val,
        quoteCurrency: 'USX',
        source: eurUsd.fromLive ? 'live_feed' : 'live_cache',
      };
    }
    return {
      ok: false,
      rate: null,
      quoteCurrency: 'USX',
      source: 'missing',
      reason: 'Tasso di cambio live EURUSD non disponibile per conversione USX -> EUR.',
    };
  }

  // Try direct EUR<CCY> quote first (e.g. EURJPY, EURGBP, EURCHF, EURCAD, EURAUD, EURNZD, EURNOK, EURSEK, EURPLN)
  const directEurCross = pairRate(`EUR${quoteCcy}`);
  if (directEurCross.val && directEurCross.val > 0) {
    return {
      ok: true,
      rate: 1 / directEurCross.val,
      quoteCurrency: quoteCcy,
      source: directEurCross.fromLive ? 'live_feed' : 'live_cache',
    };
  }

  // Try triangulating via live EURUSD + live USD<CCY> or <CCY>USD
  if (eurUsd.val && eurUsd.val > 0) {
    const ccyUsd = pairRate(`${quoteCcy}USD`);
    if (ccyUsd.val && ccyUsd.val > 0) {
      // 1 CCY = ccyUsd USD = (ccyUsd / eurUsd) EUR
      return {
        ok: true,
        rate: ccyUsd.val / eurUsd.val,
        quoteCurrency: quoteCcy,
        source: eurUsd.fromLive && ccyUsd.fromLive ? 'live_feed' : 'live_cache',
      };
    }
    const usdCcy = pairRate(`USD${quoteCcy}`);
    if (usdCcy.val && usdCcy.val > 0) {
      // 1 EUR = eurUsd USD = (eurUsd * usdCcy) CCY -> 1 CCY = 1 / (eurUsd * usdCcy) EUR
      return {
        ok: true,
        rate: 1 / (eurUsd.val * usdCcy.val),
        quoteCurrency: quoteCcy,
        source: eurUsd.fromLive && usdCcy.fromLive ? 'live_feed' : 'live_cache',
      };
    }
  }

  return {
    ok: false,
    rate: null,
    quoteCurrency: quoteCcy,
    source: 'missing',
    reason: `Tasso di cambio live ${quoteCcy}/EUR non disponibile (nessun feed EUR${quoteCcy} o triangolazione EURUSD live).`,
  };
}

export function getQuoteToEurRate(
  symbol: string,
  assets: Array<Pick<MarketAsset, 'symbol' | 'price' | 'quoteUpdatedAtIso' | 'feedStatus'>> = [],
  options?: { strict?: boolean; nowMs?: number; ttlMs?: number }
): number {
  const res = getLiveQuoteToEurRateStrict(
    symbol,
    assets,
    options?.nowMs ?? Date.now(),
    options?.ttlMs ?? DEFAULT_FX_CACHE_TTL_MS
  );
  if (res.ok && res.rate !== null && Number.isFinite(res.rate) && res.rate > 0) {
    return res.rate;
  }
  if (options?.strict) {
    throw new Error(res.reason || `Live FX rate unavailable for ${symbol}`);
  }
  // If strict mode is not enabled (e.g. isolated UI preview before first live quote),
  // avoid silently inventing fake FX ratios: return 1 only when EUR-equivalent or throw in live execution.
  const eurUsdFallback = resolveLiveFxPairRate('EURUSD', assets, options?.nowMs ?? Date.now(), 86_400_000);
  if (eurUsdFallback && eurUsdFallback > 0) {
    return res.quoteCurrency === 'USX' ? 0.01 / eurUsdFallback : 1 / eurUsdFallback;
  }
  return 1;
}

export function calculatePipsDistance(
  asset: Pick<MarketAsset, 'symbol' | 'category' | 'decimals'>,
  entryPrice: number,
  comparePrice: number,
  direction: 'Rialzista' | 'Ribassista'
): number {
  if (
    !Number.isFinite(entryPrice) ||
    !Number.isFinite(comparePrice) ||
    entryPrice <= 0 ||
    comparePrice <= 0
  ) {
    return 0;
  }
  const pipSize = getPipSize(asset);
  const signedDiff =
    direction === 'Rialzista'
      ? comparePrice - entryPrice
      : entryPrice - comparePrice;
  return Number((signedDiff / pipSize).toFixed(1));
}

export interface TradeFinancialsInput {
  asset: Pick<MarketAsset, 'symbol' | 'category' | 'decimals' | 'contractSize'>;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  comparePrice: number;
  stopLoss?: number;
  takeProfit?: number;
  lots: number;
  assets?: Array<Pick<MarketAsset, 'symbol' | 'price'>>;
}

export interface TradeFinancialsResult {
  pipSize: number;
  quoteCurrency: string;
  quoteToEurRate: number;
  pips: number;
  slPips: number;
  tpPips: number;
  pipValuePerLotEur: number;
  positionPipValueEur: number;
  pnlEur: number;
  plannedRR: number;
  realizedRR: number;
}

export function calculateTradeFinancials(
  input: TradeFinancialsInput
): TradeFinancialsResult {
  const {
    asset,
    direction,
    entryPrice,
    comparePrice,
    stopLoss = 0,
    takeProfit = 0,
    lots,
    assets = [],
  } = input;

  const pipSize = getPipSize(asset);
  const quoteCurrency = getQuoteCurrency(asset.symbol);
  const quoteToEurRate = getQuoteToEurRate(asset.symbol, assets);
  const contractSize = asset.contractSize > 0 ? asset.contractSize : 1;
  const safeLots = Number.isFinite(lots) && lots > 0 ? lots : 0;

  const hasValidCompare =
    Number.isFinite(entryPrice) &&
    entryPrice > 0 &&
    Number.isFinite(comparePrice) &&
    comparePrice > 0;

  const signedDiff = hasValidCompare
    ? direction === 'Rialzista'
      ? comparePrice - entryPrice
      : entryPrice - comparePrice
    : 0;

  const pips = Number((signedDiff / pipSize).toFixed(1));
  const pipValuePerLotEur = pipSize * contractSize * quoteToEurRate;
  const positionPipValueEur = pipValuePerLotEur * safeLots;
  const pnlEur = Number((signedDiff * safeLots * contractSize * quoteToEurRate).toFixed(2));

  const slPips =
    Number.isFinite(entryPrice) &&
    entryPrice > 0 &&
    Number.isFinite(stopLoss) &&
    stopLoss > 0
      ? Number((Math.abs(entryPrice - stopLoss) / pipSize).toFixed(1))
      : 0;

  const tpPips =
    Number.isFinite(entryPrice) &&
    entryPrice > 0 &&
    Number.isFinite(takeProfit) &&
    takeProfit > 0
      ? Number((Math.abs(takeProfit - entryPrice) / pipSize).toFixed(1))
      : 0;

  const plannedRR =
    slPips > 0 && tpPips > 0 ? Number((tpPips / slPips).toFixed(2)) : 0;

  const realizedRR =
    slPips > 0 && hasValidCompare ? Number((pips / slPips).toFixed(2)) : 0;

  return {
    pipSize,
    quoteCurrency,
    quoteToEurRate,
    pips,
    slPips,
    tpPips,
    pipValuePerLotEur,
    positionPipValueEur,
    pnlEur,
    plannedRR,
    realizedRR,
  };
}

export interface LiveSlTpStatus {
  livePrice: number;
  floatingPips: number;
  floatingPnlEur: number;
  floatingRR: number;
  slPips: number;
  tpPips: number;
  status: 'tp_hit' | 'sl_hit' | 'in_profit' | 'in_drawdown' | 'at_entry';
  /** 0 = at/beyond SL, 100 = at/beyond TP */
  progressPct: number;
  /** Position of entry price between SL (0) and TP (100) */
  entryMarkerPct: number;
  distanceToTpPips: number;
  distanceToSlPips: number;
}

export function evaluateLiveSlTpStatus(params: {
  entry: Pick<
    JournalEntry,
    'symbol' | 'market' | 'direction' | 'entryPrice' | 'stopLoss' | 'takeProfit' | 'sizeUnits'
  >;
  asset: MarketAsset;
  assets: MarketAsset[];
}): LiveSlTpStatus {
  const { entry, asset, assets } = params;
  const livePrice = asset.price;
  const fin = calculateTradeFinancials({
    asset,
    direction: entry.direction,
    entryPrice: entry.entryPrice,
    comparePrice: livePrice,
    stopLoss: entry.stopLoss,
    takeProfit: entry.takeProfit,
    lots: entry.sizeUnits,
    assets,
  });

  const isLong = entry.direction === 'Rialzista';
  const hasSl = Number.isFinite(entry.stopLoss) && entry.stopLoss > 0;
  const hasTp = Number.isFinite(entry.takeProfit) && entry.takeProfit > 0;

  const tpHit = hasTp
    ? isLong
      ? livePrice >= entry.takeProfit
      : livePrice <= entry.takeProfit
    : false;

  const slHit = hasSl
    ? isLong
      ? livePrice <= entry.stopLoss
      : livePrice >= entry.stopLoss
    : false;

  let status: LiveSlTpStatus['status'] = 'at_entry';
  if (tpHit) status = 'tp_hit';
  else if (slHit) status = 'sl_hit';
  else if (fin.pips > 0.05) status = 'in_profit';
  else if (fin.pips < -0.05) status = 'in_drawdown';

  let progressPct = 50;
  let entryMarkerPct = 50;

  if (hasSl && hasTp && Math.abs(entry.takeProfit - entry.stopLoss) > 0) {
    if (isLong) {
      const span = entry.takeProfit - entry.stopLoss;
      progressPct = ((livePrice - entry.stopLoss) / span) * 100;
      entryMarkerPct = ((entry.entryPrice - entry.stopLoss) / span) * 100;
    } else {
      const span = entry.stopLoss - entry.takeProfit;
      progressPct = ((entry.stopLoss - livePrice) / span) * 100;
      entryMarkerPct = ((entry.stopLoss - entry.entryPrice) / span) * 100;
    }
  } else if (fin.pips > 0) {
    progressPct = Math.min(95, 50 + Math.min(45, fin.pips));
  } else if (fin.pips < 0) {
    progressPct = Math.max(5, 50 - Math.min(45, Math.abs(fin.pips)));
  }

  progressPct = Math.max(0, Math.min(100, Number(progressPct.toFixed(1))));
  entryMarkerPct = Math.max(8, Math.min(92, Number(entryMarkerPct.toFixed(1))));

  const pipSize = fin.pipSize;
  const distanceToTpPips = hasTp
    ? Number(
        (
          (isLong
            ? entry.takeProfit - livePrice
            : livePrice - entry.takeProfit) / pipSize
        ).toFixed(1)
      )
    : 0;
  const distanceToSlPips = hasSl
    ? Number(
        (
          (isLong
            ? livePrice - entry.stopLoss
            : entry.stopLoss - livePrice) / pipSize
        ).toFixed(1)
      )
    : 0;

  return {
    livePrice,
    floatingPips: fin.pips,
    floatingPnlEur: fin.pnlEur,
    floatingRR: fin.realizedRR,
    slPips: fin.slPips,
    tpPips: fin.tpPips,
    status,
    progressPct,
    entryMarkerPct,
    distanceToTpPips,
    distanceToSlPips,
  };
}

export interface CalendarDayCell {
  dateIso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  tradesCount: number;
  netPnlEur: number;
  netPips: number;
  winsCount: number;
  lossesCount: number;
  openCount: number;
}

export interface MonthlyCalendarSummary {
  year: number;
  monthIndex: number;
  cells: CalendarDayCell[];
  monthPnlEur: number;
  monthPips: number;
  totalTrades: number;
  greenDays: number;
  redDays: number;
  winRatePct: number;
}

export function buildMonthlyCalendarGrid(
  entries: JournalEntry[],
  year: number,
  monthIndex: number
): MonthlyCalendarSummary {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDay.getUTCDay() + 6) % 7;

  const byDate = new Map<string, JournalEntry[]>();
  for (const e of entries) {
    const key = e.dateIso.slice(0, 10);
    const list = byDate.get(key) ?? [];
    list.push(e);
    byDate.set(key, list);
  }

  const cells: CalendarDayCell[] = [];
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  let monthPnlEur = 0;
  let monthPips = 0;
  let totalTrades = 0;
  let closedWins = 0;
  let closedTotal = 0;
  let greenDays = 0;
  let redDays = 0;

  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    const cellDate = new Date(Date.UTC(year, monthIndex, dayNum));
    const y = cellDate.getUTCFullYear();
    const m = String(cellDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cellDate.getUTCDate()).padStart(2, '0');
    const dateIso = `${y}-${m}-${d}`;
    const inCurrentMonth =
      cellDate.getUTCFullYear() === year &&
      cellDate.getUTCMonth() === monthIndex;

    const dayEntries = byDate.get(dateIso) ?? [];
    let netPnl = 0;
    let netPips = 0;
    let winsCount = 0;
    let lossesCount = 0;
    let openCount = 0;

    for (const tr of dayEntries) {
      netPnl += tr.pnlEur;
      netPips += tr.pips ?? 0;
      if (tr.outcome === 'Profitto') winsCount += 1;
      else if (tr.outcome === 'Perdita') lossesCount += 1;
      else openCount += 1;
    }

    netPnl = Number(netPnl.toFixed(2));
    netPips = Number(netPips.toFixed(1));

    if (inCurrentMonth && dayEntries.length > 0) {
      monthPnlEur += netPnl;
      monthPips += netPips;
      totalTrades += dayEntries.length;
      closedWins += winsCount;
      closedTotal += winsCount + lossesCount;
      if (netPnl > 0) greenDays += 1;
      else if (netPnl < 0) redDays += 1;
    }

    cells.push({
      dateIso,
      dayNumber: cellDate.getUTCDate(),
      inCurrentMonth,
      tradesCount: dayEntries.length,
      netPnlEur: netPnl,
      netPips,
      winsCount,
      lossesCount,
      openCount,
    });
  }

  return {
    year,
    monthIndex,
    cells,
    monthPnlEur: Number(monthPnlEur.toFixed(2)),
    monthPips: Number(monthPips.toFixed(1)),
    totalTrades,
    greenDays,
    redDays,
    winRatePct: closedTotal > 0 ? Number(((closedWins / closedTotal) * 100).toFixed(1)) : 0,
  };
}

export function getBotTradeCalendarDateKey(
  trade: Pick<OwnerBotTrade, 'status' | 'openedAtIso' | 'closedAtIso'>
): string {
  const iso =
    trade.status !== 'OPEN'
      ? trade.closedAtIso || trade.openedAtIso
      : trade.openedAtIso;
  return (iso || new Date().toISOString()).slice(0, 10);
}

export function mapBotTradesToCalendarEntries(
  trades: OwnerBotTrade[]
): JournalEntry[] {
  return trades
    .filter((tr) => tr.status !== 'OPEN')
    .map((tr) => {
      const outcome: JournalEntry['outcome'] =
        tr.pnlEur > 0 || (tr.status === 'TP_HIT' && tr.pnlEur >= 0)
          ? 'Profitto'
          : 'Perdita';
      return {
        id: tr.id,
        symbol: tr.symbol,
        market: tr.market,
        timeframe: tr.timeframe,
        direction: tr.direction,
        entryPrice: tr.entryPrice,
        exitPrice: tr.exitPrice,
        stopLoss: tr.stopLoss,
        takeProfit: tr.takeProfit,
        sizeUnits: tr.lots,
        pips: tr.pips,
        pnlEur: tr.pnlEur,
        rrAchieved: tr.plannedRR,
        outcome,
        emotion: 'Disciplinato',
        notes: tr.rationale,
        dateIso: tr.closedAtIso || tr.openedAtIso || new Date().toISOString(),
      };
    });
}
