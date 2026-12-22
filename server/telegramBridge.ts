import type { Express, Request, Response } from 'express';
import type { Timeframe } from '../src/types/trading.ts';
import { getMt5LiveSymbolQuote, reanchorLevelsToBrokerPrice } from './mt5Bridge.ts';
import { fetchTradingViewSignalData } from './tradingViewFeed.ts';
import { renderTradingViewSignalChartPng } from './tradingViewChartRenderer.ts';
import { isBlockedMidasSignalTarget, registerMidasBotRoutes } from './midasTelegramBot.ts';

const DEFAULT_TELEGRAM_BOT_TOKEN = '9061237694:AAHV95NZF7YOxkPaxNcJbhD2uKzesSSmc_w';
const TELEGRAM_TOKEN_REGEX = /^\d{6,}:[A-Za-z0-9_-]{20,}$/;

function getTelegramToken(): string {
  const envToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (TELEGRAM_TOKEN_REGEX.test(envToken)) {
    return envToken;
  }
  return DEFAULT_TELEGRAM_BOT_TOKEN;
}

const DEFAULT_TELEGRAM_CHANNEL = '@apmtradinglab';

export interface TelegramActionLog {
  id: string;
  timestampIso: string;
  actionType: 'SIGNAL_OPEN' | 'TRADE_CLOSE' | 'DAILY_REPORT' | 'TEST_SIGNAL';
  symbol: string;
  chatId: string;
  status: 'SUCCESS' | 'ERROR' | 'THROTTLED' | 'QUEUED';
  details: string;
  summary: string;
  direction?: 'Rialzista' | 'Ribassista';
  timeframe?: Timeframe;
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
}

export interface PublicTelegramFeedItem {
  id: string;
  timestampIso: string;
  actionType: 'SIGNAL_OPEN' | 'TRADE_CLOSE' | 'DAILY_REPORT';
  symbol: string;
  summary: string;
  direction?: 'Rialzista' | 'Ribassista';
  timeframe?: Timeframe;
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
}

export function buildTelegramJoinUrl(channelId: string): string {
  const clean = (channelId || '').trim();
  if (!clean) return 'https://t.me/apmtradinglab';
  if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(clean)) {
    return clean;
  }
  const handle = clean.replace(/^@+/, '').replace(/[^A-Za-z0-9_]/g, '');
  if (!handle) return 'https://t.me/apmtradinglab';
  return `https://t.me/${handle}`;
}

export function buildPublicTelegramFeed(
  logs: ReadonlyArray<TelegramActionLog>,
  limit = 20
): PublicTelegramFeedItem[] {
  const safeLimit = Math.max(1, Math.min(50, Math.round(limit)));
  const items: PublicTelegramFeedItem[] = [];
  for (const log of logs) {
    if (log.status !== 'SUCCESS') continue;
    if (
      log.actionType !== 'SIGNAL_OPEN' &&
      log.actionType !== 'TRADE_CLOSE' &&
      log.actionType !== 'DAILY_REPORT'
    ) {
      continue;
    }
    items.push({
      id: log.id,
      timestampIso: log.timestampIso,
      actionType: log.actionType,
      symbol: log.symbol,
      summary: log.summary,
      ...(log.direction ? { direction: log.direction } : {}),
      ...(log.timeframe ? { timeframe: log.timeframe } : {}),
      ...(typeof log.entryPrice === 'number' && Number.isFinite(log.entryPrice) ? { entryPrice: log.entryPrice } : {}),
      ...(typeof log.stopLoss === 'number' && Number.isFinite(log.stopLoss) ? { stopLoss: log.stopLoss } : {}),
      ...(typeof log.takeProfit === 'number' && Number.isFinite(log.takeProfit) ? { takeProfit: log.takeProfit } : {}),
    });
    if (items.length >= safeLimit) break;
  }
  return items;
}

export type TelegramSignalSource = 'preview_only' | 'owner_bots' | 'all';
export type TelegramBroadcastSource = 'preview_bot' | 'owner_primary' | 'gold_committee';

export const VALID_TELEGRAM_SIGNAL_SOURCES: ReadonlyArray<TelegramSignalSource> = [
  'preview_only',
  'owner_bots',
  'all',
];

export function normalizeTelegramSignalSource(raw: unknown): TelegramSignalSource | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.trim().toLowerCase();
  if (clean === 'preview_only' || clean === 'owner_bots' || clean === 'all') {
    return clean;
  }
  return undefined;
}

export function isTelegramSignalSourceAllowed(
  source: unknown,
  allowedMode: TelegramSignalSource,
  isTest = false
): boolean {
  if (isTest) return true;
  if (allowedMode === 'all') return true;
  const cleanSource = typeof source === 'string' ? source.trim().toLowerCase() : '';
  const isPreview = cleanSource === 'preview_bot';
  if (allowedMode === 'preview_only') {
    return isPreview;
  }
  return !isPreview;
}

export function getTelegramSourceLabel(source?: string): string {
  const clean = (source || '').trim().toLowerCase();
  if (clean === 'preview_bot') return 'Anteprima Bot Demo';
  if (clean === 'gold_committee') return 'Bot Oro';
  if (clean === 'owner_primary') return 'Bot Principale';
  return 'Bot Owner';
}

export interface TelegramBridgeConfig {
  enabled: boolean;
  channelId: string;
  autoBroadcastSignals: boolean;
  autoBroadcastCloses: boolean;
  autoBroadcastDaily: boolean;
  signalSource: TelegramSignalSource;
  minSignalIntervalMinutes: number;
  symbolCooldownMinutes: number;
  maxSignalsPerHour: number;
  maxSignalsPerDay: number;
}

export const DEFAULT_TELEGRAM_PACING = {
  minSignalIntervalMinutes: 2,
  symbolCooldownMinutes: 2,
  maxSignalsPerHour: 30,
  maxSignalsPerDay: 300,
} as const;

let bridgeConfig: TelegramBridgeConfig = {
  enabled: true,
  channelId: (process.env.TELEGRAM_CHANNEL_ID || '').trim() || DEFAULT_TELEGRAM_CHANNEL,
  autoBroadcastSignals: true,
  autoBroadcastCloses: true,
  autoBroadcastDaily: true,
  signalSource: 'preview_only',
  minSignalIntervalMinutes: DEFAULT_TELEGRAM_PACING.minSignalIntervalMinutes,
  symbolCooldownMinutes: DEFAULT_TELEGRAM_PACING.symbolCooldownMinutes,
  maxSignalsPerHour: DEFAULT_TELEGRAM_PACING.maxSignalsPerHour,
  maxSignalsPerDay: DEFAULT_TELEGRAM_PACING.maxSignalsPerDay,
};

export interface TelegramPacingHistory {
  lastGlobalSignalMs: number;
  lastBySymbolMs: Map<string, number>;
  recentSignalTimestampsMs: number[];
  pendingSignalInFlight?: boolean;
}

export function evaluateTelegramSignalPacing(params: {
  symbol: string;
  nowMs: number;
  config: Pick<
    TelegramBridgeConfig,
    'minSignalIntervalMinutes' | 'symbolCooldownMinutes' | 'maxSignalsPerHour'
  > & { maxSignalsPerDay?: number };
  history: TelegramPacingHistory;
}): { allowed: boolean; reason?: string; retryAfterSec?: number } {
  const { nowMs, config, history } = params;
  const upper = params.symbol.trim().toUpperCase();
  const minIntervalMs = Math.max(0, config.minSignalIntervalMinutes) * 60_000;
  const symbolCooldownMs = Math.max(0, config.symbolCooldownMinutes) * 60_000;
  const maxPerHour = Math.max(1, config.maxSignalsPerHour);
  const maxPerDay =
    typeof config.maxSignalsPerDay === 'number' && config.maxSignalsPerDay > 0
      ? Math.max(1, Math.round(config.maxSignalsPerDay))
      : 0;

  if (history.pendingSignalInFlight) {
    return {
      allowed: false,
      retryAfterSec: Math.max(60, Math.round(minIntervalMs / 1000) || 60),
      reason: 'Invio segnale già in corso: segnale simultaneo filtrato (anti-spam).',
    };
  }

  if (minIntervalMs > 0 && history.lastGlobalSignalMs > 0) {
    const elapsed = nowMs - history.lastGlobalSignalMs;
    if (elapsed < minIntervalMs) {
      const waitSec = Math.ceil((minIntervalMs - elapsed) / 1000);
      const waitMin = Math.max(1, Math.ceil(waitSec / 60));
      return {
        allowed: false,
        retryAfterSec: waitSec,
        reason: `Ritmo anti-spam attivo: attendi ${waitMin} min prima del prossimo segnale (min ${config.minSignalIntervalMinutes} min tra segnali).`,
      };
    }
  }

  const lastSym = history.lastBySymbolMs.get(upper) || 0;
  if (symbolCooldownMs > 0 && lastSym > 0) {
    const elapsedSym = nowMs - lastSym;
    if (elapsedSym < symbolCooldownMs) {
      const waitSec = Math.ceil((symbolCooldownMs - elapsedSym) / 1000);
      const waitMin = Math.max(1, Math.ceil(waitSec / 60));
      return {
        allowed: false,
        retryAfterSec: waitSec,
        reason: `Cooldown ${upper}: ultimo segnale inviato da poco (attendi ${waitMin} min).`,
      };
    }
  }

  const oneHourAgo = nowMs - 3_600_000;
  const recentInHour = history.recentSignalTimestampsMs.filter((ts) => ts >= oneHourAgo);
  if (recentInHour.length >= maxPerHour) {
    const oldestInWindow = Math.min(...recentInHour);
    const waitSec = Math.max(60, Math.ceil((oldestInWindow + 3_600_000 - nowMs) / 1000));
    const waitMin = Math.max(1, Math.ceil(waitSec / 60));
    return {
      allowed: false,
      retryAfterSec: waitSec,
      reason: `Limite orario raggiunto (${maxPerHour} segnali/ora): prossimo slot tra ~${waitMin} min.`,
    };
  }

  if (maxPerDay > 0) {
    const oneDayAgo = nowMs - 86_400_000;
    const recentInDay = history.recentSignalTimestampsMs.filter((ts) => ts >= oneDayAgo);
    if (recentInDay.length >= maxPerDay) {
      const oldestInDay = Math.min(...recentInDay);
      const waitSec = Math.max(60, Math.ceil((oldestInDay + 86_400_000 - nowMs) / 1000));
      const waitMin = Math.max(1, Math.ceil(waitSec / 60));
      return {
        allowed: false,
        retryAfterSec: waitSec,
        reason: `Limite giornaliero raggiunto (${maxPerDay} segnali/24h): prossimo slot tra ~${waitMin} min.`,
      };
    }
  }

  return { allowed: true };
}

