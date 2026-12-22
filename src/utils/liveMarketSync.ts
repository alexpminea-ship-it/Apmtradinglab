import type {
  AppLanguage,
  CandleBar,
  MarketAsset,
  ScenarioBias,
  TechnicalCondition,
  TechnicalStructure,
  Timeframe,
} from '../types/trading.ts';
import { calculateEMA, calculateRSI } from './calculations.ts';

import { isAssetExplicitlyDisabled, type MarketFeedStatus } from './marketGuard.ts';

export interface LiveQuoteInput {
  price: number;
  changePct24h: number;
  ema20?: number;
  ema50?: number;
  rsi14?: number;
  bars?: CandleBar[];
  fetchedAtIso?: string;
  quoteCurrency?: string;
  source?: string;
}

export function markAssetFeedUnavailable(
  baseAsset: MarketAsset,
  status: Exclude<MarketFeedStatus, 'OK'> = 'UNAVAILABLE',
  reason?: string
): MarketAsset {
  return {
    ...baseAsset,
    isLiveFeedValid: false,
    feedStatus: status,
    feedRejectionReason:
      reason ||
      baseAsset.feedRejectionReason ||
      `Feed live non disponibile per ${baseAsset.symbol} (${status}).`,
  };
}

export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function buildDynamicConditionsAndNote(
  asset: MarketAsset,
  lang: AppLanguage = 'it'
): {
  conditions: TechnicalCondition[];
  educationalNote: string;
} {
  const fmt = (n: number) => n.toFixed(asset.decimals);
  const priceStr = fmt(asset.price);
  const ema20Str = fmt(asset.dynamicEma20);
  const ema50Str = fmt(asset.dynamicEma50);
  const sup1Str = fmt(asset.staticSupport[0] ?? asset.invalidationLevel);
  const res1Str = fmt(asset.staticResistance[0] ?? asset.targetZone);
  const invStr = fmt(asset.invalidationLevel);
  const rsiStr = asset.rsi14.toFixed(1);
  const volStr = asset.volumeRatio.toFixed(2);
  const isBull = asset.bias === 'Rialzista';
  const isBear = asset.bias === 'Ribassista';

  const emaMet = isBull
    ? asset.price >= asset.dynamicEma20
    : isBear
      ? asset.price <= asset.dynamicEma20
      : Math.abs(asset.price - asset.dynamicEma50) <=
        Math.abs(asset.dynamicEma20 - asset.dynamicEma50) + asset.price * 0.01;

  const refLevel = isBear ? res1Str : sup1Str;
  const nearStatic =
    Math.abs(asset.price - (asset.staticSupport[0] ?? asset.price)) <=
      asset.price * 0.035 ||
    Math.abs(asset.price - (asset.staticResistance[0] ?? asset.price)) <=
      asset.price * 0.035;

  const volMet = asset.volumeRatio >= 1.1;
  const rsiMet = isBull
    ? asset.rsi14 >= 50 && asset.rsi14 <= 74
    : isBear
      ? asset.rsi14 <= 50 && asset.rsi14 >= 26
      : asset.rsi14 >= 42 && asset.rsi14 <= 58;
  const sessionMet = asset.sessions.some((s) => s.active);

  if (lang === 'en') {
    const conditions: TechnicalCondition[] = [
      {
        id: 'ema',
        label: isBear ? 'Price Below Moving Averages' : 'Moving Average Alignment',
        met: emaMet,
        detail: isBear
          ? `Quote (${priceStr}) vs EMA 20 (${ema20Str}) and EMA 50 (${ema50Str})`
          : `Quote (${priceStr}) relative to EMA 20 (${ema20Str}) and EMA 50 (${ema50Str})`,
      },
      {
        id: 'sr',
        label: isBear ? 'Key Resistance / Support Area' : 'Static Level Reference',
        met: nearStatic,
        detail: `Monitoring ${refLevel} on ${asset.timeframe} (next resistance ${res1Str})`,
      },
      {
        id: 'vol',
        label: volMet ? 'Volume Expansion' : 'Moderate Volume',
        met: volMet,
        detail: `Relative volume ${volStr}x vs 20-period average`,
      },
      {
        id: 'rsi',
        label: 'RSI(14) Momentum Check',
        met: rsiMet,
        detail: `RSI(14) at ${rsiStr} aligned with ${asset.bias === 'Rialzista' ? 'constructive' : asset.bias === 'Ribassista' ? 'bearish' : 'neutral'} phase`,
      },
      {
        id: 'session',
        label: 'Active Session Window',
        met: sessionMet,
        detail: sessionMet
          ? 'Primary market liquidity window active'
          : 'Reduced off-peak session liquidity',
      },
    ];

    const educationalNote =
      isBear
        ? `Indicative technical study (${asset.timeframe}): price at ${priceStr} monitors area ${asset.observationZone} with EMA 20 at ${ema20Str}. A break above ${invStr} invalidates the bearish reading.`
        : `Indicative technical study (${asset.timeframe}): price at ${priceStr} observes area ${asset.observationZone} around static support ${sup1Str}. A drop below ${invStr} invalidates the bullish setup.`;

    return { conditions, educationalNote };
  }

  if (lang === 'es') {
    const conditions: TechnicalCondition[] = [
      {
        id: 'ema',
        label: isBear ? 'Precio Bajo Medias Móviles' : 'Alineación Medias Móviles',
        met: emaMet,
        detail: `Cotización (${priceStr}) frente a EMA 20 (${ema20Str}) y EMA 50 (${ema50Str})`,
      },
      {
        id: 'sr',
        label: isBear ? 'Área Clave de Resistencia / Soporte' : 'Referencia Nivel Estático',
        met: nearStatic,
        detail: `Observación en ${refLevel} sobre ${asset.timeframe} (resistencia ${res1Str})`,
      },
      {
        id: 'vol',
        label: volMet ? 'Expansión de Volumen' : 'Volumen Moderado',
        met: volMet,
        detail: `Volumen relativo ${volStr}x frente a la media de 20 periodos`,
      },
      {
        id: 'rsi',
        label: 'Control Momentum RSI(14)',
        met: rsiMet,
        detail: `RSI(14) en ${rsiStr} coherente con fase ${asset.bias === 'Rialzista' ? 'alcista' : asset.bias === 'Ribassista' ? 'bajista' : 'lateral'}`,
      },
      {
        id: 'session',
        label: 'Ventana de Sesión Activa',
        met: sessionMet,
        detail: sessionMet
          ? 'Ventana de liquidez principal activa'
          : 'Liquidez reducida fuera de sesión principal',
      },
    ];

    const educationalNote =
      isBear
        ? `Estudio técnico orientativo (${asset.timeframe}): cotización en ${priceStr} vigila la zona ${asset.observationZone} con EMA 20 en ${ema20Str}. Un cierre sobre ${invStr} invalida el escenario bajista.`
        : `Estudio técnico orientativo (${asset.timeframe}): cotización en ${priceStr} observa el área ${asset.observationZone} junto al soporte ${sup1Str}. Una caída bajo ${invStr} invalida la lectura alcista.`;

    return { conditions, educationalNote };
  }

  // Italian (default)
  const conditions: TechnicalCondition[] = [
    {
      id: 'ema',
      label: isBear ? 'Pressione Medie Mobili' : 'Allineamento Medie Mobili',
      met: emaMet,
      detail: `Quotazione (${priceStr}) rispetto a EMA 20 (${ema20Str}) e EMA 50 (${ema50Str})`,
    },
    {
      id: 'sr',
      label: isBear ? 'Livello Statico Chiave' : 'Riferimento Livello Statico',
      met: nearStatic,
      detail: `Monitoraggio area ${refLevel} su ${asset.timeframe} (resistenza ${res1Str})`,
    },
    {
      id: 'vol',
      label: volMet ? 'Espansione Volumi' : 'Volumi Moderati',
      met: volMet,
      detail: `Volume relativo ${volStr}x rispetto alla media 20 periodi`,
    },
    {
      id: 'rsi',
      label: 'Momentum RSI(14)',
      met: rsiMet,
      detail: `RSI(14) a ${rsiStr} coerente con fase ${asset.bias === 'Rialzista' ? 'costruttiva' : asset.bias === 'Ribassista' ? 'ribassista' : 'laterale'}`,
    },
    {
      id: 'session',
      label: 'Finestra Sessione Attiva',
      met: sessionMet,
      detail: sessionMet
        ? 'Liquidità di sessione principale presente'
        : 'Liquidità ridotta fuori fascia primaria',
    },
  ];

  const educationalNote =
    isBear
      ? `Analisi tecnica aggiornata (${asset.timeframe}): quotazione a ${priceStr} con osservazione in area ${asset.observationZone} e EMA 20 a ${ema20Str}. Un recupero sopra ${invStr} invaliderebbe lo scenario ribassista.`
      : `Analisi tecnica aggiornata (${asset.timeframe}): quotazione a ${priceStr} con osservazione in area ${asset.observationZone} attorno al supporto ${sup1Str}. Un rientro sotto ${invStr} invaliderebbe la lettura rialzista.`;

  return { conditions, educationalNote };
}

