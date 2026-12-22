import type {
  AppLanguage,
  BotTradingStyle,
  MarketAsset,
  MarketRegime,
  MarketRegimeAssessment,
  OwnerBotConfig,
  OwnerBotDecisionLog,
  OwnerBotEquityPoint,
  OwnerBotState,
  OwnerBotTrade,
} from '../types/trading.ts';
import {
  calculateTradeFinancials,
  computeConfluenceScore,
  evaluateLiveSlTpStatus,
  getLiveQuoteToEurRateStrict,
  getQuoteToEurRate,
} from './calculations.ts';
import {
  DEFAULT_REOPEN_COOLDOWN_SEC,
  MIN_REOPEN_COOLDOWN_SEC,
  checkSymbolReopenCooldown,
  getMarketHoursStatus,
  isAssetExplicitlyDisabled,
  validateAssetLiveFeedForExecution,
} from './marketGuard.ts';
import { AXI_SUPPORTED_SYMBOLS } from '../data/marketData.ts';

export const DEFAULT_OWNER_BOT_CONFIG: OwnerBotConfig = {
  customRulesEnabled: false,
  tradingStyle: 'SCALP',
  initialCapitalEur: 10,
  riskPerTradePct: 5,
  maxOpenPositions: 3,
  minConfluence: 3,
  minRR: 1.8,
  dailyDrawdownLimitPct: 20,
  marketFilter: 'Tutti',
  timeframeFilter: 'Tutti',
  targetSymbol: '',
  selectedSymbols: [],
  scalpAggressiveness: 'AGGRESSIVE',
  reopenCooldownSec: DEFAULT_REOPEN_COOLDOWN_SEC,
};

export interface TradingModeProfile {
  id: BotTradingStyle;
  labelIt: string;
  labelEn: string;
  labelEs: string;
  shortTag: string;
  idealTimeframe: string;
  summaryIt: string;
  summaryEn: string;
  summaryEs: string;
  entryRuleIt: string;
  entryRuleEn: string;
  entryRuleEs: string;
  exitRuleIt: string;
  exitRuleEn: string;
  exitRuleEs: string;
  scanLabel: string;
  minTrendStrength: number;
  minConfluence: number;
  minVolumeRatio: number;
  stopMultiplierLabel: string;
  rrTargetLabel: string;
  cooldownLabel: string;
  slotBonus: number;
  trailSummary: string;
}

export const TRADING_MODE_ORDER: BotTradingStyle[] = [
  'SCALP_AGGRESSIVE',
  'SCALP',
  'DAY',
  'SWING',
  'MULTI_VOLUME',
];

export const TRADING_MODE_PROFILES: Record<BotTradingStyle, TradingModeProfile> = {
  SCALP_AGGRESSIVE: {
    id: 'SCALP_AGGRESSIVE',
    labelIt: 'Scalp Aggressivo',
    labelEn: 'Aggressive Scalp',
    labelEs: 'Scalp Agresivo',
    shortTag: '[SCALP AGGR]',
    idealTimeframe: '1m – 5m',
    summaryIt: 'Alta frequenza su spinte rapide di momentum, stop compatti e rotazione veloce.',
    summaryEn: 'High-frequency momentum bursts with tight stops and rapid slot rotation.',
    summaryEs: 'Alta frecuencia en impulsos rápidos con stops ajustados y rotación veloz.',
    entryRuleIt: 'Entra su spinta EMA20 / RSI senza attendere struttura HTF. Sfrutta anche laterali con volume.',
    entryRuleEn: 'Triggers on EMA20/RSI thrust without waiting for HTF structure. Trades high-volume ranges.',
    entryRuleEs: 'Entra en impulsos EMA20/RSI sin esperar estructura HTF. Opera rangos con alto volumen.',
    exitRuleIt: 'Trailing rapido (+32/48/64% Ultra, +36/52/68% Aggr) e taglio difensivo anticipato.',
    exitRuleEn: 'Rapid trailing (+32–40% first lock) with early defensive reversal cut.',
    exitRuleEs: 'Trailing rápido (+32–40% primer cierre) con corte defensivo anticipado.',
    scanLabel: '0.9s – 1.2s',
    minTrendStrength: 18,
    minConfluence: 1,
    minVolumeRatio: 0.9,
    stopMultiplierLabel: '0.65× ATR',
    rrTargetLabel: '1:1.30 – 1.65',
    cooldownLabel: '20s – 45s',
    slotBonus: 1,
    trailSummary: 'Trail +36/52/68% · Taglio -45%',
  },
  SCALP: {
    id: 'SCALP',
    labelIt: 'Scalp Precisione',
    labelEn: 'Precision Scalp',
    labelEs: 'Scalp Precisión',
    shortTag: '',
    idealTimeframe: '5m – 15m',
    summaryIt: 'Scalping pulito con stop protetti dalle ombre e filtro anti-chop.',
    summaryEn: 'Clean scalping with wick-protected stops and anti-chop filtering.',
    summaryEs: 'Scalping preciso con stops protegidos de mechas y filtro anti-rango.',
    entryRuleIt: 'Allineamento EMA20/prezzo o eccesso RSI di mean-reversion; evita laterali deboli.',
    entryRuleEn: 'Requires EMA20/price alignment or mean-reversion extreme; skips weak chop.',
    entryRuleEs: 'Requiere alineación EMA20/precio o extremo RSI de reversión; evita rangos débiles.',
    exitRuleIt: 'Trailing progressivo +48/62/75%, estensione TP+ su breakout con volume.',
    exitRuleEn: 'Staged trailing +48/62/75% with TP+ extension on volume breakouts.',
    exitRuleEs: 'Trailing progresivo +48/62/75% con extensión TP+ en rupturas con volumen.',
    scanLabel: '1.5s',
    minTrendStrength: 28,
    minConfluence: 2,
    minVolumeRatio: 0.95,
    stopMultiplierLabel: '1.00× ATR',
    rrTargetLabel: '1:1.55 – 1.95',
    cooldownLabel: '90s',
    slotBonus: 0,
    trailSummary: 'Trail +48/62/75% · Taglio -55%',
  },
  DAY: {
    id: 'DAY',
    labelIt: 'Day Trading',
    labelEn: 'Day Trading',
    labelEs: 'Day Trading',
    shortTag: '[DAY]',
    idealTimeframe: '15m – 1H',
    summaryIt: 'Direzionalità intraday sulle sessioni Londra/New York con respiro bilanciato.',
    summaryEn: 'Intraday directional setups across London/NY sessions with balanced breathing room.',
    summaryEs: 'Operativa intradía direccional en sesiones de Londres/NY con margen equilibrado.',
    entryRuleIt: 'Prezzo allineato con EMA20 ed EMA50 (o breakout vol >= 1.15x). Blocca RSI estremo.',
    entryRuleEn: 'Price aligned with EMA20 & EMA50 (or volume >= 1.15x breakout). Blocks exhausted RSI.',
    entryRuleEs: 'Precio alineado con EMA20 y EMA50 (o ruptura con vol >= 1.15x). Bloquea RSI extremo.',
    exitRuleIt: 'Mantiene i pullback normali, trailing paziente +54/68/80% e taglio a -65%.',
    exitRuleEn: 'Holds routine pullbacks with patient +54/68/80% trailing and -65% guard cut.',
    exitRuleEs: 'Sostiene retrocesos normales con trailing paciente +54/68/80% y corte a -65%.',
    scanLabel: '2.0s',
    minTrendStrength: 36,
    minConfluence: 2,
    minVolumeRatio: 0.95,
    stopMultiplierLabel: '1.20× ATR',
    rrTargetLabel: '1:1.80 – 2.25',
    cooldownLabel: '120s',
    slotBonus: 0,
    trailSummary: 'Trail +54/68/80% · Taglio -65%',
  },
  SWING: {
    id: 'SWING',
    labelIt: 'Swing Strutturale',
    labelEn: 'Structural Swing',
    labelEs: 'Swing Estructural',
    shortTag: '[SWING]',
    idealTimeframe: '4H – Daily',
    summaryIt: 'Solo trend strutturali puliti, confluenza alta, stop ampi e target estesi.',
    summaryEn: 'Clean structural trends only with high confluence, wide stops and extended targets.',
    summaryEs: 'Solo tendencias estructurales claras, alta confluencia y objetivos amplios.',
    entryRuleIt: 'Incrocio strutturale EMA20/EMA50 coerente, trend >= 48, confluenza >= 3/5. No chop/controtendenza.',
    entryRuleEn: 'Strict EMA20/EMA50 structure match, trend >= 48, confluence >= 3/5. No chop or fades.',
    entryRuleEs: 'Cruce estructural EMA20/EMA50 coherente, tendencia >= 48, confluencia >= 3/5. Sin rango.',
    exitRuleIt: 'Stop larghi anti-rumore (2.2×), trailing +62/74/84%, estensione TP+ (+45%).',
    exitRuleEn: 'Wide noise-proof stops (2.2×), +62/74/84% trailing and +45% TP extension.',
    exitRuleEs: 'Stops amplios anti-ruido (2.2×), trailing +62/74/84% y extensión TP+ (+45%).',
    scanLabel: '3.0s',
    minTrendStrength: 48,
    minConfluence: 3,
    minVolumeRatio: 0.9,
    stopMultiplierLabel: '2.20× ATR',
    rrTargetLabel: '1:2.40+',
    cooldownLabel: '240s',
    slotBonus: 0,
    trailSummary: 'Trail +62/74/84% · Taglio -78%',
  },
  MULTI_VOLUME: {
    id: 'MULTI_VOLUME',
    labelIt: 'Multi-Volume',
    labelEn: 'Multi-Volume',
    labelEs: 'Multi-Volumen',
    shortTag: '[MULTI-VOL]',
    idealTimeframe: '15m – 1H',
    summaryIt: 'Caccia le espansioni volumetriche e i breakout con flusso istituzionale.',
    summaryEn: 'Targets relative-volume expansions and institutional breakout flow.',
    summaryEs: 'Busca expansiones de volumen relativo y rupturas con flujo institucional.',
    entryRuleIt: 'Volume relativo >= 1.05x (oppure confluenza >= 4/5). Priorità assoluta a breakout >= 1.25x.',
    entryRuleEn: 'Relative volume >= 1.05x (or 4/5 confluence). Strong priority above 1.25x breakouts.',
    entryRuleEs: 'Volumen relativo >= 1.05x (o confluencia 4/5). Prioridad alta en rupturas >= 1.25x.',
    exitRuleIt: 'Sizing +8% sopra 1.25x volume, trail volumetrico +50/64/77%, TP+ se vol >= 1.1x.',
    exitRuleEn: '+8% risk boost above 1.25x volume, +50/64/77% trailing, TP+ if volume >= 1.1x.',
    exitRuleEs: 'Tamaño +8% sobre 1.25x volumen, trail volumétrico +50/64/77%, TP+ si vol >= 1.1x.',
    scanLabel: '1.5s',
    minTrendStrength: 34,
    minConfluence: 2,
    minVolumeRatio: 1.05,
    stopMultiplierLabel: '1.40× ATR',
    rrTargetLabel: '1:2.00+',
    cooldownLabel: '90s',
    slotBonus: 0,
    trailSummary: 'Vol Trail +50/64/77% · Taglio -58%',
  },
};

export interface TradingModeCheck {
  label: string;
  passed: boolean;
  value: string;
}

