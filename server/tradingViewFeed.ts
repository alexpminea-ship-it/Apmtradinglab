import type { CandleBar, Timeframe } from '../src/types/trading.ts';

export interface TradingViewScannerQuote {
  symbol: string;
  tvTicker: string;
  price: number;
  changePct24h: number;
  quoteCurrency?: string;
  ema20?: number;
  ema50?: number;
  rsi14?: number;
  source: 'tradingview';
  fetchedAtIso: string;
}

/**
 * Explicitly disabled symbols with no valid live spot feed in their declared quote currency.
 * Never map to a different token (e.g. MKR -> SKY 1:24,000) or stale/delisted contract.
 */
export const DISABLED_TRADINGVIEW_SYMBOLS: Record<string, string> = {
  MKRUSD:
    'MKRUSD disabilitato: Maker (MKR) delistato/migrato a SKY (1:24.000) — rimosso mapping errato COINBASE:SKYUSD.',
};

export interface TradingViewCandlesResult {
  symbol: string;
  tvTicker: string;
  timeframe: Timeframe;
  price: number;
  changePct24h: number;
  bars: CandleBar[];
  source: 'tradingview';
  fetchedAtIso: string;
}

export const TRADINGVIEW_SYMBOL_MAP: Record<string, string> = {
  // Metalli (6 Axi ROW_STANDARD_METALS)
  XAUUSD: 'OANDA:XAUUSD',
  XAUAUD: 'OANDA:XAUAUD',
  XAUEUR: 'OANDA:XAUEUR',
  XAUGBP: 'OANDA:XAUGBP',
  XAGUSD: 'OANDA:XAGUSD',
  XPTUSD: 'TVC:PLATINUM',
  // Forex (42 Majors, Minors & Crosses Axi ROW_STANDARD_FX)
  EURUSD: 'FX:EURUSD',
  GBPUSD: 'FX:GBPUSD',
  USDJPY: 'FX:USDJPY',
  USDCHF: 'FX:USDCHF',
  USDCAD: 'FX:USDCAD',
  AUDUSD: 'FX:AUDUSD',
  NZDUSD: 'FX:NZDUSD',
  USDHKD: 'FX:USDHKD',
  EURGBP: 'FX:EURGBP',
  EURJPY: 'FX:EURJPY',
  GBPJPY: 'FX:GBPJPY',
  EURCHF: 'FX:EURCHF',
  AUDJPY: 'FX:AUDJPY',
  EURAUD: 'FX:EURAUD',
  EURCAD: 'FX:EURCAD',
  EURNZD: 'FX:EURNZD',
  GBPAUD: 'FX:GBPAUD',
  GBPCAD: 'FX:GBPCAD',
  GBPCHF: 'FX:GBPCHF',
  GBPNZD: 'FX:GBPNZD',
  AUDCAD: 'FX:AUDCAD',
  AUDCHF: 'FX:AUDCHF',
  AUDNZD: 'FX:AUDNZD',
  CADCHF: 'FX:CADCHF',
  CADJPY: 'FX:CADJPY',
  CHFJPY: 'FX:CHFJPY',
  NZDCAD: 'FX:NZDCAD',
  NZDCHF: 'FX:NZDCHF',
  NZDJPY: 'FX:NZDJPY',
  USDSGD: 'OANDA:USDSGD',
  USDCNH: 'FX:USDCNH',
  USDMXN: 'FX:USDMXN',
  USDNOK: 'FX:USDNOK',
  USDSEK: 'FX:USDSEK',
  USDZAR: 'FX:USDZAR',
  USDTRY: 'FX:USDTRY',
  USDPLN: 'FX:USDPLN',
  EURNOK: 'FX:EURNOK',
  EURSEK: 'FX:EURSEK',
  EURPLN: 'OANDA:EURPLN',
  SGDJPY: 'OANDA:SGDJPY',
  ZARJPY: 'FX:ZARJPY',
  // Materie Prime (7 Axi FUT_COMMODITY)
  USOIL: 'TVC:USOIL',
  UKOIL: 'TVC:UKOIL',
  NATGAS: 'NYMEX:NG1!',
  COPPER: 'COMEX:HG1!',
  SOYBEAN: 'OANDA:SOYBNUSD',
  COFFEE: 'ICEUS:KC1!',
  COCOA: 'ICEUS:CC1!',
  // Crypto (30 Axi ROW_CRYPTO)
  BTCUSD: 'BITSTAMP:BTCUSD',
  ETHUSD: 'BITSTAMP:ETHUSD',
  SOLUSD: 'COINBASE:SOLUSD',
  XRPUSD: 'COINBASE:XRPUSD',
  BNBUSD: 'BINANCE:BNBUSDT',
  ADAUSD: 'COINBASE:ADAUSD',
  DOGEUSD: 'COINBASE:DOGEUSD',
  AVAXUSD: 'COINBASE:AVAXUSD',
  LINKUSD: 'COINBASE:LINKUSD',
  DOTUSD: 'COINBASE:DOTUSD',
  LTCUSD: 'COINBASE:LTCUSD',
  BCHUSD: 'COINBASE:BCHUSD',
  UNIUSD: 'COINBASE:UNIUSD',
  AAVEUSD: 'COINBASE:AAVEUSD',
  BATUSD: 'COINBASE:BATUSD',
  COMPUSD: 'COINBASE:COMPUSD',
  CRVUSD: 'COINBASE:CRVUSD',
  KSMUSD: 'COINBASE:KSMUSD',
  LRCUSD: 'KRAKEN:LRCUSD',
  MANAUSD: 'COINBASE:MANAUSD',
  SANDUSD: 'COINBASE:SANDUSD',
  SUSHIUSD: 'COINBASE:SUSHIUSD',
  XLMUSD: 'COINBASE:XLMUSD',
  XTZUSD: 'COINBASE:XTZUSD',
  BTCJPY: 'BITFLYER:BTCJPY',
  ETHJPY: 'BITFLYER:ETHJPY',
  XRPJPY: 'BINANCE:XRPJPY',
  BCHJPY: 'BINANCE:BCHJPY',
  LTCJPY: 'BINANCE:LTCJPY',
  // Indici & Macro Axi (13 FUT_INDICES — 24h CFD live streaming feeds where available)
  NASDAQ: 'PEPPERSTONE:NAS100',
  SP500: 'SP:SPX',
  DAX40: 'OANDA:DE30EUR',
  DJ30: 'OANDA:US30USD',
  FT100: 'TVC:UKX',
  VIX: 'TVC:VIX',
  CAC40: 'TVC:CAC40',
  CHINA50: 'FTSE:XIN9',
  EUSTX50: 'TVC:SX5E',
  HSI: 'OANDA:HK33HKD',
  NK225: 'TVC:NI225',
  SPI200: 'OANDA:AU200AUD',
  USDINDEX: 'TVC:DXY',
};