export function localizeDynamicAssetDetails(
  asset: MarketAsset,
  lang: AppLanguage
): Pick<MarketAsset, 'conditions' | 'educationalNote'> {
  return buildDynamicConditionsAndNote(asset, lang);
}

function buildDistinctLevelsBelow(
  price: number,
  candidates: number[],
  atr: number,
  decimals: number
): [number, number, number] {
  const minGap = Math.max(atr * 0.45, price * 0.0025);
  const filtered = candidates
    .filter((v) => Number.isFinite(v) && v < price - atr * 0.12)
    .sort((a, b) => b - a);

  const selected: number[] = [];
  for (const lvl of filtered) {
    if (selected.length === 0 || selected[selected.length - 1] - lvl >= minGap) {
      selected.push(roundToDecimals(lvl, decimals));
    }
    if (selected.length === 3) break;
  }

  const fallbacks = [0.85, 1.85, 3.0];
  let idx = 0;
  while (selected.length < 3) {
    const base =
      selected.length === 0
        ? price - atr * fallbacks[idx]
        : selected[selected.length - 1] - atr * 1.1;
    selected.push(roundToDecimals(Math.max(price * 0.1, base), decimals));
    idx++;
  }

  return [selected[0], selected[1], selected[2]];
}

function buildDistinctLevelsAbove(
  price: number,
  candidates: number[],
  atr: number,
  decimals: number
): [number, number, number] {
  const minGap = Math.max(atr * 0.45, price * 0.0025);
  const filtered = candidates
    .filter((v) => Number.isFinite(v) && v > price + atr * 0.12)
    .sort((a, b) => a - b);

  const selected: number[] = [];
  for (const lvl of filtered) {
    if (selected.length === 0 || lvl - selected[selected.length - 1] >= minGap) {
      selected.push(roundToDecimals(lvl, decimals));
    }
    if (selected.length === 3) break;
  }

  const fallbacks = [0.85, 1.85, 3.0];
  let idx = 0;
  while (selected.length < 3) {
    const base =
      selected.length === 0
        ? price + atr * fallbacks[idx]
        : selected[selected.length - 1] + atr * 1.1;
    selected.push(roundToDecimals(base, decimals));
    idx++;
  }

  return [selected[0], selected[1], selected[2]];
}