export interface TradingModeEvaluation {
  eligible: boolean;
  mode: BotTradingStyle;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  plannedRR: number;
  confluenceScore: number;
  regime: MarketRegimeAssessment;
  score: number;
  reasonIt: string;
  reasonEn: string;
  checks: TradingModeCheck[];
}

export function getStyleScanIntervalMs(config: Pick<OwnerBotConfig, 'customRulesEnabled' | 'tradingStyle' | 'scalpAggressiveness'>): number {
  if (config.customRulesEnabled) return 2_500;
  const style = config.tradingStyle ?? 'SCALP';
  if (style === 'SCALP_AGGRESSIVE') {
    const aggr = config.scalpAggressiveness ?? 'AGGRESSIVE';
    return aggr === 'ULTRA' ? 900 : aggr === 'BALANCED' ? 1_200 : 1_000;
  }
  if (style === 'DAY') return 2_000;
  if (style === 'SWING') return 3_000;
  return 1_500;
}

export function getStyleShortTag(style?: BotTradingStyle): string {
  switch (style) {
    case 'SCALP_AGGRESSIVE':
      return '[SCALP AGGR]';
    case 'DAY':
      return '[DAY]';
    case 'SWING':
      return '[SWING]';
    case 'MULTI_VOLUME':
      return '[MULTI-VOL]';
    default:
      return '';
  }
}

export function getStyleTrailSummary(
  style?: BotTradingStyle,
  scalpAggressiveness?: OwnerBotConfig['scalpAggressiveness'],
  lang: 'it' | 'en' | 'es' = 'it'
): string {
  const cutWord = lang === 'en' ? 'Cut' : lang === 'es' ? 'Corte' : 'Taglio';
  switch (style) {
    case 'SCALP_AGGRESSIVE':
      return scalpAggressiveness === 'ULTRA'
        ? `Trail +32/48/64% · ${cutWord} -38%`
        : scalpAggressiveness === 'BALANCED'
          ? `Trail +40/56/72% · ${cutWord} -48%`
          : `Trail +36/52/68% · ${cutWord} -45%`;
    case 'DAY':
      return 'Trail +54/68/80% · TP+';
    case 'SWING':
      return 'Trail +62/74/84% · TP+';
    case 'MULTI_VOLUME':
      return 'Vol Trail +50/64/77% · TP+';
    default:
      return 'Trail +48/62/75% · TP+';
  }
}

export function createDefaultBotState(
  initialCapitalEur = 10,
  nowIso = new Date().toISOString()
): OwnerBotState {
  const safeCap = Math.max(1, Math.min(1_000_000, Number(initialCapitalEur) || 10));
  return {
    active: false,
    config: {
      ...DEFAULT_OWNER_BOT_CONFIG,
      initialCapitalEur: safeCap,
    },
    cashBalanceEur: safeCap,
    peakEquityEur: safeCap,
    dailyStartEquityEur: safeCap,
    dailyAnchorDate: nowIso.slice(0, 10),
    drawdownHalted: false,
    totalScans: 0,
    lastScanAtIso: '',
    trades: [],
    equityCurve: [
      {
        index: 0,
        equityEur: safeCap,
        label: 'Start',
        timestampIso: nowIso,
      },
    ],
    decisionLog: [],
  };
}

export function roundPriceByDecimals(price: number, decimals: number): number {
  const factor = Math.pow(10, Math.max(0, Math.min(6, decimals)));
  return Math.round(price * factor) / factor;
}

export function getAutonomousMaxPositions(equityEur: number, style?: BotTradingStyle): number {
  const bonus = style === 'SCALP_AGGRESSIVE' ? 1 : 0;
  if (equityEur <= 15) return 2 + bonus;
  if (equityEur <= 50) return 3 + bonus;
  if (equityEur <= 200) return 4 + bonus;
  if (equityEur <= 1000) return 5 + bonus;
  if (equityEur <= 5000) return 6 + bonus;
  return 7 + bonus;
}

export function detectMarketRegime(asset: MarketAsset): MarketRegimeAssessment {
  const price = Math.max(0.00001, asset.price);
  const ema20 = asset.dynamicEma20 > 0 ? asset.dynamicEma20 : price;
  const ema50 = asset.dynamicEma50 > 0 ? asset.dynamicEma50 : ema20;

  const distFromEma20Pct = ((price - ema20) / ema20) * 100;
  const emaSpreadPct = ((ema20 - ema50) / ema50) * 100;

  let trendDirection: 'Rialzista' | 'Ribassista';
  if (price >= ema20 && asset.rsi14 >= 48) {
    trendDirection = 'Rialzista';
  } else if (price < ema20 && asset.rsi14 <= 52) {
    trendDirection = 'Ribassista';
  } else if (asset.bias === 'Rialzista' || asset.bias === 'Ribassista') {
    trendDirection = asset.bias;
  } else {
    trendDirection = asset.changePct24h >= 0 ? 'Rialzista' : 'Ribassista';
  }

  // 1. Overextended / Exhaustion -> Mean Reversion Snapback toward EMA20
  if (
    asset.rsi14 >= 72 ||
    asset.rsi14 <= 28 ||
    (asset.trendStrength < 62 && Math.abs(distFromEma20Pct) >= 0.9)
  ) {
    const revertDirection: 'Rialzista' | 'Ribassista' =
      asset.rsi14 >= 70 || distFromEma20Pct >= 0.9 ? 'Ribassista' : 'Rialzista';
    return {
      regime: 'MEAN_REVERSION',
      direction: revertDirection,
      optimalStrategy: 'Mean Reversion Snapback',
      recommendedRR: 1.45,
      riskMultiplier: 0.85,
      stopMultiplier: 0.95,
      confidencePct: Math.min(88, Math.round(54 + Math.abs(asset.rsi14 - 50) * 1.1)),
    };
  }

  // 2. Breakout Momentum -> High-volume expansion away from EMA20
  if (
    asset.volumeRatio >= 1.32 &&
    asset.trendStrength >= 55 &&
    Math.abs(distFromEma20Pct) >= 0.08
  ) {
    return {
      regime: 'BREAKOUT_MOMENTUM',
      direction: trendDirection,
      optimalStrategy: 'Breakout Volume Scalp',
      recommendedRR: 1.8,
      riskMultiplier: 1.15,
      stopMultiplier: 1.0,
      confidencePct: Math.min(
        95,
        Math.round(58 + asset.trendStrength * 0.25 + (asset.volumeRatio - 1) * 16)
      ),
    };
  }

  // 3. Strong Clean Trend -> Follow EMA alignment with wider breathing room & higher RR
  if (asset.trendStrength >= 70 && Math.abs(emaSpreadPct) >= 0.04) {
    const cleanDir: 'Rialzista' | 'Ribassista' =
      price >= ema20 && asset.rsi14 >= 48
        ? 'Rialzista'
        : price < ema20 && asset.rsi14 <= 52
          ? 'Ribassista'
          : ema20 >= ema50
            ? 'Rialzista'
            : 'Ribassista';
    return {
      regime: 'STRONG_TREND',
      direction: cleanDir,
      optimalStrategy: 'Trend Momentum Trail',
      recommendedRR: 1.85,
      riskMultiplier: 1.2,
      stopMultiplier: 1.1,
      confidencePct: Math.min(94, Math.round(56 + asset.trendStrength * 0.35)),
    };
  }

  // 4. Choppy Low-Conviction Range -> Defensive compression filter
  if (asset.trendStrength < 48 && asset.volumeRatio < 1.1) {
    return {
      regime: 'CHOPPY_RANGE',
      direction: trendDirection,
      optimalStrategy: 'Range Compression Guard',
      recommendedRR: 1.3,
      riskMultiplier: 0.65,
      stopMultiplier: 0.88,
      confidencePct: Math.max(32, Math.round(35 + asset.trendStrength * 0.45)),
    };
  }

  // 5. Balanced Momentum Regime
  return {
    regime: asset.volumeRatio >= 1.15 ? 'BREAKOUT_MOMENTUM' : 'STRONG_TREND',
    direction: trendDirection,
    optimalStrategy: 'Adaptive Momentum Scalp',
    recommendedRR: asset.volumeRatio >= 1.15 ? 1.65 : 1.5,
    riskMultiplier: 1.0,
    stopMultiplier: 0.98,
    confidencePct: Math.min(89, Math.round(50 + asset.trendStrength * 0.4)),
  };
}

export function computeAssetAtr(asset: MarketAsset, period = 14): number {
  const bars = asset.bars;
  if (!Array.isArray(bars) || bars.length < 4) return 0;
  const slice = bars.slice(-(period + 1));
  let trSum = 0;
  let count = 0;
  for (let i = 1; i < slice.length; i++) {
    const cur = slice[i];
    const prevClose = slice[i - 1].close;
    if (
      !Number.isFinite(cur.high) ||
      !Number.isFinite(cur.low) ||
      !Number.isFinite(prevClose) ||
      cur.high <= 0 ||
      cur.low <= 0
    ) {
      continue;
    }
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prevClose),
      Math.abs(cur.low - prevClose)
    );
    if (tr > 0) {
      trSum += tr;
      count += 1;
    }
  }
  return count > 0 ? trSum / count : 0;
}

