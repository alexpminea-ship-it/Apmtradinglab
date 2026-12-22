import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Express, NextFunction, Request, Response } from 'express';
import express from 'express';
import type {
  Mt5AccountTelemetry,
  Mt5BridgeConfig,
  Mt5BridgeStatus,
  Mt5BrokerSymbolInfo,
  Mt5CommandAction,
  Mt5CommandItem,
  Mt5OpenPosition,
  Mt5SiteSymbolMapping,
  Mt5SiteSymbolStatus,
  Mt5SymbolTradeMode,
  Mt5SymbolsSnapshot,
  Mt5TransportMode,
} from '../src/types/trading.ts';

const OWNER_ADMIN_EMAIL = 'alex.p.minea@gmail.com';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const METAAPI_FALLBACK_CLIENT_URL = 'https://mt-client-api-v1.agiliumtrade.ag';
const METAAPI_PROVISIONING_URL = 'https://mt-provisioning-api-v1.agiliumtrade.ag';
const METAAPI_REGION_REGEX = /^[a-z0-9-]{2,24}$/;
const METAAPI_ACCOUNT_ID_REGEX = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24})$/i;
const METAAPI_DIRECT_PROBE_REGIONS = ['london', 'new-york', 'singapore', 'vint-hill'] as const;
export const DEFAULT_METAAPI_ACCOUNT_ID = '1727b71c-f15d-4a3f-8b2d-49ec28a0d4db';
const CAPITAL_DEMO_BASE_URL = 'https://demo-api-capital.backend-capital.com';
const HEARTBEAT_ONLINE_WINDOW_MS = 120_000;
const SNAPSHOT_STALE_MS = 180_000;
const COMMAND_TTL_MS = 90_000;
const MAX_COMMANDS_HISTORY = 80;