/**
 * 24-hour live CFD tickers on TradingView WebSocket for indices whose scanner ticker
 * only updates during local cash-exchange hours (prevents stale yesterday candles).
 */
export const TRADINGVIEW_LIVE_CFD_CHART_MAP: Record<string, string> = {
  DJ30: 'OANDA:US30USD',
  SP500: 'OANDA:SPX500USD',
  NASDAQ: 'PEPPERSTONE:NAS100',
  DAX40: 'OANDA:DE30EUR',
  FT100: 'OANDA:UK100GBP',
  CAC40: 'OANDA:FR40EUR',
  EUSTX50: 'OANDA:EU50EUR',
  NK225: 'OANDA:JP225YJPY',
  CHINA50: 'OANDA:CN50USD',
  HSI: 'OANDA:HK33HKD',
  SPI200: 'OANDA:AU200AUD',
};

export function resolveTradingViewChartTicker(symbol: string): string | undefined {
  const upper = symbol.trim().toUpperCase();
  if (DISABLED_TRADINGVIEW_SYMBOLS[upper]) return undefined;
  return TRADINGVIEW_LIVE_CFD_CHART_MAP[upper] ?? TRADINGVIEW_SYMBOL_MAP[upper];
}

const REVERSE_TV_SYMBOL_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(TRADINGVIEW_SYMBOL_MAP).map(([sym, tv]) => [tv, sym])
);

/**
 * Expected quote currency for each symbol to prevent reading a wrong-currency feed
 * (e.g. BTC-quoted crypto or USX cents instead of USD).
 */