export function getDefaultTelegramChannel(): string {
  return DEFAULT_TELEGRAM_CHANNEL;
}

const pacingHistory: TelegramPacingHistory = {
  lastGlobalSignalMs: 0,
  lastBySymbolMs: new Map<string, number>(),
  recentSignalTimestampsMs: [],
  pendingSignalInFlight: false,
};

const actionLogs: TelegramActionLog[] = [];
const MAX_LOGS = 100;
const MAX_MESSAGE_REFS = 500;
const tradeTelegramMessages = new Map<string, { chatId: string; messageId: number; openedAtIso: string }>();
const symbolDirTelegramMessages = new Map<string, { chatId: string; messageId: number; openedAtIso: string }>();
const inflightSignalMessages = new Map<string, Promise<number | null>>();
const throttledTradeIds = new Set<string>();
const publishedTradeIds = new Set<string>();
const closedBroadcastTradeIds = new Set<string>();

export interface QueuedTelegramSignal {
  key: string;
  tradeId?: string;
  symbol: string;
  body: SignalPayload;
  enqueuedAtMs: number;
}

const MAX_QUEUED_SIGNALS = 24;
const MAX_QUEUE_AGE_MS = 60 * 60_000;
const queuedSignals: QueuedTelegramSignal[] = [];
let signalQueueTimer: ReturnType<typeof setTimeout> | null = null;

export function pickNextRunnableQueuedSignal(params: {
  queue: ReadonlyArray<Pick<QueuedTelegramSignal, 'tradeId' | 'symbol' | 'enqueuedAtMs'>>;
  nowMs: number;
  config: Pick<
    TelegramBridgeConfig,
    'minSignalIntervalMinutes' | 'symbolCooldownMinutes' | 'maxSignalsPerHour'
  > & { maxSignalsPerDay?: number };
  history: TelegramPacingHistory;
  closedTradeIds: ReadonlySet<string>;
}): { runnableIndex: number; droppedIndices: number[]; nextRetrySec: number } {
  const { queue, nowMs, config, history, closedTradeIds } = params;
  const droppedIndices: number[] = [];
  let runnableIndex = -1;
  let minRetrySec = Number.POSITIVE_INFINITY;

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i];
    const cleanId = item.tradeId?.trim();
    if ((cleanId && closedTradeIds.has(cleanId)) || nowMs - item.enqueuedAtMs > MAX_QUEUE_AGE_MS) {
      droppedIndices.push(i);
      continue;
    }
    const pacing = evaluateTelegramSignalPacing({
      symbol: item.symbol,
      nowMs,
      config,
      history,
    });
    if (pacing.allowed && runnableIndex === -1) {
      runnableIndex = i;
    } else if (!pacing.allowed && typeof pacing.retryAfterSec === 'number' && pacing.retryAfterSec > 0) {
      minRetrySec = Math.min(minRetrySec, pacing.retryAfterSec);
    }
  }

  const fallbackSec = Math.max(5, Math.round(Math.max(1, config.minSignalIntervalMinutes) * 60));
  return {
    runnableIndex,
    droppedIndices,
    nextRetrySec: Number.isFinite(minRetrySec) ? Math.max(1, Math.ceil(minRetrySec)) : fallbackSec,
  };
}

function computeWickSafeFallbackStopLoss(
  entryPrice: number,
  isLong: boolean,
  symbol: string,
  bars: Array<{ high: number; low: number; close: number }>
): { stopLoss: number; takeProfit: number } {
  const decimals = inferDisplayDecimals(symbol, entryPrice);
  const recent = bars.slice(-12);
  let atrSum = 0;
  let atrCount = 0;
  for (const b of recent) {
    if (Number.isFinite(b.high) && Number.isFinite(b.low) && b.high > b.low) {
      atrSum += b.high - b.low;
      atrCount += 1;
    }
  }
  const avgRange = atrCount > 0 ? atrSum / atrCount : entryPrice * 0.0025;
  const wickCushion = Math.max(avgRange * 0.45, entryPrice * 0.0008);
  const minDist = entryPrice * 0.0045;
  const maxDist = entryPrice * 0.018;

  let structuralDist = minDist;
  if (recent.length > 0) {
    if (isLong) {
      const lowestWick = Math.min(...recent.map((b) => b.low));
      if (lowestWick < entryPrice) {
        structuralDist = Math.max(minDist, entryPrice - lowestWick + wickCushion);
      }
    } else {
      const highestWick = Math.max(...recent.map((b) => b.high));
      if (highestWick > entryPrice) {
        structuralDist = Math.max(minDist, highestWick - entryPrice + wickCushion);
      }
    }
  }

  const slDist = Math.min(maxDist, Math.max(minDist, avgRange * 1.65, structuralDist));
  const tpDist = slDist * 2.0;
  return {
    stopLoss: Number((isLong ? entryPrice - slDist : entryPrice + slDist).toFixed(decimals)),
    takeProfit: Number((isLong ? entryPrice + tpDist : entryPrice - tpDist).toFixed(decimals)),
  };
}

function rememberTelegramSignalMessage(
  tradeId: string | undefined,
  chatId: string,
  symbol: string,
  isLong: boolean,
  messageId: number,
  openedAtIso?: string
): void {
  if (!Number.isFinite(messageId) || messageId <= 0) return;
  const effectiveOpenedAt = openedAtIso && Number.isFinite(Date.parse(openedAtIso)) ? openedAtIso : new Date().toISOString();
  if (tradeId && tradeId.trim()) {
    tradeTelegramMessages.set(tradeId.trim(), { chatId, messageId, openedAtIso: effectiveOpenedAt });
    if (tradeTelegramMessages.size > MAX_MESSAGE_REFS) {
      const oldest = tradeTelegramMessages.keys().next().value;
      if (oldest) tradeTelegramMessages.delete(oldest);
    }
  }
  const fallbackKey = `${chatId}:${symbol.toUpperCase()}:${isLong ? 'BUY' : 'SELL'}`;
  symbolDirTelegramMessages.set(fallbackKey, { chatId, messageId, openedAtIso: effectiveOpenedAt });
  if (symbolDirTelegramMessages.size > MAX_MESSAGE_REFS) {
    const oldest = symbolDirTelegramMessages.keys().next().value;
    if (oldest) symbolDirTelegramMessages.delete(oldest);
  }
}

async function resolveSignalReplyRef(
  tradeId: string | undefined,
  chatId: string,
  symbol: string,
  isLong: boolean
): Promise<{ messageId?: number; openedAtIso?: string }> {
  const cleanId = tradeId?.trim();
  if (cleanId) {
    const inflight = inflightSignalMessages.get(cleanId);
    if (inflight) {
      await Promise.race([
        inflight,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
      ]);
    }
    const exact = tradeTelegramMessages.get(cleanId);
    if (exact && exact.chatId === chatId) {
      tradeTelegramMessages.delete(cleanId);
      return { messageId: exact.messageId, openedAtIso: exact.openedAtIso };
    }
  }
  const fallbackKey = `${chatId}:${symbol.toUpperCase()}:${isLong ? 'BUY' : 'SELL'}`;
  const fallback = symbolDirTelegramMessages.get(fallbackKey);
  return fallback?.chatId === chatId
    ? { messageId: fallback.messageId, openedAtIso: fallback.openedAtIso }
    : {};
}

