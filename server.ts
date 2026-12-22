import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  getAllMt5LiveSymbolQuotes,
  getMt5LiveSymbolQuote,
  registerMt5Routes,
} from './server/mt5Bridge.ts';
import { registerTelegramRoutes } from './server/telegramBridge.ts';
import { registerBotAccessRoutes } from './server/botAccessVerifier.ts';
import { registerPresenceGeoRoutes } from './server/presenceGeo.ts';
import { registerSocialStudioRoutes } from './server/socialStudio.ts';
import { registerSocialMonitorRoutes } from './server/socialMonitor.ts';
import { registerSocialXReplyRoutes } from './server/socialXReplies.ts';
import { registerSocialViralSquadRoutes } from './server/socialViralSquads.ts';
import { registerReferralGuardRoutes } from './server/referralGuard.ts';
import {
  SharedPublicPreviewBotEngine,
  registerPublicPreviewBotRoutes,
} from './server/publicPreviewBot.ts';
import {
  DISABLED_TRADINGVIEW_SYMBOLS,
  TRADINGVIEW_LIVE_CFD_CHART_MAP,
  TRADINGVIEW_SYMBOL_MAP,
  fetchTradingViewCandles,
  fetchTradingViewQuotesSnapshot,
  getExpectedFeedQuoteCurrency,
} from './server/tradingViewFeed.ts';
import { MARKET_ASSETS } from './src/data/marketData.ts';
import {
  DEFAULT_MAX_STALE_MS,
  PriceFeedSanityTracker,
} from './src/utils/marketGuard.ts';
import type { AssetClass, CandleBar, Timeframe } from './src/types/trading.ts';

interface LiveQuotePayload {
  symbol: string;
  price: number;
  changePct24h: number;
  quoteCurrency: string;
  ema20?: number;
  ema50?: number;
  rsi14?: number;
  bars: CandleBar[];
  timeframe: Timeframe;
  source: 'tradingview';
  fetchedAtIso: string;
}

interface MarketQuotesResponsePayload {
  updatedAtIso: string;
  quotes: Record<string, LiveQuotePayload>;
  disabledSymbols: Record<string, string>;
  rejectedQuotes: Record<string, string>;
}

const ASSET_CATEGORY_BY_SYMBOL: Record<string, AssetClass> = Object.fromEntries(
  MARKET_ASSETS.map((a) => [a.symbol.toUpperCase(), a.category])
);
const serverSanityTracker = new PriceFeedSanityTracker();

interface CandleResponsePayload {
  symbol: string;
  timeframe: Timeframe;
  price: number;
  changePct24h: number;
  bars: CandleBar[];
  source: 'tradingview';
  fetchedAtIso: string;
}

const ASSET_DEFAULT_TIMEFRAME: Record<string, Timeframe> = {
  XAUUSD: '4H',
  XAUAUD: '4H',
  XAUEUR: '4H',
  XAUGBP: '4H',
  EURUSD: '1H',
  BTCUSD: '4H',
  USOIL: '4H',
  NASDAQ: '1H',
  XAGUSD: '1H',
  GBPUSD: '15m',
  NATGAS: 'Daily',
  DJ30: '1H',
  FT100: '1H',
  ETHUSD: '1H',
  USDJPY: '1H',
  GBPJPY: '15m',
  EURJPY: '1H',
  SOLUSD: '4H',
  XRPUSD: '4H',
  UKOIL: '4H',
  SP500: '1H',
  DAX40: '1H',
  VIX: '1H',
  CAC40: '1H',
  EUSTX50: '1H',
  HSI: '4H',
  NK225: '4H',
  SPI200: '4H',
  CHINA50: '4H',
  USDINDEX: '4H',
};

const VALID_TIMEFRAMES: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily', '1W'];
const CACHE_TTL_MS = 4_000;
const TV_BARS_CACHE_TTL_MS = 20_000;
const PRIORITY_TV_BAR_SYMBOLS = [
  'XAUUSD',
  'XAGUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'GBPJPY',
  'BTCUSD',
  'ETHUSD',
  'SOLUSD',
  'USOIL',
  'NASDAQ',
  'DJ30',
  'SP500',
  'DAX40',
];

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const candleCache = new Map<string, CacheEntry<CandleResponsePayload>>();
const quotesCache: {
  entry: CacheEntry<MarketQuotesResponsePayload> | null;
} = {
  entry: null,
};
let inflightQuotesPromise: Promise<MarketQuotesResponsePayload> | null = null;