export function getExpectedFeedQuoteCurrency(symbol: string): string {
  const upper = symbol.trim().toUpperCase();
  if (upper === 'COFFEE') return 'USX';
  if (upper === 'DAX40' || upper === 'CAC40' || upper === 'EUSTX50') return 'EUR';
  if (upper === 'FT100') return 'GBP';
  if (upper === 'HSI') return 'HKD';
  if (upper === 'NK225') return 'JPY';
  if (upper === 'SPI200') return 'AUD';
  if (upper === 'NASDAQ' || upper === 'SP500' || upper === 'DJ30' || upper === 'VIX' || upper === 'CHINA50' || upper === 'USDINDEX') {
    return 'USD';
  }
  if (upper === 'USOIL' || upper === 'UKOIL' || upper === 'NATGAS' || upper === 'COPPER' || upper === 'SOYBEAN' || upper === 'COCOA') {
    return 'USD';
  }
  if (upper.length === 6) {
    return upper.slice(3, 6);
  }
  if (upper.endsWith('USD')) return 'USD';
  if (upper.endsWith('JPY')) return 'JPY';
  if (upper.endsWith('EUR')) return 'EUR';
  if (upper.endsWith('GBP')) return 'GBP';
  if (upper.endsWith('AUD')) return 'AUD';
  return 'USD';
}

export function isCompatibleQuoteCurrency(expected: string, actualRaw: string | null | undefined): boolean {
  // Some indices on TradingView (SP:SPX, FTSE:XIN9) omit the currency metadata column (null/empty)
  if (!actualRaw || typeof actualRaw !== 'string' || !actualRaw.trim()) return true;
  const exp = expected.trim().toUpperCase();
  const act = actualRaw.trim().toUpperCase();
  if (exp === act) return true;
  // USD-quoted crypto spot/USDT pairs (e.g. BINANCE:BNBUSDT for BNBUSD)
  if (exp === 'USD' && (act === 'USDT' || act === 'USDC')) return true;
  return false;
}

export function toTradingViewResolution(timeframe: Timeframe): string {
  switch (timeframe) {
    case '5m':
      return '5';
    case '15m':
      return '15';
    case '30m':
      return '30';
    case '1H':
      return '60';
    case '4H':
      return '240';
    case 'Daily':
      return 'D';
    case '1W':
      return 'W';
    default:
      return '60';
  }
}