function appendTelegramLog(log: Omit<TelegramActionLog, 'id' | 'timestampIso'>): TelegramActionLog {
  const item: TelegramActionLog = {
    id: `tg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: new Date().toISOString(),
    ...log,
  };
  actionLogs.unshift(item);
  if (actionLogs.length > MAX_LOGS) {
    actionLogs.length = MAX_LOGS;
  }
  return item;
}

interface SignalPayload {
  tradeId?: string;
  source?: TelegramBroadcastSource;
  symbol: string;
  market?: string;
  timeframe?: string;
  direction?: 'Rialzista' | 'Ribassista' | 'BUY' | 'SELL' | 'AUTO';
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  plannedRR?: number;
  lots?: number;
  riskEur?: number;
  rationale?: string;
  openedAtIso?: string;
  chatId?: string;
}

const VALID_TIMEFRAMES: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily', '1W'];

function normalizeSignalTimeframe(raw?: string): Timeframe {
  if (raw && VALID_TIMEFRAMES.includes(raw as Timeframe)) {
    return raw as Timeframe;
  }
  return '5m';
}

export function resolveSignalChartTimeframe(tf: Timeframe): Timeframe {
  return VALID_TIMEFRAMES.includes(tf) ? tf : '15m';
}

export function selectCloseChartTimeframe(
  baseTf: Timeframe,
  openedAtIso?: string,
  closedAtIso?: string
): Timeframe {
  const safeBase = resolveSignalChartTimeframe(baseTf);
  const tfRank: Record<Timeframe, number> = {
    '5m': 0,
    '15m': 1,
    '30m': 2,
    '1H': 3,
    '4H': 4,
    Daily: 5,
    '1W': 6,
  };
  let durationTf: Timeframe = safeBase;
  const openMs = openedAtIso ? Date.parse(openedAtIso) : Number.NaN;
  const closeMs = closedAtIso ? Date.parse(closedAtIso) : Date.now();
  if (Number.isFinite(openMs) && Number.isFinite(closeMs) && closeMs > openMs) {
    const durationMin = (closeMs - openMs) / 60_000;
    if (durationMin > 2400) durationTf = '4H';
    else if (durationMin > 720) durationTf = '1H';
    else if (durationMin > 300) durationTf = '30m';
    else if (durationMin > 120) durationTf = '15m';
    else durationTf = '5m';
  }
  // Keep at least the signal's timeframe (up to 1H) so SL/TP box scale matches the candle bodies
  const cappedBaseRank = Math.min(tfRank[safeBase], tfRank['1H']);
  const chosenRank = Math.max(cappedBaseRank, tfRank[durationTf]);
  return VALID_TIMEFRAMES[Math.min(VALID_TIMEFRAMES.length - 1, chosenRank)] ?? safeBase;
}

function getNextHigherTimeframe(tf: Timeframe): Timeframe | null {
  const ladder: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily'];
  const idx = ladder.indexOf(tf);
  if (idx === -1 || idx >= ladder.length - 1) return null;
  return ladder[idx + 1];
}

function computeRecentBarsRange(bars: Array<{ high: number; low: number }>, maxBars = 36): number {
  const slice = bars.slice(-maxBars);
  let minLow = Number.POSITIVE_INFINITY;
  let maxHigh = Number.NEGATIVE_INFINITY;
  for (const b of slice) {
    if (Number.isFinite(b.low) && b.low > 0 && b.low < minLow) minLow = b.low;
    if (Number.isFinite(b.high) && b.high > 0 && b.high > maxHigh) maxHigh = b.high;
  }
  return Number.isFinite(minLow) && Number.isFinite(maxHigh) && maxHigh > minLow ? maxHigh - minLow : 0;
}

async function fetchScaledChartData(params: {
  symbol: string;
  preferredTimeframe: Timeframe;
  referenceLevels: number[];
  barCount: number;
}): Promise<{
  tvData: Awaited<ReturnType<typeof fetchTradingViewSignalData>>;
  chartTimeframe: Timeframe;
}> {
  let currentTf = resolveSignalChartTimeframe(params.preferredTimeframe);
  let tvData = await fetchTradingViewSignalData(params.symbol, currentTf, params.barCount).catch(() => null);

  const validLevels = params.referenceLevels.filter((v) => Number.isFinite(v) && v > 0);
  const levelSpan = validLevels.length >= 2 ? Math.max(...validLevels) - Math.min(...validLevels) : 0;

  // If candle range is tiny (< 22% of SL-TP box span), step up timeframe up to 2 times so candles are never squashed flat
  if (levelSpan > 0) {
    for (let step = 0; step < 2; step += 1) {
      const barRange = tvData?.bars?.length ? computeRecentBarsRange(tvData.bars) : 0;
      if (barRange >= levelSpan * 0.22) break;
      const higherTf = getNextHigherTimeframe(currentTf);
      if (!higherTf) break;
      const higherData = await fetchTradingViewSignalData(params.symbol, higherTf, params.barCount).catch(() => null);
      if (higherData?.bars?.length) {
        tvData = higherData;
        currentTf = higherTf;
      } else {
        break;
      }
    }
  }

  return { tvData, chartTimeframe: currentTf };
}

function inferDisplayDecimals(symbol: string, refPrice: number): number {
  const upper = symbol.toUpperCase();
  if (upper.includes('JPY')) return 3;
  if (upper === 'XAUUSD' || upper === 'XAGUSD') return 2;
  if (refPrice >= 50) return 2;
  if (refPrice >= 1) return 4;
  return 5;
}

interface ClosePayload {
  tradeId?: string;
  source?: TelegramBroadcastSource;
  symbol: string;
  timeframe?: string;
  direction: 'Rialzista' | 'Ribassista' | 'BUY' | 'SELL';
  entryPrice: number;
  exitPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  status: 'TP_HIT' | 'SL_HIT' | 'CLOSED_MANUAL';
  pnlEur: number;
  pnlPct?: number;
  pips: number;
  openedAtIso?: string;
  closedAtIso?: string;
  chatId?: string;
}

interface DailyReportPayload {
  dateStr?: string;
  totalTrades: number;
  wins: number;
  losses: number;
  netPnlEur: number;
  winRatePct: number;
  chatId?: string;
}

function translateTelegramError(desc?: string): string {
  if (!desc) return 'Errore sconosciuto durante la chiamata a Telegram API.';
  const lower = desc.toLowerCase();
  if (lower.includes('chat not found')) {
    return 'Canale o Chat Telegram non trovato. Verifica che l\'username del canale es. @mio_canale o l\'ID numerico es. -100... sia corretto e che il bot sia stato aggiunto al canale.';
  }
  if (lower.includes('bot is not a member of the channel') || lower.includes('not a member')) {
    return 'Il bot non fa parte del canale. Aggiungi il bot @APMTradingLabBot come Amministratore nel tuo canale o gruppo Telegram.';
  }
  if (lower.includes('not enough rights') || lower.includes('need administrator rights')) {
    return 'Permessi insufficienti: concedi al bot @APMTradingLabBot i permessi di inviare/pubblicare messaggi come amministratore del canale.';
  }
  if (lower.includes('unauthorized') || lower.includes('token')) {
    return 'Token bot non autorizzato o non valido.';
  }
  return desc;
}

export function sanitizeTelegramMarkdownText(raw: string | undefined, maxLen = 140): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/[`*_[\]()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trim()}…` : cleaned;
}

export function formatRomeTimestamp(iso?: string): string {
  const date = iso && Number.isFinite(Date.parse(iso)) ? new Date(iso) : new Date();
  try {
    const formatted = new Intl.DateTimeFormat('it-IT', {
      timeZone: 'Europe/Rome',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    return `${formatted.replace(',', ' ·')} CET`;
  } catch {
    return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }
}

export function formatTradeDuration(openedAtIso?: string, closedAtIso?: string): string {
  if (!openedAtIso) return '';
  const openMs = Date.parse(openedAtIso);
  const closeMs = closedAtIso ? Date.parse(closedAtIso) : Date.now();
  if (!Number.isFinite(openMs) || !Number.isFinite(closeMs) || closeMs <= openMs) return '';
  const totalMin = Math.max(1, Math.round((closeMs - openMs) / 60_000));
  if (totalMin < 60) return `${totalMin}m`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}g ${remHours}h` : `${days}g`;
}

const FIAT_CURRENCIES = new Set([
  'EUR', 'USD', 'GBP', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD',
  'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'TRY', 'ZAR',
  'MXN', 'SGD', 'HKD', 'CNH', 'CNY',
]);

function getStandardPipSize(symbol: string): number | null {
  const upper = symbol.trim().toUpperCase();
  if (upper === 'XAUUSD' || upper === 'XAUAUD' || upper === 'XAUEUR' || upper === 'XAUGBP') return 0.1;
  if (upper === 'XAGUSD') return 0.01;
  if (/^[A-Z]{6}$/.test(upper)) {
    const base = upper.slice(0, 3);
    const quote = upper.slice(3, 6);
    if (!FIAT_CURRENCIES.has(base) || !FIAT_CURRENCIES.has(quote)) return null;
    return quote === 'JPY' ? 0.01 : 0.0001;
  }
  return null;
}