async function getCachedCandles(
  symbol: string,
  timeframe: Timeframe,
  barCount = 60
): Promise<CandleResponsePayload> {
  const clampedCount = Math.max(48, Math.min(240, Math.round(barCount)));
  const key = `${symbol}:${timeframe}:${clampedCount}`;
  const now = Date.now();
  const hit = candleCache.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.data;
  }

  if (!TRADINGVIEW_SYMBOL_MAP[symbol]) {
    throw new Error(`Unsupported TradingView symbol: ${symbol}`);
  }

  try {
    const tvData = await fetchTradingViewCandles(symbol, timeframe, clampedCount);
    const payload: CandleResponsePayload = {
      symbol: tvData.symbol,
      timeframe: tvData.timeframe,
      price: tvData.price,
      changePct24h: tvData.changePct24h,
      bars: tvData.bars,
      source: 'tradingview',
      fetchedAtIso: tvData.fetchedAtIso,
    };
    candleCache.set(key, { expiresAt: now + TV_BARS_CACHE_TTL_MS, data: payload });
    return payload;
  } catch (err) {
    // Serve last verified real TradingView bars on transient WS hiccup instead of mixing non-TradingView data
    if (hit) {
      return hit.data;
    }
    throw err;
  }
}

async function fetchAllMarketQuotes(): Promise<MarketQuotesResponsePayload> {
  const now = Date.now();
  if (quotesCache.entry && quotesCache.entry.expiresAt > now) {
    return quotesCache.entry.data;
  }
  if (inflightQuotesPromise) {
    return inflightQuotesPromise;
  }

  inflightQuotesPromise = (async () => {
    const symbols = Object.keys(TRADINGVIEW_SYMBOL_MAP);
    const quotes: Record<string, LiveQuotePayload> = {};
    const prevQuotes = quotesCache.entry?.data.quotes ?? {};

    // Primary & Exclusive: Real-time TradingView Global Scanner batch for all assets
    let tvSnapshot: Record<
      string,
      Awaited<ReturnType<typeof fetchTradingViewQuotesSnapshot>>[string]
    > = {};
    try {
      tvSnapshot = await fetchTradingViewQuotesSnapshot();
    } catch {
      tvSnapshot = {};
    }

    // Derive exact live spot crosses for Gold vs AUD/EUR/GBP directly from TradingView spot prices
    const xauQuote = tvSnapshot.XAUUSD;
    if (xauQuote && xauQuote.price > 0) {
      const crossPairs: Array<[string, string]> = [
        ['XAUAUD', 'AUDUSD'],
        ['XAUEUR', 'EURUSD'],
        ['XAUGBP', 'GBPUSD'],
      ];
      for (const [metalSym, fxSym] of crossPairs) {
        const fxQuote = tvSnapshot[fxSym];
        if (!tvSnapshot[metalSym] && fxQuote && fxQuote.price > 0) {
          tvSnapshot[metalSym] = {
            symbol: metalSym,
            tvTicker: TRADINGVIEW_SYMBOL_MAP[metalSym] ?? `OANDA:${metalSym}`,
            price: Number((xauQuote.price / fxQuote.price).toFixed(2)),
            changePct24h: Number((xauQuote.changePct24h - fxQuote.changePct24h).toFixed(2)),
            source: 'tradingview',
            fetchedAtIso: xauQuote.fetchedAtIso,
          };
        }
      }
    }

    // Load live TradingView WebSocket bars for priority watchlist assets in parallel
    const priorityBarsMap: Record<string, CandleBar[]> = {};
    const priorityPriceMap: Record<
      string,
      { price: number; changePct24h: number; fetchedAtIso: string }
    > = {};
    const priorityResults = await Promise.allSettled(
      PRIORITY_TV_BAR_SYMBOLS.map(async (sym) => {
        const tf = ASSET_DEFAULT_TIMEFRAME[sym] ?? '1H';
        const res = await getCachedCandles(sym, tf, 60);
        return {
          sym,
          bars: res.bars,
          price: res.price,
          changePct24h: res.changePct24h,
          fetchedAtIso: res.fetchedAtIso,
        };
      })
    );
    for (const item of priorityResults) {
      if (item.status === 'fulfilled' && item.value.bars.length >= 15) {
        priorityBarsMap[item.value.sym] = item.value.bars;
        if (item.value.price > 0) {
          priorityPriceMap[item.value.sym] = {
            price: item.value.price,
            changePct24h: item.value.changePct24h,
            fetchedAtIso: item.value.fetchedAtIso,
          };
        }
      }
    }

    const nowMs = Date.now();
    const rejectedQuotes: Record<string, string> = {};
    const disabledSymbols: Record<string, string> = { ...DISABLED_TRADINGVIEW_SYMBOLS };

    for (const symbol of symbols) {
      if (DISABLED_TRADINGVIEW_SYMBOLS[symbol]) {
        continue;
      }
      const tf = ASSET_DEFAULT_TIMEFRAME[symbol] ?? '1H';
      const category: AssetClass = ASSET_CATEGORY_BY_SYMBOL[symbol] ?? 'Forex';
      const tvQuote = tvSnapshot[symbol];
      const liveCfdPriority =
        TRADINGVIEW_LIVE_CFD_CHART_MAP[symbol] &&
        TRADINGVIEW_LIVE_CFD_CHART_MAP[symbol] !== TRADINGVIEW_SYMBOL_MAP[symbol]
          ? priorityPriceMap[symbol]
          : undefined;

      if (tvQuote || liveCfdPriority) {
        const candidatePrice = liveCfdPriority?.price ?? tvQuote!.price;
        const candidateIso = liveCfdPriority?.fetchedAtIso ?? tvQuote!.fetchedAtIso;
        const sanity = serverSanityTracker.validateAndRecord({
          symbol,
          category,
          price: candidatePrice,
          timestampMs: Date.parse(candidateIso),
          nowMs,
          maxStaleMs: DEFAULT_MAX_STALE_MS,
        });
        if (!sanity.valid) {
          rejectedQuotes[symbol] = sanity.reason || `Sanity check fallito (${sanity.status})`;
          continue;
        }
        quotes[symbol] = {
          symbol,
          price: candidatePrice,
          changePct24h: liveCfdPriority?.changePct24h ?? tvQuote!.changePct24h,
          quoteCurrency: tvQuote?.quoteCurrency || getExpectedFeedQuoteCurrency(symbol),
          ema20: tvQuote?.ema20,
          ema50: tvQuote?.ema50,
          rsi14: tvQuote?.rsi14,
          bars: priorityBarsMap[symbol] ?? prevQuotes[symbol]?.bars ?? [],
          timeframe: tf,
          source: 'tradingview',
          fetchedAtIso: candidateIso,
        };
      } else if (prevQuotes[symbol]) {
        // Only keep previous quote if strictly fresh (< 60s old) — never serve stale quotes!
        const prevTs = Date.parse(prevQuotes[symbol].fetchedAtIso);
        if (Number.isFinite(prevTs) && nowMs - prevTs <= DEFAULT_MAX_STALE_MS) {
          quotes[symbol] = prevQuotes[symbol];
        } else {
          rejectedQuotes[symbol] = `Feed live assente o obsoleto (>60s) per ${symbol}`;
        }
      } else {
        rejectedQuotes[symbol] = `Nessun feed live valido disponibile per ${symbol}`;
      }
    }

    const response: MarketQuotesResponsePayload = {
      updatedAtIso: new Date().toISOString(),
      quotes,
      disabledSymbols,
      rejectedQuotes,
    };
    if (Object.keys(quotes).length > 0) {
      quotesCache.entry = { expiresAt: Date.now() + CACHE_TTL_MS, data: response };
    }
    return response;
  })();

  try {
    return await inflightQuotesPromise;
  } finally {
    inflightQuotesPromise = null;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  const port = Number(process.env.PORT) || 3000;
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const isProd = process.env.NODE_ENV === 'production';

  const overlayMt5QuoteOnBars = (
    bars: CandleBar[],
    targetPrice: number,
    maxBasisPct = 0.035
  ): CandleBar[] => {
    if (!bars.length || !Number.isFinite(targetPrice) || targetPrice <= 0) return bars;
    const lastClose = bars[bars.length - 1]?.close ?? 0;
    if (!Number.isFinite(lastClose) || lastClose <= 0) return bars;
    const diff = targetPrice - lastClose;
    if (Math.abs(diff) / targetPrice > maxBasisPct || Math.abs(diff) < 1e-8) return bars;
    return bars.map((b) => ({
      ...b,
      open: b.open + diff,
      high: b.high + diff,
      low: b.low + diff,
      close: b.close + diff,
    }));
  };

  const getEffectiveMarketQuotesBatch = async (): Promise<{
    payload: MarketQuotesResponsePayload;
    hasMt5Overlay: boolean;
  }> => {
    const payload = await fetchAllMarketQuotes();
    const mt5Quotes = getAllMt5LiveSymbolQuotes();
    const mt5Keys = Object.keys(mt5Quotes);
    if (mt5Keys.length === 0) {
      return { payload, hasMt5Overlay: false };
    }
    const mergedQuotes: Record<string, LiveQuotePayload> = { ...payload.quotes };
    const nowIso = new Date().toISOString();
    for (const sym of mt5Keys) {
      const mt5Q = mt5Quotes[sym];
      const existing = mergedQuotes[sym];
      if (!mt5Q || mt5Q.mid <= 0) continue;
      if (existing && existing.price > 0) {
        const diff = mt5Q.mid - existing.price;
        const relDiff = Math.abs(diff) / existing.price;
        // Apply live MT5 broker price if within 5% sanity range (covers index futures basis like DJ30.fs vs US30 cash)
        if (relDiff <= 0.05) {
          mergedQuotes[sym] = {
            ...existing,
            price: mt5Q.mid,
            ema20:
              typeof existing.ema20 === 'number' && existing.ema20 > 0
                ? Number((existing.ema20 + diff).toFixed(mt5Q.digits || 5))
                : existing.ema20,
            ema50:
              typeof existing.ema50 === 'number' && existing.ema50 > 0
                ? Number((existing.ema50 + diff).toFixed(mt5Q.digits || 5))
                : existing.ema50,
            bars: overlayMt5QuoteOnBars(existing.bars, mt5Q.mid, 0.05),
            fetchedAtIso: nowIso,
          };
        }
      }
    }
    return {
      hasMt5Overlay: true,
      payload: {
        updatedAtIso: nowIso,
        quotes: mergedQuotes,
        disabledSymbols: payload.disabledSymbols,
        rejectedQuotes: payload.rejectedQuotes,
      },
    };
  };

  app.get('/api/market-quotes', async (_req, res) => {
    try {
      const { payload, hasMt5Overlay } = await getEffectiveMarketQuotesBatch();
      res.setHeader(
        'Cache-Control',
        hasMt5Overlay ? 'no-store' : 'public, max-age=4'
      );
      res.json(payload);
    } catch (err) {
      console.error('Market quotes error:', err);
      res.status(502).json({ error: 'Unable to fetch live market quotes' });
    }
  });

  app.get('/api/market-candles', async (req, res) => {
    const rawSymbol = typeof req.query.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : '';
    const rawTf =
      typeof req.query.timeframe === 'string'
        ? req.query.timeframe.trim()
        : typeof req.query.tf === 'string'
          ? req.query.tf.trim()
          : '1H';
    const rawBars = Number(req.query.bars);
    const barCount = Number.isFinite(rawBars) && rawBars > 0 ? rawBars : 60;

    if (DISABLED_TRADINGVIEW_SYMBOLS[rawSymbol]) {
      res.status(422).json({
        error: DISABLED_TRADINGVIEW_SYMBOLS[rawSymbol],
        disabled: true,
      });
      return;
    }
    if (!TRADINGVIEW_SYMBOL_MAP[rawSymbol]) {
      res.status(400).json({ error: 'Invalid or unsupported TradingView symbol' });
      return;
    }
    if (!VALID_TIMEFRAMES.includes(rawTf as Timeframe)) {
      res.status(400).json({ error: 'Invalid timeframe' });
      return;
    }

    const timeframe = rawTf as Timeframe;
    try {
      const data = await getCachedCandles(rawSymbol, timeframe, barCount);
      const mt5Quote = getMt5LiveSymbolQuote(rawSymbol);
      if (mt5Quote && mt5Quote.mid > 0 && data.price > 0) {
        const relDiff = Math.abs(mt5Quote.mid - data.price) / data.price;
        if (relDiff <= 0.05) {
          res.setHeader('Cache-Control', 'no-store');
          res.json({
            ...data,
            price: mt5Quote.mid,
            bars: overlayMt5QuoteOnBars(data.bars, mt5Quote.mid, 0.05),
          });
          return;
        }
      }
      res.setHeader('Cache-Control', 'public, max-age=5');
      res.json(data);
    } catch (err) {
      console.error(`Market candles error (${rawSymbol} ${timeframe}):`, err);
      res.status(502).json({ error: 'Unable to fetch historical candles' });
    }
  });

  registerMt5Routes(app);
  registerTelegramRoutes(app);
  registerBotAccessRoutes(app);
  registerPresenceGeoRoutes(app);
  registerSocialStudioRoutes(app);
  registerSocialMonitorRoutes(app);
  registerSocialXReplyRoutes(app);
  registerSocialViralSquadRoutes(app);
  registerReferralGuardRoutes(app);

  const publicPreviewBotEngine = new SharedPublicPreviewBotEngine({
    fetchQuotes: async () => (await getEffectiveMarketQuotesBatch()).payload,
    persistFilePath: path.resolve(__dirname, '.data', 'public-preview-bot.json'),
    enableCloudHydration: true,
    tickPollMs: 4_000,
  });
  registerPublicPreviewBotRoutes(app, { engine: publicPreviewBotEngine });
  publicPreviewBotEngine.startBackgroundLoop();

  const httpServer = http.createServer(app);

  if (!isProd) {
    const hmrDisabled =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.K_SERVICE || process.env.APP_URL);

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export class ErrorOverlay extends HTMLElement {}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
  }
  sheetsMap.delete(id);
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!queryToInject || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled
          ? { hmr: false, ws: false }
          : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output missing');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`APM Trading Lab server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