export function syncAssetWithLiveData(
  baseAsset: MarketAsset,
  quote: LiveQuoteInput,
  timeframeOverride?: Timeframe
): MarketAsset {
  const effectiveTimeframe = timeframeOverride ?? baseAsset.timeframe;
  if (!Number.isFinite(quote.price) || quote.price <= 0) {
    return timeframeOverride && timeframeOverride !== baseAsset.timeframe
      ? { ...baseAsset, timeframe: timeframeOverride }
      : baseAsset;
  }

  const decimals = baseAsset.decimals;
  const price = roundToDecimals(quote.price, decimals);
  const changePct24h = Number.isFinite(quote.changePct24h)
    ? Number(quote.changePct24h.toFixed(2))
    : baseAsset.changePct24h;

  const bars = quote.bars ?? [];

  if (bars.length < 15) {
    const scale = baseAsset.price > 0 ? price / baseAsset.price : 1;
    const scaledEma20 =
      typeof quote.ema20 === 'number' && Number.isFinite(quote.ema20) && quote.ema20 > 0
        ? roundToDecimals(quote.ema20, decimals)
        : roundToDecimals(baseAsset.dynamicEma20 * scale, decimals);
    const scaledEma50 =
      typeof quote.ema50 === 'number' && Number.isFinite(quote.ema50) && quote.ema50 > 0
        ? roundToDecimals(quote.ema50, decimals)
        : roundToDecimals(baseAsset.dynamicEma50 * scale, decimals);
    const realRsi =
      typeof quote.rsi14 === 'number' && Number.isFinite(quote.rsi14) && quote.rsi14 > 0 && quote.rsi14 <= 100
        ? Number(quote.rsi14.toFixed(1))
        : baseAsset.rsi14;
    const realBias: ScenarioBias =
      price > scaledEma20 && scaledEma20 >= scaledEma50 * 0.998
        ? 'Rialzista'
        : price < scaledEma20 && scaledEma20 <= scaledEma50 * 1.002
          ? 'Ribassista'
          : baseAsset.bias;
    const scaledSup = baseAsset.staticSupport.map((v) =>
      roundToDecimals(v * scale, decimals)
    );
    const scaledRes = baseAsset.staticResistance.map((v) =>
      roundToDecimals(v * scale, decimals)
    );
    const scaledInv = roundToDecimals(baseAsset.invalidationLevel * scale, decimals);
    const scaledTarget = roundToDecimals(baseAsset.targetZone * scale, decimals);
    const obsLow = roundToDecimals(
      Math.min(price, scaledSup[0] ?? price * 0.99),
      decimals
    );
    const obsHigh = roundToDecimals(
      Math.max(price, obsLow + price * 0.005),
      decimals
    );

    const disabledReason = isAssetExplicitlyDisabled(baseAsset.symbol);
    if (disabledReason || baseAsset.feedStatus === 'DISABLED') {
      return markAssetFeedUnavailable(
        baseAsset,
        'DISABLED',
        disabledReason || baseAsset.feedRejectionReason
      );
    }

    const partial: MarketAsset = {
      ...baseAsset,
      timeframe: effectiveTimeframe,
      price,
      changePct24h,
      dynamicEma20: scaledEma20,
      dynamicEma50: scaledEma50,
      rsi14: realRsi,
      bias: realBias,
      staticSupport: scaledSup,
      staticResistance: scaledRes,
      invalidationLevel: scaledInv,
      targetZone: scaledTarget,
      observationZone: `${obsLow.toFixed(decimals)} – ${obsHigh.toFixed(decimals)}`,
      isLiveFeedValid: true,
      feedStatus: 'OK',
      feedRejectionReason: undefined,
      quoteUpdatedAtIso: quote.fetchedAtIso ?? new Date().toISOString(),
      quoteCurrency: quote.quoteCurrency ?? baseAsset.quoteCurrency,
      quoteSource: quote.source ?? 'tradingview',
    };
    const dyn = buildDynamicConditionsAndNote(partial, 'it');
    return {
      ...partial,
      conditions: dyn.conditions,
      educationalNote: dyn.educationalNote,
    };
  }

  const closes = bars.map((b) => b.close);
  closes[closes.length - 1] = price;

  const ema20Series = calculateEMA(closes, Math.min(20, closes.length));
  const ema50Series = calculateEMA(closes, Math.min(50, closes.length));
  const rsiSeries = calculateRSI(closes, 14);

  const dynamicEma20 = roundToDecimals(
    ema20Series[ema20Series.length - 1] ?? price,
    decimals
  );
  const dynamicEma50 = roundToDecimals(
    ema50Series[ema50Series.length - 1] ?? price,
    decimals
  );
  const rsi14 = Number((rsiSeries[rsiSeries.length - 1] ?? 50).toFixed(1));

  // ATR over last 14 bars
  const atrSlice = bars.slice(-14);
  const avgRange =
    atrSlice.reduce((acc, b) => acc + Math.max(0, b.high - b.low), 0) /
    atrSlice.length;
  const atr = Math.max(price * 0.002, avgRange);

  // Relative volume vs previous 20 bars
  const latestVol = bars[bars.length - 1]?.volume ?? 1;
  const volHistory = bars.slice(Math.max(0, bars.length - 21), bars.length - 1);
  const avgVol =
    volHistory.length > 0
      ? volHistory.reduce((acc, b) => acc + b.volume, 0) / volHistory.length
      : latestVol;
  const rawVolRatio = avgVol > 0 ? latestVol / avgVol : 1;
  const volumeRatio = Number(
    Math.min(3.5, Math.max(0.45, rawVolRatio)).toFixed(2)
  );

  // Bias
  let bias: ScenarioBias = 'Neutrale';
  if (
    (price > dynamicEma20 && dynamicEma20 >= dynamicEma50 * 0.998) ||
    (price > dynamicEma50 && rsi14 >= 53)
  ) {
    bias = 'Rialzista';
  } else if (
    (price < dynamicEma20 && dynamicEma20 <= dynamicEma50 * 1.002) ||
    (price < dynamicEma50 && rsi14 <= 47)
  ) {
    bias = 'Ribassista';
  }

  // Recent swings for static levels
  const swingWindow = bars.slice(-28);
  const swingLowCandidates: number[] = [];
  const swingHighCandidates: number[] = [];
  for (let i = 1; i < swingWindow.length - 1; i++) {
    const prev = swingWindow[i - 1];
    const curr = swingWindow[i];
    const next = swingWindow[i + 1];
    if (curr.low <= prev.low && curr.low <= next.low) {
      swingLowCandidates.push(curr.low);
    }
    if (curr.high >= prev.high && curr.high >= next.high) {
      swingHighCandidates.push(curr.high);
    }
  }
  const lowestRecent = Math.min(...swingWindow.map((b) => b.low));
  const highestRecent = Math.max(...swingWindow.map((b) => b.high));
  swingLowCandidates.push(lowestRecent);
  swingHighCandidates.push(highestRecent);

  const staticSupport = buildDistinctLevelsBelow(
    price,
    swingLowCandidates,
    atr,
    decimals
  );
  const staticResistance = buildDistinctLevelsAbove(
    price,
    swingHighCandidates,
    atr,
    decimals
  );

  // Technical Structure classification
  let structure: TechnicalStructure = 'Test livello chiave';
  if (
    volumeRatio >= 1.25 &&
    (price >= highestRecent - atr * 0.45 || price <= lowestRecent + atr * 0.45)
  ) {
    structure = 'Breakout con volume';
  } else if (Math.abs(price - dynamicEma20) <= atr * 0.85) {
    structure = 'Pullback su EMA/Supporto';
  } else if (
    (bias === 'Ribassista' && price < dynamicEma50) ||
    (bias === 'Rialzista' && changePct24h >= 1.5)
  ) {
    structure = 'Rottura struttura';
  }

  let obsLow: number;
  let obsHigh: number;
  let invalidationLevel: number;
  let targetZone: number;
  let theoreticalRR: number;

  if (bias === 'Ribassista') {
    obsLow = price;
    obsHigh = roundToDecimals(
      Math.min(staticResistance[0], Math.max(price + atr * 0.45, dynamicEma20)),
      decimals
    );
    if (obsHigh <= obsLow) {
      obsHigh = roundToDecimals(obsLow + atr * 0.45, decimals);
    }
    invalidationLevel = roundToDecimals(
      Math.max(staticResistance[1], obsHigh + atr * 0.9),
      decimals
    );
    const riskDist = Math.max(atr * 0.8, invalidationLevel - price);
    targetZone = roundToDecimals(
      Math.max(price * 0.1, Math.min(staticSupport[1], price - riskDist * 2.1)),
      decimals
    );
    const rewardDist = Math.max(riskDist * 1.4, price - targetZone);
    theoreticalRR = Number(
      Math.min(3.5, Math.max(1.4, rewardDist / riskDist)).toFixed(1)
    );
  } else {
    obsLow = roundToDecimals(
      Math.max(
        staticSupport[0],
        Math.min(price - atr * 0.45, dynamicEma20 - atr * 0.15)
      ),
      decimals
    );
    obsHigh = price;
    if (obsLow >= obsHigh) {
      obsLow = roundToDecimals(Math.max(price * 0.1, obsHigh - atr * 0.45), decimals);
    }
    invalidationLevel = roundToDecimals(
      Math.max(price * 0.1, Math.min(staticSupport[1], obsLow - atr * 0.9)),
      decimals
    );
    const riskDist = Math.max(atr * 0.8, price - invalidationLevel);
    targetZone = roundToDecimals(
      Math.max(staticResistance[1], price + riskDist * 2.1),
      decimals
    );
    const rewardDist = Math.max(riskDist * 1.4, targetZone - price);
    theoreticalRR = Number(
      Math.min(3.5, Math.max(1.4, rewardDist / riskDist)).toFixed(1)
    );
  }

  const trendStrength = Math.round(
    Math.min(
      95,
      Math.max(38, 48 + Math.abs(rsi14 - 50) * 1.45 + (volumeRatio >= 1.15 ? 9 : 0))
    )
  );

  const disabledReason = isAssetExplicitlyDisabled(baseAsset.symbol);
  if (disabledReason || baseAsset.feedStatus === 'DISABLED') {
    return markAssetFeedUnavailable(
      baseAsset,
      'DISABLED',
      disabledReason || baseAsset.feedRejectionReason
    );
  }

  const updated: MarketAsset = {
    ...baseAsset,
    timeframe: effectiveTimeframe,
    price,
    changePct24h,
    staticSupport,
    staticResistance,
    dynamicEma20,
    dynamicEma50,
    rsi14,
    volumeRatio,
    trendStrength,
    bias,
    structure,
    observationZone: `${obsLow.toFixed(decimals)} – ${obsHigh.toFixed(decimals)}`,
    invalidationLevel,
    targetZone,
    theoreticalRR,
    bars: bars.slice(-24),
    isLiveFeedValid: true,
    feedStatus: 'OK',
    feedRejectionReason: undefined,
    quoteUpdatedAtIso: quote.fetchedAtIso ?? new Date().toISOString(),
    quoteCurrency: quote.quoteCurrency ?? baseAsset.quoteCurrency,
    quoteSource: quote.source ?? 'tradingview',
  };

  const dyn = buildDynamicConditionsAndNote(updated, 'it');
  return {
    ...updated,
    conditions: dyn.conditions,
    educationalNote: dyn.educationalNote,
  };
}
