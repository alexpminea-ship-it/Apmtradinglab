import type { OwnerBotState } from '../types/trading';

export interface TelegramActionLogItem {
  id: string;
  timestampIso: string;
  actionType: 'SIGNAL_OPEN' | 'TRADE_CLOSE' | 'DAILY_REPORT' | 'TEST_SIGNAL';
  symbol: string;
  chatId: string;
  status: 'SUCCESS' | 'ERROR' | 'THROTTLED' | 'QUEUED';
  details: string;
  summary: string;
}

export type TelegramSignalSource = 'preview_only' | 'owner_bots' | 'all';
export type TelegramBroadcastSource = 'preview_bot' | 'owner_primary' | 'gold_committee';

export interface TelegramConfigState {
  enabled: boolean;
  channelId: string;
  autoBroadcastSignals: boolean;
  autoBroadcastCloses: boolean;
  autoBroadcastDaily: boolean;
  signalSource?: TelegramSignalSource;
  minSignalIntervalMinutes?: number;
  symbolCooldownMinutes?: number;
  maxSignalsPerHour?: number;
  maxSignalsPerDay?: number;
}

export interface TelegramStatusResponse {
  connected: boolean;
  botUsername?: string;
  botName?: string;
  tokenMasked?: string;
  config?: TelegramConfigState;
  queuedCount?: number;
  error?: string;
}

export interface DiscoveredTelegramChat {
  id: string;
  title: string;
  type: string;
}

async function safeJsonFromResponse<T>(res: Response): Promise<{ ok: boolean; data?: T; rawText: string }> {
  const rawText = await res.text().catch(() => '');
  if (!rawText) {
    return { ok: false, rawText: '' };
  }
  try {
    const parsed = JSON.parse(rawText) as T;
    return { ok: true, data: parsed, rawText };
  } catch {
    return { ok: false, rawText };
  }
}