export function formatTradingViewBarLabel(tsSec: number, timeframe: Timeframe): string {
  const d = new Date(tsSec * 1000);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  if (timeframe === 'Daily' || timeframe === '1W') {
    return `${dd}/${mo}`;
  }
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mo} ${hh}:${mm}`;
}

export interface TvSocketPacket {
  heartbeats: string[];
  messages: Array<{ m?: string; p?: unknown[] }>;
}

export function parseTradingViewFrames(raw: string): TvSocketPacket {
  const heartbeats: string[] = [];
  const messages: Array<{ m?: string; p?: unknown[] }> = [];
  let i = 0;

  while (i < raw.length) {
    if (!raw.startsWith('~m~', i)) break;
    const lenEnd = raw.indexOf('~m~', i + 3);
    if (lenEnd === -1) break;
    const len = Number(raw.slice(i + 3, lenEnd));
    if (!Number.isFinite(len) || len <= 0) break;
    const start = lenEnd + 3;
    const body = raw.slice(start, start + len);
    i = start + len;

    if (body.startsWith('~h~')) {
      heartbeats.push(body);
      continue;
    }

    try {
      const parsed = JSON.parse(body) as { m?: string; p?: unknown[] };
      if (parsed && typeof parsed === 'object') {
        messages.push(parsed);
      }
    } catch {
      // Ignore partial or non-JSON control packets
    }
  }

  return { heartbeats, messages };
}

function encodeTvFrame(payload: unknown): string {
  const json = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return `~m~${json.length}~m~${json}`;
}

export async function fetchTradingViewQuotesSnapshot(): Promise<
  Record<string, TradingViewScannerQuote>
> {
  const tickers = Object.values(TRADINGVIEW_SYMBOL_MAP);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch('https://scanner.tradingview.com/global/scan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; APMTradingLab/1.0)',
        Origin: 'https://www.tradingview.com',
        Referer: 'https://www.tradingview.com/',
      },
      body: JSON.stringify({
        symbols: {
          tickers,
          query: { types: [] },
        },
        columns: ['name', 'close', 'change', 'EMA20', 'EMA50', 'RSI', 'currency'],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`TradingView scanner HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      data?: Array<{ s?: string; d?: Array<string | number | null> }>;
    };

    const fetchedAtIso = new Date().toISOString();
    const out: Record<string, TradingViewScannerQuote> = {};

    for (const row of json.data ?? []) {
      const tvTicker = row.s ?? '';
      const symbol = REVERSE_TV_SYMBOL_MAP[tvTicker];
      if (!symbol || !Array.isArray(row.d)) continue;
      if (DISABLED_TRADINGVIEW_SYMBOLS[symbol]) continue;

      const close = Number(row.d[1]);
      if (!Number.isFinite(close) || close <= 0) continue;

      const expectedCurrency = getExpectedFeedQuoteCurrency(symbol);
      const actualCurrency = typeof row.d[6] === 'string' ? row.d[6] : null;
      if (!isCompatibleQuoteCurrency(expectedCurrency, actualCurrency)) {
        // Explicit quote-currency mismatch guard (prevents BTC or wrong-unit quotes)
        continue;
      }

      const rawChg = Number(row.d[2]);
      const rawEma20 = Number(row.d[3]);
      const rawEma50 = Number(row.d[4]);
      const rawRsi = Number(row.d[5]);

      out[symbol] = {
        symbol,
        tvTicker,
        price: close,
        changePct24h: Number.isFinite(rawChg) ? rawChg : 0,
        quoteCurrency: actualCurrency?.toUpperCase() || expectedCurrency,
        ema20: Number.isFinite(rawEma20) && rawEma20 > 0 ? rawEma20 : undefined,
        ema50: Number.isFinite(rawEma50) && rawEma50 > 0 ? rawEma50 : undefined,
        rsi14: Number.isFinite(rawRsi) && rawRsi > 0 && rawRsi <= 100 ? rawRsi : undefined,
        source: 'tradingview',
        fetchedAtIso,
      };
    }

    // Derive live spot gold crosses (XAUEUR, XAUAUD, XAUGBP) ONLY when TradingView scanner omits
    // the direct OANDA cross row AND both underlying live legs (XAUUSD + FX pair) are fresh in this snapshot.
    const xauUsd = out.XAUUSD;
    if (xauUsd && xauUsd.price > 0) {
      const crossDefs: Array<{ sym: 'XAUEUR' | 'XAUAUD' | 'XAUGBP'; fx: 'EURUSD' | 'AUDUSD' | 'GBPUSD'; curr: string }> = [
        { sym: 'XAUEUR', fx: 'EURUSD', curr: 'EUR' },
        { sym: 'XAUAUD', fx: 'AUDUSD', curr: 'AUD' },
        { sym: 'XAUGBP', fx: 'GBPUSD', curr: 'GBP' },
      ];
      for (const def of crossDefs) {
        if (out[def.sym]) continue;
        const fxLeg = out[def.fx];
        if (!fxLeg || !Number.isFinite(fxLeg.price) || fxLeg.price <= 0) continue;
        const derivedPrice = Number((xauUsd.price / fxLeg.price).toFixed(2));
        if (!Number.isFinite(derivedPrice) || derivedPrice <= 0) continue;
        out[def.sym] = {
          symbol: def.sym,
          tvTicker: TRADINGVIEW_SYMBOL_MAP[def.sym],
          price: derivedPrice,
          changePct24h: Number((xauUsd.changePct24h - fxLeg.changePct24h).toFixed(2)),
          quoteCurrency: def.curr,
          ema20:
            xauUsd.ema20 && fxLeg.ema20 && fxLeg.ema20 > 0
              ? Number((xauUsd.ema20 / fxLeg.ema20).toFixed(2))
              : undefined,
          ema50:
            xauUsd.ema50 && fxLeg.ema50 && fxLeg.ema50 > 0
              ? Number((xauUsd.ema50 / fxLeg.ema50).toFixed(2))
              : undefined,
          rsi14: xauUsd.rsi14,
          source: 'tradingview',
          fetchedAtIso,
        };
      }
    }

    return out;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTradingViewCandles(
  symbol: string,
  timeframe: Timeframe,
  barCount = 60
): Promise<TradingViewCandlesResult> {
  const tvTicker = resolveTradingViewChartTicker(symbol);
  if (!tvTicker) {
    throw new Error(`Unsupported TradingView symbol: ${symbol}`);
  }
  if (typeof globalThis.WebSocket !== 'function') {
    throw new Error('WebSocket client unavailable in this runtime');
  }

  const clampedBars = Math.max(20, Math.min(240, Math.round(barCount)));
  const resolution = toTradingViewResolution(timeframe);
  const sessionId = `cs_${Math.random().toString(36).slice(2, 10)}`;

  return new Promise<TradingViewCandlesResult>((resolve, reject) => {
    let settled = false;
    const ws = new globalThis.WebSocket(
      'wss://data.tradingview.com/socket.io/websocket?from=chart%2F',
      {
        headers: {
          Origin: 'https://www.tradingview.com',
          'User-Agent': 'Mozilla/5.0 (compatible; APMTradingLab/1.0)',
        },
      } as unknown as string[]
    );

    const finish = (err?: Error, result?: TradingViewCandlesResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
      if (err) {
        reject(err);
      } else if (result) {
        resolve(result);
      }
    };

    const timeout = setTimeout(() => {
      finish(new Error(`TradingView WS timeout for ${tvTicker} ${timeframe}`));
    }, 5500);

    const sendCmd = (m: string, p: unknown[]) => {
      if (ws.readyState === globalThis.WebSocket.OPEN) {
        ws.send(encodeTvFrame({ m, p }));
      }
    };

    ws.onopen = () => {
      sendCmd('set_auth_token', ['unauthorized_user_token']);
      sendCmd('chart_create_session', [sessionId, '']);
      sendCmd('resolve_symbol', [
        sessionId,
        'sds_sym_1',
        `=${JSON.stringify({ symbol: tvTicker, adjustment: 'splits' })}`,
      ]);
      sendCmd('create_series', [
        sessionId,
        'sds_1',
        's1',
        'sds_sym_1',
        resolution,
        clampedBars,
      ]);
    };

    ws.onmessage = (event) => {
      const raw = String(event.data ?? '');
      const { heartbeats, messages } = parseTradingViewFrames(raw);

      for (const hb of heartbeats) {
        if (ws.readyState === globalThis.WebSocket.OPEN) {
          ws.send(encodeTvFrame(hb));
        }
      }

      for (const msg of messages) {
        if (msg.m === 'symbol_error' || msg.m === 'series_error') {
          finish(new Error(`TradingView series error for ${tvTicker}`));
          return;
        }

        if (msg.m === 'timescale_update') {
          const seriesBlock = (
            msg.p?.[1] as Record<string, { s?: Array<{ v?: number[] }> }> | undefined
          )?.sds_1;
          const rawPoints = seriesBlock?.s;
          if (!Array.isArray(rawPoints) || rawPoints.length === 0) continue;

          const parsedBars: CandleBar[] = [];
          for (const pt of rawPoints) {
            const v = pt?.v;
            if (!Array.isArray(v) || v.length < 5) continue;
            const [ts, o, h, l, c, vol] = v;
            if (
              typeof ts !== 'number' ||
              !Number.isFinite(o) ||
              !Number.isFinite(h) ||
              !Number.isFinite(l) ||
              !Number.isFinite(c) ||
              c <= 0
            ) {
              continue;
            }
            const proxyVol = Math.max(
              100,
              Math.round(((h - l) / c) * 1_000_000) + 1000
            );
            parsedBars.push({
              timeLabel: formatTradingViewBarLabel(ts, timeframe),
              timestampSec: Math.round(ts),
              open: o,
              high: h,
              low: l,
              close: c,
              volume: typeof vol === 'number' && Number.isFinite(vol) && vol > 0 ? vol : proxyVol,
            });
          }

          if (parsedBars.length >= 10) {
            const latestBar = parsedBars[parsedBars.length - 1];
            const firstBar = parsedBars[0];
            const prevIdx = Math.max(0, parsedBars.length - 2);
            const refPrice = parsedBars[prevIdx]?.close || firstBar.open;
            const changePct24h =
              refPrice > 0 ? ((latestBar.close - refPrice) / refPrice) * 100 : 0;

            finish(undefined, {
              symbol,
              tvTicker,
              timeframe,
              price: latestBar.close,
              changePct24h,
              bars: parsedBars,
              source: 'tradingview',
              fetchedAtIso: new Date().toISOString(),
            });
            return;
          }
        }
      }
    };

    ws.onerror = () => {
      finish(new Error(`TradingView WS error for ${tvTicker}`));
    };
  });
}