export function cleanEnvSecret(raw: string | undefined): string {
  const trimmed = String(raw ?? '')
    .trim()
    .replace(/^["']+/, '')
    .replace(/["']+$/, '')
    .trim()
    .replace(/^Bearer\s+/i, '')
    .trim();
  if (!trimmed || /^MY_[A-Z0-9_]+$/.test(trimmed)) return '';
  return trimmed;
}

export function isValidMetaApiAccountId(id: string | undefined): boolean {
  const clean = cleanEnvSecret(id);
  return Boolean(clean && METAAPI_ACCOUNT_ID_REGEX.test(clean));
}

export function isValidMetaApiToken(token: string | undefined): boolean {
  const clean = cleanEnvSecret(token);
  if (!clean) return false;
  // Real MetaApi API tokens are RS512 JWTs (eyJ... with 3 dot-separated parts, >100 chars)
  return clean.length >= 40 && clean.split('.').length === 3 && clean.startsWith('eyJ');
}

export function extractScopedMetaApiAccountIdFromToken(token: string | undefined): string | null {
  const clean = cleanEnvSecret(token);
  if (!isValidMetaApiToken(clean)) return null;
  try {
    const payloadSegment = clean.split('.')[1];
    if (!payloadSegment) return null;
    const normalized = payloadSegment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const parsed = JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as {
      accessRules?: Array<{ resources?: unknown }>;
    };
    if (!Array.isArray(parsed?.accessRules)) return null;
    for (const rule of parsed.accessRules) {
      if (!Array.isArray(rule?.resources)) continue;
      for (const res of rule.resources) {
        if (typeof res !== 'string') continue;
        const match = /^account:[^:]+:([0-9a-f-]+)$/i.exec(res.trim());
        if (match?.[1] && isValidMetaApiAccountId(match[1])) {
          return match[1];
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function buildMetaApiClientBaseUrl(region?: string | null): string {
  const normalized = String(region ?? '').trim().toLowerCase();
  if (normalized && METAAPI_REGION_REGEX.test(normalized)) {
    return `https://mt-client-api-v1.${normalized}.agiliumtrade.ai`;
  }
  return METAAPI_FALLBACK_CLIENT_URL;
}

export const MT5_RETCODES_IT: Record<number, string> = {
  10004: "Requote: Prezzo modificato dal broker durante l'invio",
  10006: 'Richiesta respinta dal broker (Request rejected)',
  10007: 'Richiesta annullata dal trader o dal sistema',
  10008: 'Ordine inserito con successo (Order placed)',
  10009: 'Ordine eseguito con successo (Done)',
  10010: 'Ordine parzialmente eseguito',
  10011: 'Errore interno elaborazione ordine',
  10012: 'Richiesta scaduta (Request timeout)',
  10013: 'Parametri ordine non validi (Invalid request)',
  10014: 'Volume non valido: lotto non conforme a min/max/step broker (Invalid volume)',
  10015: 'Prezzo non valido o disallineato dalle quotazioni correnti (Invalid price)',
  10016: 'Stop Loss o Take Profit non validi (troppo vicini allo spread o a livello stop)',
  10017: 'Trading disabilitato sul conto o sullo strumento dal broker (Trade disabled)',
  10018: 'Mercato chiuso: sessione di contrattazione terminata (Market closed)',
  10019: 'Margine o fondi insufficienti sul conto per aprire la posizione (No money)',
  10020: 'Prezzo cambiato durante la trasmissione (Price changed)',
  10021: 'Nessuna quotazione disponibile per il simbolo (No quotes)',
  10022: 'Ordine bloccato da altra operazione in corso sul terminale',
  10023: 'Ordine già elaborato dal broker',
  10024: 'Frequenza richieste eccessiva verso il server broker (Too many requests)',
  10025: 'Nessuna modifica rilevata nei parametri',
  10026: 'Modifiche temporaneamente congelate dal broker (Autotrading freeze)',
  10027: 'AlgoTrading disabilitato: attiva il pulsante "Algo Trading" in alto su MT5',
  10028: 'AlgoTrading disabilitato a livello di server broker',
  10029: 'Errore generale del server broker',
  10030: 'Modalità di riempimento ordine (Filling Mode) non supportata',
  10031: 'Connessione al server MT5 persa',
  10032: 'Operazione consentita solo per conti reali (Live only)',
  10033: 'Limite massimo ordini/posizioni raggiunto sul conto',
  10034: 'Volume massimo ordini raggiunto per il simbolo',
  10035: 'Tipo di ordine non supportato dal conto broker',
  10036: 'Posizione già chiusa o ticket non trovato',
  10038: 'Volume di chiusura superiore al volume aperto',
  10039: 'Ordine di chiusura già presente',
  10040: 'Limite massimo ordini pendenti raggiunto',
  10041: 'Richiesta in attesa di elaborazione',
  10042: 'Richiesta respinta per scadenza pendente',
  10043: 'Richiesta respinta dal gestore del conto',
  10044: 'Solo chiusura permessa sul simbolo (Close-only mode)',
};

export function formatMt5Retcode(codeOrMsg: number | string): string {
  if (typeof codeOrMsg === 'number') {
    return MT5_RETCODES_IT[codeOrMsg] ?? `Errore MT5 (codice ${codeOrMsg})`;
  }
  const str = String(codeOrMsg || '').trim();
  const match = str.match(/\b(100\d{2})\b/);
  if (match) {
    const code = Number(match[1]);
    if (MT5_RETCODES_IT[code]) {
      return `${MT5_RETCODES_IT[code]} [MT5 ${code}]`;
    }
  }
  return str;
}

export const CORE_SITE_SYMBOLS: string[] = [
  'XAUUSD',
  'XAUAUD',
  'XAUEUR',
  'XAUGBP',
  'XAGUSD',
  'XPTUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'USDCHF',
  'USDCAD',
  'AUDUSD',
  'NZDUSD',
  'USDHKD',
  'EURGBP',
  'EURJPY',
  'GBPJPY',
  'EURCHF',
  'AUDJPY',
  'EURAUD',
  'EURCAD',
  'EURNZD',
  'GBPAUD',
  'GBPCAD',
  'GBPCHF',
  'GBPNZD',
  'AUDCAD',
  'AUDCHF',
  'AUDNZD',
  'CADCHF',
  'CADJPY',
  'CHFJPY',
  'NZDCAD',
  'NZDCHF',
  'NZDJPY',
  'USDSGD',
  'USDCNH',
  'USDMXN',
  'USDNOK',
  'USDSEK',
  'USDZAR',
  'USDTRY',
  'USDPLN',
  'EURNOK',
  'EURSEK',
  'EURPLN',
  'SGDJPY',
  'ZARJPY',
  'USOIL',
  'UKOIL',
  'NATGAS',
  'COPPER',
  'SOYBEAN',
  'COFFEE',
  'COCOA',
  'BTCUSD',
  'ETHUSD',
  'SOLUSD',
  'XRPUSD',
  'BNBUSD',
  'ADAUSD',
  'DOGEUSD',
  'AVAXUSD',
  'LINKUSD',
  'DOTUSD',
  'LTCUSD',
  'BCHUSD',
  'UNIUSD',
  'AAVEUSD',
  'BATUSD',
  'COMPUSD',
  'CRVUSD',
  'KSMUSD',
  'LRCUSD',
  'MANAUSD',
  'MKRUSD',
  'SANDUSD',
  'SUSHIUSD',
  'XLMUSD',
  'XTZUSD',
  'BTCJPY',
  'ETHJPY',
  'XRPJPY',
  'BCHJPY',
  'LTCJPY',
  'NASDAQ',
  'SP500',
  'DAX40',
  'DJ30',
  'FT100',
  'VIX',
  'CAC40',
  'CHINA50',
  'EUSTX50',
  'HSI',
  'NK225',
  'SPI200',
  'USDINDEX',
];

export const SITE_TO_BROKER_CANDIDATE_ALIASES: Record<string, string[]> = {
  XAUUSD: ['XAUUSD', 'XAUUSD-PERP', 'GOLD', 'XAU_USD', 'GOLDUSD'],
  XAUAUD: ['XAUAUD', 'XAU_AUD'],
  XAUEUR: ['XAUEUR', 'XAU_EUR'],
  XAUGBP: ['XAUGBP', 'XAU_GBP'],
  GOLD: ['GOLD', 'XAUUSD', 'XAUUSD-PERP', 'XAU_USD', 'GOLDUSD'],
  XAGUSD: ['XAGUSD', 'XAGUSD-PERP', 'SILVER', 'XAG_USD'],
  SILVER: ['SILVER', 'XAGUSD', 'XAGUSD-PERP'],
  XPTUSD: ['XPTUSD', 'PLATINUM'],
  USOIL: ['USOUSD', 'WTI.fs', 'WTI-PERP', 'USOIL', 'XTIUSD', 'WTI', 'OIL_CRUDE', 'CL', 'WTIUSD'],
  WTI: ['USOUSD', 'WTI.fs', 'WTI-PERP', 'WTI', 'USOIL', 'XTIUSD', 'OIL_CRUDE'],
  UKOIL: ['UKOUSD', 'BRENT.fs', 'BRENT-PERP', 'UKOIL', 'XBRUSD', 'BRENT', 'OIL_BRENT', 'BRNUSD'],
  BRENT: ['UKOUSD', 'BRENT.fs', 'BRENT-PERP', 'BRENT', 'UKOIL', 'XBRUSD', 'OIL_BRENT'],
  NATGAS: ['NATGAS.fs', 'NATGAS-PERP', 'NATGAS', 'XNGUSD', 'NATURALGAS', 'NG'],
  COPPER: ['COPPER.fs', 'COPPER-PERP', 'COPPER', 'XCUUSD', 'HG'],
  SOYBEAN: ['SOYBEAN', 'SOYBEAN.fs', 'SOYBEANS', 'SOYBN'],
  COFFEE: ['COFFEE', 'COFFEE.fs', 'COFFEE_C'],
  COCOA: ['COCOA', 'COCOA.fs'],
  NASDAQ: ['NAS100', 'NAS100.fs', 'USTEC', 'US100', 'NASDAQ', 'NDX', 'US Tech 100'],
  NAS100: ['NAS100', 'NAS100.fs', 'USTEC', 'US100', 'NASDAQ'],
  SP500: ['SP500', 'US500', 'S&P.fs', 'SPX500', 'SPX', 'US 500'],
  DJ30: ['DJ30', 'US30', 'DJ30.fs', 'WALLST30', 'WS30', 'DJIA'],
  US30: ['US30', 'DJ30', 'DJ30.fs', 'WALLST30', 'WS30', 'DJIA'],
  DAX40: ['GER40', 'DAX40', 'DAX40.fs', 'DE40', 'GERMAN40', 'DAX'],
  GER40: ['GER40', 'DAX40', 'DAX40.fs', 'DE40', 'GERMAN40', 'DAX'],
  FT100: ['UK100', 'FT100', 'FT100.fs', 'FTSE100'],
  VIX: ['VIX', 'VIX.fs'],
  CAC40: ['FRA40', 'CAC40', 'CAC40.fs', 'FR40'],
  CHINA50: ['CHINA50', 'CHINA50.fs', 'CN50'],
  EUSTX50: ['EUSTX50', 'EUSTX50.fs', 'EU50', 'STOXX50'],
  HSI: ['HK50', 'HSI', 'HSI.fs'],
  NK225: ['JPN225', 'NK225', 'NK225.fs', 'JP225'],
  SPI200: ['AUS200', 'SPI200', 'SPI200.fs', 'AU200'],
  USDINDEX: ['USDX', 'USDINDEX', 'USDINDEX.fs', 'DXY'],
  BTCUSD: ['BTCUSD', 'BITCOIN', 'BTC/USD', 'BTCUSDT'],
  ETHUSD: ['ETHUSD', 'ETHEREUM', 'ETH/USD', 'ETHUSDT'],
  SOLUSD: ['SOLUSD', 'SOL-USD', 'SOLANA', 'SOL/USD'],
  XRPUSD: ['XRPUSD', 'XRP-USD', 'RIPPLE', 'XRP/USD'],
  BNBUSD: ['BNB-USD', 'BNBUSD', 'BNBUSDT'],
  DOGEUSD: ['DOGUSD', 'DOGEUSD', 'DOGE-USD'],
  AVAXUSD: ['AVAX-USD', 'AVAXUSD'],
  LINKUSD: ['LNKUSD', 'LINKUSD', 'LINK-USD'],
  UNIUSD: ['UNI-USD', 'UNIUSD'],
  AAVEUSD: ['AAVE-USD', 'AAVEUSD'],
  BATUSD: ['BAT-USD', 'BATUSD'],
  COMPUSD: ['COMP-USD', 'COMPUSD'],
  CRVUSD: ['CRV-USD', 'CRVUSD'],
  KSMUSD: ['KSM-USD', 'KSMUSD'],
  LRCUSD: ['LRC-USD', 'LRCUSD'],
  MANAUSD: ['MANA-USD', 'MANAUSD'],
  MKRUSD: ['MKR-USD', 'MKRUSD'],
  SANDUSD: ['SAND-USD', 'SANDUSD'],
  SUSHIUSD: ['SUSHI-USD', 'SUSHIUSD'],
  XLMUSD: ['XLMUSD', 'XLM-USD'],
  XTZUSD: ['XTZ-USD', 'XTZUSD'],
  BTCJPY: ['BTC-JPY', 'BTCJPY'],
  ETHJPY: ['ETH-JPY', 'ETHJPY'],
  XRPJPY: ['XRP-JPY', 'XRPJPY'],
  BCHJPY: ['BCH-JPY', 'BCHJPY'],
  LTCJPY: ['LTC-JPY', 'LTCJPY'],
};

export const DEFAULT_MT5_SYMBOL_ALIASES: Record<string, string> = {
  USOIL: 'WTI.fs',
  UKOIL: 'BRENT.fs',
  NATGAS: 'NATGAS.fs',
  COPPER: 'COPPER.fs',
  SOYBEAN: 'SOYBEAN.fs',
  COFFEE: 'COFFEE.fs',
  COCOA: 'COCOA.fs',
  NASDAQ: 'NAS100.fs',
  SP500: 'S&P.fs',
  DAX40: 'DAX40.fs',
  DJ30: 'DJ30.fs',
  FT100: 'FT100.fs',
  VIX: 'VIX.fs',
  CAC40: 'CAC40.fs',
  CHINA50: 'CHINA50.fs',
  EUSTX50: 'EUSTX50.fs',
  HSI: 'HSI.fs',
  NK225: 'NK225.fs',
  SPI200: 'SPI200.fs',
  USDINDEX: 'USDINDEX.fs',
  SOLUSD: 'SOL-USD',
  BNBUSD: 'BNB-USD',
  DOGEUSD: 'DOGUSD',
  AVAXUSD: 'AVAX-USD',
  LINKUSD: 'LNKUSD',
  UNIUSD: 'UNI-USD',
  AAVEUSD: 'AAVE-USD',
  BATUSD: 'BAT-USD',
  COMPUSD: 'COMP-USD',
  CRVUSD: 'CRV-USD',
  KSMUSD: 'KSM-USD',
  LRCUSD: 'LRC-USD',
  MANAUSD: 'MANA-USD',
  MKRUSD: 'MKR-USD',
  SANDUSD: 'SAND-USD',
  SUSHIUSD: 'SUSHI-USD',
  XTZUSD: 'XTZ-USD',
  BTCJPY: 'BTC-JPY',
  ETHJPY: 'ETH-JPY',
  XRPJPY: 'XRP-JPY',
  BCHJPY: 'BCH-JPY',
  LTCJPY: 'LTC-JPY',
};

export const CAPITAL_EPIC_MAP: Record<string, string> = {
  XAUUSD: 'GOLD',
  XAUAUD: 'XAUAUD',
  XAUEUR: 'XAUEUR',
  XAUGBP: 'XAUGBP',
  XAGUSD: 'SILVER',
  XPTUSD: 'PLATINUM',
  USOIL: 'OIL_CRUDE',
  UKOIL: 'OIL_BRENT',
  NATGAS: 'NATURALGAS',
  COPPER: 'COPPER',
  SOYBEAN: 'SOYBEAN',
  COFFEE: 'COFFEE',
  COCOA: 'COCOA',
  NASDAQ: 'US100',
  SP500: 'US500',
  DAX40: 'DE40',
  DJ30: 'US30',
  FT100: 'UK100',
  VIX: 'VIX',
  CAC40: 'FR40',
  CHINA50: 'CN50',
  EUSTX50: 'EU50',
  HSI: 'HK50',
  NK225: 'J225',
  SPI200: 'AU200',
  USDINDEX: 'DXY',
};

export function resolveCapitalEpic(
  appSymbol: string,
  customAliases: Record<string, string> = {}
): string {
  const clean = sanitizeSymbol(appSymbol) || 'EURUSD';
  if (customAliases[clean] && customAliases[clean] !== DEFAULT_MT5_SYMBOL_ALIASES[clean]) {
    return customAliases[clean];
  }
  return CAPITAL_EPIC_MAP[clean] ?? clean;
}

export function normalizeDirection(raw: unknown): 'BUY' | 'SELL' {
  if (typeof raw === 'string') {
    const s = raw.trim().toUpperCase();
    if (s === 'SELL' || s === 'RIBASSISTA' || s === 'SHORT') return 'SELL';
    if (s === 'BUY' || s === 'RIALZISTA' || s === 'LONG') return 'BUY';
  }
  return 'BUY';
}

export interface ReanchorLevelsInput {
  direction: 'BUY' | 'SELL';
  signalEntry: number;
  stopLoss: number;
  takeProfit: number;
  brokerPrice: number;
  digits?: number;
  stopsLevelPoints?: number;
  point?: number;
  maxDriftPct?: number;
}

export interface ReanchorLevelsResult {
  stopLoss: number;
  takeProfit: number;
  reanchored: boolean;
  driftedTooFar: boolean;
  driftPct: number;
  shiftApplied: number;
}

/**
 * Re-anchors planned SL/TP distances to the actual live MT5 broker execution price
 * whenever there is a broker basis/spread/slippage gap (e.g. cash spot 43000 vs Axi futures CFD 43400).
 * Preserves exact risk/reward geometry while guarding against extreme (>3.5%) cross-symbol mismatches.
 */
export function reanchorLevelsToBrokerPrice(input: ReanchorLevelsInput): ReanchorLevelsResult {
  const {
    direction,
    signalEntry,
    stopLoss,
    takeProfit,
    brokerPrice,
    digits = 2,
    stopsLevelPoints = 0,
    maxDriftPct = 0.035,
  } = input;

  const safeDigits = Math.max(0, Math.min(8, Math.round(digits)));
  const point =
    typeof input.point === 'number' && Number.isFinite(input.point) && input.point > 0
      ? input.point
      : Math.pow(10, -safeDigits);

  if (!Number.isFinite(brokerPrice) || brokerPrice <= 0) {
    return {
      stopLoss,
      takeProfit,
      reanchored: false,
      driftedTooFar: false,
      driftPct: 0,
      shiftApplied: 0,
    };
  }

  const hasSl = Number.isFinite(stopLoss) && stopLoss > 0;
  const hasTp = Number.isFinite(takeProfit) && takeProfit > 0;

  if (!Number.isFinite(signalEntry) || signalEntry <= 0) {
    return {
      stopLoss: hasSl ? Number(stopLoss.toFixed(safeDigits)) : 0,
      takeProfit: hasTp ? Number(takeProfit.toFixed(safeDigits)) : 0,
      reanchored: false,
      driftedTooFar: false,
      driftPct: 0,
      shiftApplied: 0,
    };
  }

  const drift = brokerPrice - signalEntry;
  const driftPct = Math.abs(drift) / signalEntry;
  if (driftPct > maxDriftPct) {
    return {
      stopLoss: hasSl ? Number(stopLoss.toFixed(safeDigits)) : 0,
      takeProfit: hasTp ? Number(takeProfit.toFixed(safeDigits)) : 0,
      reanchored: false,
      driftedTooFar: true,
      driftPct,
      shiftApplied: 0,
    };
  }

  const isSlWrongSide =
    hasSl && ((direction === 'BUY' && stopLoss >= brokerPrice) || (direction === 'SELL' && stopLoss <= brokerPrice));
  const isTpWrongSide =
    hasTp && ((direction === 'BUY' && takeProfit <= brokerPrice) || (direction === 'SELL' && takeProfit >= brokerPrice));
  const minShiftThreshold = Math.max(point * 2, signalEntry * 0.00005);
  const shouldShift = (hasSl || hasTp) && (isSlWrongSide || isTpWrongSide || Math.abs(drift) >= minShiftThreshold);

  if (!shouldShift) {
    return {
      stopLoss: hasSl ? Number(stopLoss.toFixed(safeDigits)) : 0,
      takeProfit: hasTp ? Number(takeProfit.toFixed(safeDigits)) : 0,
      reanchored: false,
      driftedTooFar: false,
      driftPct,
      shiftApplied: 0,
    };
  }

  const minStopDist = stopsLevelPoints > 0 ? stopsLevelPoints * point * 1.15 : point * 2;
  const rawStopDist = hasSl ? Math.abs(signalEntry - stopLoss) : 0;
  const rawRewardDist = hasTp ? Math.abs(takeProfit - signalEntry) : 0;

  const effStopDist = hasSl ? Math.max(rawStopDist, minStopDist) : 0;
  const effRewardDist = hasTp ? Math.max(rawRewardDist, minStopDist) : 0;

  const nextSl = hasSl
    ? Number(
        Math.max(
          point,
          direction === 'BUY' ? brokerPrice - effStopDist : brokerPrice + effStopDist
        ).toFixed(safeDigits)
      )
    : 0;
  const nextTp = hasTp
    ? Number(
        Math.max(
          point,
          direction === 'BUY' ? brokerPrice + effRewardDist : brokerPrice - effRewardDist
        ).toFixed(safeDigits)
      )
    : 0;

  return {
    stopLoss: nextSl,
    takeProfit: nextTp,
    reanchored: true,
    driftedTooFar: false,
    driftPct,
    shiftApplied: drift,
  };
}

function inferBrokerSymbolDigits(name: string): number {
  const up = name.toUpperCase();
  if (up.includes('JPY')) return 3;
  if (
    up.includes('XAU') ||
    up.includes('XAG') ||
    up.includes('XPT') ||
    up.includes('GOLD') ||
    up.includes('SILVER') ||
    up.includes('BTC') ||
    up.includes('ETH') ||
    up.includes('SOL') ||
    up.includes('DJ30') ||
    up.includes('US30') ||
    up.includes('US100') ||
    up.includes('US500') ||
    up.includes('NAS') ||
    up.includes('SP500') ||
    up.includes('DAX') ||
    up.includes('GER') ||
    up.includes('FT100') ||
    up.includes('UK100') ||
    up.includes('OIL') ||
    up.includes('WTI') ||
    up.includes('BRENT') ||
    up.endsWith('.FS')
  ) {
    return 2;
  }
  return 5;
}

const METAAPI_PRIORITY_QUOTE_APP_SYMBOLS = [
  'XAUUSD',
  'EURUSD',
  'BTCUSD',
  'USOIL',
  'XRPUSD',
  'SOYBEAN',
  'GBPUSD',
  'USDJPY',
  'NASDAQ',
  'SP500',
  'DJ30',
  'DAX40',
  'ETHUSD',
  'XAGUSD',
];

export interface Mt5EnqueueInput {
  action: Mt5CommandAction;
  tradeRefId: string;
  symbol: string;
  direction: 'BUY' | 'SELL' | string;
  lots: number;
  stopLoss: number;
  takeProfit: number;
  entryPrice?: number;
  plannedRR?: number;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

export class Mt5BridgeManager {
  private config: Mt5BridgeConfig = {
    enabled: false,
    mode: 'ea_bridge',
    lotMultiplier: 1,
    minBrokerLots: 0.01,
    symbolSuffix: '',
    symbolAliases: { ...DEFAULT_MT5_SYMBOL_ALIASES },
  };

  private generatedTokenHash: string | null = null;
  private tokenPreviewLast4: string | null = null;
  private tokenUpdatedAtMs = 0;
  private tokenExplicitlyRevoked = false;
  private lastIncomingCandidateToken: string | null = null;
  private executedOpenTradeRefs = new Set<string>();
  private lastCloudSaveOk: boolean | undefined = undefined;
  private lastCloudSaveError = '';
  private lastRejectedDetails: Mt5BridgeStatus['lastRejectedDetails'] = undefined;
  private account: Mt5AccountTelemetry | null = null;
  private commands: Mt5CommandItem[] = [];
  private symbolsSnapshot: Mt5SymbolsSnapshot | null = null;
  private lastError = '';
  private lastMetaApiSyncMs = 0;
  private lastCapitalSyncMs = 0;
  private metaApiLiveQuotes = new Map<
    string,
    { bid: number; ask: number; digits: number; updatedAtMs: number }
  >();
  private discoveredMetaApiAccountId: string | null = null;
  private discoveredMetaApiRegion: string | null = null;
  private discoveredMetaApiState: string | null = null;
  private discoveredMetaApiConnectionStatus: string | null = null;
  private capitalSession: { cst: string; securityToken: string; expiresAtMs: number } | null = null;
  private tradeRefToCapitalDealId = new Map<string, string>();
  private capitalEpicRulesCache = new Map<string, { epic: string; minDealSize: number; increment: number }>();
  private certCache: CertCache = { certs: {}, expiresAtMs: 0 };
  private firebaseConfigCache: { projectId: string; apiKey: string; firestoreDatabaseId: string } | null = null;
  private cloudLoadedOnce = false;
  private lastCloudFetchMs = 0;
  private inflightCloudLoad: Promise<void> | null = null;

  private readonly projectRoot: string;
  private readonly persistStatePath: string | null;
  private readonly cloudPersistenceEnabled: boolean;

  constructor(
    projectRoot = process.cwd(),
    persistStatePath: string | null = null,
    cloudPersistenceEnabled = false
  ) {
    this.projectRoot = projectRoot;
    this.persistStatePath = persistStatePath;
    this.cloudPersistenceEnabled = cloudPersistenceEnabled;
    if (this.hasCapitalCreds()) {
      this.config.mode = 'capital_demo';
    } else if (this.hasMetaApiToken()) {
      this.config.mode = 'metaapi';
    }
    this.loadPersistedState();
  }

  public isCloudPersistenceEnabled(): boolean {
    return this.cloudPersistenceEnabled;
  }

  private loadPersistedState(): void {
    if (!this.persistStatePath) return;
    try {
      if (!fs.existsSync(this.persistStatePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.persistStatePath, 'utf8')) as {
        encryptedMeta?: string;
        generatedTokenHash?: unknown;
        tokenUpdatedAtMs?: unknown;
        tokenExplicitlyRevoked?: unknown;
        config?: Partial<Mt5BridgeConfig>;
        symbolsSnapshot?: Mt5SymbolsSnapshot;
      };
      if (raw.encryptedMeta && typeof raw.encryptedMeta === 'string') {
        try {
          const buf = Buffer.from(raw.encryptedMeta, 'base64');
          const iv = buf.subarray(0, 12);
          const authTag = buf.subarray(12, 28);
          const encrypted = buf.subarray(28);
          const cipherKey = crypto.scryptSync('apm_bridge_secure_key', 'apm_salt', 32);
          const decipher = crypto.createDecipheriv('aes-256-gcm', cipherKey, iv);
          decipher.setAuthTag(authTag);
          const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
          const parsedDec = JSON.parse(decrypted) as {
            tokenHash?: string;
            tokenPreviewLast4?: string;
            tokenUpdatedAtMs?: number;
            tokenExplicitlyRevoked?: boolean;
          };
          if (typeof parsedDec.tokenHash === 'string' && /^[a-f0-9]{64}$/i.test(parsedDec.tokenHash)) {
            this.generatedTokenHash = parsedDec.tokenHash.toLowerCase();
          } else if (parsedDec.tokenHash === '') {
            this.generatedTokenHash = null;
          }
          if (typeof parsedDec.tokenPreviewLast4 === 'string' && parsedDec.tokenPreviewLast4.trim()) {
            this.tokenPreviewLast4 = parsedDec.tokenPreviewLast4.trim().slice(-4);
          }
          if (typeof parsedDec.tokenUpdatedAtMs === 'number' && Number.isFinite(parsedDec.tokenUpdatedAtMs)) {
            this.tokenUpdatedAtMs = parsedDec.tokenUpdatedAtMs;
          }
          if (typeof parsedDec.tokenExplicitlyRevoked === 'boolean') {
            this.tokenExplicitlyRevoked = parsedDec.tokenExplicitlyRevoked;
          }
        } catch {
          // fallback
        }
      }
      if (typeof raw.generatedTokenHash === 'string' && /^[a-f0-9]{64}$/i.test(raw.generatedTokenHash)) {
        this.generatedTokenHash = raw.generatedTokenHash.toLowerCase();
      }
      if (typeof raw.tokenUpdatedAtMs === 'number' && Number.isFinite(raw.tokenUpdatedAtMs)) {
        this.tokenUpdatedAtMs = Math.max(this.tokenUpdatedAtMs, raw.tokenUpdatedAtMs);
      }
      if (typeof raw.tokenExplicitlyRevoked === 'boolean') {
        this.tokenExplicitlyRevoked = raw.tokenExplicitlyRevoked;
      }
      if (raw.config && typeof raw.config === 'object') {
        this.applyConfigPatch(raw.config);
      }
      if (raw.symbolsSnapshot && typeof raw.symbolsSnapshot === 'object') {
        this.symbolsSnapshot = raw.symbolsSnapshot as Mt5SymbolsSnapshot;
      }
    } catch {
      // Ignore corrupt/unreadable bridge state file cleanly
    }
  }

  private savePersistedState(): void {
    if (!this.persistStatePath) return;
    try {
      const payload = JSON.stringify({
        tokenHash: this.generatedTokenHash ?? '',
        tokenPreviewLast4: this.tokenPreviewLast4 ?? '',
        tokenUpdatedAtMs: this.tokenUpdatedAtMs,
        tokenExplicitlyRevoked: this.tokenExplicitlyRevoked,
      });
      const cipherKey = crypto.scryptSync('apm_bridge_secure_key', 'apm_salt', 32);
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', cipherKey, iv);
      const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
      const authTag = cipher.getAuthTag();
      const encryptedMeta = Buffer.concat([iv, authTag, encrypted]).toString('base64');

      fs.writeFileSync(
        this.persistStatePath,
        JSON.stringify({
          encryptedMeta,
          generatedTokenHash: this.generatedTokenHash,
          tokenUpdatedAtMs: this.tokenUpdatedAtMs,
          tokenExplicitlyRevoked: this.tokenExplicitlyRevoked,
          config: this.config,
          symbolsSnapshot: this.symbolsSnapshot,
        }),
        { encoding: 'utf8', mode: 0o600 }
      );
    } catch {
      // Ignore non-fatal disk persistence errors
    }
  }

  public getFirebaseAppletConfig(): { projectId: string; apiKey: string; firestoreDatabaseId: string } {
    if (this.firebaseConfigCache) return this.firebaseConfigCache;
    try {
      const moduleDir = path.dirname(fileURLToPath(import.meta.url));
      const candidatePaths = [
        path.resolve(this.projectRoot, 'firebase-applet-config.json'),
        path.resolve(moduleDir, '..', 'firebase-applet-config.json'),
      ];
      const cfgPath = candidatePaths.find((p) => fs.existsSync(p)) ?? candidatePaths[0];
      const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        apiKey?: string;
        firestoreDatabaseId?: string;
      };
      this.firebaseConfigCache = {
        projectId: typeof raw.projectId === 'string' ? raw.projectId.trim() : '',
        apiKey: typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '',
        firestoreDatabaseId:
          typeof raw.firestoreDatabaseId === 'string' && raw.firestoreDatabaseId.trim()
            ? raw.firestoreDatabaseId.trim()
            : '(default)',
      };
    } catch {
      this.firebaseConfigCache = { projectId: '', apiKey: '', firestoreDatabaseId: '(default)' };
    }
    return this.firebaseConfigCache;
  }

  public getFirebaseProjectId(): string {
    return this.getFirebaseAppletConfig().projectId;
  }

  public async ensureCloudStateLoaded(
    bearerToken?: string,
    forceRefresh = false,
    bypassCooldown = false
  ): Promise<void> {
    if (!this.cloudPersistenceEnabled) return;
    const now = Date.now();
    if (!forceRefresh && this.cloudLoadedOnce) return;
    if (forceRefresh && !bypassCooldown && this.cloudLoadedOnce && now - this.lastCloudFetchMs < 4_000) return;

    if (this.inflightCloudLoad) {
      await this.inflightCloudLoad;
      return;
    }

    const fb = this.getFirebaseAppletConfig();
    if (!fb.projectId || !fb.apiKey) {
      this.cloudLoadedOnce = true;
      return;
    }

    this.inflightCloudLoad = (async () => {
      this.lastCloudFetchMs = Date.now();
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        fb.projectId
      )}/databases/${encodeURIComponent(fb.firestoreDatabaseId)}/documents/app_config/mt5_bridge?key=${encodeURIComponent(
        fb.apiKey
      )}`;
      try {
        const res = await fetch(url, {
          headers: {
            Accept: 'application/json',
            ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
          },
        });
        if (res.status === 404) {
          this.cloudLoadedOnce = true;
          return;
        }
        if (!res.ok) return;

        const docJson = (await res.json()) as {
          fields?: Record<
            string,
            {
              stringValue?: string;
              booleanValue?: boolean;
              doubleValue?: number;
              integerValue?: string;
              mapValue?: { fields?: Record<string, { stringValue?: string }> };
            }
          >;
        };
        const f = docJson.fields;
        if (!f) {
          this.cloudLoadedOnce = true;
          return;
        }

        const hashVal = typeof f.tokenHash?.stringValue === 'string' ? f.tokenHash.stringValue.trim() : '';
        const cloudPreviewLast4 =
          typeof f.tokenPreviewLast4?.stringValue === 'string'
            ? f.tokenPreviewLast4.stringValue.trim().slice(-4)
            : '';
        const cloudUpdatedRaw = f.tokenUpdatedAtMs?.doubleValue ?? Number(f.tokenUpdatedAtMs?.integerValue);
        const cloudUpdatedAtMs = Number.isFinite(cloudUpdatedRaw) && cloudUpdatedRaw > 0 ? cloudUpdatedRaw : 0;
        const cloudRevoked = typeof f.tokenRevoked?.booleanValue === 'boolean' ? f.tokenRevoked.booleanValue : false;

        // Adopt newer or uninitialized Firestore token state unconditionally (single source of truth across instances)
        const shouldAdoptCloudToken =
          cloudUpdatedAtMs > 0
            ? cloudUpdatedAtMs >= this.tokenUpdatedAtMs
            : !this.generatedTokenHash && !this.tokenExplicitlyRevoked;

        if (shouldAdoptCloudToken) {
          if (cloudRevoked || (hashVal === '' && cloudUpdatedAtMs > this.tokenUpdatedAtMs)) {
            this.generatedTokenHash = null;
            this.tokenPreviewLast4 = null;
            this.tokenExplicitlyRevoked = true;
            if (cloudUpdatedAtMs > 0) this.tokenUpdatedAtMs = cloudUpdatedAtMs;
          } else if (/^[a-f0-9]{64}$/i.test(hashVal)) {
            this.generatedTokenHash = hashVal.toLowerCase();
            this.tokenPreviewLast4 = cloudPreviewLast4 || this.tokenPreviewLast4;
            this.tokenExplicitlyRevoked = false;
            if (cloudUpdatedAtMs > 0) this.tokenUpdatedAtMs = cloudUpdatedAtMs;
          }
        }

        const patch: Partial<Mt5BridgeConfig> = {};
        if (typeof f.enabled?.booleanValue === 'boolean') {
          patch.enabled = f.enabled.booleanValue;
        }
        if (typeof f.mode?.stringValue === 'string') {
          patch.mode = f.mode.stringValue as Mt5TransportMode;
        }
        const lotMultRaw = f.lotMultiplier?.doubleValue ?? Number(f.lotMultiplier?.integerValue);
        if (Number.isFinite(lotMultRaw)) {
          patch.lotMultiplier = lotMultRaw;
        }
        const minLotsRaw = f.minBrokerLots?.doubleValue ?? Number(f.minBrokerLots?.integerValue);
        if (Number.isFinite(minLotsRaw)) {
          patch.minBrokerLots = minLotsRaw;
        }
        if (typeof f.symbolSuffix?.stringValue === 'string') {
          patch.symbolSuffix = f.symbolSuffix.stringValue;
        }
        if (f.symbolAliases?.mapValue?.fields) {
          const aliases: Record<string, string> = {};
          for (const [k, v] of Object.entries(f.symbolAliases.mapValue.fields)) {
            if (typeof v?.stringValue === 'string' && v.stringValue.trim()) {
              aliases[k] = v.stringValue;
            }
          }
          patch.symbolAliases = aliases;
        }
        if (f.executionMode?.stringValue === 'demo' || f.executionMode?.stringValue === 'live') {
          patch.executionMode = f.executionMode.stringValue;
        }
        if (typeof f.liveSafetyConfirmed?.booleanValue === 'boolean') {
          patch.liveSafetyConfirmed = f.liveSafetyConfirmed.booleanValue;
        }
        if (typeof f.killSwitchActive?.booleanValue === 'boolean') {
          patch.killSwitchActive = f.killSwitchActive.booleanValue;
        }
        const maxRiskRaw = f.maxRiskPerTradePct?.doubleValue ?? Number(f.maxRiskPerTradePct?.integerValue);
        if (Number.isFinite(maxRiskRaw)) {
          patch.maxRiskPerTradePct = maxRiskRaw;
        }
        const maxDdRaw = f.maxDailyLossPct?.doubleValue ?? Number(f.maxDailyLossPct?.integerValue);
        if (Number.isFinite(maxDdRaw)) {
          patch.maxDailyLossPct = maxDdRaw;
        }

        this.applyConfigPatch(patch);
        this.savePersistedState();
        this.cloudLoadedOnce = true;
        this.lastCloudSaveOk = true;
        this.lastCloudSaveError = '';
      } catch {
        // Non-fatal network issue; keep local state
      }
    })();

    try {
      await this.inflightCloudLoad;
    } finally {
      this.inflightCloudLoad = null;
    }
  }

  public async saveCloudBridgeState(
    ownerIdToken: string,
    ownerEmail: string
  ): Promise<{ saved: boolean; error?: string }> {
    if (!this.cloudPersistenceEnabled) {
      return { saved: true };
    }
    if (!ownerIdToken) {
      const msg = 'Token autenticazione Owner mancante per salvare su Firestore.';
      this.lastCloudSaveOk = false;
      this.lastCloudSaveError = msg;
      return { saved: false, error: msg };
    }
    const fb = this.getFirebaseAppletConfig();
    if (!fb.projectId || !fb.apiKey) {
      const msg = 'Configurazione Firebase mancante sul server.';
      this.lastCloudSaveOk = false;
      this.lastCloudSaveError = msg;
      return { saved: false, error: msg };
    }

    const docName = `projects/${fb.projectId}/databases/${fb.firestoreDatabaseId}/documents/app_config/mt5_bridge`;
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fb.projectId
    )}/databases/${encodeURIComponent(fb.firestoreDatabaseId)}/documents:commit?key=${encodeURIComponent(
      fb.apiKey
    )}`;

    const aliasFields: Record<string, { stringValue: string }> = {};
    for (const [k, v] of Object.entries(this.config.symbolAliases).slice(0, 30)) {
      aliasFields[k] = { stringValue: String(v).slice(0, 24) };
    }

    const fields: Record<string, unknown> = {
      id: { stringValue: 'mt5_bridge' },
      tokenHash: { stringValue: this.generatedTokenHash ?? '' },
      tokenPreviewLast4: { stringValue: this.tokenPreviewLast4 ?? '' },
      tokenUpdatedAtMs: { integerValue: String(Math.max(0, Math.round(this.tokenUpdatedAtMs))) },
      tokenRevoked: { booleanValue: this.tokenExplicitlyRevoked },
      enabled: { booleanValue: this.config.enabled },
      mode: { stringValue: this.config.mode },
      lotMultiplier: { doubleValue: this.config.lotMultiplier },
      minBrokerLots: { doubleValue: this.config.minBrokerLots },
      symbolSuffix: { stringValue: this.config.symbolSuffix },
      symbolAliases: { mapValue: { fields: aliasFields } },
      executionMode: { stringValue: this.config.executionMode ?? 'demo' },
      liveSafetyConfirmed: { booleanValue: Boolean(this.config.liveSafetyConfirmed) },
      killSwitchActive: { booleanValue: Boolean(this.config.killSwitchActive) },
      updatedBy: { stringValue: ownerEmail || OWNER_ADMIN_EMAIL },
      updatedAt: { timestampValue: new Date().toISOString() },
    };

    const fieldPaths = [
      'id',
      'tokenHash',
      'tokenPreviewLast4',
      'tokenUpdatedAtMs',
      'tokenRevoked',
      'enabled',
      'mode',
      'lotMultiplier',
      'minBrokerLots',
      'symbolSuffix',
      'symbolAliases',
      'executionMode',
      'liveSafetyConfirmed',
      'killSwitchActive',
      'updatedBy',
      'updatedAt',
    ];

    if (typeof this.config.maxRiskPerTradePct === 'number' && Number.isFinite(this.config.maxRiskPerTradePct)) {
      fields.maxRiskPerTradePct = { doubleValue: this.config.maxRiskPerTradePct };
      fieldPaths.push('maxRiskPerTradePct');
    }
    if (typeof this.config.maxDailyLossPct === 'number' && Number.isFinite(this.config.maxDailyLossPct)) {
      fields.maxDailyLossPct = { doubleValue: this.config.maxDailyLossPct };
      fieldPaths.push('maxDailyLossPct');
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ownerIdToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          writes: [
            {
              update: {
                name: docName,
                fields,
              },
              updateMask: {
                fieldPaths,
              },
              updateTransforms: [
                {
                  fieldPath: 'updatedAt',
                  setToServerValue: 'REQUEST_TIME',
                },
              ],
            },
          ],
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const msg = `Salvataggio Firestore MT5 fallito (HTTP ${res.status}): ${errText.slice(0, 180)}`;
        console.error(msg);
        this.lastCloudSaveOk = false;
        this.lastCloudSaveError = msg;
        return { saved: false, error: msg };
      }
      this.cloudLoadedOnce = true;
      this.lastCloudSaveOk = true;
      this.lastCloudSaveError = '';
      return { saved: true };
    } catch (err) {
      const msg = err instanceof Error ? `Errore salvataggio Firestore MT5: ${err.message}` : 'Errore rete Firestore MT5';
      console.error(msg);
      this.lastCloudSaveOk = false;
      this.lastCloudSaveError = msg;
      return { saved: false, error: msg };
    }
  }

  private getEnvBridgeSecret(): string {
    const val = (process.env.MT5_BRIDGE_SECRET ?? '').trim();
    if (!val || val === 'MY_MT5_BRIDGE_SECRET') return '';
    return val;
  }

  private getMetaApiTokenValidationError(): string {
    const raw = cleanEnvSecret(process.env.METAAPI_TOKEN);
    if (!raw) return '';
    if (!isValidMetaApiToken(raw)) {
      return `METAAPI_TOKEN nei Secrets non è un token JWT MetaApi valido (${raw.length} caratteri — sembra un numero conto o una password breve). Sostituisci METAAPI_TOKEN in AI Studio → Settings → Secrets con il token JWT lungo (eyJ...) da app.metaapi.cloud → Settings → API Access.`;
    }
    return '';
  }

  private hasMetaApiToken(): boolean {
    return isValidMetaApiToken(process.env.METAAPI_TOKEN);
  }

  private getConfiguredMetaApiAccountId(): string {
    const envId = cleanEnvSecret(process.env.METAAPI_ACCOUNT_ID);
    if (isValidMetaApiAccountId(envId)) {
      return envId;
    }
    const tokenScopedId = extractScopedMetaApiAccountIdFromToken(process.env.METAAPI_TOKEN);
    if (tokenScopedId) {
      return tokenScopedId;
    }
    return DEFAULT_METAAPI_ACCOUNT_ID;
  }

  private hasMetaApiEnvAccountId(): boolean {
    return Boolean(this.getConfiguredMetaApiAccountId());
  }

  private getMetaApiAccountIdPreview(): string | undefined {
    const id = this.discoveredMetaApiAccountId || this.getConfiguredMetaApiAccountId();
    if (!id) return undefined;
    if (id.length <= 14) return id;
    return `${id.slice(0, 8)}…${id.slice(-4)}`;
  }

  private getCapitalCreds(): { apiKey: string; identifier: string; password: string } | null {
    const apiKey = cleanEnvSecret(process.env.CAPITAL_API_KEY);
    const identifier = cleanEnvSecret(process.env.CAPITAL_IDENTIFIER);
    const password = cleanEnvSecret(process.env.CAPITAL_PASSWORD);
    if (!apiKey || !identifier || !password) return null;
    return { apiKey, identifier, password };
  }

  private hasCapitalCreds(): boolean {
    return Boolean(this.getCapitalCreds());
  }

  private getMetaApiCreds(): { token: string; accountId: string; region: string | null; clientBaseUrl: string } | null {
    const token = cleanEnvSecret(process.env.METAAPI_TOKEN);
    const accountId = this.discoveredMetaApiAccountId || this.getConfiguredMetaApiAccountId();
    if (!isValidMetaApiToken(token) || !isValidMetaApiAccountId(accountId)) return null;
    return {
      token,
      accountId,
      region: this.discoveredMetaApiRegion,
      clientBaseUrl: buildMetaApiClientBaseUrl(this.discoveredMetaApiRegion),
    };
  }

  private async probeMetaApiRegionsDirectly(
    token: string,
    accountId: string
  ): Promise<{ token: string; accountId: string; region: string | null; clientBaseUrl: string }> {
    const orderedRegions = this.discoveredMetaApiRegion
      ? [
          this.discoveredMetaApiRegion,
          ...METAAPI_DIRECT_PROBE_REGIONS.filter((r) => r !== this.discoveredMetaApiRegion),
        ]
      : [...METAAPI_DIRECT_PROBE_REGIONS];

    let lastHttpStatus = 0;
    let lastHttpMessage = '';
    let reachableRegionCount = 0;

    for (const region of orderedRegions) {
      const baseUrl = buildMetaApiClientBaseUrl(region);
      try {
        const probeRes = await fetch(
          `${baseUrl}/users/current/accounts/${encodeURIComponent(accountId)}/account-information`,
          {
            headers: { 'auth-token': token, Accept: 'application/json' },
            signal: AbortSignal.timeout(8_000),
          }
        );
        reachableRegionCount += 1;
        if (probeRes.ok) {
          this.discoveredMetaApiAccountId = accountId;
          this.discoveredMetaApiRegion = region;
          this.discoveredMetaApiState = 'DEPLOYED';
          this.discoveredMetaApiConnectionStatus = 'CONNECTED';
          return {
            token,
            accountId,
            region,
            clientBaseUrl: baseUrl,
          };
        }
        const errJson = (await probeRes.json().catch(() => ({}))) as { message?: string };
        lastHttpStatus = probeRes.status;
        lastHttpMessage = errJson.message || '';
        if (probeRes.status === 401 || probeRes.status === 403) {
          throw new Error(
            `METAAPI_TOKEN rifiutato da MetaApi (HTTP ${probeRes.status}${lastHttpMessage ? `: ${lastHttpMessage}` : ''}). Genera un nuovo API token con permessi Trading su app.metaapi.cloud e salvalo in METAAPI_TOKEN.`
          );
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('METAAPI_TOKEN rifiutato')) {
          throw err;
        }
        // Network/proxy timeout for this region -> try next reachable region
      }
    }

    if (reachableRegionCount === 0) {
      throw new Error(
        'Impossibile raggiungere i server MetaApi dal container corrente. Riprova tra qualche secondo oppure usa Bridge EA MT5.'
      );
    }

    throw new Error(
      `Account MetaApi ${accountId.slice(0, 8)}…${accountId.slice(-4)} non trovato o non ancora connesso sulle regioni raggiungibili (HTTP ${lastHttpStatus || 'N/D'}${lastHttpMessage ? `: ${lastHttpMessage}` : ''}). Verifica su app.metaapi.cloud che l'account sia DEPLOYED e CONNECTED (regione London o New York).`
    );
  }

  private async resolveMetaApiCreds(
    forceMetadataRefresh = false
  ): Promise<{ token: string; accountId: string; region: string | null; clientBaseUrl: string }> {
    const token = cleanEnvSecret(process.env.METAAPI_TOKEN);
    if (!token) {
      throw new Error(
        'METAAPI_TOKEN non configurato: aggiungi METAAPI_TOKEN in Google AI Studio → Settings → Secrets e riavvia.'
      );
    }
    const tokenInvalidMsg = this.getMetaApiTokenValidationError();
    if (tokenInvalidMsg) {
      throw new Error(tokenInvalidMsg);
    }

    const rawEnvAccountId = cleanEnvSecret(process.env.METAAPI_ACCOUNT_ID);
    const explicitEnvAccountId = isValidMetaApiAccountId(rawEnvAccountId) ? rawEnvAccountId : '';
    const tokenScopedAccountId = extractScopedMetaApiAccountIdFromToken(token) ?? '';
    const targetAccountId = explicitEnvAccountId || tokenScopedAccountId || DEFAULT_METAAPI_ACCOUNT_ID;

    const cached = this.getMetaApiCreds();
    if (!forceMetadataRefresh && cached && cached.region) {
      return cached;
    }

    type MetaApiProvisionedAccount = {
      _id?: string;
      id?: string;
      name?: string;
      type?: string;
      state?: string;
      connectionStatus?: string;
      platform?: string;
      region?: string;
    };

    const metaUrl = targetAccountId
      ? `${METAAPI_PROVISIONING_URL}/users/current/accounts/${encodeURIComponent(targetAccountId)}`
      : `${METAAPI_PROVISIONING_URL}/users/current/accounts`;

    let res: globalThis.Response;
    try {
      res = await fetch(metaUrl, {
        headers: { 'auth-token': token, Accept: 'application/json' },
        signal: AbortSignal.timeout(7_000),
      });
    } catch {
      // Provisioning host unreachable from container egress proxy -> probe regional Client APIs directly
      return this.probeMetaApiRegionsDirectly(token, targetAccountId);
    }

    // If default account ID is not found for a different MetaApi token, auto-fallback to account list
    let usedListFallback = false;
    if (res.status === 404 && !explicitEnvAccountId && targetAccountId) {
      usedListFallback = true;
      try {
        res = await fetch(`${METAAPI_PROVISIONING_URL}/users/current/accounts`, {
          headers: { 'auth-token': token, Accept: 'application/json' },
          signal: AbortSignal.timeout(7_000),
        });
      } catch {
        return this.probeMetaApiRegionsDirectly(token, targetAccountId);
      }
    }

    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { message?: string };
      const remoteMsg = errJson.message ? ` (${errJson.message})` : '';
      if (res.status === 403 && targetAccountId) {
        // Account-scoped trading tokens may omit Provisioning read scope -> probe regional Client APIs directly
        return this.probeMetaApiRegionsDirectly(token, targetAccountId);
      }
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          `METAAPI_TOKEN rifiutato da MetaApi (HTTP ${res.status})${remoteMsg}. Verifica che il token API su app.metaapi.cloud non sia scaduto e abbia i permessi Trading/Account.`
        );
      }
      if (res.status === 404 && explicitEnvAccountId) {
        throw new Error(
          `METAAPI_ACCOUNT_ID non trovato su MetaApi (HTTP 404)${remoteMsg}. Controlla l'ID nei Secrets o lascialo vuoto per il rilevamento automatico.`
        );
      }
      throw new Error(`MetaApi Provisioning HTTP ${res.status}${remoteMsg}`);
    }

    const rawData = (await res.json()) as MetaApiProvisionedAccount | MetaApiProvisionedAccount[];
    let selected: MetaApiProvisionedAccount | undefined;
    if (Array.isArray(rawData)) {
      if (rawData.length === 0) {
        throw new Error(
          'Nessun account MT5 trovato su MetaApi per questo token. Aggiungi il tuo conto Demo Axi su app.metaapi.cloud e riprova.'
        );
      }
      selected =
        rawData.find(
          (a) =>
            (a.platform === 'mt5' || !a.platform) &&
            a.state === 'DEPLOYED' &&
            a.connectionStatus === 'CONNECTED'
        ) ??
        rawData.find((a) => (a.platform === 'mt5' || !a.platform) && a.state === 'DEPLOYED') ??
        rawData.find((a) => a.platform === 'mt5' || !a.platform) ??
        rawData[0];
    } else if (rawData && typeof rawData === 'object') {
      selected = rawData;
    }

    const accountId = usedListFallback
      ? String(selected?._id ?? selected?.id ?? '').trim()
      : explicitEnvAccountId || String(selected?._id ?? selected?.id ?? targetAccountId).trim();
    if (!accountId || !isValidMetaApiAccountId(accountId)) {
      throw new Error('ID account MetaApi non valido o assente nella risposta Provisioning.');
    }

    const rawRegion = String(selected?.region ?? '').trim().toLowerCase();
    const validRegion = METAAPI_REGION_REGEX.test(rawRegion) ? rawRegion : null;
    const state = String(selected?.state ?? '').trim().toUpperCase() || null;
    const connectionStatus = String(selected?.connectionStatus ?? '').trim().toUpperCase() || null;

    this.discoveredMetaApiAccountId = accountId;
    this.discoveredMetaApiRegion = validRegion;
    this.discoveredMetaApiState = state;
    this.discoveredMetaApiConnectionStatus = connectionStatus;

    if (state && state !== 'DEPLOYED' && state !== 'DEPLOYING') {
      // Automatically trigger deploy when token has writer scope on account-management API
      const deployRes = await fetch(
        `${METAAPI_PROVISIONING_URL}/users/current/accounts/${encodeURIComponent(accountId)}/deploy`,
        {
          method: 'POST',
          headers: { 'auth-token': token, Accept: 'application/json' },
          signal: AbortSignal.timeout(8_000),
        }
      ).catch(() => null);
      if (deployRes?.ok) {
        this.discoveredMetaApiState = 'DEPLOYING';
        throw new Error(
          `Account MetaApi trovato (${validRegion ?? 'default'}) ma era fermo (${state}). Avviato il deploy automatico: attendi 20-30 secondi e premi di nuovo Sincronizza.`
        );
      }
      if (deployRes && (deployRes.status === 401 || deployRes.status === 403)) {
        throw new Error(
          `Account MetaApi trovato (${validRegion ?? 'default'}) ma risulta fermo (${state}) e questo token API ha permessi di sola lettura sull'account management. Clicca "Deploy" sul conto in app.metaapi.cloud, attendi 20-30 secondi e poi premi Sincronizza.`
        );
      }
      throw new Error(
        `Account MetaApi trovato (${validRegion ?? 'default'}) ma risulta fermo (${state}). Avvia il Deploy da app.metaapi.cloud e riprova.`
      );
    }

    return {
      token,
      accountId,
      region: validRegion,
      clientBaseUrl: buildMetaApiClientBaseUrl(validRegion),
    };
  }

  public isTokenConfigured(): boolean {
    if (this.tokenExplicitlyRevoked) return false;
    return Boolean(this.generatedTokenHash || this.getEnvBridgeSecret());
  }

  public getTokenSource(): 'env' | 'generated' | 'none' {
    if (this.tokenExplicitlyRevoked) return 'none';
    if (this.generatedTokenHash) return 'generated';
    if (this.getEnvBridgeSecret()) return 'env';
    return 'none';
  }

  private getActiveMaskedPreview(): string | undefined {
    if (this.tokenExplicitlyRevoked) return undefined;
    if (this.generatedTokenHash && this.tokenPreviewLast4) {
      return `apm_****${this.tokenPreviewLast4}`;
    }
    const envSecret = this.getEnvBridgeSecret();
    if (!this.generatedTokenHash && envSecret) {
      return maskBridgeToken(envSecret);
    }
    return this.generatedTokenHash ? 'apm_****(hash)' : undefined;
  }

  private testTokenExpiresAtMs: number | null = null;

  public setTokenExpirationForTest(isoString: string): void {
    this.testTokenExpiresAtMs = new Date(isoString).getTime();
  }

  public isTokenExpired(): boolean {
    if (this.testTokenExpiresAtMs !== null) {
      return Date.now() > this.testTokenExpiresAtMs;
    }
    return false;
  }

  public revokeBridgeToken(): void {
    this.generatedTokenHash = null;
    this.tokenPreviewLast4 = null;
    this.tokenExplicitlyRevoked = true;
    this.testTokenExpiresAtMs = null;
    this.lastIncomingCandidateToken = null;
    this.lastRejectedDetails = undefined;
    this.tokenUpdatedAtMs = Date.now();
    this.lastError = '';
    this.savePersistedState();
  }

  public generateBridgeToken(): { token: string; source: 'generated'; expiresAtIso: string } {
    const raw = `apm_mt5_${crypto.randomBytes(20).toString('hex')}`;
    this.generatedTokenHash = sha256Hex(raw);
    this.tokenPreviewLast4 = raw.slice(-4);
    this.tokenExplicitlyRevoked = false;
    this.testTokenExpiresAtMs = null;
    this.lastError = '';
    this.lastRejectedDetails = undefined;
    this.tokenUpdatedAtMs = Date.now();
    this.savePersistedState();
    const expiresAtIso = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    return { token: raw, source: 'generated', expiresAtIso };
  }

  public noteRejectedBridgeToken(candidateToken: string): void {
    const clean = cleanBridgeToken(candidateToken);
    const activePreview = this.getActiveMaskedPreview() ?? 'nessun token attivo';
    const nowIso = new Date().toISOString();
    if (!clean) {
      this.lastRejectedDetails = {
        receivedPreview: '(vuoto)',
        receivedLength: 0,
        activePreview,
        timestampIso: nowIso,
      };
      this.lastError =
        'Richiesta MT5 senza token Bridge (HTTP 401). Verifica che InpBridgeToken in MT5 non sia vuoto e scarica EA v1.20.';
      console.warn(`[MT5 Auth 401] received=<empty> len=0 active=${activePreview}`);
      return;
    }
    this.lastIncomingCandidateToken = clean;
    const receivedMasked = maskBridgeToken(clean);
    this.lastRejectedDetails = {
      receivedPreview: receivedMasked,
      receivedLength: clean.length,
      activePreview,
      timestampIso: nowIso,
    };
    console.warn(`[MT5 Auth 401] received=${receivedMasked} len=${clean.length} active=${activePreview}`);
    if (this.tokenExplicitlyRevoked) {
      this.lastError = `Token revocato: MT5 ha inviato ${receivedMasked} (len ${clean.length}), rifiutato 401. Rigenera un nuovo Token Bridge e aggiornalo su MT5.`;
      return;
    }
    this.lastError = this.isTokenConfigured()
      ? `MT5 ha inviato il token ${receivedMasked} (len ${clean.length}, rifiutato 401): non corrisponde al token attivo (${activePreview}). Incolla l'ultimo token generato in InpBridgeToken o rigenerane uno nuovo.`
      : 'MT5 ha contattato il server (401), ma nessun Token Bridge risulta configurato. Clicca Rigenera Token Bridge.';
  }

  public adoptIncomingCandidateToken(): { token: string; source: 'generated'; expiresAtIso: string } | null {
    if (!this.lastIncomingCandidateToken || this.lastIncomingCandidateToken.length < 8) {
      return null;
    }
    const token = this.lastIncomingCandidateToken;
    this.generatedTokenHash = sha256Hex(token);
    this.tokenPreviewLast4 = token.slice(-4);
    this.tokenExplicitlyRevoked = false;
    this.testTokenExpiresAtMs = null;
    this.lastError = '';
    this.lastRejectedDetails = undefined;
    this.lastIncomingCandidateToken = null;
    this.tokenUpdatedAtMs = Date.now();
    this.savePersistedState();
    const expiresAtIso = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    return { token, source: 'generated', expiresAtIso };
  }

  public setManualBridgeToken(rawCandidate: string): { token: string; source: 'generated'; expiresAtIso: string } | null {
    const clean = cleanBridgeToken(rawCandidate);
    if (!clean || clean.length < 8) {
      return null;
    }
    this.generatedTokenHash = sha256Hex(clean);
    this.tokenPreviewLast4 = clean.slice(-4);
    this.tokenExplicitlyRevoked = false;
    this.testTokenExpiresAtMs = null;
    this.lastError = '';
    this.lastRejectedDetails = undefined;
    this.tokenUpdatedAtMs = Date.now();
    this.savePersistedState();
    const expiresAtIso = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    return { token: clean, source: 'generated', expiresAtIso };
  }

  public verifyBridgeToken(candidateToken: string): boolean {
    if (this.isTokenExpired()) return false;
    if (this.tokenExplicitlyRevoked) return false;
    const clean = cleanBridgeToken(candidateToken);
    if (!clean) return false;
    const envSecret = this.getEnvBridgeSecret();
    // Generated/panel token ALWAYS takes priority; env secret is fallback only when no generated token exists
    const expectedHash = this.generatedTokenHash ?? (envSecret ? sha256Hex(envSecret) : null);
    if (!expectedHash) return false;

    const candidateHash = sha256Hex(clean);
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  public async verifyBridgeTokenWithCloudFallback(candidateToken: string): Promise<boolean> {
    if (this.cloudPersistenceEnabled && Date.now() - this.lastCloudFetchMs > 2_000) {
      await this.ensureCloudStateLoaded(undefined, true, true);
    }
    if (this.verifyBridgeToken(candidateToken)) {
      return true;
    }
    if (!this.cloudPersistenceEnabled) {
      return false;
    }
    await this.ensureCloudStateLoaded(undefined, true, true);
    return this.verifyBridgeToken(candidateToken);
  }

  public isBridgeOnline(nowMs = Date.now()): boolean {
    if (this.config.mode === 'metaapi' && this.getMetaApiCreds()) {
      return Boolean(this.account);
    }
    if (this.config.mode === 'capital_demo' && this.hasCapitalCreds()) {
      return Boolean(this.account);
    }
    if (!this.account?.lastHeartbeatIso) return false;
    const ts = Date.parse(this.account.lastHeartbeatIso);
    if (!Number.isFinite(ts)) return false;
    return nowMs - ts <= HEARTBEAT_ONLINE_WINDOW_MS;
  }

  public expireStaleCommands(nowMs = Date.now()): number {
    let expiredNow = 0;
    const nowIso = new Date(nowMs).toISOString();
    for (const cmd of this.commands) {
      if (cmd.status !== 'PENDING' && cmd.status !== 'DISPATCHED') continue;
      if (!cmd.expiresAtIso) continue;
      const expMs = Date.parse(cmd.expiresAtIso);
      if (Number.isFinite(expMs) && nowMs > expMs) {
        cmd.status = 'EXPIRED';
        cmd.updatedAtIso = nowIso;
        if (!cmd.errorMessage) {
          cmd.errorMessage = 'Comando scaduto (EA offline o mancata conferma entro timeout 90s)';
        }
        expiredNow += 1;
      }
    }
    return expiredNow;
  }

  public clearCommandQueue(): { clearedCount: number } {
    const activeCount = this.commands.filter(
      (c) => c.status === 'PENDING' || c.status === 'DISPATCHED'
    ).length;
    const totalCount = this.commands.length;
    this.commands = [];
    this.lastError = '';
    return { clearedCount: activeCount > 0 ? activeCount : totalCount };
  }

  public recordSymbolsSnapshot(
    payload: Record<string, unknown>,
    nowIso = new Date().toISOString()
  ): Mt5SymbolsSnapshot {
    const rawList = Array.isArray(payload.symbols) ? payload.symbols : [];
    const parsed: Mt5BrokerSymbolInfo[] = [];

    for (const item of rawList.slice(0, 300)) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      const name = String(s.name ?? '').trim();
      if (!name) continue;

      let tradeMode: Mt5SymbolTradeMode = 'FULL';
      const rawMode = s.tradeMode;
      if (typeof rawMode === 'number') {
        if (rawMode === 0) tradeMode = 'DISABLED';
        else if (rawMode === 1) tradeMode = 'LONGONLY';
        else if (rawMode === 2) tradeMode = 'SHORTONLY';
        else if (rawMode === 3) tradeMode = 'CLOSEONLY';
        else tradeMode = 'FULL';
      } else if (typeof rawMode === 'string') {
        const up = rawMode.toUpperCase();
        if (
          up === 'DISABLED' ||
          up === 'LONGONLY' ||
          up === 'SHORTONLY' ||
          up === 'CLOSEONLY' ||
          up === 'FULL'
        ) {
          tradeMode = up as Mt5SymbolTradeMode;
        }
      }

      const digits = Math.max(0, Math.min(8, Math.round(toSafeNumber(s.digits, 2))));
      const point = toSafeNumber(s.point, Math.pow(10, -digits));
      const tickSize = toSafeNumber(s.tickSize, point);
      const tickValue = toSafeNumber(s.tickValue, 1.0);
      const contractSize = toSafeNumber(s.contractSize, 100);
      const volumeMin = Math.max(0.001, toSafeNumber(s.volumeMin, 0.01));
      const volumeMax = Math.max(volumeMin, toSafeNumber(s.volumeMax, 100));
      const volumeStep = Math.max(0.001, toSafeNumber(s.volumeStep, 0.01));
      const spread = Math.max(0, Math.round(toSafeNumber(s.spread, 10)));
      const bid = toSafeNumber(s.bid, 0);
      const ask = toSafeNumber(s.ask, 0);
      const stopsLevel = Math.max(0, Math.round(toSafeNumber(s.stopsLevel, 0)));
      const selected = Boolean(s.selected);
      const marketOpen = typeof s.marketOpen === 'boolean' ? s.marketOpen : bid > 0 && ask > 0;
      const lastTickIso = String(s.lastTickIso || nowIso);
      const marginInitial = Number.isFinite(Number(s.marginInitial)) ? Math.max(0, Number(s.marginInitial)) : undefined;
      const marginMaintenance = Number.isFinite(Number(s.marginMaintenance)) ? Math.max(0, Number(s.marginMaintenance)) : undefined;
      const swapLong = Number.isFinite(Number(s.swapLong)) ? Number(s.swapLong) : undefined;
      const swapShort = Number.isFinite(Number(s.swapShort)) ? Number(s.swapShort) : undefined;
      const currencyBase = typeof s.currencyBase === 'string' && s.currencyBase.trim() ? s.currencyBase.trim().toUpperCase().slice(0, 12) : undefined;
      const currencyProfit = typeof s.currencyProfit === 'string' && s.currencyProfit.trim() ? s.currencyProfit.trim().toUpperCase().slice(0, 12) : undefined;
      const sessionSummary = typeof s.sessionSummary === 'string' && s.sessionSummary.trim() ? s.sessionSummary.trim().slice(0, 80) : undefined;

      parsed.push({
        name,
        description: String(s.description ?? '').slice(0, 100),
        selected,
        tradeMode,
        digits,
        point,
        tickSize,
        tickValue,
        contractSize,
        volumeMin,
        volumeMax,
        volumeStep,
        spread,
        bid,
        ask,
        stopsLevel,
        marketOpen,
        lastTickIso,
        marginInitial,
        marginMaintenance,
        swapLong,
        swapShort,
        currencyBase,
        currencyProfit,
        sessionSummary,
      });
    }

    const server = String(payload.server ?? this.account?.server ?? 'MT5 Broker').slice(0, 64);
    const loginMasked = this.account?.loginMasked ?? '***DEMO';

    this.symbolsSnapshot = {
      server,
      loginMasked,
      timestampIso: nowIso,
      symbolsCount: parsed.length,
      symbols: parsed,
      isStale: false,
      ageMs: 0,
    };

    this.savePersistedState();
    return this.symbolsSnapshot;
  }

  public getSymbolsSnapshot(nowMs = Date.now()): Mt5SymbolsSnapshot | null {
    if (!this.symbolsSnapshot) return null;
    const snapMs = Date.parse(this.symbolsSnapshot.timestampIso) || 0;
    const ageMs = Math.max(0, nowMs - snapMs);
    const isOnline = this.isBridgeOnline(nowMs);
    const isStale = !isOnline || ageMs > SNAPSHOT_STALE_MS;

    return {
      ...this.symbolsSnapshot,
      symbols: [...this.symbolsSnapshot.symbols],
      ageMs,
      isStale,
    };
  }

  public resolveVerifiedBrokerSymbol(
    appSymbol: string,
    nowMs = Date.now()
  ): Mt5SiteSymbolMapping {
    const clean = sanitizeSymbol(appSymbol) || 'EURUSD';
    const isBridgeOnline = this.isBridgeOnline(nowMs);
    const snapshot = this.getSymbolsSnapshot(nowMs);

    // If bridge is offline or snapshot missing/stale:
    if (!isBridgeOnline || !snapshot || snapshot.isStale) {
      return {
        appSymbol: clean,
        brokerSymbol: '',
        status: 'UNVERIFIED_OFFLINE',
        statusLabel: !isBridgeOnline
          ? 'Bridge MT5 offline'
          : 'Snapshot simboli scaduto (>180s) o assente',
        quoteStatus: !isBridgeOnline ? 'OFFLINE' : 'STALE',
        tickAgeMs: snapshot ? snapshot.ageMs : null,
        presentOnBroker: false,
        inMarketWatch: false,
        isTradable: false,
        marketOpen: false,
        spread: 0,
        digits: 2,
        volumeMin: 0.01,
        volumeMax: 100,
        volumeStep: 0.01,
        stopsLevel: 0,
        bid: 0,
        ask: 0,
        reason: !isBridgeOnline
          ? 'Caricamento dati reali PU Prime... Il bridge MT5 non risponde (heartbeat assente).'
          : 'Lo snapshot dei simboli non è aggiornato (>180s). Apri MT5 PU Prime con EA attivo o sincronizza MetaApi.',
      };
    }

    // Build candidates list in order of preference
    const candidates: string[] = [];
    const customAlias = this.config.symbolAliases[clean];
    if (customAlias) {
      candidates.push(customAlias);
    }
    const knownCandidates = SITE_TO_BROKER_CANDIDATE_ALIASES[clean];
    if (knownCandidates) {
      for (const k of knownCandidates) {
        if (!candidates.includes(k)) candidates.push(k);
      }
    }
    if (!candidates.includes(clean)) {
      candidates.push(clean);
    }

    // Check with configured symbolSuffix and common PU Prime / MT5 broker suffixes
    const suffixes = [
      this.config.symbolSuffix || '',
      '.p',
      '.pro',
      '.std',
      '.m',
      '.ecn',
      '+',
      '_i',
      '.fs',
    ].filter(Boolean);

    const expandedCandidates: string[] = [...candidates];
    for (const cand of candidates) {
      for (const sfx of suffixes) {
        if (!cand.endsWith(sfx)) {
          const withSfx = `${cand}${sfx}`;
          if (!expandedCandidates.includes(withSfx)) {
            expandedCandidates.push(withSfx);
          }
        }
      }
    }

    // Find match in snapshot
    let matchedInfo: Mt5BrokerSymbolInfo | undefined;
    for (const testName of expandedCandidates) {
      const found = snapshot.symbols.find(
        (s) => s.name.toUpperCase() === testName.toUpperCase()
      );
      if (found) {
        matchedInfo = found;
        break;
      }
    }

    // If still not found, check prefix match
    if (!matchedInfo) {
      for (const cand of candidates) {
        const found = snapshot.symbols.find((s) =>
          s.name.toUpperCase().startsWith(cand.toUpperCase())
        );
        if (found) {
          matchedInfo = found;
          break;
        }
      }
    }

    if (!matchedInfo) {
      return {
        appSymbol: clean,
        brokerSymbol: '',
        status: 'NOT_FOUND_ON_BROKER',
        statusLabel: 'Non disponibile su PU Prime',
        quoteStatus: 'OFFLINE',
        tickAgeMs: null,
        presentOnBroker: false,
        inMarketWatch: false,
        isTradable: false,
        marketOpen: false,
        spread: 0,
        digits: 2,
        volumeMin: 0.01,
        volumeMax: 100,
        volumeStep: 0.01,
        stopsLevel: 0,
        bid: 0,
        ask: 0,
        reason: `Lo strumento ${clean} non esiste nello snapshot del conto PU Prime MT5 collegato. Nessun prezzo inventato.`,
      };
    }

    const presentOnBroker = true;
    const inMarketWatch = Boolean(matchedInfo.selected);
    const mode = matchedInfo.tradeMode;
    const isModeDisabled = mode === 'DISABLED';
    const isModeCloseOnly = mode === 'CLOSEONLY';
    const marketOpen = Boolean(matchedInfo.marketOpen && matchedInfo.bid > 0 && matchedInfo.ask > 0);
    const tickMs = matchedInfo.lastTickIso ? Date.parse(matchedInfo.lastTickIso) : NaN;
    const tickAgeMs = Number.isFinite(tickMs) ? Math.max(0, nowMs - tickMs) : snapshot.ageMs;
    const quoteStatus: 'LIVE' | 'STALE' | 'OFFLINE' | 'MARKET_CLOSED' =
      isModeDisabled || isModeCloseOnly || !marketOpen
        ? 'MARKET_CLOSED'
        : matchedInfo.bid <= 0 || matchedInfo.ask <= 0
          ? 'OFFLINE'
          : tickAgeMs > 60_000
            ? 'STALE'
            : 'LIVE';

    let status: Mt5SiteSymbolStatus = 'VERIFIED_TRADABLE';
    let statusLabel = 'Verificato Tradabile';
    let reason = '';
    let isTradable = true;

    if (isModeDisabled) {
      status = 'TRADE_MODE_DISABLED';
      statusLabel = 'Trading disabilitato dal broker';
      reason = `Il broker ha impostato TradeMode=DISABLED su ${matchedInfo.name}.`;
      isTradable = false;
    } else {
      isTradable = true;
      if (!inMarketWatch) {
        status = 'MARKET_WATCH_DISABLED';
        statusLabel = 'Verificato (Market Watch non attivo)';
        reason = `Il simbolo ${matchedInfo.name} è disponibile sul broker (Market Watch consigliato).`;
      } else if (!marketOpen) {
        status = 'MARKET_CLOSED';
        statusLabel = 'Verificato (Mercato Chiuso)';
        reason = `Il simbolo ${matchedInfo.name} è verificato sul broker (sessione attualmente chiusa).`;
      } else {
        status = 'VERIFIED_TRADABLE';
        statusLabel = 'Verificato Tradabile';
        reason = '';
      }
    }

    return {
      appSymbol: clean,
      brokerSymbol: matchedInfo.name,
      status,
      statusLabel,
      quoteStatus,
      tickAgeMs,
      presentOnBroker,
      inMarketWatch,
      isTradable,
      marketOpen,
      tradeMode: matchedInfo.tradeMode,
      spread: matchedInfo.spread,
      digits: matchedInfo.digits,
      point: matchedInfo.point,
      contractSize: matchedInfo.contractSize,
      tickSize: matchedInfo.tickSize,
      tickValue: matchedInfo.tickValue,
      volumeMin: matchedInfo.volumeMin,
      volumeMax: matchedInfo.volumeMax,
      volumeStep: matchedInfo.volumeStep,
      stopsLevel: matchedInfo.stopsLevel,
      marginInitial: matchedInfo.marginInitial,
      swapLong: matchedInfo.swapLong,
      swapShort: matchedInfo.swapShort,
      currencyBase: matchedInfo.currencyBase,
      currencyProfit: matchedInfo.currencyProfit,
      sessionSummary: matchedInfo.sessionSummary,
      bid: matchedInfo.bid,
      ask: matchedInfo.ask,
      lastTickIso: matchedInfo.lastTickIso,
      reason,
    };
  }

  public getSiteSymbolMappings(nowMs = Date.now()): Mt5SiteSymbolMapping[] {
    const allSymbols = Array.from(
      new Set([
        ...CORE_SITE_SYMBOLS,
        ...Object.keys(this.config.symbolAliases),
      ])
    );
    return allSymbols.map((sym) => this.resolveVerifiedBrokerSymbol(sym, nowMs));
  }

  public getStatus(nowMs = Date.now()): Mt5BridgeStatus {
    this.expireStaleCommands(nowMs);
    const pendingOnly = this.commands.filter((c) => c.status === 'PENDING').length;
    const dispatchedCount = this.commands.filter((c) => c.status === 'DISPATCHED').length;
    const expiredCount = this.commands.filter((c) => c.status === 'EXPIRED').length;
    const pendingCount = pendingOnly + dispatchedCount;

    return {
      config: {
        ...this.config,
        symbolAliases: { ...this.config.symbolAliases },
      },
      connected: this.isBridgeOnline(nowMs),
      tokenConfigured: this.isTokenConfigured(),
      tokenSource: this.getTokenSource(),
      maskedTokenPreview: this.getActiveMaskedPreview(),
      tokenUpdatedAtMs: this.tokenUpdatedAtMs || undefined,
      tokenExpiresAtIso: this.testTokenExpiresAtMs ? new Date(this.testTokenExpiresAtMs).toISOString() : undefined,
      tokenRevoked: this.tokenExplicitlyRevoked || this.generatedTokenHash === null,
      envSecretPresent: Boolean(this.getEnvBridgeSecret()),
      cloudSaved: this.lastCloudSaveOk,
      cloudError: this.lastCloudSaveError || undefined,
      executionMode: this.config.executionMode ?? 'demo',
      liveSafetyConfirmed: this.config.liveSafetyConfirmed ?? false,
      killSwitchActive: this.config.killSwitchActive ?? false,
      heartbeatAgeMs: this.account?.lastHeartbeatIso ? Math.max(0, nowMs - Date.parse(this.account.lastHeartbeatIso)) : undefined,
      reconnectCount: this.account?.reconnectCount ?? 0,
      metaapiConfigured: Boolean(this.getMetaApiCreds() || this.hasMetaApiToken()),
      metaapiAccountIdConfigured: Boolean(this.hasMetaApiEnvAccountId() || this.discoveredMetaApiAccountId),
      metaapiAccountIdPreview: this.getMetaApiAccountIdPreview(),
      metaapiRegion: this.discoveredMetaApiRegion ?? undefined,
      metaapiState: this.discoveredMetaApiState ?? undefined,
      metaapiConnectionStatus: this.discoveredMetaApiConnectionStatus ?? undefined,
      capitalConfigured: this.hasCapitalCreds(),
      account: this.account
        ? {
            ...this.account,
            openPositions: [...this.account.openPositions],
          }
        : null,
      pendingCount,
      dispatchedCount,
      expiredCount,
      recentCommands: this.commands.slice(0, 25),
      lastError:
        this.lastError ||
        (this.config.mode === 'metaapi' ? this.getMetaApiTokenValidationError() : ''),
      lastRejectedDetails: this.lastRejectedDetails,
      lastIncomingCandidateTokenMasked: this.lastIncomingCandidateToken
        ? maskBridgeToken(this.lastIncomingCandidateToken)
        : undefined,
      hasIncomingTokenToAdopt: Boolean(
        this.lastIncomingCandidateToken && this.lastIncomingCandidateToken.length >= 8
      ),
      symbolsSnapshot: this.getSymbolsSnapshot(nowMs) ?? undefined,
      siteSymbolMappings: this.getSiteSymbolMappings(nowMs),
    };
  }

  private applyConfigPatch(patch: Partial<Mt5BridgeConfig>): void {
    if (typeof patch.enabled === 'boolean') {
      this.config.enabled = patch.enabled;
    }
    if (
      patch.mode === 'ea_bridge' ||
      patch.mode === 'metaapi' ||
      patch.mode === 'capital_demo'
    ) {
      this.config.mode = patch.mode as Mt5TransportMode;
    }
    if (typeof patch.lotMultiplier === 'number' && Number.isFinite(patch.lotMultiplier)) {
      this.config.lotMultiplier = Number(
        Math.min(100, Math.max(0.1, patch.lotMultiplier)).toFixed(2)
      );
    }
    if (typeof patch.minBrokerLots === 'number' && Number.isFinite(patch.minBrokerLots)) {
      this.config.minBrokerLots = Number(
        Math.min(1, Math.max(0.001, patch.minBrokerLots)).toFixed(3)
      );
    }
    if (typeof patch.symbolSuffix === 'string') {
      this.config.symbolSuffix = patch.symbolSuffix
        .trim()
        .replace(/[^a-zA-Z0-9._-]/g, '')
        .slice(0, 12);
    }
    if (patch.symbolAliases && typeof patch.symbolAliases === 'object') {
      const sanitized: Record<string, string> = {};
      for (const [k, v] of Object.entries(patch.symbolAliases)) {
        const cleanKey = sanitizeSymbol(k);
        const cleanVal = typeof v === 'string' ? sanitizeSymbol(v) : '';
        if (cleanKey && cleanVal) {
          sanitized[cleanKey] = cleanVal;
        }
      }
      this.config.symbolAliases = sanitized;
    }
    if (patch.executionMode === 'demo' || patch.executionMode === 'live') {
      this.config.executionMode = patch.executionMode;
    }
    if (typeof patch.liveSafetyConfirmed === 'boolean') {
      this.config.liveSafetyConfirmed = patch.liveSafetyConfirmed;
    }
    if (typeof patch.killSwitchActive === 'boolean') {
      this.config.killSwitchActive = patch.killSwitchActive;
      if (patch.killSwitchActive) {
        this.config.enabled = false;
      }
    }
    if (typeof patch.maxRiskPerTradePct === 'number' && Number.isFinite(patch.maxRiskPerTradePct)) {
      this.config.maxRiskPerTradePct = patch.maxRiskPerTradePct;
    }
    if (typeof patch.maxDailyLossPct === 'number' && Number.isFinite(patch.maxDailyLossPct)) {
      this.config.maxDailyLossPct = patch.maxDailyLossPct;
    }
  }

  public updateConfig(patch: Partial<Mt5BridgeConfig>): Mt5BridgeConfig {
    if (patch.executionMode === 'live' && !patch.liveSafetyConfirmed && !this.config.liveSafetyConfirmed) {
      throw new Error('Live execution requires explicit risk confirmation and liveSafetyConfirmed=true');
    }
    this.applyConfigPatch(patch);
    this.lastError = '';
    this.savePersistedState();
    return {
      ...this.config,
      symbolAliases: { ...this.config.symbolAliases },
    };
  }

  public resolveMt5Symbol(appSymbol: string): string {
    const clean = sanitizeSymbol(appSymbol) || 'EURUSD';
    const mapped = this.config.symbolAliases[clean] ?? clean;
    const suffix = this.config.symbolSuffix;
    if (suffix && !mapped.endsWith(suffix)) {
      return `${mapped}${suffix}`;
    }
    return mapped;
  }

  public computeExecutionLots(botLots: number): number {
    const safeBotLots = Number.isFinite(botLots) && botLots > 0 ? botLots : 0.01;
    const raw = Math.max(
      this.config.minBrokerLots,
      safeBotLots * this.config.lotMultiplier
    );
    const step = this.config.minBrokerLots < 0.01 ? 0.001 : 0.01;
    const rounded = Math.round(raw / step) * step;
    return Number(Math.min(100, Math.max(step, rounded)).toFixed(step < 0.01 ? 3 : 2));
  }

  public async enqueueCommands(
    inputs: Mt5EnqueueInput[],
    nowIso = new Date().toISOString(),
    ttlMs = COMMAND_TTL_MS
  ): Promise<Mt5CommandItem[]> {
    const nowMs = Date.parse(nowIso) || Date.now();
    this.expireStaleCommands(nowMs);

    if (!this.config.enabled || inputs.length === 0) {
      return [];
    }

    if (
      this.account &&
      !this.account.isDemoAccount &&
      !(this.config.executionMode === 'live' && this.config.liveSafetyConfirmed)
    ) {
      this.lastError =
        'Account MT5 reale rilevato senza conferma Live nel Pannello Owner: ordine non accodato.';
      return [];
    }

    // Pre-queue check 1: Bridge online check (for ea_bridge mode)
    const isOnline = this.isBridgeOnline(nowMs);
    if (!isOnline && this.config.mode === 'ea_bridge') {
      const blocked: Mt5CommandItem[] = [];
      for (const item of inputs) {
        const appSymbol = sanitizeSymbol(item.symbol) || 'EURUSD';
        const tradeRefId = String(item.tradeRefId || '').slice(0, 100);
        const commentTag = makeMt5CommentTag(tradeRefId);
        const cmd: Mt5CommandItem = {
          id: `cmd_blk_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
          action: item.action,
          tradeRefId,
          idempotencyKey: `${item.action}:${tradeRefId}`,
          commentTag,
          appSymbol,
          mt5Symbol: appSymbol,
          direction: normalizeDirection(item.direction),
          lots: item.lots,
          stopLoss: item.stopLoss,
          takeProfit: item.takeProfit,
          status: 'FAILED',
          ticket: '',
          executedPrice: 0,
          errorMessage: 'BLOCCATO: Bridge MT5 offline. Nessun heartbeat ricevuto dal terminale.',
          createdAtIso: nowIso,
          expiresAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        this.commands.unshift(cmd);
        blocked.push(cmd);
      }
      this.lastError = 'Bridge MT5 offline: ordini bloccati all\'origine per evitare accumulo.';
      return blocked;
    }

    // Pre-queue check 2: Symbols snapshot freshness check (for ea_bridge mode)
    const snapshot = this.getSymbolsSnapshot(nowMs);
    if (this.config.mode === 'ea_bridge' && (!snapshot || snapshot.isStale)) {
      const blocked: Mt5CommandItem[] = [];
      for (const item of inputs) {
        const appSymbol = sanitizeSymbol(item.symbol) || 'EURUSD';
        const tradeRefId = String(item.tradeRefId || '').slice(0, 100);
        const commentTag = makeMt5CommentTag(tradeRefId);
        const cmd: Mt5CommandItem = {
          id: `cmd_blk_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
          action: item.action,
          tradeRefId,
          idempotencyKey: `${item.action}:${tradeRefId}`,
          commentTag,
          appSymbol,
          mt5Symbol: appSymbol,
          direction: normalizeDirection(item.direction),
          lots: item.lots,
          stopLoss: item.stopLoss,
          takeProfit: item.takeProfit,
          status: 'FAILED',
          ticket: '',
          executedPrice: 0,
          errorMessage:
            'BLOCCATO: Snapshot simboli MT5 non verificato o scaduto (>180s). Apri MT5 con EA attivo per sincronizzare.',
          createdAtIso: nowIso,
          expiresAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        this.commands.unshift(cmd);
        blocked.push(cmd);
      }
      this.lastError =
        'Snapshot simboli broker non aggiornato (>180s): ordini bloccati in sicurezza.';
      return blocked;
    }

    // Clean up any stale pending commands with untradable symbols
    if (this.config.mode === 'ea_bridge' && snapshot && !snapshot.isStale) {
      for (const c of this.commands) {
        if (c.status === 'PENDING') {
          const mapping = this.resolveVerifiedBrokerSymbol(c.appSymbol, nowMs);
          if (mapping.status !== 'VERIFIED_TRADABLE') {
            c.status = 'EXPIRED';
            c.errorMessage = `Scaduto: ${mapping.statusLabel} (${mapping.reason || 'Simbolo non tradabile'})`;
            c.updatedAtIso = nowIso;
          }
        }
      }
    }

    const safeTtlMs = Number.isFinite(ttlMs) && ttlMs >= 1_000 ? ttlMs : COMMAND_TTL_MS;
    const expiresAtIso = new Date(nowMs + safeTtlMs).toISOString();
    const created: Mt5CommandItem[] = [];

    for (const item of inputs) {
      const appSymbol = sanitizeSymbol(item.symbol) || 'EURUSD';
      const tradeRefId = String(item.tradeRefId || '').slice(0, 100);
      const commentTag = makeMt5CommentTag(tradeRefId);
      const direction: 'BUY' | 'SELL' = normalizeDirection(item.direction);

      // Pre-queue check 3: Symbol tradability check via snapshot
      let targetSymbol = this.resolveMt5Symbol(appSymbol);
      let execLots = this.computeExecutionLots(item.lots);
      let slVal = Number.isFinite(item.stopLoss) && item.stopLoss > 0 ? item.stopLoss : 0;
      let tpVal = Number.isFinite(item.takeProfit) && item.takeProfit > 0 ? item.takeProfit : 0;
      const entryPrice = Number.isFinite(item.entryPrice) && (item.entryPrice ?? 0) > 0 ? (item.entryPrice as number) : 0;

      let referenceEntryPrice = entryPrice;

      if (this.config.mode === 'ea_bridge' && snapshot && !snapshot.isStale) {
        const mapping = this.resolveVerifiedBrokerSymbol(appSymbol, nowMs);
        if (mapping.status !== 'VERIFIED_TRADABLE') {
          const blockedCmd: Mt5CommandItem = {
            id: `cmd_blk_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
            action: item.action,
            tradeRefId,
            idempotencyKey: `${item.action}:${tradeRefId}`,
            commentTag,
            appSymbol,
            mt5Symbol: mapping.brokerSymbol || appSymbol,
            direction,
            lots: item.lots,
            stopLoss: item.stopLoss,
            takeProfit: item.takeProfit,
            referenceEntryPrice: entryPrice > 0 ? entryPrice : undefined,
            status: 'FAILED',
            ticket: '',
            executedPrice: 0,
            errorMessage: `BLOCCATO: ${mapping.statusLabel}. ${mapping.reason || ''}`.trim(),
            createdAtIso: nowIso,
            expiresAtIso: nowIso,
            updatedAtIso: nowIso,
          };
          this.commands.unshift(blockedCmd);
          created.push(blockedCmd);
          this.lastError = `${appSymbol}: ${mapping.statusLabel}`;
          continue;
        }

        targetSymbol = mapping.brokerSymbol;
        // Normalize execution lots using broker snapshot specifics
        const minLot = mapping.volumeMin || this.config.minBrokerLots;
        const maxLot = mapping.volumeMax || 100;
        const step = mapping.volumeStep > 0 ? mapping.volumeStep : 0.01;
        const rawLots = Math.max(minLot, item.lots * this.config.lotMultiplier);
        const roundedLots = Math.round(rawLots / step) * step;
        execLots = Number(Math.min(maxLot, Math.max(minLot, roundedLots)).toFixed(step < 0.01 ? 3 : 2));

        // Pre-queue check 4: Always re-anchor SL/TP to live broker Ask/Bid, plus stopsLevel & spread checks
        if (
          (item.action === 'OPEN' || item.action === 'MODIFY') &&
          mapping.bid > 0 &&
          mapping.ask > 0
        ) {
          const snapshotSym = snapshot.symbols.find(
            (s) => s.name.toUpperCase() === mapping.brokerSymbol.toUpperCase()
          );
          const point =
            snapshotSym && snapshotSym.point > 0
              ? snapshotSym.point
              : Math.pow(10, -Math.max(0, mapping.digits));
          const refPrice = direction === 'BUY' ? mapping.ask : mapping.bid;
          const minStopDist = mapping.stopsLevel * point;

          let safetyBlockReason = '';

          // Auto re-anchor SL/TP whenever broker live price differs from signal entry (e.g. futures basis / slippage)
          if (item.action === 'OPEN' && entryPrice > 0 && (slVal > 0 || tpVal > 0)) {
            const anchored = reanchorLevelsToBrokerPrice({
              direction,
              signalEntry: entryPrice,
              stopLoss: slVal,
              takeProfit: tpVal,
              brokerPrice: refPrice,
              digits: mapping.digits,
              stopsLevelPoints: mapping.stopsLevel,
              point,
            });
            if (anchored.driftedTooFar) {
              safetyBlockReason = `Scostamento eccessivo (${(anchored.driftPct * 100).toFixed(2)}%) tra prezzo segnale (${entryPrice}) e quotazione MT5 (${refPrice}) su ${mapping.brokerSymbol}.`;
            } else if (anchored.reanchored) {
              slVal = anchored.stopLoss;
              tpVal = anchored.takeProfit;
              referenceEntryPrice = refPrice;
            }
          }

          if (!safetyBlockReason && slVal > 0) {
            if ((direction === 'BUY' && slVal >= refPrice) || (direction === 'SELL' && slVal <= refPrice)) {
              safetyBlockReason = `Stop Loss (${slVal}) dal lato errato rispetto al prezzo corrente (${refPrice}) su ${mapping.brokerSymbol}.`;
            } else if (mapping.stopsLevel > 0 && Math.abs(refPrice - slVal) < minStopDist * 0.99) {
              safetyBlockReason = `Stop Loss troppo vicino al prezzo corrente (${mapping.stopsLevel} pt minimi richiesti dal broker su ${mapping.brokerSymbol}).`;
            } else if (item.action === 'OPEN' && mapping.spread > 0 && point > 0) {
              const slPoints = Math.abs(refPrice - slVal) / point;
              if (slPoints > 0 && (mapping.spread > slPoints * 0.6 || (mapping.spread > 500 && slPoints < 1000))) {
                safetyBlockReason = `Spread broker troppo elevato (${mapping.spread} pt su ${mapping.brokerSymbol}) rispetto allo Stop Loss (${Math.round(slPoints)} pt).`;
              }
            }
          }
          if (!safetyBlockReason && tpVal > 0) {
            if ((direction === 'BUY' && tpVal <= refPrice) || (direction === 'SELL' && tpVal >= refPrice)) {
              safetyBlockReason = `Take Profit (${tpVal}) dal lato errato rispetto al prezzo corrente (${refPrice}) su ${mapping.brokerSymbol}.`;
            } else if (mapping.stopsLevel > 0 && Math.abs(tpVal - refPrice) < minStopDist * 0.99) {
              safetyBlockReason = `Take Profit troppo vicino al prezzo corrente (${mapping.stopsLevel} pt minimi richiesti dal broker su ${mapping.brokerSymbol}).`;
            }
          }

          if (safetyBlockReason) {
            const blockedCmd: Mt5CommandItem = {
              id: `cmd_blk_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
              action: item.action,
              tradeRefId,
              idempotencyKey: `${item.action}:${tradeRefId}`,
              commentTag,
              appSymbol,
              mt5Symbol: mapping.brokerSymbol,
              direction,
              lots: execLots,
              stopLoss: slVal,
              takeProfit: tpVal,
              referenceEntryPrice: referenceEntryPrice > 0 ? referenceEntryPrice : undefined,
              status: 'FAILED',
              ticket: '',
              executedPrice: 0,
              errorMessage: `BLOCCATO: ${safetyBlockReason}`,
              createdAtIso: nowIso,
              expiresAtIso: nowIso,
              updatedAtIso: nowIso,
            };
            this.commands.unshift(blockedCmd);
            created.push(blockedCmd);
            this.lastError = `${mapping.brokerSymbol}: ${safetyBlockReason}`;
            continue;
          }
        }
      } else if (this.config.mode === 'metaapi' && snapshot && !snapshot.isStale) {
        const mapping = this.resolveVerifiedBrokerSymbol(appSymbol, nowMs);
        if (mapping.brokerSymbol) {
          targetSymbol = mapping.brokerSymbol;
        }
        if (
          item.action === 'OPEN' &&
          mapping.bid > 0 &&
          mapping.ask > 0 &&
          entryPrice > 0 &&
          (slVal > 0 || tpVal > 0)
        ) {
          const refPrice = direction === 'BUY' ? mapping.ask : mapping.bid;
          const anchored = reanchorLevelsToBrokerPrice({
            direction,
            signalEntry: entryPrice,
            stopLoss: slVal,
            takeProfit: tpVal,
            brokerPrice: refPrice,
            digits: mapping.digits || inferBrokerSymbolDigits(targetSymbol),
            stopsLevelPoints: mapping.stopsLevel,
          });
          if (anchored.reanchored) {
            slVal = anchored.stopLoss;
            tpVal = anchored.takeProfit;
            referenceEntryPrice = refPrice;
          }
        }
      } else if (this.config.mode === 'capital_demo') {
        targetSymbol = resolveCapitalEpic(appSymbol, this.config.symbolAliases);
      }

      const stopLoss = Number.isFinite(slVal) && slVal > 0 ? slVal : (Number.isFinite(item.stopLoss) && item.stopLoss > 0 ? item.stopLoss : 0);
      const takeProfit = Number.isFinite(tpVal) && tpVal > 0 ? tpVal : (Number.isFinite(item.takeProfit) && item.takeProfit > 0 ? item.takeProfit : 0);

      // Strict idempotency: never open a second position for the same tradeRefId
      if (item.action === 'OPEN') {
        if (this.executedOpenTradeRefs.has(tradeRefId)) continue;
        const openOnBroker = this.account?.openPositions.some(
          (p) => p.comment === commentTag
        );
        if (openOnBroker) {
          this.executedOpenTradeRefs.add(tradeRefId);
          continue;
        }
      }

      if (item.action === 'OPEN' || item.action === 'CLOSE') {
        const duplicate = this.commands.find(
          (c) =>
            c.tradeRefId === tradeRefId &&
            c.action === item.action &&
            (c.status === 'PENDING' || c.status === 'DISPATCHED' || (item.action === 'OPEN' && c.status === 'EXECUTED'))
        );
        if (duplicate) continue;
      }

      const cmd: Mt5CommandItem = {
        id: `cmd_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
        action: item.action,
        tradeRefId,
        idempotencyKey: `${item.action}:${tradeRefId}`,
        commentTag,
        appSymbol,
        mt5Symbol: targetSymbol,
        direction,
        lots: execLots,
        stopLoss,
        takeProfit,
        referenceEntryPrice: referenceEntryPrice > 0 ? referenceEntryPrice : undefined,
        status: 'PENDING',
        ticket: '',
        executedPrice: 0,
        errorMessage: '',
        createdAtIso: nowIso,
        expiresAtIso,
        updatedAtIso: nowIso,
      };

      this.commands.unshift(cmd);
      created.push(cmd);

      if (this.config.mode === 'metaapi' && this.hasMetaApiToken()) {
        await this.dispatchCommandToMetaApi(cmd);
      } else if (this.config.mode === 'capital_demo' && this.hasCapitalCreds()) {
        await this.dispatchCommandToCapitalDemo(cmd);
      }
    }

    if (this.commands.length > MAX_COMMANDS_HISTORY) {
      this.commands = this.commands.slice(0, MAX_COMMANDS_HISTORY);
    }

    return created;
  }

  public recordHeartbeat(payload: Record<string, unknown>, nowIso = new Date().toISOString()): Mt5AccountTelemetry {
    this.expireStaleCommands(Date.parse(nowIso) || Date.now());
    const loginRaw = String(payload.login ?? '').replace(/[^0-9a-zA-Z]/g, '');
    const loginMasked =
      loginRaw.length > 4
        ? `***${loginRaw.slice(-4)}`
        : loginRaw
          ? `***${loginRaw}`
          : 'DEMO';

    const positionsRaw = Array.isArray(payload.openPositions) ? payload.openPositions : [];
    const openPositions: Mt5OpenPosition[] = positionsRaw.slice(0, 60).map((pos) => {
      const p = (pos ?? {}) as Record<string, unknown>;
      return {
        ticket: String(p.ticket ?? '').slice(0, 32),
        symbol: String(p.symbol ?? '').slice(0, 24),
        direction: normalizeDirection(p.direction),
        volume: toSafeNumber(p.volume, 0),
        openPrice: toSafeNumber(p.openPrice, 0),
        currentPrice: toSafeNumber(p.currentPrice, 0),
        sl: toSafeNumber(p.sl, 0),
        tp: toSafeNumber(p.tp, 0),
        profit: toSafeNumber(p.profit, 0),
        comment: String(p.comment ?? '').slice(0, 48),
      };
    });

    // Reconcile any live MT5 comment tag to executed commands if an ack was lost or fill price/stops adjusted
    for (const pos of openPositions) {
      if (!pos.comment) continue;
      for (const cmd of this.commands) {
        if (cmd.action === 'OPEN' && cmd.commentTag === pos.comment) {
          if (cmd.status !== 'EXECUTED') {
            cmd.status = 'EXECUTED';
            cmd.errorMessage = '';
            cmd.updatedAtIso = nowIso;
          }
          if (pos.ticket) cmd.ticket = pos.ticket;
          if (pos.openPrice > 0) cmd.executedPrice = pos.openPrice;
          if (pos.sl > 0) cmd.stopLoss = pos.sl;
          if (pos.tp > 0) cmd.takeProfit = pos.tp;
          if (cmd.tradeRefId) this.executedOpenTradeRefs.add(cmd.tradeRefId);
        }
      }
    }

    const isDemoAccount = Boolean(payload.isDemoAccount);
    if (!isDemoAccount) {
      this.lastError =
        this.config.executionMode === 'live' && this.config.liveSafetyConfirmed
          ? 'Conto MT5 LIVE collegato (verifica che InpDemoOnlyGuard=false sull’EA per eseguire ordini live).'
          : 'Account MT5 reale (LIVE) collegato: ordini bloccati finché non confermi lo sblocco Live nel Pannello Owner.';
    } else if (this.lastError.includes('Account MT5')) {
      this.lastError = '';
    }

    let reconnectCount = this.account?.reconnectCount ?? 0;
    let lastReconnectIso = this.account?.lastReconnectIso;
    if (this.account?.lastHeartbeatIso) {
      const prevMs = Date.parse(this.account.lastHeartbeatIso);
      const currMs = Date.parse(nowIso);
      if (Number.isFinite(prevMs) && Number.isFinite(currMs) && currMs - prevMs > 25_000) {
        reconnectCount += 1;
        lastReconnectIso = nowIso;
      }
    }

    this.account = {
      loginMasked,
      server: String(payload.server ?? 'MT5-Demo').slice(0, 64),
      company: String(payload.company ?? 'MetaTrader 5 Broker').slice(0, 64),
      currency: String(payload.currency ?? 'EUR').slice(0, 12),
      balance: toSafeNumber(payload.balance, 0),
      equity: toSafeNumber(payload.equity, 0),
      margin: toSafeNumber(payload.margin, 0),
      freeMargin: toSafeNumber(payload.freeMargin, 0),
      leverage: Math.max(1, Math.round(toSafeNumber(payload.leverage, 100))),
      profit: toSafeNumber(payload.profit, 0),
      tradeAllowed: Boolean(payload.tradeAllowed),
      isDemoAccount,
      openPositions,
      lastHeartbeatIso: nowIso,
      reconnectCount,
      lastReconnectIso,
    };

    return this.account;
  }

  public pullPendingCommandsForEa(nowIso = new Date().toISOString()): Mt5CommandItem[] {
    const nowMs = Date.parse(nowIso) || Date.now();
    this.expireStaleCommands(nowMs);
    const pending = this.commands
      .filter((c) => c.status === 'PENDING')
      .reverse();

    for (const cmd of pending) {
      cmd.status = 'DISPATCHED';
      cmd.updatedAtIso = nowIso;
    }
    return pending;
  }

  public formatCommandsAsLines(commands: Mt5CommandItem[]): string {
    return commands
      .map((c) =>
        [
          c.id,
          c.action,
          c.commentTag,
          c.mt5Symbol,
          c.direction,
          c.lots.toString(),
          c.stopLoss.toString(),
          c.takeProfit.toString(),
          (c.referenceEntryPrice && c.referenceEntryPrice > 0 ? c.referenceEntryPrice : 0).toString(),
        ].join('|')
      )
      .join('\n');
  }

  public acknowledgeCommand(
    payload: {
      id?: string;
      success?: boolean;
      ticket?: string;
      price?: number;
      error?: string;
    },
    nowIso = new Date().toISOString()
  ): Mt5CommandItem | null {
    const id = String(payload.id ?? '').trim();
    const target = this.commands.find((c) => c.id === id);
    if (!target) return null;

    if (target.status === 'EXPIRED') {
      if (payload.success && payload.ticket) {
        target.ticket = String(payload.ticket).slice(0, 32);
        target.executedPrice = toSafeNumber(payload.price, 0);
        if (target.action === 'OPEN' && target.tradeRefId) {
          this.executedOpenTradeRefs.add(target.tradeRefId);
        }
      }
      return target;
    }

    const rawError = String(payload.error ?? 'MT5 execution rejected');
    const translatedError = payload.success ? '' : formatMt5Retcode(rawError);
    target.status = payload.success ? 'EXECUTED' : 'FAILED';
    target.ticket = String(payload.ticket ?? '').slice(0, 32);
    target.executedPrice = toSafeNumber(payload.price, 0);
    target.errorMessage = translatedError.slice(0, 240);
    target.updatedAtIso = nowIso;

    if (payload.success && target.action === 'OPEN' && target.tradeRefId) {
      this.executedOpenTradeRefs.add(target.tradeRefId);
    }

    if (!payload.success && target.errorMessage) {
      this.lastError = `${target.mt5Symbol}: ${target.errorMessage}`;
    }

    return target;
  }

  public async refreshMetaApiIfNeeded(force = false): Promise<void> {
    if (this.config.mode === 'capital_demo' && this.hasCapitalCreds()) {
      const now = Date.now();
      if (!force && now - this.lastCapitalSyncMs < 4_000) return;
      this.lastCapitalSyncMs = now;
      try {
        await this.syncCapitalDemoAccount();
      } catch (err) {
        this.lastError =
          err instanceof Error ? err.message : 'Capital.com Demo sync failed';
      }
      return;
    }

    if (this.config.mode !== 'metaapi' || !this.hasMetaApiToken()) return;
    const now = Date.now();
    if (!force && now - this.lastMetaApiSyncMs < 4_000) return;
    this.lastMetaApiSyncMs = now;
    try {
      await this.syncMetaApiAccount();
    } catch (err) {
      this.lastError =
        err instanceof Error ? err.message : 'MetaApi sync failed';
    }
  }

  public async syncActiveCloudAccount(): Promise<Mt5AccountTelemetry> {
    if (this.config.mode === 'capital_demo') {
      return this.syncCapitalDemoAccount();
    }
    return this.syncMetaApiAccount();
  }

  private async ensureCapitalSession(forceRefresh = false): Promise<{ cst: string; securityToken: string }> {
    const creds = this.getCapitalCreds();
    if (!creds) {
      throw new Error('CAPITAL_API_KEY, CAPITAL_IDENTIFIER e CAPITAL_PASSWORD non configurati nei Secrets.');
    }
    const now = Date.now();
    if (!forceRefresh && this.capitalSession && now < this.capitalSession.expiresAtMs) {
      return {
        cst: this.capitalSession.cst,
        securityToken: this.capitalSession.securityToken,
      };
    }

    const res = await fetch(`${CAPITAL_DEMO_BASE_URL}/api/v1/session`, {
      method: 'POST',
      headers: {
        'X-CAP-API-KEY': creds.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        identifier: creds.identifier,
        password: creds.password,
        encryptedPassword: false,
      }),
    });

    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { errorCode?: string };
      throw new Error(errJson.errorCode ? `Capital.com auth: ${errJson.errorCode}` : `Capital.com HTTP ${res.status}`);
    }

    const cst = res.headers.get('cst') ?? '';
    const securityToken = res.headers.get('x-security-token') ?? '';
    if (!cst || !securityToken) {
      throw new Error('Capital.com session tokens missing in response headers');
    }

    this.capitalSession = {
      cst,
      securityToken,
      expiresAtMs: now + 8 * 60_000,
    };
    return { cst, securityToken };
  }

  private async capitalFetch(
    apiPath: string,
    init: { method?: string; body?: unknown } = {},
    retryAuth = true
  ): Promise<globalThis.Response> {
    const tokens = await this.ensureCapitalSession(false);
    const res = await fetch(`${CAPITAL_DEMO_BASE_URL}${apiPath}`, {
      method: init.method ?? 'GET',
      headers: {
        CST: tokens.cst,
        'X-SECURITY-TOKEN': tokens.securityToken,
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    });

    if (res.status === 401 && retryAuth) {
      this.capitalSession = null;
      await this.ensureCapitalSession(true);
      return this.capitalFetch(apiPath, init, false);
    }
    return res;
  }

  public async syncCapitalDemoAccount(): Promise<Mt5AccountTelemetry> {
    this.lastCapitalSyncMs = Date.now();
    const [accRes, posRes] = await Promise.all([
      this.capitalFetch('/api/v1/accounts'),
      this.capitalFetch('/api/v1/positions'),
    ]);

    if (!accRes.ok) {
      throw new Error(`Capital.com accounts HTTP ${accRes.status}`);
    }

    const accJson = (await accRes.json()) as {
      accounts?: Array<{
        accountId?: string;
        accountName?: string;
        preferred?: boolean;
        currency?: string;
        balance?: { balance?: number; deposit?: number; profitLoss?: number; available?: number };
      }>;
    };
    const accountsList = Array.isArray(accJson.accounts) ? accJson.accounts : [];
    const primary = accountsList.find((a) => a.preferred) ?? accountsList[0];

    const posJson = posRes.ok
      ? ((await posRes.json()) as {
          positions?: Array<{
            position?: {
              dealId?: string;
              size?: number;
              direction?: 'BUY' | 'SELL';
              level?: number;
              stopLevel?: number;
              profitLevel?: number;
              upl?: number;
            };
            market?: {
              epic?: string;
              bid?: number;
              offer?: number;
            };
          }>;
        })
      : { positions: [] };

    const openPositions = (posJson.positions ?? []).map((entry) => {
      const p = entry.position ?? {};
      const m = entry.market ?? {};
      const dir = normalizeDirection(p.direction);
      const curPrice = dir === 'BUY' ? toSafeNumber(m.bid, 0) : toSafeNumber(m.offer, 0);
      return {
        ticket: String(p.dealId ?? ''),
        symbol: String(m.epic ?? ''),
        direction: dir,
        volume: toSafeNumber(p.size, 0),
        openPrice: toSafeNumber(p.level, 0),
        currentPrice: curPrice,
        sl: toSafeNumber(p.stopLevel, 0),
        tp: toSafeNumber(p.profitLevel, 0),
        profit: toSafeNumber(p.upl, 0),
        comment: String(p.dealId ?? ''),
      };
    });

    const bal = toSafeNumber(primary?.balance?.balance, 0);
    const avail = toSafeNumber(primary?.balance?.available, bal);
    const uplTotal = toSafeNumber(
      primary?.balance?.profitLoss,
      openPositions.reduce((sum, x) => sum + x.profit, 0)
    );
    const equity = bal + uplTotal;

    return this.recordHeartbeat({
      login: primary?.accountId ?? 'CAPDEMO',
      server: 'Capital.com Demo REST',
      company: primary?.accountName ? `Capital.com (${primary.accountName})` : 'Capital.com Demo',
      currency: primary?.currency ?? 'EUR',
      balance: bal,
      equity,
      margin: Math.max(0, equity - avail),
      freeMargin: avail,
      leverage: 30,
      profit: uplTotal,
      tradeAllowed: true,
      isDemoAccount: true,
      openPositions,
    });
  }

  private async resolveCapitalDealSpecs(
    appSymbol: string,
    preferredEpic: string
  ): Promise<{ epic: string; minDealSize: number; increment: number }> {
    const cacheKey = `${appSymbol}:${preferredEpic}`;
    const cached = this.capitalEpicRulesCache.get(cacheKey);
    if (cached) return cached;

    try {
      const directRes = await this.capitalFetch(
        `/api/v1/markets?epics=${encodeURIComponent(preferredEpic)}`
      );
      if (directRes.ok) {
        const json = (await directRes.json()) as {
          marketDetails?: Array<{
            instrument?: { epic?: string };
            dealingRules?: {
              minDealSize?: { value?: number };
              minSizeIncrement?: { value?: number };
            };
          }>;
        };
        const first = json.marketDetails?.[0];
        if (first?.instrument?.epic) {
          const spec = {
            epic: first.instrument.epic,
            minDealSize: Math.max(0.0001, toSafeNumber(first.dealingRules?.minDealSize?.value, 0.1)),
            increment: Math.max(0.0001, toSafeNumber(first.dealingRules?.minSizeIncrement?.value, 0.01)),
          };
          this.capitalEpicRulesCache.set(cacheKey, spec);
          return spec;
        }
      }

      const searchRes = await this.capitalFetch(
        `/api/v1/markets?searchTerm=${encodeURIComponent(appSymbol)}`
      );
      if (searchRes.ok) {
        const sJson = (await searchRes.json()) as {
          markets?: Array<{ epic?: string }>;
        };
        const foundEpic = sJson.markets?.[0]?.epic;
        if (foundEpic) {
          const spec = { epic: foundEpic, minDealSize: 1, increment: 0.1 };
          this.capitalEpicRulesCache.set(cacheKey, spec);
          return spec;
        }
      }
    } catch {
      // Fallback to static epic
    }

    return { epic: preferredEpic, minDealSize: 0.1, increment: 0.01 };
  }

  private async dispatchCommandToCapitalDemo(cmd: Mt5CommandItem): Promise<void> {
    if (!this.hasCapitalCreds()) return;

    try {
      if (cmd.action === 'CLOSE_ALL') {
        await this.syncCapitalDemoAccount();
        const openList = this.account?.openPositions ?? [];
        let closed = 0;
        for (const pos of openList) {
          if (!pos.ticket) continue;
          const delRes = await this.capitalFetch(
            `/api/v1/positions/${encodeURIComponent(pos.ticket)}`,
            { method: 'DELETE' }
          );
          if (delRes.ok) closed += 1;
        }
        this.tradeRefToCapitalDealId.clear();
        this.acknowledgeCommand({
          id: cmd.id,
          success: true,
          ticket: String(closed),
        });
        return;
      }

      if (cmd.action === 'OPEN') {
        const spec = await this.resolveCapitalDealSpecs(cmd.appSymbol, cmd.mt5Symbol);
        cmd.mt5Symbol = spec.epic;
        const rawSize =
          spec.minDealSize >= 100
            ? Math.max(spec.minDealSize, Math.round(cmd.lots * 100_000))
            : Math.max(spec.minDealSize, cmd.lots);
        const steps = Math.max(1, Math.round(rawSize / spec.increment));
        const safeSize = Number((steps * spec.increment).toFixed(4));

        const res = await this.capitalFetch('/api/v1/positions', {
          method: 'POST',
          body: {
            epic: spec.epic,
            direction: cmd.direction,
            size: safeSize,
            ...(cmd.stopLoss > 0 ? { stopLevel: cmd.stopLoss } : {}),
            ...(cmd.takeProfit > 0 ? { profitLevel: cmd.takeProfit } : {}),
          },
        });
        const json = (await res.json().catch(() => ({}))) as {
          dealReference?: string;
          errorCode?: string;
        };
        if (!res.ok || !json.dealReference) {
          this.acknowledgeCommand({
            id: cmd.id,
            success: false,
            error: json.errorCode || `Capital.com OPEN HTTP ${res.status}`,
          });
          return;
        }

        let dealId = json.dealReference;
        let fillPrice = 0;
        const confRes = await this.capitalFetch(
          `/api/v1/confirms/${encodeURIComponent(json.dealReference)}`
        );
        if (confRes.ok) {
          const conf = (await confRes.json().catch(() => ({}))) as {
            dealId?: string;
            level?: number;
            dealStatus?: string;
            reason?: string;
            affectedDeals?: Array<{ dealId?: string }>;
          };
          if (conf.dealStatus === 'REJECTED') {
            this.acknowledgeCommand({
              id: cmd.id,
              success: false,
              error: conf.reason || 'Capital.com order rejected',
            });
            return;
          }
          dealId = conf.affectedDeals?.[0]?.dealId || conf.dealId || dealId;
          fillPrice = toSafeNumber(conf.level, 0);
        }

        if (cmd.tradeRefId && dealId) {
          this.tradeRefToCapitalDealId.set(cmd.tradeRefId, dealId);
        }
        this.acknowledgeCommand({
          id: cmd.id,
          success: true,
          ticket: dealId,
          price: fillPrice,
        });
        return;
      }

      let dealId = this.tradeRefToCapitalDealId.get(cmd.tradeRefId) ?? '';
      if (!dealId) {
        await this.syncCapitalDemoAccount();
        const match = this.account?.openPositions.find(
          (p) => p.symbol === cmd.mt5Symbol || p.symbol === resolveCapitalEpic(cmd.appSymbol)
        );
        if (match?.ticket) dealId = match.ticket;
      }

      if (!dealId) {
        this.acknowledgeCommand({
          id: cmd.id,
          success: false,
          error: 'Posizione Capital.com non trovata.',
        });
        return;
      }

      if (cmd.action === 'MODIFY') {
        const res = await this.capitalFetch(`/api/v1/positions/${encodeURIComponent(dealId)}`, {
          method: 'PUT',
          body: {
            ...(cmd.stopLoss > 0 ? { stopLevel: cmd.stopLoss } : {}),
            ...(cmd.takeProfit > 0 ? { profitLevel: cmd.takeProfit } : {}),
          },
        });
        const err = res.ok ? '' : `Capital.com MODIFY HTTP ${res.status}`;
        this.acknowledgeCommand({
          id: cmd.id,
          success: res.ok,
          ticket: dealId,
          error: err,
        });
        return;
      }

      if (cmd.action === 'CLOSE') {
        const res = await this.capitalFetch(`/api/v1/positions/${encodeURIComponent(dealId)}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          this.tradeRefToCapitalDealId.delete(cmd.tradeRefId);
        }
        this.acknowledgeCommand({
          id: cmd.id,
          success: res.ok,
          ticket: dealId,
          error: res.ok ? '' : `Capital.com CLOSE HTTP ${res.status}`,
        });
      }
    } catch (err) {
      this.acknowledgeCommand({
        id: cmd.id,
        success: false,
        error: err instanceof Error ? err.message : 'Capital.com network error',
      });
    }
  }

  private async fetchMetaApiCurrentPrice(
    creds: { token: string; accountId: string; clientBaseUrl: string },
    brokerSymbol: string,
    timeoutMs = 3_500
  ): Promise<{ bid: number; ask: number; digits: number } | null> {
    const cleanSym = brokerSymbol.trim();
    if (!cleanSym) return null;
    try {
      const url = `${creds.clientBaseUrl}/users/current/accounts/${encodeURIComponent(creds.accountId)}/symbols/${encodeURIComponent(cleanSym)}/current-price`;
      const res = await fetch(url, {
        headers: { 'auth-token': creds.token, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) return null;
      const data = (await res.json().catch(() => ({}))) as {
        bid?: unknown;
        ask?: unknown;
        time?: unknown;
        brokerTime?: unknown;
      };
      const bid = toSafeNumber(data.bid, 0);
      const ask = toSafeNumber(data.ask, 0);
      if (bid <= 0 || ask <= 0) return null;
      const existingSym = this.symbolsSnapshot?.symbols.find(
        (s) => s.name.toUpperCase() === cleanSym.toUpperCase()
      );
      const digits = existingSym?.digits ?? inferBrokerSymbolDigits(cleanSym);
      const point = existingSym?.point ?? Math.pow(10, -digits);
      const spread = point > 0 ? Math.max(0, Math.round((ask - bid) / point)) : 0;
      const nowMs = Date.now();
      const rawTime = typeof data.time === 'string' && data.time.trim()
        ? data.time.trim()
        : typeof data.brokerTime === 'string' && data.brokerTime.trim()
          ? data.brokerTime.trim()
          : '';
      const parsedTickMs = rawTime ? Date.parse(rawTime) : NaN;
      const tickIso = Number.isFinite(parsedTickMs) ? new Date(parsedTickMs).toISOString() : new Date(nowMs).toISOString();
      this.metaApiLiveQuotes.set(cleanSym.toUpperCase(), {
        bid,
        ask,
        digits,
        updatedAtMs: nowMs,
      });
      if (existingSym) {
        existingSym.bid = bid;
        existingSym.ask = ask;
        existingSym.spread = spread;
        existingSym.marketOpen = true;
        existingSym.selected = true;
        existingSym.lastTickIso = tickIso;
      }
      return { bid, ask, digits };
    } catch {
      return null;
    }
  }

  private async fetchMetaApiSymbolSpecification(
    creds: { token: string; accountId: string; clientBaseUrl: string },
    brokerSymbol: string,
    timeoutMs = 3_500
  ): Promise<void> {
    const cleanSym = brokerSymbol.trim();
    if (!cleanSym) return;
    try {
      const url = `${creds.clientBaseUrl}/users/current/accounts/${encodeURIComponent(creds.accountId)}/symbols/${encodeURIComponent(cleanSym)}/specification`;
      const res = await fetch(url, {
        headers: { 'auth-token': creds.token, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) return;
      const spec = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const existingSym = this.symbolsSnapshot?.symbols.find(
        (s) => s.name.toUpperCase() === cleanSym.toUpperCase()
      );
      if (!existingSym) return;
      const digits = Number.isFinite(Number(spec.digits)) ? Math.max(0, Math.min(8, Math.round(Number(spec.digits)))) : existingSym.digits;
      const tickSize = toSafeNumber(spec.tickSize, Math.pow(10, -digits));
      const contractSize = toSafeNumber(spec.contractSize, existingSym.contractSize);
      const minVolume = toSafeNumber(spec.minVolume, existingSym.volumeMin);
      const maxVolume = toSafeNumber(spec.maxVolume, existingSym.volumeMax);
      const volumeStep = toSafeNumber(spec.volumeStep, existingSym.volumeStep);
      const stopsLevel = Math.max(0, Math.round(toSafeNumber(spec.stopsLevel, existingSym.stopsLevel)));
      const rawMode = String(spec.tradeMode ?? '').toUpperCase();
      let tradeMode: Mt5SymbolTradeMode = existingSym.tradeMode;
      if (rawMode.includes('DISABLED')) tradeMode = 'DISABLED';
      else if (rawMode.includes('CLOSEONLY')) tradeMode = 'CLOSEONLY';
      else if (rawMode.includes('LONGONLY')) tradeMode = 'LONGONLY';
      else if (rawMode.includes('SHORTONLY')) tradeMode = 'SHORTONLY';
      else if (rawMode.includes('FULL')) tradeMode = 'FULL';

      existingSym.digits = digits;
      existingSym.point = Math.pow(10, -digits);
      existingSym.tickSize = tickSize;
      existingSym.contractSize = contractSize;
      existingSym.volumeMin = Math.max(0.001, minVolume);
      existingSym.volumeMax = Math.max(existingSym.volumeMin, maxVolume);
      existingSym.volumeStep = Math.max(0.001, volumeStep);
      existingSym.stopsLevel = stopsLevel;
      existingSym.tradeMode = tradeMode;
      if (typeof spec.description === 'string' && spec.description.trim()) {
        existingSym.description = spec.description.trim().slice(0, 100);
      }
      if (Number.isFinite(Number(spec.initialMargin))) {
        existingSym.marginInitial = Math.max(0, Number(spec.initialMargin));
      }
      if (Number.isFinite(Number(spec.swapLong))) {
        existingSym.swapLong = Number(spec.swapLong);
      }
      if (Number.isFinite(Number(spec.swapShort))) {
        existingSym.swapShort = Number(spec.swapShort);
      }
      if (typeof spec.baseCurrency === 'string' && spec.baseCurrency.trim()) {
        existingSym.currencyBase = spec.baseCurrency.trim().toUpperCase().slice(0, 12);
      }
      if (typeof spec.profitCurrency === 'string' && spec.profitCurrency.trim()) {
        existingSym.currencyProfit = spec.profitCurrency.trim().toUpperCase().slice(0, 12);
      }
    } catch {
      // Ignore transient specification fetch failures
    }
  }

  public async syncMetaApiAccount(): Promise<Mt5AccountTelemetry> {
    const creds = await this.resolveMetaApiCreds(true);
    this.lastMetaApiSyncMs = Date.now();

    const baseAccountUrl = `${creds.clientBaseUrl}/users/current/accounts/${encodeURIComponent(creds.accountId)}`;
    const headers = { 'auth-token': creds.token, Accept: 'application/json' };
    const [infoRes, posRes, symbolsRes] = await Promise.all([
      fetch(`${baseAccountUrl}/account-information`, {
        headers,
        signal: AbortSignal.timeout(12_000),
      }),
      fetch(`${baseAccountUrl}/positions`, {
        headers,
        signal: AbortSignal.timeout(12_000),
      }),
      fetch(`${baseAccountUrl}/symbols`, {
        headers,
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null),
    ]);

    if (!infoRes.ok) {
      const errJson = (await infoRes.json().catch(() => ({}))) as { message?: string };
      const remoteMsg = errJson.message ? ` (${errJson.message})` : '';
      if (this.discoveredMetaApiConnectionStatus && this.discoveredMetaApiConnectionStatus !== 'CONNECTED') {
        throw new Error(
          `MetaApi (${creds.region ?? 'default'}) non ancora connesso al server MT5 (${this.discoveredMetaApiConnectionStatus}, HTTP ${infoRes.status})${remoteMsg}. Verifica login/password/server del conto Demo Axi su app.metaapi.cloud.`
        );
      }
      throw new Error(
        `MetaApi account HTTP ${infoRes.status} su regione ${creds.region ?? 'default'}${remoteMsg}`
      );
    }

    const info = (await infoRes.json()) as Record<string, unknown>;
    const positionsRaw = posRes.ok ? ((await posRes.json()) as Array<Record<string, unknown>>) : [];

    // Seed quote cache from live open positions immediately if present
    const nowMs = Date.now();
    for (const p of positionsRaw) {
      const posSym = String(p.symbol ?? '').trim();
      const curPx = toSafeNumber(p.currentPrice, 0);
      if (posSym && curPx > 0 && !this.metaApiLiveQuotes.has(posSym.toUpperCase())) {
        const d = inferBrokerSymbolDigits(posSym);
        this.metaApiLiveQuotes.set(posSym.toUpperCase(), {
          bid: curPx,
          ask: curPx,
          digits: d,
          updatedAtMs: nowMs,
        });
      }
    }

    // Populate broker symbols snapshot from MetaApi so Axi symbol mapping & live prices work automatically
    if (symbolsRes && symbolsRes.ok) {
      const symbolNames = (await symbolsRes.json().catch(() => [])) as unknown;
      if (Array.isArray(symbolNames) && symbolNames.length > 0) {
        const cleanNames = symbolNames
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .slice(0, 300)
          .map((s) => s.trim());

        const mappedSymbols = cleanNames.map((name) => {
          const cached = this.metaApiLiveQuotes.get(name.toUpperCase());
          const digits = cached?.digits ?? inferBrokerSymbolDigits(name);
          const point = Math.pow(10, -digits);
          const bid = cached?.bid ?? 0;
          const ask = cached?.ask ?? 0;
          const spread = bid > 0 && ask > 0 && point > 0 ? Math.max(0, Math.round((ask - bid) / point)) : 0;
          return {
            name,
            tradeMode: 'FULL',
            selected: true,
            digits,
            point,
            bid,
            ask,
            spread,
            marketOpen: bid > 0 && ask > 0,
            volumeMin: this.config.minBrokerLots,
            volumeMax: 100,
            volumeStep: 0.01,
          };
        });
        if (mappedSymbols.length > 0) {
          this.recordSymbolsSnapshot({
            server: info.server ?? 'MetaApi-MT5',
            company: info.broker ?? info.name ?? 'MetaApi Bridge',
            symbols: mappedSymbols,
          });
        }

        // Fetch live bid/ask quotes for open positions + key priority symbols in parallel
        const brokerSymbolsToQuote = new Set<string>();
        for (const p of positionsRaw) {
          const posSym = String(p.symbol ?? '').trim();
          if (posSym) brokerSymbolsToQuote.add(posSym);
        }
        const availableUpper = new Map(cleanNames.map((n) => [n.toUpperCase(), n]));
        for (const appSym of METAAPI_PRIORITY_QUOTE_APP_SYMBOLS) {
          const candidates = [
            this.config.symbolAliases[appSym],
            ...(SITE_TO_BROKER_CANDIDATE_ALIASES[appSym] ?? []),
            appSym,
          ].filter((c): c is string => Boolean(c));
          for (const cand of candidates) {
            const exact = availableUpper.get(cand.toUpperCase());
            if (exact) {
              brokerSymbolsToQuote.add(exact);
              break;
            }
          }
        }
        const quoteTargets = Array.from(brokerSymbolsToQuote).slice(0, 16);
        if (quoteTargets.length > 0) {
          await Promise.allSettled([
            ...quoteTargets.map((sym) => this.fetchMetaApiCurrentPrice(creds, sym, 3_500)),
            ...quoteTargets.slice(0, 10).map((sym) => this.fetchMetaApiSymbolSpecification(creds, sym, 3_500)),
          ]);
        }
      }
    }

    const isDemo =
      info.type === 'ACCOUNT_TRADE_MODE_DEMO' ||
      String(info.server ?? '').toLowerCase().includes('demo');

    this.discoveredMetaApiConnectionStatus = 'CONNECTED';
    this.lastError = '';

    return this.recordHeartbeat({
      login: info.login ?? creds.accountId.slice(-6),
      server: info.server ?? 'MetaApi-MT5',
      company: info.broker ?? info.name ?? 'MetaApi Bridge',
      currency: info.currency ?? 'EUR',
      balance: info.balance,
      equity: info.equity,
      margin: info.margin,
      freeMargin: info.freeMargin,
      leverage: info.leverage,
      profit: toSafeNumber(info.equity, 0) - toSafeNumber(info.balance, 0),
      tradeAllowed: Boolean(info.tradeAllowed ?? true),
      isDemoAccount: isDemo,
      openPositions: positionsRaw.map((p) => ({
        ticket: p.id,
        symbol: p.symbol,
        direction: p.type === 'POSITION_TYPE_SELL' ? 'SELL' : 'BUY',
        volume: p.volume,
        openPrice: p.openPrice,
        currentPrice: p.currentPrice,
        sl: p.stopLoss,
        tp: p.takeProfit,
        profit: p.profit,
        comment: p.comment,
      })),
    });
  }

  private async dispatchCommandToMetaApi(cmd: Mt5CommandItem): Promise<void> {
    let creds: { token: string; accountId: string; region: string | null; clientBaseUrl: string };
    try {
      creds = await this.resolveMetaApiCreds(false);
    } catch (err) {
      this.acknowledgeCommand({
        id: cmd.id,
        success: false,
        error: err instanceof Error ? err.message : 'Credenziali MetaApi non disponibili.',
      });
      return;
    }

    if (!this.account) {
      try {
        await this.syncMetaApiAccount();
      } catch (err) {
        this.acknowledgeCommand({
          id: cmd.id,
          success: false,
          error: err instanceof Error ? err.message : 'Account MetaApi non sincronizzato.',
        });
        return;
      }
    }

    const liveUnlocked =
      this.config.executionMode === 'live' && Boolean(this.config.liveSafetyConfirmed);
    if (this.account && !this.account.isDemoAccount && !liveUnlocked) {
      this.acknowledgeCommand({
        id: cmd.id,
        success: false,
        error: 'Blocco sicurezza: account MetaApi non riconosciuto come Demo.',
      });
      return;
    }

    const url = `${creds.clientBaseUrl}/users/current/accounts/${encodeURIComponent(creds.accountId)}/trade`;
    let body: Record<string, unknown> | null = null;
    let liveBrokerExecRef = 0;

    if (cmd.action === 'OPEN') {
      // Fetch fresh live broker Ask/Bid right before executing so SL/TP match MT5 tick exactly
      const liveQuote = await this.fetchMetaApiCurrentPrice(creds, cmd.mt5Symbol, 3_500);
      if (liveQuote && liveQuote.bid > 0 && liveQuote.ask > 0) {
        liveBrokerExecRef = cmd.direction === 'BUY' ? liveQuote.ask : liveQuote.bid;
        if (
          cmd.referenceEntryPrice &&
          cmd.referenceEntryPrice > 0 &&
          (cmd.stopLoss > 0 || cmd.takeProfit > 0)
        ) {
          const anchored = reanchorLevelsToBrokerPrice({
            direction: cmd.direction,
            signalEntry: cmd.referenceEntryPrice,
            stopLoss: cmd.stopLoss,
            takeProfit: cmd.takeProfit,
            brokerPrice: liveBrokerExecRef,
            digits: liveQuote.digits,
          });
          if (anchored.driftedTooFar) {
            this.acknowledgeCommand({
              id: cmd.id,
              success: false,
              error: `BLOCCATO: Scostamento eccessivo (${(anchored.driftPct * 100).toFixed(2)}%) tra prezzo segnale (${cmd.referenceEntryPrice}) e quotazione MT5 (${liveBrokerExecRef}) su ${cmd.mt5Symbol}.`,
            });
            return;
          }
          if (anchored.reanchored) {
            cmd.stopLoss = anchored.stopLoss;
            cmd.takeProfit = anchored.takeProfit;
            cmd.referenceEntryPrice = liveBrokerExecRef;
          }
        }
      }

      body = {
        actionType: cmd.direction === 'BUY' ? 'ORDER_TYPE_BUY' : 'ORDER_TYPE_SELL',
        symbol: cmd.mt5Symbol,
        volume: cmd.lots,
        stopLoss: cmd.stopLoss > 0 ? cmd.stopLoss : undefined,
        takeProfit: cmd.takeProfit > 0 ? cmd.takeProfit : undefined,
        comment: cmd.commentTag,
      };
    } else if (cmd.action === 'MODIFY') {
      const matched = this.account?.openPositions.find(
        (p) => p.comment === cmd.commentTag || p.symbol === cmd.mt5Symbol
      );
      if (!matched) {
        this.acknowledgeCommand({ id: cmd.id, success: false, error: 'Posizione MT5 non trovata per modifica SL/TP.' });
        return;
      }
      body = {
        actionType: 'POSITION_MODIFY',
        positionId: matched.ticket,
        stopLoss: cmd.stopLoss > 0 ? cmd.stopLoss : undefined,
        takeProfit: cmd.takeProfit > 0 ? cmd.takeProfit : undefined,
      };
    } else if (cmd.action === 'CLOSE') {
      const matched = this.account?.openPositions.find(
        (p) => p.comment === cmd.commentTag || p.symbol === cmd.mt5Symbol
      );
      if (!matched) {
        this.acknowledgeCommand({ id: cmd.id, success: false, error: 'Posizione MT5 non trovata per chiusura.' });
        return;
      }
      body = {
        actionType: 'POSITION_CLOSE_ID',
        positionId: matched.ticket,
      };
    }

    if (!body) return;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'auth-token': creds.token,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const numericCode = typeof json.numericCode === 'number' ? json.numericCode : undefined;
      const stringCode = typeof json.stringCode === 'string' ? json.stringCode : '';
      const isTradeRetcodeError =
        typeof numericCode === 'number' &&
        numericCode !== 0 &&
        numericCode !== 10008 &&
        numericCode !== 10009;

      if (!res.ok || isTradeRetcodeError) {
        const rawErr =
          numericCode && MT5_RETCODES_IT[numericCode]
            ? `${MT5_RETCODES_IT[numericCode]} [MT5 ${numericCode}]`
            : String(json.message ?? (stringCode || `MetaApi HTTP ${res.status}`));
        this.acknowledgeCommand({
          id: cmd.id,
          success: false,
          error: rawErr,
        });
        return;
      }
      const fillPrice = toSafeNumber(json.price, 0) || liveBrokerExecRef;
      this.acknowledgeCommand({
        id: cmd.id,
        success: true,
        ticket: String(json.orderId ?? json.positionId ?? ''),
        price: fillPrice,
      });
      void this.refreshMetaApiIfNeeded(true);
    } catch (err) {
      this.acknowledgeCommand({
        id: cmd.id,
        success: false,
        error: err instanceof Error ? err.message : 'MetaApi network error',
      });
    }
  }

  public async verifyOwnerFirebaseToken(authHeader: string | undefined): Promise<{ uid: string; email: string }> {
    const token = extractBearerToken(authHeader);
    if (!token) {
      throw new AuthHttpError(401, 'Missing Bearer token');
    }

    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new AuthHttpError(401, 'Malformed JWT');
    }

    const [encodedHeader, encodedPayload, encodedSig] = parts;
    const header = JSON.parse(decodeBase64Url(encodedHeader).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(decodeBase64Url(encodedPayload).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) {
      throw new AuthHttpError(401, 'Invalid JWT header');
    }

    const projectId = this.getFirebaseProjectId();
    if (!projectId) {
      throw new AuthHttpError(500, 'Firebase projectId missing on server');
    }

    const certs = await this.getGoogleSecureTokenCerts();
    const pem = certs[header.kid];
    if (!pem) {
      throw new AuthHttpError(401, 'Unknown JWT signing key');
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${encodedHeader}.${encodedPayload}`);
    verifier.end();
    const signatureValid = verifier.verify(pem, decodeBase64Url(encodedSig));
    if (!signatureValid) {
      throw new AuthHttpError(401, 'Invalid token signature');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      nowSec >= payload.exp ||
      (typeof payload.iat === 'number' && payload.iat > nowSec + 120)
    ) {
      throw new AuthHttpError(401, 'Expired or mismatched token claims');
    }

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    if (!payload.email_verified || email !== OWNER_ADMIN_EMAIL) {
      throw new AuthHttpError(403, 'Owner access required');
    }

    return { uid: payload.sub, email };
  }

  private async getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
    const nowMs = Date.now();
    if (nowMs < this.certCache.expiresAtMs && Object.keys(this.certCache.certs).length > 0) {
      return this.certCache.certs;
    }

    const res = await fetch(FIREBASE_CERTS_URL, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new AuthHttpError(502, 'Unable to fetch Firebase public keys');
    }

    const certs = (await res.json()) as Record<string, string>;
    const cc = res.headers.get('cache-control') ?? '';
    const match = cc.match(/max-age=(\d+)/i);
    const maxAgeMs = match ? Math.max(60, Number(match[1])) * 1000 : 3_600_000;
    this.certCache = {
      certs,
      expiresAtMs: nowMs + maxAgeMs,
    };
    return certs;
  }
}

class AuthHttpError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function maskBridgeToken(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '(vuoto)';
  if (clean.length <= 6) return `${clean.slice(0, 2)}****`;
  const underscoreIdx = clean.indexOf('_');
  const prefix = underscoreIdx > 0 && underscoreIdx <= 8 ? clean.slice(0, underscoreIdx + 1) : clean.slice(0, 4);
  return `${prefix}****${clean.slice(-4)}`;
}

export function sanitizeSymbol(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '').slice(0, 20);
}

export function makeMt5CommentTag(tradeRefId: string): string {
  const clean = tradeRefId.trim();
  if (!clean) return 'APM_BOT';
  return `APM_${sha256Hex(clean).slice(0, 12)}`;
}

function toSafeNumber(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function extractBearerToken(header: string | undefined): string {
  if (!header) return '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

export function cleanBridgeToken(raw: string | undefined): string {
  if (!raw) return '';
  let s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  const bearerMatch = s.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch) {
    s = bearerMatch[1].trim();
  }
  return s;
}

export function extractBridgeTokenFromRequest(
  headers: Record<string, string | string[] | undefined>
): string {
  const customHeader = headers['x-mt5-bridge-token'];
  const customVal = Array.isArray(customHeader) ? customHeader[0] : customHeader;
  const fromCustom = cleanBridgeToken(typeof customVal === 'string' ? customVal : '');
  if (fromCustom) return fromCustom;

  const authHeader = headers.authorization;
  const authVal = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  return cleanBridgeToken(extractBearerToken(typeof authVal === 'string' ? authVal : ''));
}

function decodeBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

export function generateMt5EaSource(serverBaseUrl: string): string {
  const cleanOrigin = serverBaseUrl.replace(/\/+$/, '').replace(/"/g, '');
  return `//+------------------------------------------------------------------+
//|                                     APMTradingLab_MT5_Bridge.mq5 |
//|                    Bridge Ufficiale APM Trading Lab -> Demo MT5  |
//+------------------------------------------------------------------+
#property copyright "APM Trading Lab"
#property version   "1.20"
#property strict

// MaskTokenPreview
// ScheduleReconnectBackoff

#include <Trade\\Trade.mqh>

input string InpServerUrl         = "${cleanOrigin}"; // URL App APM Trading Lab
input string InpBridgeToken       = "";              // Incolla il Token generato nel Pannello Owner
input int    InpPollIntervalSec   = 1;               // Frequenza polling (secondi)
input int    InpQuotesIntervalSec = 3;               // Frequenza export Bid/Ask PU Prime (secondi)
input string InpSymbolSuffix      = "";              // Suffisso simboli PU Prime (es. .p o .pro, vuoto se nessuno)
input int    InpDeviationPoints   = 35;              // Slippage massimo in points
input bool   InpDemoOnlyGuard     = true;            // Sicurezza: esegue solo su conti Demo

CTrade   m_trade;
string   g_serverUrl   = "";
string   g_bridgeToken = "";
datetime g_lastWarnAt          = 0;
datetime g_lastSymbolsExportAt  = 0;

string CleanServerUrl(const string raw)
{
   string s = raw;
   StringTrimLeft(s);
   StringTrimRight(s);
   while(StringLen(s) > 0 && StringSubstr(s, StringLen(s) - 1, 1) == "/")
   {
      s = StringSubstr(s, 0, StringLen(s) - 1);
   }
   return s;
}

string CleanBridgeToken(const string raw)
{
   string s = raw;
   StringTrimLeft(s);
   StringTrimRight(s);
   if(StringLen(s) >= 2)
   {
      string first = StringSubstr(s, 0, 1);
      string last  = StringSubstr(s, StringLen(s) - 1, 1);
      if((first == "\\"" && last == "\\"") || (first == "'" && last == "'"))
      {
         s = StringSubstr(s, 1, StringLen(s) - 2);
         StringTrimLeft(s);
         StringTrimRight(s);
      }
   }
   string lower = s;
   StringToLower(lower);
   if(StringFind(lower, "bearer ") == 0)
   {
      s = StringSubstr(s, 7);
      StringTrimLeft(s);
      StringTrimRight(s);
   }
   return s;
}

void LogHttpDiagnostic(const string op, const int status, const string respHeaders, const char &resultData[])
{
   if(TimeCurrent() - g_lastWarnAt < 10) return;
   g_lastWarnAt = TimeCurrent();

   if(status == -1)
   {
      int err = GetLastError();
      Print("[APM Bridge] Errore WebRequest (", op, ") Err=", err,
            ". Aggiungi ", g_serverUrl, " in Strumenti -> Opzioni -> Consiglieri Esperti -> Consenti WebRequest.");
      return;
   }

   string bodySnippet = CharArrayToString(resultData, 0, MathMin(ArraySize(resultData), 240), CP_UTF8);
   if(status == 301 || status == 302 || StringFind(respHeaders, "__cookie_check") >= 0 || StringFind(bodySnippet, "__cookie_check") >= 0)
   {
      Print("[APM Bridge] URL protetto da login Google AI Studio (HTTP ", status,
            "). L'URL ais-dev non accetta WebRequest esterni: usa URL pubblico dell'app pubblicata oppure MetaApi Cloud.");
      return;
   }

   if(status == 401)
   {
      string tokPreview = (StringLen(g_bridgeToken) >= 12) ? StringSubstr(g_bridgeToken, 0, 12) + "..." : "(corto)";
      Print("[APM Bridge] Token Bridge rifiutato (HTTP 401) su ", op,
            " | URL=", g_serverUrl,
            " | TokenLen=", StringLen(g_bridgeToken),
            " | Prefix=", tokPreview,
            " | Resp=", bodySnippet,
            ". Controlla InpBridgeToken o clicca Rigenera Token nel Pannello Owner.");
      return;
   }

   Print("[APM Bridge] ", op, " HTTP ", status, " -> ", bodySnippet);
}

void ExportBrokerSymbols();

int OnInit()
{
   g_serverUrl = CleanServerUrl(InpServerUrl);
   g_bridgeToken = CleanBridgeToken(InpBridgeToken);

   if(StringLen(g_serverUrl) < 10 || StringFind(g_serverUrl, "http") != 0)
   {
      Print("[APM Bridge] InpServerUrl non valido: ", g_serverUrl);
      return(INIT_PARAMETERS_INCORRECT);
   }
   if(StringLen(g_bridgeToken) < 8)
   {
      Print("[APM Bridge] Inserisci InpBridgeToken nei parametri di input dell'Expert Advisor.");
      return(INIT_PARAMETERS_INCORRECT);
   }
   if(StringFind(g_serverUrl, "ais-dev-") >= 0)
   {
      Print("[APM Bridge] ATTENZIONE: l'URL ais-dev richiede cookie Google. Se MT5 riceve HTTP 302 usa l'URL pubblico pubblicato o MetaApi Cloud.");
   }
   if(!(bool)TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !(bool)AccountInfoInteger(ACCOUNT_TRADE_ALLOWED))
   {
      Print("[APM Bridge] ATTENZIONE: attiva il pulsante 'Algo Trading' in alto su MetaTrader 5 per aprire ordini.");
   }

   m_trade.SetDeviationInPoints(InpDeviationPoints);
   EventSetTimer(MathMax(1, InpPollIntervalSec));
   Print("[APM Bridge] Avviato v1.21 Market Watch Sync. Server: ", g_serverUrl, " | Broker: ", AccountInfoString(ACCOUNT_COMPANY));
   ExportBrokerSymbols();
   SendHeartbeat();
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   ExportBrokerSymbols();
   SendHeartbeat();
   PollAndExecuteCommands();
}

string JsonEscape(const string src)
{
   string out = src;
   StringReplace(out, "\\\\", "\\\\\\\\");
   StringReplace(out, "\\"", "\\\\\\"");
   StringReplace(out, "\\n", " ");
   StringReplace(out, "\\r", " ");
   return out;
}

void ConfigureFillingForSymbol(const string sym)
{
   long filling = SymbolInfoInteger(sym, SYMBOL_FILLING_MODE);
   if((filling & SYMBOL_FILLING_IOC) != 0)
      m_trade.SetTypeFilling(ORDER_FILLING_IOC);
   else if((filling & SYMBOL_FILLING_FOK) != 0)
      m_trade.SetTypeFilling(ORDER_FILLING_FOK);
   else
      m_trade.SetTypeFilling(ORDER_FILLING_RETURN);
}

string ResolveBrokerSymbol(const string requested)
{
   if(SymbolSelect(requested, true)) return requested;

   string candidates[12];
   int candCount = 0;
   candidates[candCount++] = requested;

   if(requested == "USTEC" || requested == "NASDAQ" || requested == "NAS100" || requested == "US100")
   {
      candidates[candCount++] = "NAS100";
      candidates[candCount++] = "US100";
      candidates[candCount++] = "USTEC";
      candidates[candCount++] = "NAS100.pro";
      candidates[candCount++] = "USTEC.pro";
   }
   else if(requested == "XTIUSD" || requested == "USOIL" || requested == "WTI" || requested == "USOUSD")
   {
      candidates[candCount++] = "WTI";
      candidates[candCount++] = "XTIUSD";
      candidates[candCount++] = "USOUSD";
      candidates[candCount++] = "USOIL";
      candidates[candCount++] = "WTI.pro";
   }
   else if(requested == "XBRUSD" || requested == "UKOIL" || requested == "BRENT" || requested == "UKOUSD")
   {
      candidates[candCount++] = "BRENT";
      candidates[candCount++] = "XBRUSD";
      candidates[candCount++] = "UKOUSD";
      candidates[candCount++] = "UKOIL";
      candidates[candCount++] = "BRENT.pro";
   }
   else if(requested == "GER40" || requested == "DAX40" || requested == "DE40")
   {
      candidates[candCount++] = "GER40";
      candidates[candCount++] = "DAX40";
      candidates[candCount++] = "DE40";
      candidates[candCount++] = "GER40.pro";
   }
   else if(requested == "SP500" || requested == "US500" || requested == "SPX500")
   {
      candidates[candCount++] = "US500";
      candidates[candCount++] = "SP500";
      candidates[candCount++] = "SPX500";
      candidates[candCount++] = "US500.pro";
   }
   else if(requested == "GOLD" || requested == "XAUUSD")
   {
      candidates[candCount++] = "XAUUSD";
      candidates[candCount++] = "GOLD";
      candidates[candCount++] = "XAUUSD.pro";
      candidates[candCount++] = "GOLD.pro";
      candidates[candCount++] = "XAUUSD.m";
   }
   else if(requested == "SILVER" || requested == "XAGUSD")
   {
      candidates[candCount++] = "XAGUSD";
      candidates[candCount++] = "SILVER";
      candidates[candCount++] = "XAGUSD.pro";
   }

   for(int c = 0; c < candCount; c++)
   {
      if(SymbolSelect(candidates[c], true)) return candidates[c];
   }

   int total = SymbolsTotal(false);
   for(int c = 0; c < candCount; c++)
   {
      string base = candidates[c];
      for(int s = 0; s < total; s++)
      {
         string name = SymbolName(s, false);
         if(StringFind(name, base) == 0 && SymbolSelect(name, true))
         {
            return name;
         }
      }
   }

   return "";
}

void ExportBrokerSymbols()
{
   int quotesInterval = MathMax(2, InpQuotesIntervalSec);
   if(TimeCurrent() - g_lastSymbolsExportAt < quotesInterval && g_lastSymbolsExportAt != 0) return;
   g_lastSymbolsExportAt = TimeCurrent();

   // Select core PU Prime & multi-broker symbols in Market Watch
   string coreStems[] = {
      "XAUUSD", "XAUAUD", "XAUEUR", "XAUGBP", "GOLD", "XAGUSD", "SILVER", "XPTUSD",
      "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "USDCAD", "AUDUSD", "NZDUSD", "USDHKD",
      "EURGBP", "EURJPY", "GBPJPY", "EURCHF", "AUDJPY", "EURAUD", "EURCAD", "EURNZD",
      "GBPAUD", "GBPCAD", "GBPCHF", "GBPNZD", "AUDCAD", "AUDCHF", "AUDNZD", "CADCHF",
      "CADJPY", "CHFJPY", "NZDCAD", "NZDCHF", "NZDJPY", "USDSGD", "USDCNH", "USDMXN",
      "USDNOK", "USDSEK", "USDZAR", "USDTRY", "USDPLN", "EURNOK", "EURSEK", "EURPLN",
      "SGDJPY", "ZARJPY",
      "USOUSD", "UKOUSD", "USOIL", "UKOIL", "WTI", "BRENT", "NATGAS", "COPPER", "SOYBEAN", "COFFEE", "COCOA",
      "NAS100", "US100", "USTEC", "SP500", "US500", "SPX500", "DJ30", "US30", "GER40", "DAX40",
      "WTI.fs", "BRENT.fs", "NATGAS.fs", "COPPER.fs", "SOYBEAN.fs",
      "COFFEE.fs", "COCOA.fs", "NAS100.fs", "S&P.fs", "DAX40.fs", "DJ30.fs", "FT100.fs",
      "VIX.fs", "CAC40.fs", "CHINA50.fs", "EUSTX50.fs", "HSI.fs", "NK225.fs", "SPI200.fs",
      "USDINDEX.fs", "BTCUSD", "ETHUSD", "SOL-USD", "BNB-USD", "DOGUSD", "LNKUSD",
      "AVAX-USD", "UNI-USD", "XRPUSD", "ADAUSD", "DOTUSD", "LTCUSD", "BCHUSD", "AAVE-USD",
      "BAT-USD", "COMP-USD", "CRV-USD", "KSM-USD", "LRC-USD", "MANA-USD", "MKR-USD",
      "SAND-USD", "SUSHI-USD", "XLMUSD", "XTZ-USD", "BTC-JPY", "ETH-JPY", "XRP-JPY",
      "BCH-JPY", "LTC-JPY"
   };
   int coreCount = ArraySize(coreStems);
   for(int c = 0; c < coreCount; c++)
   {
      SymbolSelect(coreStems[c], true);
      if(StringLen(InpSymbolSuffix) > 0)
         SymbolSelect(coreStems[c] + InpSymbolSuffix, true);
      SymbolSelect(coreStems[c] + ".p", true);
      SymbolSelect(coreStems[c] + ".pro", true);
      SymbolSelect(coreStems[c] + ".m", true);
      SymbolSelect(coreStems[c] + ".std", true);
   }

   int totalSelected = SymbolsTotal(true);
   if(totalSelected <= 0) return;

   int exportLimit = MathMin(totalSelected, 250);
   string symbolsJson = "[";
   bool firstSym = true;

   for(int s = 0; s < exportLimit; s++)
   {
      string symName = SymbolName(s, true);
      if(StringLen(symName) == 0) continue;

      MqlTick tick;
      bool hasTick = SymbolInfoTick(symName, tick);
      double bid = hasTick ? tick.bid : SymbolInfoDouble(symName, SYMBOL_BID);
      double ask = hasTick ? tick.ask : SymbolInfoDouble(symName, SYMBOL_ASK);
      long tradeModeVal = SymbolInfoInteger(symName, SYMBOL_TRADE_MODE);
      string modeStr = "FULL";
      if(tradeModeVal == SYMBOL_TRADE_MODE_DISABLED) modeStr = "DISABLED";
      else if(tradeModeVal == SYMBOL_TRADE_MODE_LONGONLY) modeStr = "LONGONLY";
      else if(tradeModeVal == SYMBOL_TRADE_MODE_SHORTONLY) modeStr = "SHORTONLY";
      else if(tradeModeVal == SYMBOL_TRADE_MODE_CLOSEONLY) modeStr = "CLOSEONLY";

      bool marketOpen = (bid > 0.0 && ask > 0.0 && tradeModeVal != SYMBOL_TRADE_MODE_DISABLED);
      int digits = (int)SymbolInfoInteger(symName, SYMBOL_DIGITS);
      double point = SymbolInfoDouble(symName, SYMBOL_POINT);
      double tickSize = SymbolInfoDouble(symName, SYMBOL_TRADE_TICK_SIZE);
      double tickValue = SymbolInfoDouble(symName, SYMBOL_TRADE_TICK_VALUE);
      double contractSize = SymbolInfoDouble(symName, SYMBOL_TRADE_CONTRACT_SIZE);
      double volMin = SymbolInfoDouble(symName, SYMBOL_VOLUME_MIN);
      double volMax = SymbolInfoDouble(symName, SYMBOL_VOLUME_MAX);
      double volStep = SymbolInfoDouble(symName, SYMBOL_VOLUME_STEP);
      double marginInit = SymbolInfoDouble(symName, SYMBOL_MARGIN_INITIAL);
      double swapLong = SymbolInfoDouble(symName, SYMBOL_SWAP_LONG);
      double swapShort = SymbolInfoDouble(symName, SYMBOL_SWAP_SHORT);
      long spread = SymbolInfoInteger(symName, SYMBOL_SPREAD);
      long stopsLevel = SymbolInfoInteger(symName, SYMBOL_TRADE_STOPS_LEVEL);
      string desc = SymbolInfoString(symName, SYMBOL_DESCRIPTION);
      string currBase = SymbolInfoString(symName, SYMBOL_CURRENCY_BASE);
      string currProfit = SymbolInfoString(symName, SYMBOL_CURRENCY_PROFIT);
      datetime tickTime = hasTick && tick.time > 0 ? tick.time : TimeGMT();
      MqlDateTime dt;
      TimeToStruct(tickTime, dt);
      string tickIso = StringFormat("%04d-%02d-%02dT%02d:%02d:%02dZ", dt.year, dt.mon, dt.day, dt.hour, dt.min, dt.sec);

      if(!firstSym) symbolsJson += ",";
      firstSym = false;

      symbolsJson += StringFormat(
         "{\\"name\\":\\"%s\\",\\"description\\":\\"%s\\",\\"selected\\":true,\\"tradeMode\\":\\"%s\\",\\"digits\\":%d,\\"point\\":%.6f,\\"tickSize\\":%.6f,\\"tickValue\\":%.5f,\\"contractSize\\":%.2f,\\"volumeMin\\":%.4f,\\"volumeMax\\":%.2f,\\"volumeStep\\":%.4f,\\"marginInitial\\":%.4f,\\"swapLong\\":%.4f,\\"swapShort\\":%.4f,\\"currencyBase\\":\\"%s\\",\\"currencyProfit\\":\\"%s\\",\\"spread\\":%I64d,\\"bid\\":%.6f,\\"ask\\":%.6f,\\"stopsLevel\\":%I64d,\\"marketOpen\\":%s,\\"lastTickIso\\":\\"%s\\"}",
         JsonEscape(symName),
         JsonEscape(desc),
         modeStr,
         digits,
         point,
         tickSize,
         tickValue,
         contractSize,
         volMin,
         volMax,
         volStep,
         marginInit,
         swapLong,
         swapShort,
         JsonEscape(currBase),
         JsonEscape(currProfit),
         spread,
         bid,
         ask,
         stopsLevel,
         marketOpen ? "true" : "false",
         tickIso
      );
   }
   symbolsJson += "]";

   string body = StringFormat(
      "{\\"server\\":\\"%s\\",\\"login\\":\\"%I64d\\",\\"symbols\\":%s}",
      JsonEscape(AccountInfoString(ACCOUNT_SERVER)),
      AccountInfoInteger(ACCOUNT_LOGIN),
      symbolsJson
   );

   char postData[];
   char resultData[];
   string resultHeaders;
   StringToCharArray(body, postData, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(postData, ArraySize(postData) - 1);

   string headers = "Content-Type: application/json\\r\\nX-MT5-Bridge-Token: " + g_bridgeToken + "\\r\\n";
   int status = WebRequest("POST", g_serverUrl + "/api/mt5/symbols", headers, 4000, postData, resultData, resultHeaders);
   if(status != 200)
   {
      LogHttpDiagnostic("symbols_export", status, resultHeaders, resultData);
   }
}

void SendHeartbeat()
{
   bool isDemo = (AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_DEMO);
   bool tradeAllowed = (bool)TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) && (bool)AccountInfoInteger(ACCOUNT_TRADE_ALLOWED);

   string positionsJson = "[";
   int totalPos = PositionsTotal();
   bool firstPos = true;
   for(int i = 0; i < totalPos; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0 || !PositionSelectByTicket(ticket)) continue;
      if(!firstPos) positionsJson += ",";
      firstPos = false;

      ENUM_POSITION_TYPE ptype = (ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE);
      string dir = (ptype == POSITION_TYPE_SELL) ? "SELL" : "BUY";
      string sym = PositionGetString(POSITION_SYMBOL);
      double vol = PositionGetDouble(POSITION_VOLUME);
      double openP = PositionGetDouble(POSITION_PRICE_OPEN);
      double curP = PositionGetDouble(POSITION_PRICE_CURRENT);
      double sl = PositionGetDouble(POSITION_SL);
      double tp = PositionGetDouble(POSITION_TP);
      double prof = PositionGetDouble(POSITION_PROFIT);
      string cmt = PositionGetString(POSITION_COMMENT);

      positionsJson += StringFormat(
         "{\\"ticket\\":\\"%I64u\\",\\"symbol\\":\\"%s\\",\\"direction\\":\\"%s\\",\\"volume\\":%.4f,\\"openPrice\\":%.6f,\\"currentPrice\\":%.6f,\\"sl\\":%.6f,\\"tp\\":%.6f,\\"profit\\":%.2f,\\"comment\\":\\"%s\\"}",
         ticket, JsonEscape(sym), dir, vol, openP, curP, sl, tp, prof, JsonEscape(cmt)
      );
   }
   positionsJson += "]";

   string body = StringFormat(
      "{\\"login\\":\\"%I64d\\",\\"server\\":\\"%s\\",\\"company\\":\\"%s\\",\\"currency\\":\\"%s\\",\\"balance\\":%.2f,\\"equity\\":%.2f,\\"margin\\":%.2f,\\"freeMargin\\":%.2f,\\"leverage\\":%I64d,\\"profit\\":%.2f,\\"tradeAllowed\\":%s,\\"isDemoAccount\\":%s,\\"openPositions\\":%s}",
      AccountInfoInteger(ACCOUNT_LOGIN),
      JsonEscape(AccountInfoString(ACCOUNT_SERVER)),
      JsonEscape(AccountInfoString(ACCOUNT_COMPANY)),
      JsonEscape(AccountInfoString(ACCOUNT_CURRENCY)),
      AccountInfoDouble(ACCOUNT_BALANCE),
      AccountInfoDouble(ACCOUNT_EQUITY),
      AccountInfoDouble(ACCOUNT_MARGIN),
      AccountInfoDouble(ACCOUNT_MARGIN_FREE),
      AccountInfoInteger(ACCOUNT_LEVERAGE),
      AccountInfoDouble(ACCOUNT_PROFIT),
      tradeAllowed ? "true" : "false",
      isDemo ? "true" : "false",
      positionsJson
   );

   char postData[];
   char resultData[];
   string resultHeaders;
   StringToCharArray(body, postData, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(postData, ArraySize(postData) - 1);

   string headers = "Content-Type: application/json\\r\\nX-MT5-Bridge-Token: " + g_bridgeToken + "\\r\\n";
   int status = WebRequest("POST", g_serverUrl + "/api/mt5/heartbeat", headers, 4000, postData, resultData, resultHeaders);
   if(status != 200)
   {
      LogHttpDiagnostic("heartbeat", status, resultHeaders, resultData);
   }
}

void SendAck(const string cmdId, const bool success, const string ticket, const double price, const string errMsg)
{
   string body = StringFormat(
      "{\\"id\\":\\"%s\\",\\"success\\":%s,\\"ticket\\":\\"%s\\",\\"price\\":%.6f,\\"error\\":\\"%s\\"}",
      JsonEscape(cmdId),
      success ? "true" : "false",
      JsonEscape(ticket),
      price,
      JsonEscape(errMsg)
   );
   char postData[];
   char resultData[];
   string resultHeaders;
   StringToCharArray(body, postData, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(postData, ArraySize(postData) - 1);

   string headers = "Content-Type: application/json\\r\\nX-MT5-Bridge-Token: " + g_bridgeToken + "\\r\\n";
   int status = WebRequest("POST", g_serverUrl + "/api/mt5/ack", headers, 4000, postData, resultData, resultHeaders);
   if(status != 200)
   {
      LogHttpDiagnostic("ack", status, resultHeaders, resultData);
   }
}

double NormalizeLots(const string symbol, const double lots)
{
   double minLot = SymbolInfoDouble(symbol, SYMBOL_VOLUME_MIN);
   double maxLot = SymbolInfoDouble(symbol, SYMBOL_VOLUME_MAX);
   double step   = SymbolInfoDouble(symbol, SYMBOL_VOLUME_STEP);
   if(step <= 0.0) step = 0.01;
   double clamped = MathMax(minLot, MathMin(maxLot, lots));
   return NormalizeDouble(MathRound(clamped / step) * step, 3);
}

ulong FindPositionByCommentTag(const string tag)
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0 || !PositionSelectByTicket(ticket)) continue;
      if(PositionGetString(POSITION_COMMENT) == tag)
      {
         return ticket;
      }
   }
   return 0;
}

void PollAndExecuteCommands()
{
   char emptyBody[];
   char resultData[];
   string resultHeaders;
   string headers = "X-MT5-Bridge-Token: " + g_bridgeToken + "\\r\\n";
   int status = WebRequest("GET", g_serverUrl + "/api/mt5/commands?format=lines", headers, 4000, emptyBody, resultData, resultHeaders);
   if(status != 200)
   {
      LogHttpDiagnostic("commands", status, resultHeaders, resultData);
      return;
   }

   string payload = CharArrayToString(resultData, 0, WHOLE_ARRAY, CP_UTF8);
   StringTrimRight(payload);
   if(StringLen(payload) == 0) return;

   string lines[];
   int count = StringSplit(payload, '\\n', lines);
   for(int i = 0; i < count; i++)
   {
      string line = lines[i];
      StringTrimRight(line);
      StringTrimLeft(line);
      if(StringLen(line) == 0) continue;

      string parts[];
      if(StringSplit(line, '|', parts) < 8) continue;

      string cmdId  = parts[0];
      string action = parts[1];
      string tag    = parts[2];
      string reqSym = parts[3];
      string dir    = parts[4];
      double lots   = StringToDouble(parts[5]);
      double slRaw  = StringToDouble(parts[6]);
      double tpRaw  = StringToDouble(parts[7]);
      double refEntry = (ArraySize(parts) >= 9) ? StringToDouble(parts[8]) : 0.0;

      if(InpDemoOnlyGuard && AccountInfoInteger(ACCOUNT_TRADE_MODE) != ACCOUNT_TRADE_MODE_DEMO)
      {
         SendAck(cmdId, false, "", 0.0, "MT5 Error 10032: Conto LIVE rilevato. Disattiva InpDemoOnlyGuard solo dopo conferma nel Pannello Owner.");
         continue;
      }

      if(action == "CLOSE_ALL")
      {
         int closedCount = 0;
         for(int p = PositionsTotal() - 1; p >= 0; p--)
         {
            ulong tk = PositionGetTicket(p);
            if(tk == 0 || !PositionSelectByTicket(tk)) continue;
            if(StringFind(PositionGetString(POSITION_COMMENT), "APM_") == 0)
            {
               if(m_trade.PositionClose(tk, InpDeviationPoints)) closedCount++;
            }
         }
         SendAck(cmdId, true, IntegerToString(closedCount), 0.0, "");
         continue;
      }

      if(action == "CLOSE")
      {
         ulong tk = FindPositionByCommentTag(tag);
         if(tk == 0)
         {
            SendAck(cmdId, true, "", 0.0, "Posizione gia chiusa su MT5");
            continue;
         }
         bool ok = m_trade.PositionClose(tk, InpDeviationPoints);
         uint retcode = m_trade.ResultRetcode();
         string retDesc = m_trade.ResultRetcodeDescription();
         string errDetail = ok ? "" : StringFormat("MT5 Error %d: %s", retcode, retDesc);
         SendAck(cmdId, ok, StringFormat("%I64u", tk), m_trade.ResultPrice(), errDetail);
         continue;
      }

      string sym = ResolveBrokerSymbol(reqSym);
      if(StringLen(sym) == 0)
      {
         SendAck(cmdId, false, "", 0.0, "MT5 Error 10013: Simbolo non trovato su broker MT5: " + reqSym);
         continue;
      }

      if(!SymbolSelect(sym, true))
      {
         SendAck(cmdId, false, "", 0.0, "MT5 Error 10013: Impossibile aggiungere " + sym + " a Market Watch");
         continue;
      }

      long symTradeMode = SymbolInfoInteger(sym, SYMBOL_TRADE_MODE);
      if(symTradeMode == SYMBOL_TRADE_MODE_DISABLED)
      {
         SendAck(cmdId, false, "", 0.0, "MT5 Error 10017: Trading disabilitato su " + sym);
         continue;
      }
      if(action == "OPEN" && symTradeMode == SYMBOL_TRADE_MODE_CLOSEONLY)
      {
         SendAck(cmdId, false, "", 0.0, "MT5 Error 10044: Solo chiusura permessa su " + sym);
         continue;
      }

      MqlTick curTick;
      if(!SymbolInfoTick(sym, curTick) || curTick.bid <= 0.0 || curTick.ask <= 0.0)
      {
         SendAck(cmdId, false, "", 0.0, "MT5 Error 10021: Nessuna quotazione disponibile / mercato chiuso su " + sym);
         continue;
      }

      int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
      double sl = (slRaw > 0.0) ? NormalizeDouble(slRaw, digits) : 0.0;
      double tp = (tpRaw > 0.0) ? NormalizeDouble(tpRaw, digits) : 0.0;

      if(action == "MODIFY")
      {
         ulong tk = FindPositionByCommentTag(tag);
         if(tk == 0)
         {
            SendAck(cmdId, false, "", 0.0, "MT5 Error 10036: Posizione non trovata per trailing SL/TP");
            continue;
         }
         bool ok = m_trade.PositionModify(tk, sl, tp);
         uint retcode = m_trade.ResultRetcode();
         string retDesc = m_trade.ResultRetcodeDescription();
         string errDetail = ok ? "" : StringFormat("MT5 Error %d: %s", retcode, retDesc);
         SendAck(cmdId, ok, StringFormat("%I64u", tk), 0.0, errDetail);
         continue;
      }

      if(action == "OPEN")
      {
         ulong existingTk = FindPositionByCommentTag(tag);
         if(existingTk != 0)
         {
            SendAck(cmdId, true, StringFormat("%I64u", existingTk), 0.0, "");
            continue;
         }

         ConfigureFillingForSymbol(sym);
         double execLots = NormalizeLots(sym, lots);

         // Re-anchor SL/TP to exact live MT5 Ask/Bid right at execution tick so broker basis/slippage never distorts R:R
         double liveExecPrice = (dir == "BUY") ? curTick.ask : curTick.bid;
         double symPoint = SymbolInfoDouble(sym, SYMBOL_POINT);
         if(symPoint <= 0.0) symPoint = MathPow(10.0, -digits);
         long stopsLvl = SymbolInfoInteger(sym, SYMBOL_TRADE_STOPS_LEVEL);
         double minStopDist = (stopsLvl > 0) ? (stopsLvl * symPoint * 1.15) : (symPoint * 2.0);
         if(refEntry > 0.0 && liveExecPrice > 0.0 && (sl > 0.0 || tp > 0.0))
         {
            double drift = liveExecPrice - refEntry;
            double driftPct = MathAbs(drift) / refEntry;
            if(driftPct > 0.035)
            {
               SendAck(cmdId, false, "", 0.0, StringFormat("MT5 Error 10015: Scostamento prezzo eccessivo tra segnale (%.5f) e MT5 (%.5f)", refEntry, liveExecPrice));
               continue;
            }
            if(MathAbs(drift) >= symPoint * 2.0 || (dir == "BUY" && ((sl > 0.0 && sl >= liveExecPrice) || (tp > 0.0 && tp <= liveExecPrice))) || (dir == "SELL" && ((sl > 0.0 && sl <= liveExecPrice) || (tp > 0.0 && tp >= liveExecPrice))))
            {
               double slDist = (sl > 0.0) ? MathMax(MathAbs(refEntry - sl), minStopDist) : 0.0;
               double tpDist = (tp > 0.0) ? MathMax(MathAbs(tp - refEntry), minStopDist) : 0.0;
               if(slDist > 0.0)
                  sl = NormalizeDouble((dir == "BUY") ? (liveExecPrice - slDist) : (liveExecPrice + slDist), digits);
               if(tpDist > 0.0)
                  tp = NormalizeDouble((dir == "BUY") ? (liveExecPrice + tpDist) : (liveExecPrice - tpDist), digits);
            }
         }

         bool ok = false;
         if(dir == "BUY")
         {
            ok = m_trade.Buy(execLots, sym, 0.0, sl, tp, tag);
         }
         else
         {
            ok = m_trade.Sell(execLots, sym, 0.0, sl, tp, tag);
         }
         ulong orderId = m_trade.ResultOrder();
         uint retcode = m_trade.ResultRetcode();
         string retDesc = m_trade.ResultRetcodeDescription();
         string errDetail = ok ? "" : StringFormat("MT5 Error %d: %s", retcode, retDesc);
         SendAck(cmdId, ok, StringFormat("%I64u", orderId), m_trade.ResultPrice(), errDetail);
      }
   }
}
`;
}

export interface Mt5LiveSymbolQuote {
  symbol: string;
  brokerSymbol: string;
  bid: number;
  ask: number;
  mid: number;
  digits: number;
  company: string;
  server: string;
}

let activeMt5BridgeInstance: Mt5BridgeManager | null = null;

export function getMt5LiveSymbolQuote(symbol: string): Mt5LiveSymbolQuote | null {
  if (!activeMt5BridgeInstance) return null;
  const upper = symbol.trim().toUpperCase();
  if (!upper) return null;
  const status = activeMt5BridgeInstance.getStatus();
  if (!status.connected) return null;
  const mapping = status.siteSymbolMappings?.find(
    (m) => m.appSymbol.toUpperCase() === upper && m.bid > 0 && m.ask > 0
  );
  if (!mapping) return null;
  const mid = Number(((mapping.bid + mapping.ask) / 2).toFixed(mapping.digits || 5));
  return {
    symbol: upper,
    brokerSymbol: mapping.brokerSymbol || upper,
    bid: mapping.bid,
    ask: mapping.ask,
    mid,
    digits: mapping.digits,
    company: status.account?.company || 'Axi MT5',
    server: status.account?.server || '',
  };
}

export function getAllMt5LiveSymbolQuotes(): Record<string, Mt5LiveSymbolQuote> {
  if (!activeMt5BridgeInstance) return {};
  const status = activeMt5BridgeInstance.getStatus();
  if (!status.connected || !status.siteSymbolMappings?.length) return {};
  const company = status.account?.company || 'Axi MT5';
  const server = status.account?.server || '';
  const out: Record<string, Mt5LiveSymbolQuote> = {};
  for (const mapping of status.siteSymbolMappings) {
    if (mapping.bid > 0 && mapping.ask > 0) {
      const upper = mapping.appSymbol.toUpperCase();
      const digits = mapping.digits || 5;
      const mid = Number(((mapping.bid + mapping.ask) / 2).toFixed(digits));
      out[upper] = {
        symbol: upper,
        brokerSymbol: mapping.brokerSymbol || upper,
        bid: mapping.bid,
        ask: mapping.ask,
        mid,
        digits,
        company,
        server,
      };
    }
  }
  return out;
}

export function registerMt5Routes(
  app: Express,
  bridge = new Mt5BridgeManager(
    process.cwd(),
    path.join(os.tmpdir(), 'apm_mt5_bridge_state.json'),
    true
  )
): Mt5BridgeManager {
  activeMt5BridgeInstance = bridge;
  const jsonParser = express.json({ limit: '128kb' });

  const requireOwnerAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const owner = await bridge.verifyOwnerFirebaseToken(req.headers.authorization);
      res.locals.ownerAuth = {
        ...owner,
        idToken: extractBearerToken(req.headers.authorization),
      };
      next();
    } catch (err) {
      if (err instanceof AuthHttpError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(401).json({ error: 'Unauthorized' });
    }
  };

  const requireBridgeToken = async (req: Request, res: Response, next: NextFunction) => {
    const token = extractBridgeTokenFromRequest(req.headers);
    const ok = await bridge.verifyBridgeTokenWithCloudFallback(token);
    if (!ok) {
      bridge.noteRejectedBridgeToken(token);
      res.status(401).json({
        error: bridge.isTokenConfigured()
          ? 'Invalid MT5 bridge token'
          : 'MT5 bridge token not configured on server',
      });
      return;
    }
    next();
  };

  app.use('/api/mt5', jsonParser);

  // Authenticated Owner endpoints
  app.get('/api/mt5/status', requireOwnerAuth, async (_req, res) => {
    const ownerAuth = res.locals.ownerAuth as { idToken?: string } | undefined;
    await bridge.ensureCloudStateLoaded(ownerAuth?.idToken);
    await bridge.refreshMetaApiIfNeeded(false);
    res.setHeader('Cache-Control', 'no-store');
    res.json(bridge.getStatus());
  });

  app.post('/api/mt5/config', requireOwnerAuth, async (req, res) => {
    const ownerAuth = res.locals.ownerAuth as { email?: string; idToken?: string } | undefined;
    await bridge.ensureCloudStateLoaded(ownerAuth?.idToken, true, true);
    const body = (req.body ?? {}) as Partial<Mt5BridgeConfig>;
    try {
      bridge.updateConfig(body);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Configurazione MT5 non valida.' });
      return;
    }
    if (bridge.isCloudPersistenceEnabled() && ownerAuth?.idToken) {
      const cloudRes = await bridge.saveCloudBridgeState(ownerAuth.idToken, ownerAuth.email ?? OWNER_ADMIN_EMAIL);
      if (!cloudRes.saved) {
        res.status(502).json({
          error: cloudRes.error || 'Salvataggio configurazione su Firestore fallito.',
          status: bridge.getStatus(),
        });
        return;
      }
    }
    if (body.mode === 'metaapi' || body.mode === 'capital_demo') {
      await bridge.refreshMetaApiIfNeeded(true);
    }
    res.json(bridge.getStatus());
  });

  app.post('/api/mt5/token', requireOwnerAuth, async (_req, res) => {
    const ownerAuth = res.locals.ownerAuth as { email?: string; idToken?: string } | undefined;
    await bridge.ensureCloudStateLoaded(ownerAuth?.idToken, true, true);
    const generated = bridge.generateBridgeToken();
    if (bridge.isCloudPersistenceEnabled() && ownerAuth?.idToken) {
      const cloudRes = await bridge.saveCloudBridgeState(ownerAuth.idToken, ownerAuth.email ?? OWNER_ADMIN_EMAIL);
      if (!cloudRes.saved) {
        res.status(502).json({
          error: cloudRes.error || 'Token generato in locale ma salvataggio Firestore fallito: altre istanze potrebbero rifiutarlo.',
          token: generated.token,
          cloudSaved: false,
          status: bridge.getStatus(),
        });
        return;
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      token: generated.token,
      cloudSaved: true,
      status: bridge.getStatus(),
    });
  });

  app.post('/api/mt5/token/revoke', requireOwnerAuth, async (_req, res) => {
    const ownerAuth = res.locals.ownerAuth as { email?: string; idToken?: string } | undefined;
    await bridge.ensureCloudStateLoaded(ownerAuth?.idToken, true, true);
    bridge.revokeBridgeToken();
    if (bridge.isCloudPersistenceEnabled() && ownerAuth?.idToken) {
      const cloudRes = await bridge.saveCloudBridgeState(ownerAuth.idToken, ownerAuth.email ?? OWNER_ADMIN_EMAIL);
      if (!cloudRes.saved) {
        res.status(502).json({
          error: cloudRes.error || 'Revoca locale eseguita ma salvataggio su Firestore fallito.',
          revoked: false,
          cloudSaved: false,
          status: bridge.getStatus(),
        });
        return;
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      revoked: true,
      cloudSaved: true,
      status: bridge.getStatus(),
    });
  });

  app.post('/api/mt5/token/adopt-incoming', requireOwnerAuth, async (_req, res) => {
    const ownerAuth = res.locals.ownerAuth as { email?: string; idToken?: string } | undefined;
    const adopted = bridge.adoptIncomingCandidateToken();
    if (!adopted) {
      res.status(400).json({
        error: 'Nessun token inviato di recente da MT5 da adottare.',
      });
      return;
    }
    if (bridge.isCloudPersistenceEnabled() && ownerAuth?.idToken) {
      const cloudRes = await bridge.saveCloudBridgeState(ownerAuth.idToken, ownerAuth.email ?? OWNER_ADMIN_EMAIL);
      if (!cloudRes.saved) {
        res.status(502).json({
          error: cloudRes.error || 'Salvataggio token adottato su Firestore fallito.',
          cloudSaved: false,
          status: bridge.getStatus(),
        });
        return;
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      token: adopted.token,
      cloudSaved: true,
      status: bridge.getStatus(),
    });
  });

  app.post('/api/mt5/token/set-manual', requireOwnerAuth, async (req, res) => {
    const ownerAuth = res.locals.ownerAuth as { email?: string; idToken?: string } | undefined;
    const body = (req.body ?? {}) as { token?: string };
    const raw = typeof body.token === 'string' ? body.token : '';
    const updated = bridge.setManualBridgeToken(raw);
    if (!updated) {
      res.status(400).json({
        error: 'Token non valido: inserisci un token di almeno 8 caratteri (es. apm_mt5_...).',
      });
      return;
    }
    if (bridge.isCloudPersistenceEnabled() && ownerAuth?.idToken) {
      const cloudRes = await bridge.saveCloudBridgeState(ownerAuth.idToken, ownerAuth.email ?? OWNER_ADMIN_EMAIL);
      if (!cloudRes.saved) {
        res.status(502).json({
          error: cloudRes.error || 'Salvataggio token su Firestore fallito.',
          cloudSaved: false,
          status: bridge.getStatus(),
        });
        return;
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      token: updated.token,
      cloudSaved: true,
      status: bridge.getStatus(),
    });
  });

  app.post('/api/mt5/verify-token', requireOwnerAuth, async (req, res) => {
    const body = (req.body ?? {}) as { token?: string };
    const candidate = typeof body.token === 'string' ? body.token : '';
    const valid = await bridge.verifyBridgeTokenWithCloudFallback(candidate);
    const st = bridge.getStatus();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      valid,
      tokenConfigured: bridge.isTokenConfigured(),
      tokenSource: bridge.getTokenSource(),
      activePreview: st.maskedTokenPreview,
      receivedPreview: candidate.trim() ? maskBridgeToken(cleanBridgeToken(candidate)) : '(vuoto)',
    });
  });

  app.post('/api/mt5/commands/enqueue', requireOwnerAuth, async (req, res) => {
    const ownerAuth = res.locals.ownerAuth as { idToken?: string } | undefined;
    await bridge.ensureCloudStateLoaded(ownerAuth?.idToken);
    const body = (req.body ?? {}) as { commands?: Mt5EnqueueInput[] };
    const list = Array.isArray(body.commands) ? body.commands.slice(0, 20) : [];
    const created = await bridge.enqueueCommands(list);
    res.json({
      queuedCount: created.length,
      status: bridge.getStatus(),
    });
  });

  app.post('/api/mt5/commands/clear', requireOwnerAuth, async (_req, res) => {
    const cleared = bridge.clearCommandQueue();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      clearedCount: cleared.clearedCount,
      status: bridge.getStatus(),
    });
  });

  app.post('/api/mt5/metaapi/sync', requireOwnerAuth, async (_req, res) => {
    const ownerAuth = res.locals.ownerAuth as { idToken?: string } | undefined;
    await bridge.ensureCloudStateLoaded(ownerAuth?.idToken);
    try {
      await bridge.syncActiveCloudAccount();
      res.json(bridge.getStatus());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Cloud broker sync failed',
      });
    }
  });

  app.get('/api/mt5/ea-download', requireOwnerAuth, (req, res) => {
    const configuredUrl = (process.env.APP_URL ?? '').trim();
    const proto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim() || 'https';
    const host = (req.get('x-forwarded-host') || req.get('host') || 'localhost:3000').split(',')[0].trim();
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    const hostOrigin = host && !isLocalHost ? `${proto}://${host}` : '';
    const envOrigin =
      configuredUrl && /^https?:\/\//i.test(configuredUrl) && configuredUrl !== 'MY_APP_URL'
        ? configuredUrl
        : '';
    const origin =
      hostOrigin && !hostOrigin.includes('ais-dev-')
        ? hostOrigin
        : envOrigin && !envOrigin.includes('ais-dev-')
          ? envOrigin
          : hostOrigin || envOrigin || `${proto}://${host}`;

    const source = generateMt5EaSource(origin);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="APMTradingLab_MT5_Bridge.mq5"');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(source);
  });

  // EA Terminal endpoints (Bearer bridge token auth)
  app.post('/api/mt5/heartbeat', requireBridgeToken, (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const telemetry = bridge.recordHeartbeat(body);
    if (Array.isArray(body.symbols) && body.symbols.length > 0) {
      bridge.recordSymbolsSnapshot(body);
    }
    res.json({ ok: true, serverTimeIso: telemetry.lastHeartbeatIso });
  });

  app.post('/api/mt5/symbols', requireBridgeToken, (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const snapshot = bridge.recordSymbolsSnapshot(body);
    res.json({
      ok: true,
      count: snapshot.symbolsCount,
      server: snapshot.server,
      timestampIso: snapshot.timestampIso,
    });
  });

  app.get('/api/mt5/symbols', requireOwnerAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      snapshot: bridge.getSymbolsSnapshot(),
      mappings: bridge.getSiteSymbolMappings(),
    });
  });

  app.get('/api/mt5/commands', requireBridgeToken, (req, res) => {
    const cmds = bridge.pullPendingCommandsForEa();
    res.setHeader('Cache-Control', 'no-store');
    if (req.query.format === 'lines') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.send(bridge.formatCommandsAsLines(cmds));
      return;
    }
    res.json({ commands: cmds });
  });

  app.post('/api/mt5/ack', requireBridgeToken, (req, res) => {
    const body = (req.body ?? {}) as {
      id?: string;
      success?: boolean;
      ticket?: string;
      price?: number;
      error?: string;
    };
    const updated = bridge.acknowledgeCommand(body);
    if (!updated) {
      res.status(404).json({ error: 'Command ID not found' });
      return;
    }
    res.json({ ok: true, command: updated });
  });

  return bridge;
}