export function formatLevelMoveLabel(
  symbol: string,
  entry: number,
  target: number,
  isProfitSide: boolean
): string {
  if (!Number.isFinite(entry) || entry <= 0 || !Number.isFinite(target) || target <= 0) return '';
  const diff = Math.abs(target - entry);
  const pct = (diff / entry) * 100;
  const sign = isProfitSide ? '+' : '-';
  const pctText = `${sign}${pct.toFixed(2)}%`;
  const pipSize = getStandardPipSize(symbol);
  if (!pipSize) return pctText;
  const pips = diff / pipSize;
  const pipsFormatted = pips >= 100 ? pips.toFixed(0) : pips.toFixed(1);
  return `${pctText} · ${sign}${pipsFormatted} pips`;
}

function formatTimeframeBadge(tf: Timeframe): string {
  const map: Record<Timeframe, string> = {
    '5m': 'M5',
    '15m': 'M15',
    '30m': 'M30',
    '1H': 'H1',
    '4H': 'H4',
    Daily: 'D1',
    '1W': 'W1',
  };
  return map[tf] || tf;
}

export function buildTelegramOpenMessage(params: {
  symbol: string;
  timeframe: Timeframe;
  isLong: boolean;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  decimals: number;
  rrStr: string;
  brokerName: string;
  feedLabel: string;
  rationale?: string;
  openedAtIso?: string;
  isTest?: boolean;
}): { caption: string; summary: string } {
  const entryFmt = params.entryPrice.toFixed(params.decimals);
  const slFmt = params.stopLoss.toFixed(params.decimals);
  const tpFmt = params.takeProfit.toFixed(params.decimals);
  const tfBadge = formatTimeframeBadge(params.timeframe);
  const dirIcon = params.isLong ? '🟢' : '🔴';
  const dirText = params.isLong ? 'BUY · LONG' : 'SELL · SHORT';
  const shortDir = params.isLong ? 'LONG' : 'SHORT';

  const slMove = formatLevelMoveLabel(params.symbol, params.entryPrice, params.stopLoss, false);
  const tpMove = formatLevelMoveLabel(params.symbol, params.entryPrice, params.takeProfit, true);
  const cleanFeed = sanitizeTelegramMarkdownText(params.feedLabel, 40) || 'TradingView Live';
  const cleanBroker = sanitizeTelegramMarkdownText(params.brokerName, 30);
  const cleanNote = params.isTest
    ? ''
    : sanitizeTelegramMarkdownText(params.rationale, 120);
  const timeStr = formatRomeTimestamp(params.openedAtIso);
  const testPrefix = params.isTest ? '[TEST] ' : '';

  const lines = [
    `${dirIcon} *${testPrefix}${dirText}*  |  \`${params.symbol}\`  (\`${tfBadge}\`)`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `▸ Entry:       \`${entryFmt}\``,
    `▸ Stop Loss:   \`${slFmt}\`${slMove ? `  (${slMove})` : ''}`,
    `▸ Take Profit: \`${tpFmt}\`${tpMove ? `  (${tpMove})` : ''}`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `R:R \`1:${params.rrStr}\`  ·  Feed: ${cleanFeed}${cleanBroker && cleanBroker !== cleanFeed ? ` (${cleanBroker})` : ''}`,
  ];

  if (cleanNote) {
    lines.push(`Setup: _${cleanNote}_`);
  }

  lines.push(
    `${timeStr}`,
    ``,
    `🏛 _APM TRADING LAB · Analisi informativa, gestisci sempre il rischio._`
  );

  return {
    caption: lines.join('\n'),
    summary: `${shortDir} ${params.symbol} (${params.timeframe}) @ ${entryFmt} · R:R 1:${params.rrStr}`,
  };
}

export function buildTelegramDailyReportMessage(body: DailyReportPayload): string {
  const dateLabel = body.dateStr || new Date().toISOString().slice(0, 10);
  const netSign = body.netPnlEur >= 0 ? '+' : '';
  const winRate = Number.isFinite(body.winRatePct) ? body.winRatePct.toFixed(1) : '0.0';
  return [
    `📊 *RIEPILOGO GIORNALIERO*  |  \`${dateLabel}\``,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `▸ Operazioni:  \`${body.totalTrades}\`  (${body.wins}W / ${body.losses}L)`,
    `▸ Win Rate:    \`${winRate}%\``,
    `▸ P&L Netto:   \`${netSign}${body.netPnlEur.toFixed(2)} €\``,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `🏛 _APM TRADING LAB · Feed TradingView Live_`,
  ].join('\n');
}

export function buildTelegramCloseMessage(body: ClosePayload): {
  message: string;
  pnlPctStr: string;
  pipsStr: string;
  pnlEurStr: string;
  isLong: boolean;
  isProfit: boolean;
  isLoss: boolean;
} {
  const cleanZero = (n: number): number => (Object.is(n, -0) || Math.abs(n) < 1e-9 ? 0 : n);
  const rawPnlEur = cleanZero(Number.isFinite(body.pnlEur) ? Number(body.pnlEur.toFixed(2)) : 0);
  const rawPips = cleanZero(Number.isFinite(body.pips) ? Number(body.pips.toFixed(1)) : 0);

  const isProfit = rawPnlEur > 0 || (rawPnlEur === 0 && rawPips > 0);
  const isLoss = rawPnlEur < 0 || (rawPnlEur === 0 && rawPips < 0);
  const isTp = body.status === 'TP_HIT';
  const isSl = body.status === 'SL_HIT';

  const statusHeadline = isProfit
    ? isTp
      ? '✅ *TAKE PROFIT RAGGIUNTO*'
      : isSl
        ? '✅ *TRAILING STOP IN PROFITTO*'
        : '✅ *OPERAZIONE CHIUSA IN PROFITTO*'
    : isLoss
      ? isSl
        ? '🛑 *STOP LOSS COLPITO*'
        : '🛑 *OPERAZIONE CHIUSA IN PERDITA*'
      : '⚖️ *OPERAZIONE CHIUSA IN PAREGGIO*';

  const rawPnlPct =
    typeof body.pnlPct === 'number' && Number.isFinite(body.pnlPct)
      ? body.pnlPct
      : body.entryPrice > 0 && body.exitPrice > 0
        ? ((body.direction === 'Ribassista' || body.direction === 'SELL'
            ? body.entryPrice - body.exitPrice
            : body.exitPrice - body.entryPrice) /
            body.entryPrice) *
          100
        : 0;
  const roundedPct = cleanZero(Number(rawPnlPct.toFixed(2)));

  const formatSigned = (val: number, decimals: number, suffix: string): string => {
    const mag = Math.abs(val);
    const roundedMag = cleanZero(Number(mag.toFixed(decimals)));
    if (isLoss) {
      return roundedMag === 0 ? `${(0).toFixed(decimals)}${suffix}` : `-${roundedMag.toFixed(decimals)}${suffix}`;
    }
    if (isProfit) {
      return `+${roundedMag.toFixed(decimals)}${suffix}`;
    }
    return `${(0).toFixed(decimals)}${suffix}`;
  };

  const pnlPctStr = formatSigned(roundedPct, 2, '%');
  const pipsStr = formatSigned(rawPips, 1, ' pips');
  const pnlEurStr = formatSigned(rawPnlEur, 2, ' €');
  const isLong = body.direction === 'Rialzista' || body.direction === 'BUY';
  const dirLabel = isLong ? 'LONG' : 'SHORT';

  const priceDecimals = inferDisplayDecimals(body.symbol || '', body.entryPrice || body.exitPrice || 1);
  const entryText = Number.isFinite(body.entryPrice) ? body.entryPrice.toFixed(priceDecimals) : String(body.entryPrice);
  const exitText = Number.isFinite(body.exitPrice) ? body.exitPrice.toFixed(priceDecimals) : String(body.exitPrice);
  const duration = formatTradeDuration(body.openedAtIso, body.closedAtIso);
  const tfText = body.timeframe ? formatTimeframeBadge(normalizeSignalTimeframe(body.timeframe)) : '';
  const timeStr = formatRomeTimestamp(body.closedAtIso);

  const lines = [
    `${statusHeadline}  |  \`${body.symbol}\`  (\`${dirLabel}\`)`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `▸ Esito:       \`${pnlPctStr}\`  |  \`${pipsStr}\`  |  \`${pnlEurStr}\``,
    `▸ Esecuzione:  \`${entryText} → ${exitText}\``,
  ];

  if (duration || tfText) {
    lines.push(
      `▸ Dettagli:    ${duration ? `Durata ${duration}` : ''}${duration && tfText ? '  ·  ' : ''}${tfText ? `TF ${tfText}` : ''}`
    );
  }

  lines.push(
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `${timeStr}`,
    ``,
    `🏛 _APM TRADING LAB · TradingView Live_`
  );

  return { message: lines.join('\n'), pnlPctStr, pipsStr, pnlEurStr, isLong, isProfit, isLoss };
}