export type TradingViewVerdict =
  | 'STRONG_BUY'
  | 'BUY'
  | 'NEUTRAL'
  | 'SELL'
  | 'STRONG_SELL';

export interface TradingViewRecommendation {
  score: number;
  verdict: TradingViewVerdict;
  actionEn: string;
  actionIt: string;
}

export function classifyTradingViewRecommendation(
  rawScore: number
): TradingViewRecommendation {
  const score = Number.isFinite(rawScore) ? Math.max(-1, Math.min(1, rawScore)) : 0;
  if (score >= 0.5) {
    return { score, verdict: 'STRONG_BUY', actionEn: 'BUY NOW', actionIt: 'COMPRA ORA' };
  }
  if (score >= 0.1) {
    return { score, verdict: 'BUY', actionEn: 'BUY', actionIt: 'COMPRA' };
  }
  if (score <= -0.5) {
    return { score, verdict: 'STRONG_SELL', actionEn: 'SELL NOW', actionIt: 'VENDI ORA' };
  }
  if (score <= -0.1) {
    return { score, verdict: 'SELL', actionEn: 'SELL', actionIt: 'VENDI' };
  }
  return { score, verdict: 'NEUTRAL', actionEn: 'NEUTRAL', actionIt: 'NEUTRALE' };
}