export async function fetchTelegramStatus(): Promise<TelegramStatusResponse> {
  try {
    const res = await fetch('/api/telegram/status', { cache: 'no-store' });
    const parsed = await safeJsonFromResponse<TelegramStatusResponse>(res);
    if (!res.ok || !parsed.ok || !parsed.data) {
      return {
        connected: false,
        error: parsed.rawText || `Server error (${res.status})`,
      };
    }
    return parsed.data;
  } catch (err) {
    return { connected: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function updateTelegramConfig(
  patch: Partial<TelegramConfigState>
): Promise<TelegramConfigState> {
  const res = await fetch('/api/telegram/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const parsed = await safeJsonFromResponse<{ success: boolean; config?: TelegramConfigState; error?: string }>(res);
  if (!res.ok || !parsed.ok || !parsed.data?.config) {
    throw new Error(parsed.data?.error || parsed.rawText || `Errore salvataggio configurazione Telegram (${res.status})`);
  }
  return parsed.data.config;
}

export async function detectTelegramChats(): Promise<DiscoveredTelegramChat[]> {
  try {
    const res = await fetch('/api/telegram/detect-chat', { cache: 'no-store' });
    const parsed = await safeJsonFromResponse<{ success: boolean; chats?: DiscoveredTelegramChat[] }>(res);
    if (!res.ok || !parsed.ok || !parsed.data) return [];
    return parsed.data.chats || [];
  } catch {
    return [];
  }
}

export async function fetchTelegramLogs(): Promise<TelegramActionLogItem[]> {
  try {
    const res = await fetch('/api/telegram/logs', { cache: 'no-store' });
    const parsed = await safeJsonFromResponse<{ success: boolean; logs?: TelegramActionLogItem[] }>(res);
    if (!res.ok || !parsed.ok || !parsed.data) return [];
    return parsed.data.logs || [];
  } catch {
    return [];
  }
}

export async function clearTelegramLogs(): Promise<void> {
  await fetch('/api/telegram/clear-logs', { method: 'POST' }).catch(() => undefined);
}

export async function broadcastTelegramSignal(payload: {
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
}): Promise<{ success: boolean; message?: string; error?: string; throttled?: boolean }> {
  try {
    const res = await fetch('/api/telegram/broadcast-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await safeJsonFromResponse<{ success: boolean; message?: string; error?: string }>(res);
    if (!parsed.ok || !parsed.data) {
      return { success: false, error: parsed.rawText || `Errore server HTTP ${res.status}` };
    }
    return parsed.data;
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function broadcastTelegramClose(payload: {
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
}): Promise<{ success: boolean; message?: string; error?: string; throttled?: boolean }> {
  try {
    const res = await fetch('/api/telegram/broadcast-close', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await safeJsonFromResponse<{ success: boolean; message?: string; error?: string }>(res);
    if (!parsed.ok || !parsed.data) {
      return { success: false, error: parsed.rawText || `Errore server HTTP ${res.status}` };
    }
    return parsed.data;
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function broadcastTelegramDailyReport(payload: {
  dateStr?: string;
  totalTrades: number;
  wins: number;
  losses: number;
  netPnlEur: number;
  winRatePct: number;
  chatId?: string;
}): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch('/api/telegram/broadcast-daily', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await safeJsonFromResponse<{ success: boolean; message?: string; error?: string }>(res);
    if (!parsed.ok || !parsed.data) {
      return { success: false, error: parsed.rawText || `Errore server HTTP ${res.status}` };
    }
    return parsed.data;
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function formatTelegramTradeId(
  tradeId: string,
  source: TelegramBroadcastSource
): string {
  return source === 'preview_bot' ? `preview:${tradeId}` : tradeId;
}

export function broadcastBotTradesDiffToTelegram(
  prevState: OwnerBotState,
  nextState: OwnerBotState,
  source: TelegramBroadcastSource = 'owner_primary'
): void {
  const prevById = new Map(prevState.trades.map((t) => [t.id, t]));

  const newOpens = nextState.trades.filter(
    (t) => t.status === 'OPEN' && !prevById.has(t.id)
  );
  if (newOpens.length > 0) {
    void (async () => {
      for (const tr of newOpens) {
        await broadcastTelegramSignal({
          tradeId: formatTelegramTradeId(tr.id, source),
          source,
          symbol: tr.symbol,
          market: tr.market,
          timeframe: tr.timeframe,
          direction: tr.direction,
          entryPrice: tr.entryPrice,
          stopLoss: tr.stopLoss,
          takeProfit: tr.takeProfit,
          plannedRR: tr.plannedRR,
          lots: tr.lots,
          riskEur: tr.riskEur,
          rationale: tr.rationale,
          openedAtIso: tr.openedAtIso,
        });
      }
    })();
  }

  const newlyClosed = nextState.trades.filter((t) => {
    if (t.status === 'OPEN') return false;
    const prev = prevById.get(t.id);
    return prev ? prev.status === 'OPEN' : false;
  });

  if (newlyClosed.length > 0) {
    const baseCapital =
      prevState.cashBalanceEur > 0
        ? prevState.cashBalanceEur
        : prevState.config.initialCapitalEur > 0
          ? prevState.config.initialCapitalEur
          : 10;

    for (const tr of newlyClosed) {
      const rawPct = Number(((tr.pnlEur / Math.max(1, baseCapital)) * 100).toFixed(2));
      const pnlPct = Object.is(rawPct, -0) ? 0 : rawPct;
      const cleanPnl = Object.is(tr.pnlEur, -0) ? 0 : tr.pnlEur;
      const cleanPips =
        cleanPnl < 0 && tr.pips > 0
          ? -Math.abs(tr.pips)
          : cleanPnl > 0 && tr.pips < 0
            ? Math.abs(tr.pips)
            : Object.is(tr.pips, -0)
              ? 0
              : tr.pips;
      void broadcastTelegramClose({
        tradeId: formatTelegramTradeId(tr.id, source),
        source,
        symbol: tr.symbol,
        timeframe: tr.timeframe,
        direction: tr.direction,
        entryPrice: tr.entryPrice,
        exitPrice: tr.exitPrice,
        stopLoss: tr.stopLoss,
        takeProfit: tr.takeProfit,
        status: tr.status as 'TP_HIT' | 'SL_HIT' | 'CLOSED_MANUAL',
        pnlEur: cleanPnl,
        pnlPct,
        pips: cleanPips,
        openedAtIso: tr.openedAtIso,
        closedAtIso: tr.closedAtIso,
      });
    }
  }
}