export function registerTelegramRoutes(app: Express): void {
  // Test Telegram Bot Connection & Token status
  app.get('/api/telegram/status', async (_req: Request, res: Response) => {
    const token = getTelegramToken();
    const masked = token.length > 10 ? `${token.slice(0, 6)}...${token.slice(-4)}` : '***';
    try {
      const resp = await fetch(`https://api.telegram.org/bot${token}/getMe`, { signal: AbortSignal.timeout(6000) });
      const data = (await resp.json()) as { ok: boolean; result?: { username?: string; first_name?: string } };
      if (data.ok) {
        res.json({
          connected: true,
          botUsername: data.result?.username ?? 'APMTradingLabBot',
          botName: data.result?.first_name ?? 'APM Trading Lab Signals',
          tokenMasked: masked,
          config: bridgeConfig,
          queuedCount: queuedSignals.length,
        });
      } else {
        res.json({
          connected: false,
          error: 'Telegram API returned not ok',
          tokenMasked: masked,
          config: bridgeConfig,
          queuedCount: queuedSignals.length,
        });
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      res.json({
        connected: false,
        error: errorMessage,
        tokenMasked: masked,
        config: bridgeConfig,
        queuedCount: queuedSignals.length,
      });
    }
  });

  // Get current Telegram Config
  app.get('/api/telegram/config', (_req: Request, res: Response) => {
    res.json({ success: true, config: bridgeConfig, queuedCount: queuedSignals.length });
  });

  // Update Telegram Config
  app.post('/api/telegram/config', (req: Request, res: Response) => {
    const body = req.body || {};
    const nextMinInterval =
      typeof body.minSignalIntervalMinutes === 'number' && Number.isFinite(body.minSignalIntervalMinutes)
        ? Math.max(0, Math.min(240, Math.round(body.minSignalIntervalMinutes)))
        : undefined;
    const nextSymbolCooldown =
      typeof body.symbolCooldownMinutes === 'number' && Number.isFinite(body.symbolCooldownMinutes)
        ? Math.max(0, Math.min(720, Math.round(body.symbolCooldownMinutes)))
        : undefined;
    const nextMaxPerHour =
      typeof body.maxSignalsPerHour === 'number' && Number.isFinite(body.maxSignalsPerHour)
        ? Math.max(1, Math.min(60, Math.round(body.maxSignalsPerHour)))
        : undefined;
    const nextMaxPerDay =
      typeof body.maxSignalsPerDay === 'number' && Number.isFinite(body.maxSignalsPerDay)
        ? Math.max(1, Math.min(500, Math.round(body.maxSignalsPerDay)))
        : undefined;

    const nextSignalSource = normalizeTelegramSignalSource(body.signalSource);
    const requestedChannel =
      typeof body.channelId === 'string' ? body.channelId.trim() : '';

    if (requestedChannel && isBlockedMidasSignalTarget(requestedChannel)) {
      res.status(400).json({
        success: false,
        error:
          'Il bot non deve inviare segnali automatici nella sala MIDAS MARKET. Usa la sala solo tramite la procedura di verifica/onboarding del bot.',
      });
      return;
    }

    bridgeConfig = {
      ...bridgeConfig,
      ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
      ...(requestedChannel ? { channelId: requestedChannel } : {}),
      ...(typeof body.autoBroadcastSignals === 'boolean' ? { autoBroadcastSignals: body.autoBroadcastSignals } : {}),
      ...(typeof body.autoBroadcastCloses === 'boolean' ? { autoBroadcastCloses: body.autoBroadcastCloses } : {}),
      ...(typeof body.autoBroadcastDaily === 'boolean' ? { autoBroadcastDaily: body.autoBroadcastDaily } : {}),
      ...(nextSignalSource ? { signalSource: nextSignalSource } : {}),
      ...(nextMinInterval !== undefined ? { minSignalIntervalMinutes: nextMinInterval } : {}),
      ...(nextSymbolCooldown !== undefined ? { symbolCooldownMinutes: nextSymbolCooldown } : {}),
      ...(nextMaxPerHour !== undefined ? { maxSignalsPerHour: nextMaxPerHour } : {}),
      ...(nextMaxPerDay !== undefined ? { maxSignalsPerDay: nextMaxPerDay } : {}),
    };

    if (nextSignalSource) {
      for (let i = queuedSignals.length - 1; i >= 0; i -= 1) {
        if (!isTelegramSignalSourceAllowed(queuedSignals[i].body.source, nextSignalSource, false)) {
          queuedSignals.splice(i, 1);
        }
      }
    }

    scheduleQueuedSignalFlush();
    res.json({ success: true, config: bridgeConfig, queuedCount: queuedSignals.length });
  });

  // Discover active chats/channels where the bot was added or received /start
  app.get('/api/telegram/detect-chat', async (_req: Request, res: Response) => {
    const token = getTelegramToken();
    try {
      const resp = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=25`, { signal: AbortSignal.timeout(6000) });
      const data = (await resp.json()) as {
        ok: boolean;
        result?: Array<{
          message?: { chat?: { id: number; title?: string; username?: string; type: string } };
          channel_post?: { chat?: { id: number; title?: string; username?: string; type: string } };
          my_chat_member?: { chat?: { id: number; title?: string; username?: string; type: string } };
        }>;
      };

      if (!data.ok || !Array.isArray(data.result)) {
        res.json({ success: true, chats: [] });
        return;
      }

      const map = new Map<string, { id: string; title: string; type: string }>();
      for (const update of data.result) {
        const chat = update.channel_post?.chat || update.message?.chat || update.my_chat_member?.chat;
        if (chat && chat.id) {
          const idStr = String(chat.id);
          const name = chat.title || (chat.username ? `@${chat.username}` : `Chat ${idStr}`);
          map.set(idStr, {
            id: idStr,
            title: name,
            type: chat.type,
          });
        }
      }

      res.json({ success: true, chats: Array.from(map.values()) });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      res.json({ success: false, error: errorMessage, chats: [] });
    }
  });

  // Get Telegram Action Logs in Chronological Order (newest first)
  app.get('/api/telegram/logs', (_req: Request, res: Response) => {
    res.json({ success: true, logs: actionLogs });
  });

  // Clear Telegram Action Logs
  app.post('/api/telegram/clear-logs', (_req: Request, res: Response) => {
    actionLogs.length = 0;
    res.json({ success: true, clearedCount: 0 });
  });

  // Preview generated dark entry chart PNG directly (prioritizes live Axi MT5 price)
  app.get('/api/telegram/chart-preview', async (req: Request, res: Response) => {
    const symbol = (typeof req.query.symbol === 'string' ? req.query.symbol : 'XAUUSD').trim().toUpperCase();
    const timeframe = normalizeSignalTimeframe(typeof req.query.timeframe === 'string' ? req.query.timeframe : '15m');
    const axiQuote = getMt5LiveSymbolQuote(symbol);
    const reqEntry = Number(req.query.entry);
    const reqSl = Number(req.query.sl);
    const reqTp = Number(req.query.tp);
    const { tvData, chartTimeframe } = await fetchScaledChartData({
      symbol,
      preferredTimeframe: timeframe,
      referenceLevels: [reqEntry, reqSl, reqTp],
      barCount: 56,
    });
    const rec = tvData?.recommendation;
    const isLong =
      req.query.direction === 'SELL'
        ? false
        : req.query.direction === 'BUY'
          ? true
          : (rec?.score ?? 0) >= 0;

    const axiExecPrice = axiQuote ? (isLong ? axiQuote.ask : axiQuote.bid) : 0;
    const refPrice = axiExecPrice > 0 ? axiExecPrice : tvData?.price && tvData.price > 0 ? tvData.price : 3695.0;
    let entryPrice = reqEntry > 0 ? reqEntry : refPrice;
    const slDist = entryPrice * 0.0045;
    const tpDist = entryPrice * 0.009;
    let stopLoss =
      reqSl > 0
        ? reqSl
        : isLong
          ? entryPrice - slDist
          : entryPrice + slDist;
    let takeProfit =
      reqTp > 0
        ? reqTp
        : isLong
          ? entryPrice + tpDist
          : entryPrice - tpDist;

    if (axiExecPrice > 0 && reqEntry > 0) {
      const anchored = reanchorLevelsToBrokerPrice({
        direction: isLong ? 'BUY' : 'SELL',
        signalEntry: reqEntry,
        stopLoss,
        takeProfit,
        brokerPrice: axiExecPrice,
        digits: axiQuote?.digits || inferDisplayDecimals(symbol, axiExecPrice),
      });
      if (anchored.reanchored) {
        entryPrice = axiExecPrice;
        stopLoss = anchored.stopLoss;
        takeProfit = anchored.takeProfit;
      }
    }

    try {
      const png = renderTradingViewSignalChartPng({
        symbol,
        timeframe: chartTimeframe,
        isLong,
        price: entryPrice,
        changeAbs: tvData?.changeAbs ?? 0,
        changePct: tvData?.changePct ?? 0,
        entryPrice,
        stopLoss,
        takeProfit,
        bars: tvData?.bars ?? [],
        brokerLabel: axiQuote?.company || 'FP Trading',
        watermarkText: 'APM TRADING LAB',
      });

      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'no-store');
      res.send(png);
    } catch (err) {
      console.error('Failed to render chart endpoint:', err);
      res.status(500).json({ error: 'Impossibile generare il grafico TradingView' });
    }
  });

  const executeTelegramSignalBroadcast = async (
    body: SignalPayload,
    opts: { isTest: boolean; fromQueue?: boolean }
  ): Promise<{
    httpStatus: number;
    payload: {
      success: boolean;
      chatId?: string;
      messageId?: number;
      message?: string;
      error?: string;
    };
  }> => {
    const token = getTelegramToken();
    const chatId = (body.chatId && body.chatId.trim()) || bridgeConfig.channelId || DEFAULT_TELEGRAM_CHANNEL;
    if (isBlockedMidasSignalTarget(chatId)) {
      return {
        httpStatus: 403,
        payload: {
          success: false,
          chatId,
          error: 'Bloccato: il bot non può inviare segnali automatici nella sala MIDAS MARKET.',
        },
      };
    }
    const symbol = (body.symbol || 'XAUUSD').trim().toUpperCase();
    const timeframe = normalizeSignalTimeframe(body.timeframe);
    const cleanTradeId = body.tradeId?.trim();

    let resolveInflight: (msgId: number | null) => void = () => {};
    if (cleanTradeId) {
      inflightSignalMessages.set(
        cleanTradeId,
        new Promise<number | null>((resolve) => {
          resolveInflight = resolve;
        })
      );
    }

    const reservedPacingLock = !opts.isTest;
    if (reservedPacingLock) {
      pacingHistory.pendingSignalInFlight = true;
    }

    try {
      const axiQuote = getMt5LiveSymbolQuote(symbol);
      const { tvData, chartTimeframe } = await fetchScaledChartData({
        symbol,
        preferredTimeframe: timeframe,
        referenceLevels: [
          typeof body.entryPrice === 'number' ? body.entryPrice : 0,
          typeof body.stopLoss === 'number' ? body.stopLoss : 0,
          typeof body.takeProfit === 'number' ? body.takeProfit : 0,
        ],
        barCount: 56,
      });
      const rec = tvData?.recommendation;

      const explicitLong =
        body.direction === 'Rialzista' || body.direction === 'BUY'
          ? true
          : body.direction === 'Ribassista' || body.direction === 'SELL'
            ? false
            : null;
      const isLong = explicitLong !== null ? explicitLong : (rec?.score ?? 0) >= 0;

      const axiExecPrice = axiQuote ? (isLong ? axiQuote.ask : axiQuote.bid) : 0;
      const fallbackMarketPrice = tvData?.price && tvData.price > 0 ? tvData.price : 0;
      const rawBodyEntry =
        typeof body.entryPrice === 'number' && Number.isFinite(body.entryPrice) && body.entryPrice > 0
          ? body.entryPrice
          : 0;
      let entryPrice =
        rawBodyEntry > 0
          ? rawBodyEntry
          : axiExecPrice > 0
            ? axiExecPrice
            : fallbackMarketPrice > 0
              ? fallbackMarketPrice
              : 100;

      const fallbackLevels = computeWickSafeFallbackStopLoss(
        entryPrice,
        isLong,
        symbol,
        tvData?.bars ?? []
      );
      let stopLoss =
        typeof body.stopLoss === 'number' && Number.isFinite(body.stopLoss) && body.stopLoss > 0
          ? body.stopLoss
          : fallbackLevels.stopLoss;
      let takeProfit =
        typeof body.takeProfit === 'number' && Number.isFinite(body.takeProfit) && body.takeProfit > 0
          ? body.takeProfit
          : fallbackLevels.takeProfit;

      const decimals =
        axiQuote?.digits && axiQuote.digits > 0
          ? Math.min(axiQuote.digits, 5)
          : inferDisplayDecimals(symbol, axiExecPrice > 0 ? axiExecPrice : entryPrice);

      // Re-anchor Telegram signal levels to live Axi MT5 execution price so Telegram matches MT5 exactly
      if (axiExecPrice > 0 && rawBodyEntry > 0) {
        const anchored = reanchorLevelsToBrokerPrice({
          direction: isLong ? 'BUY' : 'SELL',
          signalEntry: rawBodyEntry,
          stopLoss,
          takeProfit,
          brokerPrice: axiExecPrice,
          digits: decimals,
        });
        if (anchored.reanchored) {
          entryPrice = axiExecPrice;
          stopLoss = anchored.stopLoss;
          takeProfit = anchored.takeProfit;
        }
      }

      const refLivePrice = axiExecPrice > 0 ? axiExecPrice : entryPrice;
      const entryFmt = entryPrice.toFixed(decimals);
      const slFmt = stopLoss.toFixed(decimals);
      const tpFmt = takeProfit.toFixed(decimals);

      const riskSpan = Math.abs(entryPrice - stopLoss);
      const rewardSpan = Math.abs(takeProfit - entryPrice);
      const computedRR = riskSpan > 0 ? rewardSpan / riskSpan : body.plannedRR || 2.0;
      const rrStr = (body.plannedRR && body.plannedRR > 0 ? body.plannedRR : computedRR).toFixed(1);

      const brokerName = axiQuote?.company || 'FP Trading';
      const feedLabel = axiQuote ? 'MT5 Bridge Live' : 'TradingView Live';
      const { caption, summary: openSummary } = buildTelegramOpenMessage({
        symbol,
        timeframe,
        isLong,
        entryPrice,
        stopLoss,
        takeProfit,
        decimals,
        rrStr,
        brokerName,
        feedLabel,
        rationale: body.rationale,
        openedAtIso: body.openedAtIso,
        isTest: opts.isTest,
      });

      let chartPng: Buffer | null = null;
      try {
        chartPng = renderTradingViewSignalChartPng({
          symbol,
          timeframe: chartTimeframe,
          isLong,
          price: refLivePrice,
          changeAbs: tvData?.changeAbs ?? 0,
          changePct: tvData?.changePct ?? 0,
          entryPrice,
          stopLoss,
          takeProfit,
          bars: tvData?.bars ?? [],
          brokerLabel: brokerName,
          watermarkText: 'APM TRADING LAB',
        });
      } catch {
        chartPng = null;
      }

      let apiResult: { ok: boolean; description?: string; result?: { message_id?: number } };
      if (chartPng) {
        const form = new FormData();
        form.append('chat_id', chatId);
        form.append('caption', caption);
        form.append('parse_mode', 'Markdown');
        form.append(
          'photo',
          new Blob([new Uint8Array(chartPng)], { type: 'image/png' }),
          `${symbol}_${timeframe}_entry.png`
        );
        const photoResp = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: 'POST',
          body: form,
          signal: AbortSignal.timeout(10000),
        });
        apiResult = (await photoResp.json()) as {
          ok: boolean;
          description?: string;
          result?: { message_id?: number };
        };
      } else {
        const textResp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: caption,
            parse_mode: 'Markdown',
          }),
          signal: AbortSignal.timeout(8000),
        });
        apiResult = (await textResp.json()) as {
          ok: boolean;
          description?: string;
          result?: { message_id?: number };
        };
      }

      if (!apiResult.ok) {
        if (cleanTradeId) {
          resolveInflight(null);
          inflightSignalMessages.delete(cleanTradeId);
        }
        const friendlyErr = translateTelegramError(apiResult.description);
        appendTelegramLog({
          actionType: opts.isTest ? 'TEST_SIGNAL' : 'SIGNAL_OPEN',
          symbol,
          chatId,
          status: 'ERROR',
          summary: `Errore segnale ${symbol} (${timeframe})`,
          details: friendlyErr,
        });
        return { httpStatus: 400, payload: { success: false, error: friendlyErr } };
      }

      const sentMessageId = apiResult.result?.message_id;
      if (typeof sentMessageId === 'number' && sentMessageId > 0) {
        rememberTelegramSignalMessage(cleanTradeId, chatId, symbol, isLong, sentMessageId, body.openedAtIso);
      }
      if (!opts.isTest) {
        const sentNow = Date.now();
        pacingHistory.lastGlobalSignalMs = sentNow;
        pacingHistory.lastBySymbolMs.set(symbol, sentNow);
        pacingHistory.recentSignalTimestampsMs = [
          ...pacingHistory.recentSignalTimestampsMs.filter((ts) => ts >= sentNow - 86_400_000),
          sentNow,
        ];
        if (cleanTradeId) {
          publishedTradeIds.add(cleanTradeId);
          throttledTradeIds.delete(cleanTradeId);
          if (publishedTradeIds.size > MAX_MESSAGE_REFS) {
            const oldest = publishedTradeIds.values().next().value;
            if (oldest) publishedTradeIds.delete(oldest);
          }
        }
      }
      if (cleanTradeId) {
        resolveInflight(typeof sentMessageId === 'number' ? sentMessageId : null);
        inflightSignalMessages.delete(cleanTradeId);
      }

      appendTelegramLog({
        actionType: opts.isTest ? 'TEST_SIGNAL' : 'SIGNAL_OPEN',
        symbol,
        chatId,
        status: 'SUCCESS',
        summary: openSummary,
        details: `${opts.fromQueue ? 'Da coda automatica · ' : ''}${getTelegramSourceLabel(body.source)} · ${axiQuote ? 'MT5 Bridge' : 'TradingView Live'} | SL: ${slFmt}, TP: ${tpFmt}`,
        direction: isLong ? 'Rialzista' : 'Ribassista',
        timeframe,
        entryPrice,
        stopLoss,
        takeProfit,
      });

      return {
        httpStatus: 200,
        payload: {
          success: true,
          chatId,
          messageId: sentMessageId,
          message: 'Segnale Telegram con grafico inviato!',
        },
      };
    } catch (err: unknown) {
      if (cleanTradeId) {
        resolveInflight(null);
        inflightSignalMessages.delete(cleanTradeId);
      }
      const errorMessage = err instanceof Error ? err.message : String(err);
      appendTelegramLog({
        actionType: opts.isTest ? 'TEST_SIGNAL' : 'SIGNAL_OPEN',
        symbol,
        chatId,
        status: 'ERROR',
        summary: `Errore rete durante l'invio del segnale`,
        details: errorMessage,
      });
      return { httpStatus: 500, payload: { success: false, error: errorMessage } };
    } finally {
      if (reservedPacingLock) {
        pacingHistory.pendingSignalInFlight = false;
      }
    }
  };

  function clearQueueTimer(): void {
    if (signalQueueTimer !== null) {
      clearTimeout(signalQueueTimer);
      signalQueueTimer = null;
    }
  }

  function scheduleQueuedSignalFlush(): void {
    clearQueueTimer();
    if (!bridgeConfig.enabled || !bridgeConfig.autoBroadcastSignals || queuedSignals.length === 0) {
      return;
    }

    const decision = pickNextRunnableQueuedSignal({
      queue: queuedSignals,
      nowMs: Date.now(),
      config: bridgeConfig,
      history: pacingHistory,
      closedTradeIds: closedBroadcastTradeIds,
    });

    for (let i = decision.droppedIndices.length - 1; i >= 0; i -= 1) {
      queuedSignals.splice(decision.droppedIndices[i], 1);
    }

    if (queuedSignals.length === 0) {
      return;
    }

    const delayMs =
      decision.runnableIndex >= 0 ? 150 : Math.max(1_000, decision.nextRetrySec * 1000 + 300);

    signalQueueTimer = setTimeout(() => {
      signalQueueTimer = null;
      void flushNextQueuedSignal();
    }, delayMs);
  }

  async function flushNextQueuedSignal(): Promise<void> {
    if (!bridgeConfig.enabled || !bridgeConfig.autoBroadcastSignals || queuedSignals.length === 0) {
      return;
    }

    const decision = pickNextRunnableQueuedSignal({
      queue: queuedSignals,
      nowMs: Date.now(),
      config: bridgeConfig,
      history: pacingHistory,
      closedTradeIds: closedBroadcastTradeIds,
    });

    for (let i = decision.droppedIndices.length - 1; i >= 0; i -= 1) {
      queuedSignals.splice(decision.droppedIndices[i], 1);
    }

    if (queuedSignals.length === 0) {
      return;
    }

    if (decision.runnableIndex === -1) {
      scheduleQueuedSignalFlush();
      return;
    }

    const [nextItem] = queuedSignals.splice(decision.runnableIndex, 1);
    if (nextItem && isTelegramSignalSourceAllowed(nextItem.body.source, bridgeConfig.signalSource, false)) {
      await executeTelegramSignalBroadcast(nextItem.body, { isTest: false, fromQueue: true });
    }

    if (queuedSignals.length > 0) {
      scheduleQueuedSignalFlush();
    }
  }

  // Broadcast Short Trading Signal + Clean Entry Chart Screenshot to Telegram Channel
  app.post('/api/telegram/broadcast-signal', async (req: Request, res: Response) => {
    const body: SignalPayload = (req.body || {}) as SignalPayload;
    const chatId = (body.chatId && body.chatId.trim()) || bridgeConfig.channelId || DEFAULT_TELEGRAM_CHANNEL;
    if (isBlockedMidasSignalTarget(chatId)) {
      res.status(403).json({
        success: false,
        error: 'Bloccato: il bot non può inviare segnali automatici nella sala MIDAS MARKET.',
      });
      return;
    }
    const symbol = (body.symbol || 'XAUUSD').trim().toUpperCase();
    const timeframe = normalizeSignalTimeframe(body.timeframe);
    const isTest = Boolean(body.rationale?.includes('Test segnale'));
    const cleanTradeIdForGate = body.tradeId?.trim();

    if (!isTest) {
      if (!isTelegramSignalSourceAllowed(body.source, bridgeConfig.signalSource, false)) {
        if (cleanTradeIdForGate) throttledTradeIds.add(cleanTradeIdForGate);
        res.json({
          success: true,
          throttled: true,
          message:
            bridgeConfig.signalSource === 'preview_only'
              ? 'Telegram è collegato solo ai segnali di Anteprima Bot Demo in questo momento.'
              : 'Sorgente segnale esclusa dal filtro Telegram attivo.',
        });
        return;
      }

      if (!bridgeConfig.enabled || !bridgeConfig.autoBroadcastSignals) {
        if (cleanTradeIdForGate) throttledTradeIds.add(cleanTradeIdForGate);
        res.json({
          success: true,
          throttled: true,
          message: 'Invio automatico segnali Telegram disattivato in configurazione.',
        });
        return;
      }

      const pacing = evaluateTelegramSignalPacing({
        symbol,
        nowMs: Date.now(),
        config: bridgeConfig,
        history: pacingHistory,
      });
      if (!pacing.allowed) {
        const queueKey = cleanTradeIdForGate || `${symbol}:${body.direction || 'AUTO'}`;
        const existingIdx = queuedSignals.findIndex((q) => q.key === queueKey);
        if (existingIdx >= 0) {
          queuedSignals[existingIdx] = {
            key: queueKey,
            tradeId: cleanTradeIdForGate,
            symbol,
            body,
            enqueuedAtMs: Date.now(),
          };
        } else {
          if (queuedSignals.length >= MAX_QUEUED_SIGNALS) {
            queuedSignals.shift();
          }
          queuedSignals.push({
            key: queueKey,
            tradeId: cleanTradeIdForGate,
            symbol,
            body,
            enqueuedAtMs: Date.now(),
          });
        }
        const queuePos = queuedSignals.findIndex((q) => q.key === queueKey) + 1;
        const estWaitMin = Math.max(
          1,
          Math.ceil((pacing.retryAfterSec ?? Math.max(60, bridgeConfig.minSignalIntervalMinutes * 60)) / 60) +
            Math.max(0, queuePos - 1) * Math.max(1, bridgeConfig.minSignalIntervalMinutes)
        );
        scheduleQueuedSignalFlush();
        appendTelegramLog({
          actionType: 'SIGNAL_OPEN',
          symbol,
          chatId,
          status: 'QUEUED',
          summary: `Segnale ${symbol} (${timeframe}) in coda (#${queuePos})`,
          details: `Invio automatico programmato tra ~${estWaitMin} min (1 segnale ogni ${bridgeConfig.minSignalIntervalMinutes} min).`,
        });
        res.json({
          success: true,
          queued: true,
          queuePosition: queuePos,
          queuedCount: queuedSignals.length,
          retryAfterSec: pacing.retryAfterSec,
          message: `Segnale messo in coda (#${queuePos}): invio automatico tra ~${estWaitMin} min.`,
        });
        return;
      }
    }

    const result = await executeTelegramSignalBroadcast(body, { isTest });
    if (!isTest && queuedSignals.length > 0) {
      scheduleQueuedSignalFlush();
    }
    res.status(result.httpStatus).json(result.payload);
  });

  // Broadcast Trade Close Notification with Real TradingView Movement Chart replying to the original signal message
  app.post('/api/telegram/broadcast-close', async (req: Request, res: Response) => {
    const token = getTelegramToken();
    const body: ClosePayload = (req.body || {}) as ClosePayload;
    const chatId = (body.chatId && body.chatId.trim()) || bridgeConfig.channelId || DEFAULT_TELEGRAM_CHANNEL;
    if (isBlockedMidasSignalTarget(chatId)) {
      res.status(403).json({
        success: false,
        error: 'Bloccato: il bot non può inviare chiusure automatiche nella sala MIDAS MARKET.',
      });
      return;
    }
    const symbol = (body.symbol || 'XAUUSD').trim().toUpperCase();
    const timeframe = normalizeSignalTimeframe(body.timeframe);
    const cleanCloseTradeId = body.tradeId?.trim();

    if (!isTelegramSignalSourceAllowed(body.source, bridgeConfig.signalSource, false)) {
      res.json({
        success: true,
        throttled: true,
        message:
          bridgeConfig.signalSource === 'preview_only'
            ? 'Aggiornamento chiusura filtrato: Telegram riceve solo i segnali di Anteprima Bot Demo.'
            : 'Sorgente chiusura esclusa dal filtro Telegram attivo.',
      });
      return;
    }

    if (!bridgeConfig.enabled || !bridgeConfig.autoBroadcastCloses) {
      res.json({ success: true, throttled: true, message: 'Notifiche chiusura Telegram disattivate.' });
      return;
    }

    if (cleanCloseTradeId) {
      // Remove from pending open queue if the trade closed before its queued open slot arrived
      const pendingIdx = queuedSignals.findIndex((q) => q.tradeId === cleanCloseTradeId);
      if (pendingIdx >= 0) {
        queuedSignals.splice(pendingIdx, 1);
      }

      const inflightOpen = inflightSignalMessages.get(cleanCloseTradeId);
      if (inflightOpen) {
        await Promise.race([
          inflightOpen,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
        ]);
      }
      if (closedBroadcastTradeIds.has(cleanCloseTradeId)) {
        res.json({
          success: true,
          throttled: true,
          message: 'Aggiornamento chiusura già notificato su Telegram.',
        });
        return;
      }
      closedBroadcastTradeIds.add(cleanCloseTradeId);
      if (closedBroadcastTradeIds.size > MAX_MESSAGE_REFS) {
        const oldest = closedBroadcastTradeIds.values().next().value;
        if (oldest) closedBroadcastTradeIds.delete(oldest);
      }
      throttledTradeIds.delete(cleanCloseTradeId);
      publishedTradeIds.delete(cleanCloseTradeId);
    }

    const { message, pnlPctStr, pipsStr, pnlEurStr, isLong, isProfit, isLoss } = buildTelegramCloseMessage(body);

    const replyRef = await resolveSignalReplyRef(body.tradeId, chatId, symbol, isLong);
    const replyToMessageId = replyRef.messageId;
    const effectiveOpenedAtIso = body.openedAtIso || replyRef.openedAtIso;
    const effectiveClosedAtIso = body.closedAtIso || new Date().toISOString();
    const preferredCloseTf = selectCloseChartTimeframe(timeframe, effectiveOpenedAtIso, effectiveClosedAtIso);

    const { tvData, chartTimeframe: closeChartTf } = await fetchScaledChartData({
      symbol,
      preferredTimeframe: preferredCloseTf,
      referenceLevels: [
        body.entryPrice,
        body.exitPrice,
        typeof body.stopLoss === 'number' ? body.stopLoss : 0,
        typeof body.takeProfit === 'number' ? body.takeProfit : 0,
      ],
      barCount: 72,
    });
    const axiQuote = getMt5LiveSymbolQuote(symbol);

    const entryPrice = Number.isFinite(body.entryPrice) && body.entryPrice > 0 ? body.entryPrice : tvData?.price || 100;
    const exitPrice = Number.isFinite(body.exitPrice) && body.exitPrice > 0 ? body.exitPrice : entryPrice;
    const stopLoss = typeof body.stopLoss === 'number' && Number.isFinite(body.stopLoss) && body.stopLoss > 0 ? body.stopLoss : 0;
    const takeProfit = typeof body.takeProfit === 'number' && Number.isFinite(body.takeProfit) && body.takeProfit > 0 ? body.takeProfit : 0;

    let closeChartPng: Buffer | null = null;
    try {
      closeChartPng = renderTradingViewSignalChartPng({
        symbol,
        timeframe: closeChartTf,
        isLong,
        price: exitPrice,
        changeAbs: tvData?.changeAbs ?? exitPrice - entryPrice,
        changePct: tvData?.changePct ?? 0,
        entryPrice,
        stopLoss,
        takeProfit,
        bars: tvData?.bars ?? [],
        brokerLabel: axiQuote?.company || 'FP Trading',
        watermarkText: 'APM TRADING LAB',
        openedAtIso: effectiveOpenedAtIso,
        closedAtIso: effectiveClosedAtIso,
        closeSummary: {
          exitPrice,
          status: body.status,
          pnlPctStr,
          pipsStr,
          pnlEurStr,
          isProfit,
          isLoss,
        },
      });
    } catch {
      closeChartPng = null;
    }

    try {
      let json: { ok: boolean; description?: string };
      if (closeChartPng) {
        const form = new FormData();
        form.append('chat_id', chatId);
        form.append('caption', message);
        form.append('parse_mode', 'Markdown');
        if (replyToMessageId) {
          form.append('reply_to_message_id', String(replyToMessageId));
          form.append('allow_sending_without_reply', 'true');
        }
        form.append(
          'photo',
          new Blob([new Uint8Array(closeChartPng)], { type: 'image/png' }),
          `${symbol}_${closeChartTf}_close.png`
        );
        const resp = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: 'POST',
          body: form,
          signal: AbortSignal.timeout(10000),
        });
        json = (await resp.json()) as { ok: boolean; description?: string };
      } else {
        const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: message,
            parse_mode: 'Markdown',
            ...(replyToMessageId
              ? {
                  reply_to_message_id: replyToMessageId,
                  allow_sending_without_reply: true,
                }
              : {}),
          }),
          signal: AbortSignal.timeout(8000),
        });
        json = (await resp.json()) as { ok: boolean; description?: string };
      }

      if (!json.ok) {
        const friendlyErr = translateTelegramError(json.description);
        appendTelegramLog({
          actionType: 'TRADE_CLOSE',
          symbol,
          chatId,
          status: 'ERROR',
          summary: `Chiusura ${symbol} (${body.status}) fallita`,
          details: friendlyErr,
        });
        res.status(400).json({ success: false, error: friendlyErr });
        return;
      }

      appendTelegramLog({
        actionType: 'TRADE_CLOSE',
        symbol,
        chatId,
        status: 'SUCCESS',
        summary: `Chiusura ${symbol} ${body.status} (${pnlPctStr} · ${pipsStr})`,
        details: `${getTelegramSourceLabel(body.source)} · Grafico + esito trasmessi a ${chatId}. P&L: ${pnlEurStr}`,
        direction: isLong ? 'Rialzista' : 'Ribassista',
        timeframe,
        entryPrice,
        ...(stopLoss > 0 ? { stopLoss } : {}),
        ...(takeProfit > 0 ? { takeProfit } : {}),
      });
      res.json({ success: true, message: 'Chiusura operazione con grafico notificata su Telegram' });
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : String(err);
      appendTelegramLog({
        actionType: 'TRADE_CLOSE',
        symbol,
        chatId,
        status: 'ERROR',
        summary: `Errore rete notifica chiusura ${symbol}`,
        details: errMessage,
      });
      res.status(500).json({ success: false, error: errMessage });
    }
  });

  // Broadcast Short Daily Recap
  app.post('/api/telegram/broadcast-daily', async (req: Request, res: Response) => {
    const token = getTelegramToken();
    const body: DailyReportPayload = (req.body || {}) as DailyReportPayload;
    const chatId = (body.chatId && body.chatId.trim()) || bridgeConfig.channelId || DEFAULT_TELEGRAM_CHANNEL;
    if (isBlockedMidasSignalTarget(chatId)) {
      res.status(403).json({
        success: false,
        error: 'Bloccato: il bot non può inviare report automatici nella sala MIDAS MARKET.',
      });
      return;
    }

    const netSign = body.netPnlEur >= 0 ? '+' : '';
    const message = buildTelegramDailyReportMessage(body);

    try {
      const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: 'Markdown' }),
        signal: AbortSignal.timeout(8000),
      });
      const json = (await resp.json()) as { ok: boolean; description?: string };
      if (!json.ok) {
        const friendlyErr = translateTelegramError(json.description);
        appendTelegramLog({
          actionType: 'DAILY_REPORT',
          symbol: 'DAILY',
          chatId,
          status: 'ERROR',
          summary: `Resoconto giornaliero non inviato`,
          details: friendlyErr,
        });
        res.status(400).json({ success: false, error: friendlyErr });
        return;
      }

      appendTelegramLog({
        actionType: 'DAILY_REPORT',
        symbol: 'DAILY',
        chatId,
        status: 'SUCCESS',
        summary: `Report inviato (${body.totalTrades} trade, ${netSign}${body.netPnlEur.toFixed(2)} €)`,
        details: `Trasmesso a ${chatId}`,
      });
      res.json({ success: true, message: 'Resoconto giornaliero notificato su Telegram' });
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : String(err);
      appendTelegramLog({
        actionType: 'DAILY_REPORT',
        symbol: 'DAILY',
        chatId,
        status: 'ERROR',
        summary: `Errore invio resoconto giornaliero`,
        details: errMessage,
      });
      res.status(500).json({ success: false, error: errMessage });
    }
  });

  // Public Read-Only Signal Room Feed (kept for backwards compatibility)
  app.get('/api/telegram/public-feed', (_req: Request, res: Response) => {
    const channelHandle = bridgeConfig.channelId || DEFAULT_TELEGRAM_CHANNEL;
    res.json({
      channelHandle,
      joinUrl: buildTelegramJoinUrl(channelHandle),
      autoBroadcastEnabled: bridgeConfig.enabled && bridgeConfig.autoBroadcastSignals,
      signals: buildPublicTelegramFeed(actionLogs, 20),
    });
  });

  // MIDAS MARKET Telegram onboarding bot (verification & invite delivery ONLY — never sends signals)
  registerMidasBotRoutes(app, getTelegramToken);
}