export function countConsecutiveLosses(trades: OwnerBotTrade[]): number {
  let streak = 0;
  for (const t of trades) {
    if (t.status === 'OPEN') continue;
    if (t.pnlEur < 0 || (t.status === 'SL_HIT' && t.pnlEur <= 0)) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function getUsdExposureSide(
  symbol: string,
  direction: 'Rialzista' | 'Ribassista'
): 'USD_LONG' | 'USD_SHORT' | null {
  const upper = symbol.toUpperCase();
  const isLong = direction === 'Rialzista';
  if (upper === 'USDINDEX') return isLong ? 'USD_LONG' : 'USD_SHORT';
  if (upper.startsWith('USD') && upper.length === 6) {
    return isLong ? 'USD_LONG' : 'USD_SHORT';
  }
  if (upper.endsWith('USD')) {
    return isLong ? 'USD_SHORT' : 'USD_LONG';
  }
  return null;
}

export function getAutonomousRiskPct(
  asset: MarketAsset,
  confluenceScore: number,
  equityEur: number,
  consecutiveLosses = 0,
  style?: BotTradingStyle,
  scalpAggressiveness?: OwnerBotConfig['scalpAggressiveness']
): number {
  const regime = detectMarketRegime(asset);
  let risk = equityEur <= 15 ? 3.4 : 2.9;
  if (asset.trendStrength >= 75 || confluenceScore >= 4) {
    risk += 0.6;
  }
  if (
    asset.trendStrength >= 75 &&
    confluenceScore >= 4 &&
    regime.confidencePct >= 75
  ) {
    risk += 0.5;
  }
  risk *= regime.riskMultiplier;
  if (style === 'SCALP_AGGRESSIVE') {
    const aggr = scalpAggressiveness ?? 'AGGRESSIVE';
    risk *= aggr === 'ULTRA' ? 1.2 : aggr === 'BALANCED' ? 1.04 : 1.12;
  } else if (style === 'SWING') {
    risk *= 0.9;
  } else if (style === 'MULTI_VOLUME' && asset.volumeRatio >= 1.25) {
    risk *= 1.08;
  }
  if (asset.category === 'Crypto' && Math.abs(asset.changePct24h) > 4.5) {
    risk -= 0.4;
  }
  // Adaptive drawdown defense: throttle size after 2+ consecutive losses until next win
  if (consecutiveLosses >= 3) {
    risk *= 0.6;
  } else if (consecutiveLosses === 2) {
    risk *= 0.75;
  }
  const maxRiskCap = style === 'SCALP_AGGRESSIVE' ? 5.5 : 5.2;
  return Number(Math.min(maxRiskCap, Math.max(1.0, risk)).toFixed(1));
}

export function resolveAlignedGeometry(
  asset: MarketAsset,
  customRulesActive: boolean,
  style: BotTradingStyle = 'SCALP'
): {
  valid: boolean;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  plannedRR: number;
} {
  return customRulesActive
    ? resolveTradeGeometry(asset)
    : resolveStyleGeometry(asset, style);
}

/**
 * Computes a structural Stop Loss distance that sits strictly beyond recent candle wicks
 * ("ombre") plus an ATR volatility cushion so normal liquidity sweeps cannot trigger SL early.
 */
export function computeWickProtectedStopDist(
  asset: MarketAsset,
  isLong: boolean,
  baseDist: number,
  maxDist: number
): number {
  const entry = asset.price;
  if (!Number.isFinite(entry) || entry <= 0) return baseDist;
  const minTick = Math.pow(10, -Math.max(0, Math.min(5, asset.decimals)));
  const liveAtr = computeAssetAtr(asset, 14);
  const wickCushion = Math.max(liveAtr * 0.38, entry * 0.0005, minTick * 5);
  const atrFloor = liveAtr > 0 ? liveAtr * 1.45 : baseDist;

  const recentBars = Array.isArray(asset.bars) ? asset.bars.slice(-12) : [];
  let structuralWickDist = 0;
  if (recentBars.length > 0) {
    if (isLong) {
      const validLows = recentBars
        .map((b) => b.low)
        .filter((low) => Number.isFinite(low) && low > 0 && low < entry && entry - low <= maxDist);
      if (validLows.length > 0) {
        const lowestWick = Math.min(...validLows);
        structuralWickDist = entry - lowestWick + wickCushion;
      }
    } else {
      const validHighs = recentBars
        .map((b) => b.high)
        .filter((high) => Number.isFinite(high) && high > entry && high - entry <= maxDist);
      if (validHighs.length > 0) {
        const highestWick = Math.max(...validHighs);
        structuralWickDist = highestWick - entry + wickCushion;
      }
    }
  }

  return Math.max(
    minTick * 6,
    Math.min(maxDist, Math.max(baseDist, atrFloor, structuralWickDist))
  );
}

export function resolveStyleGeometry(
  asset: MarketAsset,
  style: BotTradingStyle = 'SCALP'
): {
  valid: boolean;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  plannedRR: number;
} {
  const entry = asset.price;
  if (!Number.isFinite(entry) || entry <= 0) {
    return {
      valid: false,
      direction: 'Rialzista',
      entryPrice: 0,
      stopLoss: 0,
      takeProfit: 0,
      plannedRR: 0,
    };
  }

  const regime = detectMarketRegime(asset);
  const direction = regime.direction;
  const isLong = direction === 'Rialzista';
  const minTick = Math.pow(10, -Math.max(0, Math.min(5, asset.decimals)));

  // Style multiplier: wick-safe breathing room so candle shadows do not clip SL prematurely
  const styleStopMulti =
    style === 'SCALP_AGGRESSIVE'
      ? 0.65
      : style === 'SCALP'
        ? 1.0
        : style === 'SWING'
          ? 2.2
          : style === 'MULTI_VOLUME'
            ? 1.4
            : 1.2;

  const styleRr =
    style === 'SCALP_AGGRESSIVE'
      ? Math.max(1.30, Math.min(1.65, regime.recommendedRR * 0.9))
      : style === 'SCALP'
        ? Math.max(1.55, regime.recommendedRR)
        : style === 'SWING'
          ? Math.max(2.4, regime.recommendedRR + 0.6)
          : style === 'MULTI_VOLUME'
            ? Math.max(2.0, regime.recommendedRR + 0.3)
            : Math.max(1.8, regime.recommendedRR);

  const baseStopPct =
    style === 'SCALP_AGGRESSIVE'
      ? asset.category === 'Forex'
        ? 0.0009
        : asset.category === 'Crypto'
          ? 0.0024
          : asset.symbol === 'XAUUSD' || asset.symbol === 'XAGUSD' || asset.category === 'Metalli'
            ? 0.0022
            : 0.0013
      : asset.category === 'Forex'
        ? 0.0014
        : asset.category === 'Crypto'
          ? 0.0038
          : asset.symbol === 'XAUUSD' || asset.symbol === 'XAGUSD' || asset.category === 'Metalli'
            ? 0.0034
            : 0.002;

  const baseRawDist = Math.max(
    entry * baseStopPct * regime.stopMultiplier * styleStopMulti,
    minTick * 6
  );
  // Blend with live ATR-14 volatility & recent candle wicks so stops sit strictly outside shadows
  const liveAtr = computeAssetAtr(asset, 14);
  const atrGuidedDist =
    liveAtr > 0
      ? Math.min(baseRawDist * 1.9, Math.max(baseRawDist, liveAtr * 1.45 * styleStopMulti))
      : baseRawDist;
  const maxStyleStopPct =
    style === 'SCALP_AGGRESSIVE'
      ? asset.category === 'Forex'
        ? 0.0018
        : 0.0065
      : style === 'SCALP'
        ? asset.category === 'Forex'
          ? 0.0028
          : 0.0095
        : 0.022;
  const rawStopDist = computeWickProtectedStopDist(
    asset,
    isLong,
    atrGuidedDist,
    entry * maxStyleStopPct
  );

  const rawStopLoss = isLong ? entry - rawStopDist : entry + rawStopDist;
  const rawTakeProfit = isLong
    ? entry + rawStopDist * styleRr
    : entry - rawStopDist * styleRr;

  const roundedEntry = roundPriceByDecimals(entry, asset.decimals);
  const roundedSl = roundPriceByDecimals(rawStopLoss, asset.decimals);
  const roundedTp = roundPriceByDecimals(rawTakeProfit, asset.decimals);

  const stopDist = Math.abs(roundedEntry - roundedSl);
  const rewardDist = Math.abs(roundedTp - roundedEntry);
  if (stopDist <= 0 || rewardDist <= 0) {
    return {
      valid: false,
      direction,
      entryPrice: roundedEntry,
      stopLoss: 0,
      takeProfit: 0,
      plannedRR: 0,
    };
  }

  return {
    valid: true,
    direction,
    entryPrice: roundedEntry,
    stopLoss: roundedSl,
    takeProfit: roundedTp,
    plannedRR: Number((rewardDist / stopDist).toFixed(2)),
  };
}

export const resolveScalpGeometry = resolveStyleGeometry;

export function resolveTradeGeometry(asset: MarketAsset): {
  valid: boolean;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  plannedRR: number;
} {
  const entry = asset.price;
  if (!Number.isFinite(entry) || entry <= 0) {
    return {
      valid: false,
      direction: 'Rialzista',
      entryPrice: 0,
      stopLoss: 0,
      takeProfit: 0,
      plannedRR: 0,
    };
  }

  let direction: 'Rialzista' | 'Ribassista';
  if (asset.bias === 'Rialzista' || asset.bias === 'Ribassista') {
    direction = asset.bias;
  } else {
    direction = entry >= asset.dynamicEma20 ? 'Rialzista' : 'Ribassista';
  }

  const isLong = direction === 'Rialzista';
  let stopLoss = asset.invalidationLevel;
  let takeProfit = asset.targetZone;

  const fallbackDistance = Math.max(
    Math.abs(entry - asset.dynamicEma50) * 0.9,
    entry * 0.004
  );

  if (
    !Number.isFinite(stopLoss) ||
    stopLoss <= 0 ||
    (isLong && stopLoss >= entry) ||
    (!isLong && stopLoss <= entry)
  ) {
    stopLoss = isLong ? entry - fallbackDistance : entry + fallbackDistance;
  }

  const stopDist = Math.abs(entry - stopLoss);
  if (stopDist <= 0) {
    return {
      valid: false,
      direction,
      entryPrice: entry,
      stopLoss: 0,
      takeProfit: 0,
      plannedRR: 0,
    };
  }

  if (
    !Number.isFinite(takeProfit) ||
    takeProfit <= 0 ||
    (isLong && takeProfit <= entry) ||
    (!isLong && takeProfit >= entry)
  ) {
    const rrTarget = Math.max(2.0, asset.theoreticalRR || 2.0);
    takeProfit = isLong ? entry + stopDist * rrTarget : entry - stopDist * rrTarget;
  }

  const rewardDist = Math.abs(takeProfit - entry);
  const plannedRR = Number((rewardDist / stopDist).toFixed(2));

  return {
    valid: plannedRR > 0,
    direction,
    entryPrice: roundPriceByDecimals(entry, asset.decimals),
    stopLoss: roundPriceByDecimals(stopLoss, asset.decimals),
    takeProfit: roundPriceByDecimals(takeProfit, asset.decimals),
    plannedRR,
  };
}

export function computeBotMicroSize(params: {
  equityEur: number;
  riskPct: number;
  entryPrice: number;
  stopLoss: number;
  asset: MarketAsset;
  assets: MarketAsset[];
}): { lots: number; estimatedRiskEur: number } {
  const { equityEur, riskPct, entryPrice, stopLoss, asset, assets } = params;
  const safeEquity = Math.max(0, equityEur);
  const safeRiskPct = Math.min(25, Math.max(0.5, riskPct));
  const targetRiskEur = Number(((safeEquity * safeRiskPct) / 100).toFixed(2));
  const stopDist = Math.abs(entryPrice - stopLoss);

  if (safeEquity <= 0 || stopDist <= 0 || asset.contractSize <= 0) {
    return { lots: 0.001, estimatedRiskEur: targetRiskEur };
  }

  const quoteToEur = getQuoteToEurRate(asset.symbol, assets);
  const rawLots = targetRiskEur / (stopDist * asset.contractSize * quoteToEur);

  // Support fractional nano/micro lots so a 10 EUR balance stays strictly risk-bounded
  const step = asset.category === 'Crypto' || asset.category === 'Azioni' ? 0.0001 : 0.001;
  const precision = step === 0.0001 ? 4 : 3;
  const quantized = Math.max(step, Math.round(rawLots / step) * step);
  const lots = Number(quantized.toFixed(precision));

  const actualRiskEur = Number(
    (stopDist * lots * asset.contractSize * quoteToEur).toFixed(2)
  );

  return {
    lots,
    estimatedRiskEur: Math.max(0.01, actualRiskEur),
  };
}

export interface BotSignalCandidate {
  asset: MarketAsset;
  direction: 'Rialzista' | 'Ribassista';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  plannedRR: number;
  confluenceScore: number;
  lots: number;
  riskEur: number;
  rankScore: number;
  rationale: string;
}

/**
 * Single source of truth evaluating whether an asset qualifies under the chosen
 * BotTradingStyle (shared by execution engines and the redesigned Command Desk scanner).
 */
export function evaluateAssetForTradingMode(
  asset: MarketAsset,
  config: Pick<
    OwnerBotConfig,
    'tradingStyle' | 'scalpAggressiveness' | 'customRulesEnabled' | 'minConfluence' | 'minRR'
  >,
  lang: AppLanguage = 'it'
): TradingModeEvaluation {
  const activeStyle: BotTradingStyle = config.tradingStyle ?? 'SCALP';
  const aggr = config.scalpAggressiveness ?? 'AGGRESSIVE';
  const customRulesActive = Boolean(config.customRulesEnabled);
  const isAggressive = activeStyle === 'SCALP_AGGRESSIVE';
  const regime = detectMarketRegime(asset);
  const { metCount } = computeConfluenceScore(asset.conditions, lang);
  const geom = customRulesActive
    ? resolveTradeGeometry(asset)
    : resolveStyleGeometry(asset, activeStyle);

  const isLong = geom.direction === 'Rialzista';
  const ema20Aligned = isLong
    ? asset.price >= asset.dynamicEma20
    : asset.price <= asset.dynamicEma20;
  const emaStructureAligned = isLong
    ? asset.dynamicEma20 >= asset.dynamicEma50
    : asset.dynamicEma20 <= asset.dynamicEma50;
  const rsiSweetSpot = isLong
    ? asset.rsi14 >= 45 && asset.rsi14 <= 72
    : asset.rsi14 >= 28 && asset.rsi14 <= 55;

  const checks: TradingModeCheck[] = [];
  let blockerIt = '';
  let blockerEn = '';

  const fail = (itMsg: string, enMsg: string) => {
    if (!blockerIt) {
      blockerIt = itMsg;
      blockerEn = enMsg;
    }
  };

  checks.push({
    label: lang === 'en' ? 'Geometry SL/TP' : 'Geometria SL/TP',
    passed: geom.valid,
    value: geom.valid ? `1:${geom.plannedRR.toFixed(2)}` : '—',
  });
  if (!geom.valid) {
    fail('Geometria SL/TP non valida', 'Invalid SL/TP geometry');
  }

  if (customRulesActive) {
    const confOk = metCount >= config.minConfluence;
    const rrOk = geom.plannedRR >= config.minRR;
    checks.push({
      label: lang === 'en' ? 'Confluence' : 'Confluenza',
      passed: confOk,
      value: `${metCount}/5 (min ${config.minConfluence})`,
    });
    checks.push({
      label: 'R:R',
      passed: rrOk,
      value: `1:${geom.plannedRR.toFixed(2)} (min ${config.minRR.toFixed(1)})`,
    });
    if (!confOk) fail(`Confluenza ${metCount}/5 sotto soglia`, `Confluence ${metCount}/5 below target`);
    if (!rrOk) fail(`R:R 1:${geom.plannedRR.toFixed(2)} insufficiente`, `R:R 1:${geom.plannedRR.toFixed(2)} too low`);
  } else {
    // 1. RSI Exhaustion check (stricter for DAY/SWING, looser for SCALP_AGGRESSIVE)
    const rsiCeiling = isAggressive && aggr === 'ULTRA' ? 87 : activeStyle === 'DAY' ? 74 : 83;
    const rsiFloor = isAggressive && aggr === 'ULTRA' ? 13 : activeStyle === 'DAY' ? 26 : 17;
    const rsiSafe =
      regime.regime === 'MEAN_REVERSION' ||
      (isLong ? asset.rsi14 <= rsiCeiling : asset.rsi14 >= rsiFloor);
    checks.push({
      label: 'RSI Guard',
      passed: rsiSafe,
      value: `${asset.rsi14.toFixed(0)}`,
    });
    if (!rsiSafe) {
      fail(
        `RSI estremo (${asset.rsi14.toFixed(0)})`,
        `Exhausted RSI (${asset.rsi14.toFixed(0)})`
      );
    }

    // 2. Trend & Confluence thresholds per mode
    const minTrend = isAggressive
      ? aggr === 'ULTRA'
        ? 12
        : aggr === 'BALANCED'
          ? 22
          : 18
      : activeStyle === 'SWING'
        ? 48
        : activeStyle === 'DAY'
          ? 36
          : activeStyle === 'MULTI_VOLUME'
            ? 34
            : 28;
    const minMet = isAggressive
      ? aggr === 'ULTRA'
        ? 0
        : 1
      : activeStyle === 'SWING'
        ? 3
        : 2;

    const trendOrConfOk =
      activeStyle === 'SWING'
        ? asset.trendStrength >= minTrend && metCount >= minMet
        : asset.trendStrength >= minTrend || metCount >= minMet;

    checks.push({
      label: lang === 'en' ? 'Trend / Conf' : 'Trend / Conf',
      passed: trendOrConfOk,
      value: `${asset.trendStrength} · ${metCount}/5`,
    });
    if (!trendOrConfOk) {
      fail(
        `Trend ${asset.trendStrength} / Conf ${metCount}/5 insufficienti`,
        `Trend ${asset.trendStrength} / Conf ${metCount}/5 too weak`
      );
    }

    // 3. Dedicated strategy structure/volume rule per mode
    if (activeStyle === 'SWING') {
      const noCounterTrend =
        regime.regime !== 'CHOPPY_RANGE' && regime.regime !== 'MEAN_REVERSION';
      const swingOk = emaStructureAligned && noCounterTrend;
      checks.push({
        label: lang === 'en' ? 'HTF Structure' : 'Struttura EMA20/50',
        passed: swingOk,
        value: emaStructureAligned ? regime.regime : 'Controtendenza',
      });
      if (!emaStructureAligned) {
        fail('EMA20/EMA50 non allineate per Swing', 'EMA20/EMA50 misaligned for Swing');
      } else if (!noCounterTrend) {
        fail(`Regime ${regime.regime} escluso in Swing`, `${regime.regime} excluded in Swing`);
      }
    } else if (activeStyle === 'DAY') {
      const dayBreakout = regime.regime === 'BREAKOUT_MOMENTUM' && asset.volumeRatio >= 1.15;
      const dayTrendOk =
        (ema20Aligned && emaStructureAligned) ||
        dayBreakout ||
        regime.regime === 'MEAN_REVERSION';
      const notWeakChop =
        regime.regime !== 'CHOPPY_RANGE' || (metCount >= 3 && asset.trendStrength >= 42);
      checks.push({
        label: lang === 'en' ? 'Session Bias' : 'Sessione EMA',
        passed: dayTrendOk && notWeakChop,
        value: ema20Aligned && emaStructureAligned ? 'Allineata' : `Vol ${asset.volumeRatio.toFixed(2)}x`,
      });
      if (!notWeakChop) {
        fail('Range laterale compresso', 'Compressed choppy range');
      } else if (!dayTrendOk) {
        fail('EMA20/50 o volume breakout assenti', 'Missing EMA20/50 or breakout volume');
      }
    } else if (activeStyle === 'MULTI_VOLUME') {
      const volOk = asset.volumeRatio >= 1.05 || metCount >= 4;
      checks.push({
        label: lang === 'en' ? 'Rel. Volume' : 'Volume Rel.',
        passed: volOk,
        value: `${asset.volumeRatio.toFixed(2)}x`,
      });
      if (!volOk) {
        fail(`Volume ${asset.volumeRatio.toFixed(2)}x < 1.05x`, `Volume ${asset.volumeRatio.toFixed(2)}x < 1.05x`);
      }
    } else if (activeStyle === 'SCALP') {
      const chopOk =
        regime.regime !== 'CHOPPY_RANGE' || (metCount >= 3 && asset.trendStrength >= 42);
      checks.push({
        label: lang === 'en' ? 'Chop Guard' : 'Filtro Chop',
        passed: chopOk,
        value: regime.regime === 'CHOPPY_RANGE' ? 'Laterale' : 'Pulito',
      });
      if (!chopOk) {
        fail('Laterale debole filtrato', 'Weak choppy range filtered');
      }
    } else {
      // SCALP_AGGRESSIVE: tracks momentum velocity / liquidity pulse
      const pulseOk =
        aggr === 'ULTRA' || asset.volumeRatio >= 0.9 || Math.abs(asset.changePct24h) >= 0.15;
      checks.push({
        label: lang === 'en' ? 'Momentum Pulse' : 'Impulso Rapid',
        passed: pulseOk,
        value: `${Math.abs(asset.changePct24h).toFixed(2)}% · ${asset.volumeRatio.toFixed(2)}x`,
      });
      if (!pulseOk) {
        fail('Impulso intraday piatto', 'Flat intraday momentum');
      }
    }
  }

  const regimeBonus =
    regime.regime === 'STRONG_TREND'
      ? activeStyle === 'SWING'
        ? 36
        : 26
      : regime.regime === 'BREAKOUT_MOMENTUM'
        ? activeStyle === 'MULTI_VOLUME'
          ? 34
          : 22
        : regime.regime === 'MEAN_REVERSION'
          ? 14
          : isAggressive
            ? 4
            : -20;

  const aPlusBonus =
    ema20Aligned && asset.volumeRatio >= 1.15 && metCount >= 3 ? 16 : 0;

  const styleBonus = isAggressive
    ? (asset.volumeRatio >= 1.12 ? 24 : 10) + (Math.abs(asset.changePct24h) >= 0.4 ? 16 : 6)
    : activeStyle === 'MULTI_VOLUME'
      ? asset.volumeRatio >= 1.25
        ? 36
        : asset.volumeRatio >= 1.1
          ? 18
          : -8
      : activeStyle === 'SWING'
        ? (asset.trendStrength >= 70 ? 24 : 0) + (emaStructureAligned ? 16 : -12)
        : activeStyle === 'DAY'
          ? (ema20Aligned && emaStructureAligned ? 16 : 0) + (rsiSweetSpot ? 12 : 0)
          : 0;

  const score = Math.round(
    customRulesActive
      ? metCount * 25 +
        asset.trendStrength * 1.5 +
        geom.plannedRR * 15 +
        asset.volumeRatio * 10
      : regimeBonus +
        aPlusBonus +
        styleBonus +
        (ema20Aligned ? 20 : 0) +
        (rsiSweetSpot ? 14 : 0) +
        asset.trendStrength * 1.1 +
        asset.volumeRatio * 14 +
        metCount * 10 +
        geom.plannedRR * 8
  );

  const eligible = !blockerIt;

  return {
    eligible,
    mode: activeStyle,
    direction: geom.direction,
    entryPrice: geom.entryPrice,
    stopLoss: geom.stopLoss,
    takeProfit: geom.takeProfit,
    plannedRR: geom.plannedRR,
    confluenceScore: metCount,
    regime,
    score,
    reasonIt: eligible
      ? `${regime.optimalStrategy} · Score ${score}`
      : blockerIt,
    reasonEn: eligible
      ? `${regime.optimalStrategy} · Score ${score}`
      : blockerEn,
    checks,
  };
}

export function selectAutonomousBotSignals(
  assets: MarketAsset[],
  state: OwnerBotState,
  lang: AppLanguage = 'it',
  allowedSymbols?: Set<string> | string[],
  nowIso?: string,
  closedInCurrentCycle?: ReadonlySet<string>
): BotSignalCandidate[] {
  const effectiveNowIso = nowIso || state.lastScanAtIso || new Date().toISOString();
  const effectiveNowMs = Date.parse(effectiveNowIso);
  const openSymbols = new Set(
    state.trades.filter((t) => t.status === 'OPEN').map((t) => t.symbol)
  );
  const allowedSet = allowedSymbols
    ? (allowedSymbols instanceof Set ? allowedSymbols : new Set(allowedSymbols))
    : null;
  const customRulesActive = Boolean(state.config.customRulesEnabled);
  const effectiveMaxPositions = customRulesActive
    ? state.config.maxOpenPositions
    : getAutonomousMaxPositions(state.cashBalanceEur, state.config.tradingStyle);

  const slotsAvailable = Math.max(0, effectiveMaxPositions - openSymbols.size);
  if (slotsAvailable === 0 || state.cashBalanceEur < 1) {
    return [];
  }

  const candidates: BotSignalCandidate[] = [];

  const consecutiveLosses = countConsecutiveLosses(state.trades);

  for (const asset of assets) {
    if (!AXI_SUPPORTED_SYMBOLS.has(asset.symbol)) continue;
    if (isAssetExplicitlyDisabled(asset.symbol)) continue;
    if (openSymbols.has(asset.symbol)) continue;
    if (allowedSet && !allowedSet.has(asset.symbol)) continue;

    // 1. Automatic Price Feed Sanity Guard (blocks <=0/NaN, stale >60s, disabled, anomalous ticks)
    const feedCheck = validateAssetLiveFeedForExecution(asset, effectiveNowIso);
    if (!feedCheck.valid) continue;

    // 2. Global Market Hours Guard (blocks Forex weekend Fri 22:00-Sun 22:00 UTC, Metals/Indices off-hours; Crypto 24/7)
    const marketHours = getMarketHoursStatus(asset, effectiveNowIso);
    if (!marketHours.open) continue;

    // Single target symbol filter (e.g. 'XAUUSD')
    if (
      state.config.targetSymbol &&
      state.config.targetSymbol !== 'TUTTI' &&
      state.config.targetSymbol.trim() !== '' &&
      asset.symbol !== state.config.targetSymbol.toUpperCase()
    ) {
      continue;
    }

    // Specific multi-market watchlist filter (e.g. ['XAUUSD', 'EURUSD', 'BTCUSD'])
    if (
      Array.isArray(state.config.selectedSymbols) &&
      state.config.selectedSymbols.length > 0 &&
      !state.config.selectedSymbols.includes(asset.symbol)
    ) {
      continue;
    }

    if (
      state.config.marketFilter !== 'Tutti' &&
      asset.category !== state.config.marketFilter
    ) {
      continue;
    }

    const activeStyle: BotTradingStyle = state.config.tradingStyle ?? 'SCALP';
    const aggr = state.config.scalpAggressiveness ?? 'AGGRESSIVE';
    const isAggressive = activeStyle === 'SCALP_AGGRESSIVE';

    // 3. Mandatory Post-Close Symbol Cooldown (eliminates same-ms / same-cycle re-opens after ANY close)
    const styleBaseCooldownSec = isAggressive
      ? aggr === 'ULTRA'
        ? MIN_REOPEN_COOLDOWN_SEC
        : aggr === 'BALANCED'
          ? 45
          : 35
      : activeStyle === 'SWING'
        ? 240
        : activeStyle === 'DAY'
          ? 120
          : DEFAULT_REOPEN_COOLDOWN_SEC;
    const configuredCooldownSec =
      typeof state.config.reopenCooldownSec === 'number' &&
      Number.isFinite(state.config.reopenCooldownSec) &&
      state.config.reopenCooldownSec !== DEFAULT_REOPEN_COOLDOWN_SEC
        ? Math.max(MIN_REOPEN_COOLDOWN_SEC, Math.round(state.config.reopenCooldownSec))
        : styleBaseCooldownSec;

    const baseCooldown = checkSymbolReopenCooldown({
      symbol: asset.symbol,
      trades: state.trades,
      nowIso: effectiveNowIso,
      cooldownSec: configuredCooldownSec,
      closedInCurrentCycle,
    });
    if (baseCooldown.blocked) continue;

    // 4. Live EUR FX conversion guard when operating on live-timestamped multi-asset feeds
    if (asset.quoteUpdatedAtIso && assets.length > 1) {
      const fxRes = getLiveQuoteToEurRateStrict(
        asset.symbol,
        assets,
        Number.isFinite(effectiveNowMs) ? effectiveNowMs : Date.now()
      );
      if (!fxRes.ok) continue;
    }

    const evaluation = evaluateAssetForTradingMode(asset, state.config, lang);
    if (!evaluation.eligible) continue;

    const regime = evaluation.regime;
    const metCount = evaluation.confluenceScore;
    const geom = {
      valid: true,
      direction: evaluation.direction,
      entryPrice: evaluation.entryPrice,
      stopLoss: evaluation.stopLoss,
      takeProfit: evaluation.takeProfit,
      plannedRR: evaluation.plannedRR,
    };

    // Extended anti-whipsaw SL cooldown on same symbol + same direction
    if (!customRulesActive && activeStyle === 'SCALP') {
      const latestSameSym = state.trades.find(
        (t) => t.status !== 'OPEN' && t.symbol === asset.symbol
      );
      if (
        latestSameSym &&
        latestSameSym.status === 'SL_HIT' &&
        latestSameSym.direction === geom.direction &&
        !(asset.trendStrength >= 78 && metCount >= 4)
      ) {
        const slCooldown = checkSymbolReopenCooldown({
          symbol: asset.symbol,
          trades: [latestSameSym],
          nowIso: effectiveNowIso,
          cooldownSec: 90,
        });
        if (slCooldown.blocked) continue;
      }
    }

    const riskPct = customRulesActive
      ? state.config.riskPerTradePct
      : getAutonomousRiskPct(
          asset,
          metCount,
          state.cashBalanceEur,
          consecutiveLosses,
          activeStyle,
          aggr
        );

    const sizing = computeBotMicroSize({
      equityEur: state.cashBalanceEur,
      riskPct,
      entryPrice: geom.entryPrice,
      stopLoss: geom.stopLoss,
      asset,
      assets,
    });

    if (sizing.estimatedRiskEur > state.cashBalanceEur * 0.5) {
      continue;
    }

    const rankScore = evaluation.score;

    const styleTag = getStyleShortTag(activeStyle);
    const stylePrefix = styleTag ? `${styleTag} ` : '';
    const rationale = customRulesActive
      ? `${stylePrefix}Regole Attive · Conf ${metCount}/5 · RSI ${asset.rsi14.toFixed(0)} · R:R 1:${geom.plannedRR.toFixed(2)}`
      : `${stylePrefix}${regime.optimalStrategy} (${regime.confidencePct}%) · RSI ${asset.rsi14.toFixed(0)} · R:R 1:${geom.plannedRR.toFixed(2)}`;

    candidates.push({
      asset,
      direction: geom.direction,
      entryPrice: geom.entryPrice,
      stopLoss: geom.stopLoss,
      takeProfit: geom.takeProfit,
      plannedRR: geom.plannedRR,
      confluenceScore: metCount,
      lots: sizing.lots,
      riskEur: sizing.estimatedRiskEur,
      rankScore,
      rationale,
    });
  }

  candidates.sort((a, b) => b.rankScore - a.rankScore);

  // Portfolio correlation & concentration guard in autonomous mode (cap same-side USD, Crypto, Metals at 2, and Gold XAU* at 1)
  if (!customRulesActive && effectiveMaxPositions >= 3) {
    const isGoldSymbol = (sym: string) => sym.toUpperCase().startsWith('XAU');
    const openTrades = state.trades.filter((t) => t.status === 'OPEN');
    let usdLongCount = 0;
    let usdShortCount = 0;
    let cryptoCount = 0;
    let metalsCount = 0;
    let goldCount = 0;
    for (const tr of openTrades) {
      const side = getUsdExposureSide(tr.symbol, tr.direction);
      if (side === 'USD_LONG') usdLongCount += 1;
      else if (side === 'USD_SHORT') usdShortCount += 1;
      if (tr.market === 'Crypto') cryptoCount += 1;
      if (tr.market === 'Metalli') metalsCount += 1;
      if (isGoldSymbol(tr.symbol)) goldCount += 1;
    }

    const diversified: BotSignalCandidate[] = [];
    for (const cand of candidates) {
      if (diversified.length >= slotsAvailable) break;
      const side = getUsdExposureSide(cand.asset.symbol, cand.direction);
      const isGold = isGoldSymbol(cand.asset.symbol);
      if (side === 'USD_LONG' && usdLongCount >= 2) continue;
      if (side === 'USD_SHORT' && usdShortCount >= 2) continue;
      if (cand.asset.category === 'Crypto' && cryptoCount >= 2) continue;
      if (isGold && goldCount >= 1) continue;
      if (cand.asset.category === 'Metalli' && metalsCount >= 2) continue;

      diversified.push(cand);
      if (side === 'USD_LONG') usdLongCount += 1;
      else if (side === 'USD_SHORT') usdShortCount += 1;
      if (cand.asset.category === 'Crypto') cryptoCount += 1;
      if (cand.asset.category === 'Metalli') metalsCount += 1;
      if (isGold) goldCount += 1;
    }
    return diversified;
  }

  return candidates.slice(0, slotsAvailable);
}

export function summarizeMarketRegimes(
  assets: MarketAsset[]
): Record<MarketRegime, number> {
  const counts: Record<MarketRegime, number> = {
    STRONG_TREND: 0,
    BREAKOUT_MOMENTUM: 0,
    MEAN_REVERSION: 0,
    CHOPPY_RANGE: 0,
  };
  for (const asset of assets) {
    const r = detectMarketRegime(asset).regime;
    counts[r] += 1;
  }
  return counts;
}

export interface BotLiveMetrics {
  openTradesCount: number;
  closedTradesCount: number;
  winsCount: number;
  lossesCount: number;
  winRatePct: number;
  floatingPnlEur: number;
  realizedPnlEur: number;
  currentEquityEur: number;
  netReturnPct: number;
  maxDrawdownPct: number;
  dailyDrawdownPct: number;
  profitFactor: number;
  expectancyEur: number;
  avgWinEur: number;
  avgLossEur: number;
  avgRealizedRR: number;
  bestTradeEur: number;
  worstTradeEur: number;
  activeRiskEur: number;
  activeRiskPct: number;
  protectedOpenCount: number;
  currentStreak: {
    type: 'WIN' | 'LOSS' | 'NONE';
    count: number;
  };
}

export interface BotSymbolPerformance {
  symbol: string;
  tradesCount: number;
  winsCount: number;
  winRatePct: number;
  netPnlEur: number;
  totalPips: number;
  profitFactor: number;
}

export function isTradeBreakevenProtected(trade: OwnerBotTrade): boolean {
  if (trade.status !== 'OPEN') return false;
  if (!Number.isFinite(trade.stopLoss) || !Number.isFinite(trade.entryPrice)) {
    return false;
  }
  return trade.direction === 'Rialzista'
    ? trade.stopLoss >= trade.entryPrice
    : trade.stopLoss <= trade.entryPrice;
}

export function computeBotSymbolBreakdown(
  trades: OwnerBotTrade[]
): BotSymbolPerformance[] {
  const closed = trades.filter((t) => t.status !== 'OPEN');
  const map = new Map<
    string,
    {
      tradesCount: number;
      winsCount: number;
      netPnlEur: number;
      totalPips: number;
      grossProfit: number;
      grossLoss: number;
    }
  >();

  for (const t of closed) {
    const cur = map.get(t.symbol) ?? {
      tradesCount: 0,
      winsCount: 0,
      netPnlEur: 0,
      totalPips: 0,
      grossProfit: 0,
      grossLoss: 0,
    };
    cur.tradesCount += 1;
    cur.netPnlEur += t.pnlEur;
    cur.totalPips += t.pips;
    if (t.pnlEur > 0) {
      cur.winsCount += 1;
      cur.grossProfit += t.pnlEur;
    } else if (t.pnlEur < 0) {
      cur.grossLoss += Math.abs(t.pnlEur);
    }
    map.set(t.symbol, cur);
  }

  return Array.from(map.entries())
    .map(([symbol, s]) => ({
      symbol,
      tradesCount: s.tradesCount,
      winsCount: s.winsCount,
      winRatePct:
        s.tradesCount > 0
          ? Number(((s.winsCount / s.tradesCount) * 100).toFixed(1))
          : 0,
      netPnlEur: Number(s.netPnlEur.toFixed(2)),
      totalPips: Number(s.totalPips.toFixed(1)),
      profitFactor:
        s.grossLoss > 0
          ? Number((s.grossProfit / s.grossLoss).toFixed(2))
          : s.grossProfit > 0
            ? 99
            : 0,
    }))
    .sort((a, b) => b.netPnlEur - a.netPnlEur);
}

export function computeBotLiveMetrics(
  state: OwnerBotState,
  assets: MarketAsset[]
): BotLiveMetrics {
  const assetMap = new Map(assets.map((a) => [a.symbol, a]));
  const openTrades = state.trades.filter((t) => t.status === 'OPEN');
  const closedTrades = state.trades.filter((t) => t.status !== 'OPEN');
  const wins = closedTrades.filter((t) => t.pnlEur > 0);
  const losses = closedTrades.filter((t) => t.pnlEur < 0);
  const winsCount = wins.length;
  const lossesCount = closedTrades.length - winsCount;

  let grossProfit = 0;
  let grossLoss = 0;
  let bestTradeEur = 0;
  let worstTradeEur = 0;
  for (const t of closedTrades) {
    if (t.pnlEur > 0) grossProfit += t.pnlEur;
    if (t.pnlEur < 0) grossLoss += Math.abs(t.pnlEur);
    if (t.pnlEur > bestTradeEur) bestTradeEur = t.pnlEur;
    if (t.pnlEur < worstTradeEur) worstTradeEur = t.pnlEur;
  }

  const avgWinEur = wins.length > 0 ? grossProfit / wins.length : 0;
  const avgLossEur = losses.length > 0 ? grossLoss / losses.length : 0;
  const profitFactor =
    grossLoss > 0
      ? Number((grossProfit / grossLoss).toFixed(2))
      : grossProfit > 0
        ? 99
        : 0;
  const avgRealizedRR =
    avgLossEur > 0 ? Number((avgWinEur / avgLossEur).toFixed(2)) : 0;
  const expectancyEur =
    closedTrades.length > 0
      ? Number(((grossProfit - grossLoss) / closedTrades.length).toFixed(2))
      : 0;

  // Compute latest consecutive win or loss streak from newest closed trade
  const sortedClosedNewestFirst = [...closedTrades].sort((a, b) => {
    const ta = Date.parse(a.closedAtIso || a.openedAtIso) || 0;
    const tb = Date.parse(b.closedAtIso || b.openedAtIso) || 0;
    return tb - ta;
  });
  let streakType: 'WIN' | 'LOSS' | 'NONE' = 'NONE';
  let streakCount = 0;
  for (const t of sortedClosedNewestFirst) {
    const tType: 'WIN' | 'LOSS' = t.pnlEur > 0 ? 'WIN' : 'LOSS';
    if (streakType === 'NONE') {
      streakType = tType;
      streakCount = 1;
    } else if (streakType === tType) {
      streakCount += 1;
    } else {
      break;
    }
  }

  let floatingPnlEur = 0;
  let activeRiskEur = 0;
  let protectedOpenCount = 0;
  for (const trade of openTrades) {
    const isProtected = isTradeBreakevenProtected(trade);
    if (isProtected) {
      protectedOpenCount += 1;
    } else {
      activeRiskEur += Math.max(0, Number(trade.riskEur) || 0);
    }

    const asset = assetMap.get(trade.symbol);
    if (!asset) {
      floatingPnlEur += trade.pnlEur;
      continue;
    }
    const status = evaluateLiveSlTpStatus({
      entry: {
        symbol: trade.symbol,
        market: trade.market,
        direction: trade.direction,
        entryPrice: trade.entryPrice,
        stopLoss: trade.stopLoss,
        takeProfit: trade.takeProfit,
        sizeUnits: trade.lots,
      },
      asset,
      assets,
    });
    floatingPnlEur += status.floatingPnlEur;
  }

  floatingPnlEur = Number(floatingPnlEur.toFixed(2));
  activeRiskEur = Number(activeRiskEur.toFixed(2));
  const currentEquityEur = Number(
    Math.max(0, state.cashBalanceEur + floatingPnlEur).toFixed(2)
  );
  const activeRiskPct =
    currentEquityEur > 0
      ? Number(((activeRiskEur / currentEquityEur) * 100).toFixed(1))
      : 0;
  const initial = Math.max(1, state.config.initialCapitalEur);
  const realizedPnlEur = Number((state.cashBalanceEur - initial).toFixed(2));
  const netReturnPct = Number((((currentEquityEur - initial) / initial) * 100).toFixed(2));

  let peak = initial;
  let maxDd = 0;
  for (const pt of state.equityCurve) {
    if (pt.equityEur > peak) peak = pt.equityEur;
    if (peak > 0) {
      const dd = ((peak - pt.equityEur) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }
  }
  const peakOverall = Math.max(peak, state.peakEquityEur, currentEquityEur);
  if (peakOverall > 0) {
    const liveDd = ((peakOverall - currentEquityEur) / peakOverall) * 100;
    if (liveDd > maxDd) maxDd = liveDd;
  }

  const dailyDrawdownPct =
    state.dailyStartEquityEur > 0
      ? Number(
          Math.max(
            0,
            ((state.dailyStartEquityEur - currentEquityEur) / state.dailyStartEquityEur) * 100
          ).toFixed(2)
        )
      : 0;

  return {
    openTradesCount: openTrades.length,
    closedTradesCount: closedTrades.length,
    winsCount,
    lossesCount,
    winRatePct:
      closedTrades.length > 0
        ? Number(((winsCount / closedTrades.length) * 100).toFixed(1))
        : 0,
    floatingPnlEur,
    realizedPnlEur,
    currentEquityEur,
    netReturnPct,
    maxDrawdownPct: Number(maxDd.toFixed(2)),
    dailyDrawdownPct,
    profitFactor,
    expectancyEur,
    avgWinEur: Number(avgWinEur.toFixed(2)),
    avgLossEur: Number(avgLossEur.toFixed(2)),
    avgRealizedRR,
    bestTradeEur: Number(bestTradeEur.toFixed(2)),
    worstTradeEur: Number(worstTradeEur.toFixed(2)),
    activeRiskEur,
    activeRiskPct,
    protectedOpenCount,
    currentStreak: {
      type: streakType,
      count: streakCount,
    },
  };
}

let logGlobalCounter = 0;

export function makeBotLogId(
  prefix: string,
  nowIso: string,
  idx: number,
  suffix = ''
): string {
  logGlobalCounter = (logGlobalCounter + 1) % 1000000;
  const digits = nowIso.replace(/[^0-9]/g, '');
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${digits}_${idx}_${logGlobalCounter}_${rand}${suffix ? `_${suffix}` : ''}`;
}

export interface BotCycleStepResult {
  nextState: OwnerBotState;
  changedTrades: OwnerBotTrade[];
  stateMutated: boolean;
}

export interface OpenLifecycleResult {
  updatedTrades: OwnerBotTrade[];
  changedTrades: OwnerBotTrade[];
  newLogs: OwnerBotDecisionLog[];
  cashBalance: number;
  equityCurve: OwnerBotEquityPoint[];
  tradesMutated: boolean;
  dailyAnchorDate: string;
  dailyStartEquityEur: number;
  drawdownHalted: boolean;
  interimMetrics: BotLiveMetrics;
  closedSymbolsThisCycle: Set<string>;
}

export function advanceOpenTradesAndDrawdown(
  prevState: OwnerBotState,
  assets: MarketAsset[],
  nowIso: string
): OpenLifecycleResult {
  const customRulesActive = Boolean(prevState.config.customRulesEnabled);
  const assetMap = new Map(assets.map((a) => [a.symbol, a]));
  const changedTrades: OwnerBotTrade[] = [];
  const newLogs: OwnerBotDecisionLog[] = [];
  const closedSymbolsThisCycle = new Set<string>();
  let cashBalance = prevState.cashBalanceEur;
  let equityCurve = [...prevState.equityCurve];
  let tradesMutated = false;

  const updatedTrades: OwnerBotTrade[] = prevState.trades.map((trade) => {
    if (trade.status !== 'OPEN') return trade;

    const liveAsset = assetMap.get(trade.symbol);
    if (!liveAsset) return trade;

    // Never trigger SL/TP or adaptive exits on corrupted, stale (>60s), disabled, or non-positive ticks
    const tickSanity = validateAssetLiveFeedForExecution(liveAsset, nowIso);
    if (!tickSanity.valid) return trade;

    const livePrice = liveAsset.price;
    const isLong = trade.direction === 'Rialzista';
    const openedMsRaw = Date.parse(trade.openedAtIso);
    const nowMsRaw = Date.parse(nowIso);
    const isSameInstantTick =
      Number.isFinite(openedMsRaw) && Number.isFinite(nowMsRaw) && nowMsRaw <= openedMsRaw;

    const hitTp = !isSameInstantTick && (isLong ? livePrice >= trade.takeProfit : livePrice <= trade.takeProfit);
    const hitSl = !isSameInstantTick && (isLong ? livePrice <= trade.stopLoss : livePrice >= trade.stopLoss);

    if (hitTp || hitSl) {
      const fillPrice = hitTp ? trade.takeProfit : trade.stopLoss;
      const fin = calculateTradeFinancials({
        asset: liveAsset,
        direction: trade.direction,
        entryPrice: trade.entryPrice,
        comparePrice: fillPrice,
        stopLoss: trade.stopLoss,
        takeProfit: trade.takeProfit,
        lots: trade.lots,
        assets,
      });

      cashBalance = Number(Math.max(0, cashBalance + fin.pnlEur).toFixed(2));
      const closedTrade: OwnerBotTrade = {
        ...trade,
        exitPrice: fillPrice,
        pips: fin.pips,
        pnlEur: fin.pnlEur,
        status: hitTp ? 'TP_HIT' : 'SL_HIT',
        closedAtIso: nowIso,
      };
      changedTrades.push(closedTrade);
      closedSymbolsThisCycle.add(trade.symbol.toUpperCase());
      tradesMutated = true;

      const isTrailingProfit = !hitTp && fin.pnlEur >= 0;
      equityCurve.push({
        index: equityCurve.length,
        equityEur: cashBalance,
        label: `${trade.symbol} ${hitTp ? 'TP' : isTrailingProfit ? 'Trail SL' : 'SL'}`,
        timestampIso: nowIso,
      });

      newLogs.push({
        id: makeBotLogId(hitTp ? 'tp' : isTrailingProfit ? 'trail_sl' : 'sl', nowIso, newLogs.length),
        timestampIso: nowIso,
        action: hitTp || isTrailingProfit ? 'CLOSE_TP' : 'CLOSE_SL',
        symbol: trade.symbol,
        message: `${trade.symbol} ${hitTp ? 'Take Profit' : isTrailingProfit ? 'Trailing Stop' : 'Stop Loss'} @ ${fillPrice} (${fin.pnlEur >= 0 ? '+' : ''}${fin.pnlEur.toFixed(2)} €)`,
      });

      return closedTrade;
    }

    // Autonomous market-adaptive profit maximization & capital defense
    if (!customRulesActive) {
      const liveRegime = detectMarketRegime(liveAsset);
      const tpDist = Math.abs(trade.takeProfit - trade.entryPrice);
      const slDist = Math.abs(trade.entryPrice - trade.stopLoss);
      const progress =
        tpDist > 0
          ? isLong
            ? (livePrice - trade.entryPrice) / tpDist
            : (trade.entryPrice - livePrice) / tpDist
          : 0;
      const drawdownProgress =
        slDist > 0
          ? isLong
            ? (livePrice - trade.entryPrice) / slDist
            : (trade.entryPrice - livePrice) / slDist
          : 0;
      const openedMs = Date.parse(trade.openedAtIso);
      const nowMs = Date.parse(nowIso);
      const ageMs =
        Number.isFinite(openedMs) && Number.isFinite(nowMs)
          ? Math.max(0, nowMs - openedMs)
          : 0;

      const momentumFlippedAgainst =
        (isLong && liveAsset.price < liveAsset.dynamicEma20 && liveAsset.rsi14 < 46) ||
        (!isLong && liveAsset.price > liveAsset.dynamicEma20 && liveAsset.rsi14 > 54);

      const regimeAligned = liveRegime.direction === trade.direction;

      const tradeStyle: BotTradingStyle = trade.tradingStyle ?? prevState.config.tradingStyle ?? 'SCALP';
      const aggr = prevState.config.scalpAggressiveness ?? 'AGGRESSIVE';
      const isAggr = tradeStyle === 'SCALP_AGGRESSIVE';
      const isUltra = isAggr && aggr === 'ULTRA';
      const isSwing = tradeStyle === 'SWING';
      const isDay = tradeStyle === 'DAY';
      const isMultiVol = tradeStyle === 'MULTI_VOLUME';

      const tpExtendTrigger = isAggr ? (isUltra ? 0.82 : 0.83) : isSwing ? 0.88 : 0.85;
      const tpExtendBoost = isSwing ? 0.45 : isAggr ? 0.28 : 0.35;
      const tpExtendLock = isSwing ? 0.55 : isAggr ? 0.62 : 0.58;

      // 1. Dynamic Take Profit Extension during surging aligned momentum (rides strong winners!)
      if (
        progress >= tpExtendTrigger &&
        progress < 1.0 &&
        regimeAligned &&
        (liveRegime.regime === 'STRONG_TREND' || liveRegime.regime === 'BREAKOUT_MOMENTUM') &&
        liveAsset.volumeRatio >= (isMultiVol ? 1.1 : 1.15) &&
        !trade.rationale.includes('[TP+]') &&
        tpDist > 0
      ) {
        const extendedTp = roundPriceByDecimals(
          isLong ? trade.takeProfit + tpDist * tpExtendBoost : trade.takeProfit - tpDist * tpExtendBoost,
          liveAsset.decimals
        );
        const boostedSl = roundPriceByDecimals(
          isLong ? trade.entryPrice + tpDist * tpExtendLock : trade.entryPrice - tpDist * tpExtendLock,
          liveAsset.decimals
        );
        const improvesSl = isLong ? boostedSl > trade.stopLoss : boostedSl < trade.stopLoss;
        const nextSl = improvesSl ? boostedSl : trade.stopLoss;
        const newSlDist = Math.abs(trade.entryPrice - nextSl);
        const newTpDist = Math.abs(extendedTp - trade.entryPrice);
        const nextRR = newSlDist > 0 ? Number((newTpDist / newSlDist).toFixed(2)) : trade.plannedRR;
        const fin = calculateTradeFinancials({
          asset: liveAsset,
          direction: trade.direction,
          entryPrice: trade.entryPrice,
          comparePrice: livePrice,
          stopLoss: nextSl,
          takeProfit: extendedTp,
          lots: trade.lots,
          assets,
        });
        const extendedTrade: OwnerBotTrade = {
          ...trade,
          stopLoss: nextSl,
          takeProfit: extendedTp,
          plannedRR: nextRR,
          pips: fin.pips,
          pnlEur: fin.pnlEur,
          rationale: `${trade.rationale} [TP+]`.slice(0, 400),
        };
        changedTrades.push(extendedTrade);
        tradesMutated = true;
        newLogs.push({
          id: makeBotLogId('tpext', nowIso, newLogs.length),
          timestampIso: nowIso,
          action: 'HOLD',
          symbol: trade.symbol,
          message: `TP Esteso ${trade.symbol} (${liveRegime.regime}) -> TP ${extendedTp} · SL ${nextSl}`,
        });
        return extendedTrade;
      }

      // 2. Style-tuned Fast Scalp Profit Lock on reversal or stagnation in range/reversion
      const lockFlipThreshold = isUltra ? 0.30 : isAggr ? 0.36 : isSwing ? 0.68 : isDay ? 0.55 : isMultiVol ? 0.50 : 0.45;
      const lockAge1Ms = isUltra ? 75_000 : isAggr ? 110_000 : isSwing ? 900_000 : isDay ? 300_000 : 180_000;
      const lockAge1Prog = isUltra ? 0.42 : isAggr ? 0.46 : isSwing ? 0.78 : isDay ? 0.68 : 0.60;
      const lockAge2Ms = isUltra ? 120_000 : isAggr ? 160_000 : isSwing ? 1_500_000 : isDay ? 480_000 : 240_000;
      const lockAge2Prog = isUltra ? 0.32 : isAggr ? 0.36 : isSwing ? 0.64 : isDay ? 0.54 : 0.48;
      const lockChopAgeMs = isUltra ? 45_000 : isAggr ? 60_000 : isSwing ? 360_000 : isDay ? 180_000 : 90_000;
      const lockChopProg = isUltra ? 0.32 : isAggr ? 0.36 : isSwing ? 0.64 : isDay ? 0.54 : 0.48;

      const shouldTakeFastScalp =
        (progress >= lockFlipThreshold && momentumFlippedAgainst) ||
        (ageMs >= lockAge1Ms && progress >= lockAge1Prog) ||
        (ageMs >= lockAge2Ms && progress >= lockAge2Prog) ||
        ((liveRegime.regime === 'CHOPPY_RANGE' || liveRegime.regime === 'MEAN_REVERSION') &&
          ageMs >= lockChopAgeMs &&
          progress >= lockChopProg);

      // 3. Adaptive Defensive Cut before full SL when opposite trend accelerates strongly
      const defCutDd = isUltra ? -0.38 : isAggr ? -0.45 : isSwing ? -0.78 : isDay ? -0.65 : isMultiVol ? -0.58 : -0.55;
      const defCutMinAgeMs = isUltra ? 12_000 : isAggr ? 15_000 : isSwing ? 120_000 : isDay ? 45_000 : 25_000;
      const shouldCutDefensive =
        drawdownProgress <= defCutDd &&
        drawdownProgress > -1.0 &&
        ageMs >= defCutMinAgeMs &&
        !regimeAligned &&
        momentumFlippedAgainst &&
        (liveRegime.regime === 'STRONG_TREND' ||
          liveRegime.regime === 'BREAKOUT_MOMENTUM' ||
          (isUltra && liveAsset.volumeRatio >= 1.15));

      if (shouldTakeFastScalp || shouldCutDefensive) {
        const fin = calculateTradeFinancials({
          asset: liveAsset,
          direction: trade.direction,
          entryPrice: trade.entryPrice,
          comparePrice: livePrice,
          stopLoss: trade.stopLoss,
          takeProfit: trade.takeProfit,
          lots: trade.lots,
          assets,
        });

        cashBalance = Number(Math.max(0, cashBalance + fin.pnlEur).toFixed(2));
        const closedAdaptive: OwnerBotTrade = {
          ...trade,
          exitPrice: livePrice,
          pips: fin.pips,
          pnlEur: fin.pnlEur,
          status: 'CLOSED_MANUAL',
          closedAtIso: nowIso,
        };
        changedTrades.push(closedAdaptive);
        closedSymbolsThisCycle.add(trade.symbol.toUpperCase());
        tradesMutated = true;

        equityCurve.push({
          index: equityCurve.length,
          equityEur: cashBalance,
          label: `${trade.symbol} ${shouldCutDefensive ? 'Guard' : 'Scalp'}`,
          timestampIso: nowIso,
        });

        newLogs.push({
          id: makeBotLogId(shouldCutDefensive ? 'guard' : 'scalp', nowIso, newLogs.length),
          timestampIso: nowIso,
          action: fin.pnlEur >= 0 ? 'CLOSE_TP' : 'CLOSE_MANUAL',
          symbol: trade.symbol,
          message: `${shouldCutDefensive ? 'Taglio Difensivo' : 'Scalp Lock'} ${trade.symbol} @ ${livePrice} (${fin.pnlEur >= 0 ? '+' : ''}${fin.pnlEur.toFixed(2)} €)`,
        });

        return closedAdaptive;
      }

      // 4. Multi-Stage Trailing Stop Loss tuned per BotTradingStyle
      const lockFactor = isUltra
        ? progress >= 0.78 ? 0.58 : progress >= 0.64 ? 0.42 : progress >= 0.48 ? 0.24 : progress >= 0.32 ? 0.08 : 0
        : isAggr
          ? progress >= 0.82 ? 0.58 : progress >= 0.68 ? 0.42 : progress >= 0.52 ? 0.24 : progress >= 0.36 ? 0.08 : 0
          : isSwing
            ? progress >= 0.92 ? 0.58 : progress >= 0.84 ? 0.42 : progress >= 0.74 ? 0.24 : progress >= 0.62 ? 0.08 : 0
            : isDay
              ? progress >= 0.90 ? 0.56 : progress >= 0.80 ? 0.40 : progress >= 0.68 ? 0.24 : progress >= 0.54 ? 0.08 : 0
              : isMultiVol
                ? progress >= 0.88 ? 0.56 : progress >= 0.77 ? 0.40 : progress >= 0.64 ? 0.24 : progress >= 0.50 ? 0.08 : 0
                : progress >= 0.86 ? 0.56 : progress >= 0.75 ? 0.40 : progress >= 0.62 ? 0.24 : progress >= 0.48 ? 0.08 : 0;
      if (lockFactor > 0 && tpDist > 0) {
        const lockedSl = roundPriceByDecimals(
          isLong
            ? trade.entryPrice + tpDist * lockFactor
            : trade.entryPrice - tpDist * lockFactor,
          liveAsset.decimals
        );
        const improvesSl = isLong
          ? lockedSl > trade.stopLoss
          : lockedSl < trade.stopLoss;
        if (improvesSl) {
          const fin = calculateTradeFinancials({
            asset: liveAsset,
            direction: trade.direction,
            entryPrice: trade.entryPrice,
            comparePrice: livePrice,
            stopLoss: lockedSl,
            takeProfit: trade.takeProfit,
            lots: trade.lots,
            assets,
          });
          const beTag = trade.rationale.includes('[BE]')
            ? trade.rationale
            : `${trade.rationale} [BE]`.slice(0, 400);
          const trailedTrade: OwnerBotTrade = {
            ...trade,
            stopLoss: lockedSl,
            pips: fin.pips,
            pnlEur: fin.pnlEur,
            rationale: beTag,
          };
          changedTrades.push(trailedTrade);
          tradesMutated = true;
          newLogs.push({
            id: makeBotLogId('trail', nowIso, newLogs.length),
            timestampIso: nowIso,
            action: 'HOLD',
            symbol: trade.symbol,
            message: `Trailing ${trade.symbol} (${Math.round(lockFactor * 100)}%) SL -> ${lockedSl}`,
          });
          return trailedTrade;
        }
      }
    }

    // Update live floating values on open trade for UI consistency
    const fin = calculateTradeFinancials({
      asset: liveAsset,
      direction: trade.direction,
      entryPrice: trade.entryPrice,
      comparePrice: livePrice,
      stopLoss: trade.stopLoss,
      takeProfit: trade.takeProfit,
      lots: trade.lots,
      assets,
    });
    return {
      ...trade,
      pips: fin.pips,
      pnlEur: fin.pnlEur,
    };
  });

  // Daily anchor & drawdown circuit-breaker check
  const todayStr = nowIso.slice(0, 10);
  let dailyAnchorDate = prevState.dailyAnchorDate;
  let dailyStartEquityEur = prevState.dailyStartEquityEur;
  let drawdownHalted = prevState.drawdownHalted;

  const workingStateBeforeOpen: OwnerBotState = {
    ...prevState,
    cashBalanceEur: cashBalance,
    dailyAnchorDate,
    dailyStartEquityEur,
    drawdownHalted,
    trades: updatedTrades,
    equityCurve,
  };

  const interimMetrics = computeBotLiveMetrics(workingStateBeforeOpen, assets);

  if (dailyAnchorDate !== todayStr) {
    dailyAnchorDate = todayStr;
    dailyStartEquityEur = interimMetrics.currentEquityEur;
    drawdownHalted = false;
  }

  const dailyLossPct =
    dailyStartEquityEur > 0
      ? ((dailyStartEquityEur - interimMetrics.currentEquityEur) /
          dailyStartEquityEur) *
        100
      : 0;

  const effectiveDailyDdLimit = customRulesActive
    ? prevState.config.dailyDrawdownLimitPct
    : 25;

  if (
    (dailyLossPct >= effectiveDailyDdLimit ||
      interimMetrics.currentEquityEur < 1) &&
    !drawdownHalted
  ) {
    drawdownHalted = true;
    tradesMutated = true;
    newLogs.push({
      id: makeBotLogId('dd', nowIso, newLogs.length),
      timestampIso: nowIso,
      action: 'PAUSED_DD',
      symbol: 'PORTFOLIO',
      message: `Drawdown ${dailyLossPct.toFixed(1)}% >= ${effectiveDailyDdLimit}%`,
    });
  } else if (
    drawdownHalted &&
    interimMetrics.currentEquityEur >= 1 &&
    dailyLossPct <= 0
  ) {
    drawdownHalted = false;
    tradesMutated = true;
    newLogs.push({
      id: makeBotLogId('dd_rec', nowIso, newLogs.length),
      timestampIso: nowIso,
      action: 'HOLD',
      symbol: 'PORTFOLIO',
      message: `Equity recuperata (€${interimMetrics.currentEquityEur.toFixed(2)} >= €${dailyStartEquityEur.toFixed(2)}) — operatività ripresa`,
    });
  }

  return {
    updatedTrades,
    changedTrades,
    newLogs,
    cashBalance,
    equityCurve,
    tradesMutated,
    dailyAnchorDate,
    dailyStartEquityEur,
    drawdownHalted,
    interimMetrics,
    closedSymbolsThisCycle,
  };
}

export function finalizeBotCycleState(params: {
  prevState: OwnerBotState;
  lifecycle: OpenLifecycleResult;
  finalTrades: OwnerBotTrade[];
  nowIso: string;
}): BotCycleStepResult {
  const { prevState, lifecycle, finalTrades, nowIso } = params;
  let equityCurve = lifecycle.equityCurve;
  if (equityCurve.length > 120) {
    equityCurve = [equityCurve[0], ...equityCurve.slice(-119)];
  }

  const newLogIds = new Set(lifecycle.newLogs.map((l) => l.id));
  const combinedLogs = [
    ...lifecycle.newLogs,
    ...prevState.decisionLog.filter((l) => !newLogIds.has(l.id)),
  ].slice(0, 40);

  const peakEquityEur = Math.max(
    prevState.peakEquityEur,
    lifecycle.interimMetrics.currentEquityEur,
    lifecycle.cashBalance
  );

  const nextState: OwnerBotState = {
    ...prevState,
    cashBalanceEur: lifecycle.cashBalance,
    peakEquityEur: Number(peakEquityEur.toFixed(2)),
    dailyStartEquityEur: Number(lifecycle.dailyStartEquityEur.toFixed(2)),
    dailyAnchorDate: lifecycle.dailyAnchorDate,
    drawdownHalted: lifecycle.drawdownHalted,
    totalScans: prevState.totalScans + 1,
    lastScanAtIso: nowIso,
    trades: finalTrades,
    equityCurve,
    decisionLog: combinedLogs,
  };

  return {
    nextState,
    changedTrades: lifecycle.changedTrades,
    stateMutated: lifecycle.tradesMutated,
  };
}

export function stepAutonomousBotCycle(
  prevState: OwnerBotState,
  assets: MarketAsset[],
  nowIso = new Date().toISOString(),
  lang: AppLanguage = 'it',
  allowedSymbols?: Set<string> | string[]
): BotCycleStepResult {
  const lifecycle = advanceOpenTradesAndDrawdown(prevState, assets, nowIso);
  let finalTrades = [...lifecycle.updatedTrades];

  if (!lifecycle.drawdownHalted) {
    const workingState: OwnerBotState = {
      ...prevState,
      cashBalanceEur: lifecycle.cashBalance,
      dailyAnchorDate: lifecycle.dailyAnchorDate,
      dailyStartEquityEur: lifecycle.dailyStartEquityEur,
      drawdownHalted: lifecycle.drawdownHalted,
      trades: finalTrades,
      equityCurve: lifecycle.equityCurve,
    };

    const signalCandidates = selectAutonomousBotSignals(
      assets,
      workingState,
      lang,
      allowedSymbols,
      nowIso,
      lifecycle.closedSymbolsThisCycle
    );

    for (let i = 0; i < signalCandidates.length; i++) {
      const sig = signalCandidates[i];
      const randSalt = Math.random().toString(36).slice(2, 6);
      const newTrade: OwnerBotTrade = {
        id: `bot_${sig.asset.symbol.toLowerCase()}_${nowIso.replace(/[^0-9]/g, '')}_${i}_${randSalt}`,
        symbol: sig.asset.symbol,
        name: sig.asset.name,
        market: sig.asset.category,
        timeframe: sig.asset.timeframe,
        direction: sig.direction,
        entryPrice: sig.entryPrice,
        exitPrice: 0,
        stopLoss: sig.stopLoss,
        takeProfit: sig.takeProfit,
        lots: sig.lots,
        riskEur: sig.riskEur,
        plannedRR: sig.plannedRR,
        pips: 0,
        pnlEur: 0,
        status: 'OPEN',
        confluenceScore: sig.confluenceScore,
        rationale: sig.rationale,
        tradingStyle: prevState.config.tradingStyle ?? 'SCALP',
        openedAtIso: nowIso,
        closedAtIso: '',
      };

      finalTrades = [newTrade, ...finalTrades];
      lifecycle.changedTrades.push(newTrade);
      lifecycle.tradesMutated = true;

      lifecycle.newLogs.push({
        id: makeBotLogId('open', nowIso, lifecycle.newLogs.length, newTrade.symbol),
        timestampIso: nowIso,
        action: 'OPEN',
        symbol: newTrade.symbol,
        message: `${newTrade.direction === 'Rialzista' ? 'LONG' : 'SHORT'} ${newTrade.symbol} @ ${newTrade.entryPrice} (${newTrade.lots} lots · Risk ${newTrade.riskEur.toFixed(2)} €)`,
      });
    }
  }

  return finalizeBotCycleState({
    prevState,
    lifecycle,
    finalTrades,
    nowIso,
  });
}

export function closeBotTradeManually(
  prevState: OwnerBotState,
  tradeId: string,
  assets: MarketAsset[],
  nowIso = new Date().toISOString()
): { nextState: OwnerBotState; closedTrade: OwnerBotTrade | null } {
  const assetMap = new Map(assets.map((a) => [a.symbol, a]));
  let closedTrade: OwnerBotTrade | null = null;
  let cashBalance = prevState.cashBalanceEur;

  const updatedTrades = prevState.trades.map((trade) => {
    if (trade.id !== tradeId || trade.status !== 'OPEN') return trade;

    const asset = assetMap.get(trade.symbol);
    const exitPrice = asset ? asset.price : trade.entryPrice;
    const fin = asset
      ? calculateTradeFinancials({
          asset,
          direction: trade.direction,
          entryPrice: trade.entryPrice,
          comparePrice: exitPrice,
          stopLoss: trade.stopLoss,
          takeProfit: trade.takeProfit,
          lots: trade.lots,
          assets,
        })
      : { pips: trade.pips, pnlEur: trade.pnlEur };

    cashBalance = Number(Math.max(0, cashBalance + fin.pnlEur).toFixed(2));
    closedTrade = {
      ...trade,
      exitPrice,
      pips: fin.pips,
      pnlEur: fin.pnlEur,
      status: 'CLOSED_MANUAL',
      closedAtIso: nowIso,
    };
    return closedTrade;
  });

  if (!closedTrade) {
    return { nextState: prevState, closedTrade: null };
  }

  const closedRef: OwnerBotTrade = closedTrade;
  const equityCurve: OwnerBotEquityPoint[] = [
    ...prevState.equityCurve,
    {
      index: prevState.equityCurve.length,
      equityEur: cashBalance,
      label: `${closedRef.symbol} Close`,
      timestampIso: nowIso,
    },
  ].slice(-120);

  const logItem: OwnerBotDecisionLog = {
    id: makeBotLogId('man', nowIso, 0, tradeId.replace(/[^a-zA-Z0-9]/g, '').slice(-8)),
    timestampIso: nowIso,
    action: 'CLOSE_MANUAL',
    symbol: closedRef.symbol,
    message: `${closedRef.symbol} Manual @ ${closedRef.exitPrice} (${closedRef.pnlEur >= 0 ? '+' : ''}${closedRef.pnlEur.toFixed(2)} €)`,
  };

  return {
    closedTrade: closedRef,
    nextState: {
      ...prevState,
      cashBalanceEur: cashBalance,
      peakEquityEur: Math.max(prevState.peakEquityEur, cashBalance),
      trades: updatedTrades,
      equityCurve,
      decisionLog: [logItem, ...prevState.decisionLog.filter((l) => l.id !== logItem.id)].slice(0, 40),
    },
  };
}

export function closeAllOpenBotTrades(
  prevState: OwnerBotState,
  assets: MarketAsset[],
  nowIso = new Date().toISOString()
): { nextState: OwnerBotState; closedTrades: OwnerBotTrade[] } {
  let working = prevState;
  const closedTrades: OwnerBotTrade[] = [];
  for (const t of prevState.trades) {
    if (t.status === 'OPEN') {
      const res = closeBotTradeManually(working, t.id, assets, nowIso);
      working = res.nextState;
      if (res.closedTrade) {
        closedTrades.push(res.closedTrade);
      }
    }
  }
  return { nextState: working, closedTrades };
}