function toScannerRecommendColumn(timeframe: Timeframe): string {
  switch (timeframe) {
    case '5m':
      return 'Recommend.All|5';
    case '15m':
      return 'Recommend.All|15';
    case '30m':
      return 'Recommend.All|30';
    case '1H':
      return 'Recommend.All|60';
    case '4H':
      return 'Recommend.All|240';
    case '1W':
      return 'Recommend.All|1W';
    case 'Daily':
    default:
      return 'Recommend.All';
  }
}

export interface TradingViewSignalData {
  symbol: string;
  tvTicker: string;
  timeframe: Timeframe;
  price: number;
  changePct: number;
  changeAbs: number;
  recommendation: TradingViewRecommendation;
  bars: CandleBar[];
  fetchedAtIso: string;
}

export async function fetchTradingViewSignalData(
  symbol: string,
  timeframe: Timeframe = '5m',
  barCount = 64
): Promise<TradingViewSignalData | null> {
  const upper = symbol.trim().toUpperCase();
  const scannerTicker = TRADINGVIEW_SYMBOL_MAP[upper];
  const chartTicker = resolveTradingViewChartTicker(upper);
  if (!scannerTicker && !chartTicker) return null;
  const tvTicker = chartTicker || scannerTicker!;
  const usesLiveCfdChartOverride = Boolean(
    TRADINGVIEW_LIVE_CFD_CHART_MAP[upper] &&
      TRADINGVIEW_LIVE_CFD_CHART_MAP[upper] !== scannerTicker
  );

  const recCol = toScannerRecommendColumn(timeframe);
  const scannerTask = (async () => {
    if (!scannerTicker) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('https://scanner.tradingview.com/global/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (compatible; APMTradingLab/1.0)',
          Origin: 'https://www.tradingview.com',
          Referer: 'https://www.tradingview.com/',
        },
        body: JSON.stringify({
          symbols: { tickers: [scannerTicker], query: { types: [] } },
          columns: ['name', 'close', 'change', 'change_abs', recCol, 'Recommend.All'],
        }),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        data?: Array<{ s?: string; d?: Array<string | number | null> }>;
      };
      const row = json.data?.[0]?.d;
      if (!Array.isArray(row)) return null;
      const close = Number(row[1]);
      const changePct = Number(row[2]);
      const changeAbs = Number(row[3]);
      const tfRec = Number(row[4]);
      const dailyRec = Number(row[5]);
      const score = Number.isFinite(tfRec) ? tfRec : Number.isFinite(dailyRec) ? dailyRec : 0;
      return {
        price: Number.isFinite(close) && close > 0 ? close : 0,
        changePct: Number.isFinite(changePct) ? changePct : 0,
        changeAbs: Number.isFinite(changeAbs) ? changeAbs : 0,
        score,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();

  const candlesTask = fetchTradingViewCandles(upper, timeframe, barCount).catch(() => null);

  const [scan, candles] = await Promise.all([scannerTask, candlesTask]);
  // Always prefer live 24h CFD candlestick close when available over cash-session scanner quotes
  const price = usesLiveCfdChartOverride
    ? candles?.price || scan?.price || 0
    : candles?.price || scan?.price || 0;
  if (price <= 0 && (!candles || candles.bars.length === 0)) {
    return null;
  }

  const changePct = usesLiveCfdChartOverride
    ? candles?.changePct24h ?? scan?.changePct ?? 0
    : scan?.changePct ?? candles?.changePct24h ?? 0;
  const changeAbs =
    !usesLiveCfdChartOverride &&
    scan?.changeAbs !== undefined &&
    Number.isFinite(scan.changeAbs)
      ? scan.changeAbs
      : price > 0
        ? (price * changePct) / 100
        : 0;

  return {
    symbol: upper,
    tvTicker,
    timeframe,
    price,
    changePct,
    changeAbs,
    recommendation: classifyTradingViewRecommendation(scan?.score ?? 0),
    bars: candles?.bars ?? [],
    fetchedAtIso: new Date().toISOString(),
  };
}

