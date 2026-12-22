import type { OwnerBotState, OwnerBotTrade } from '../types/trading.ts';

function parseTradeIsoMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Deduplicates Bot Demo trades strictly by stable `id`.
 * When duplicate IDs appear:
 * - Closed trade status (`TP_HIT` / `SL_HIT` / `CLOSED_MANUAL`) always wins over `OPEN`.
 * - Otherwise the entry with the newer `closedAtIso` or `openedAtIso` wins.
 * As a secondary invariant against race conditions creating two OPEN rows for the
 * exact same symbol, only the newest OPEN row per symbol is kept.
 */
export function dedupeBotTradesById(trades: OwnerBotTrade[]): OwnerBotTrade[] {
  if (!Array.isArray(trades) || trades.length === 0) return [];

  const byId = new Map<string, OwnerBotTrade>();
  for (const trade of trades) {
    if (!trade || typeof trade.id !== 'string' || !trade.id.trim()) continue;
    const key = trade.id.trim();
    const prev = byId.get(key);
    if (!prev) {
      byId.set(key, { ...trade, id: key });
      continue;
    }

    const prevClosed = prev.status !== 'OPEN';
    const nextClosed = trade.status !== 'OPEN';
    if (nextClosed && !prevClosed) {
      byId.set(key, { ...trade, id: key });
      continue;
    }
    if (prevClosed && !nextClosed) {
      continue;
    }

    const prevTs = Math.max(parseTradeIsoMs(prev.closedAtIso), parseTradeIsoMs(prev.openedAtIso));
    const nextTs = Math.max(parseTradeIsoMs(trade.closedAtIso), parseTradeIsoMs(trade.openedAtIso));
    if (nextTs >= prevTs) {
      byId.set(key, { ...trade, id: key });
    }
  }

  const ordered = Array.from(byId.values()).sort((a, b) => {
    const diff = parseTradeIsoMs(b.openedAtIso) - parseTradeIsoMs(a.openedAtIso);
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id);
  });

  // Secondary guard: guarantee at most one OPEN row per symbol.
  const seenOpenSymbols = new Set<string>();
  const finalTrades: OwnerBotTrade[] = [];
  for (const trade of ordered) {
    if (trade.status === 'OPEN') {
      const sym = trade.symbol.trim().toUpperCase();
      if (seenOpenSymbols.has(sym)) {
        continue;
      }
      seenOpenSymbols.add(sym);
    }
    finalTrades.push(trade);
  }

  return finalTrades;
}

/**
 * Reconciles an incoming Bot Demo state against the previously visible state so
 * transient empty/partial live snapshots never wipe closed journal history or
 * create duplicate rows. Only an explicit Owner reset (reset timestamp advanced
 * or `allowEmptyReset: true`) may clear journal history.
 */
export function reconcileBotStateIntegrity(
  incoming: OwnerBotState,
  previous?: OwnerBotState | null,
  options?: { allowEmptyReset?: boolean }
): OwnerBotState {
  const dedupedIncoming = dedupeBotTradesById(incoming.trades);

  const isExplicitReset =
    Boolean(options?.allowEmptyReset) ||
    (previous &&
      incoming.totalScans < previous.totalScans &&
      dedupedIncoming.length === 0 &&
      Math.abs(incoming.cashBalanceEur - incoming.config.initialCapitalEur) < 0.01);

  if (!previous || isExplicitReset) {
    return {
      ...incoming,
      trades: dedupedIncoming,
    };
  }

  // Merge closed trades from previous state if they were transiently omitted
  // from a partial snapshot while totalScans did not reset.
  const mergedMap = new Map<string, OwnerBotTrade>();
  for (const t of dedupedIncoming) {
    mergedMap.set(t.id, t);
  }

  const prevClosed = previous.trades.filter((t) => t.status !== 'OPEN');
  for (const t of prevClosed) {
    if (!mergedMap.has(t.id)) {
      mergedMap.set(t.id, t);
    }
  }

  const reconciledTrades = dedupeBotTradesById(Array.from(mergedMap.values())).slice(0, 250);
  return {
    ...incoming,
    trades: reconciledTrades,
  };
}

/**
 * Strict equity accounting invariant:
 * `equity = cashBalance + sum(floating P&L of OPEN trades)`.
 */
export function computeReconciledEquity(
  cashBalanceEur: number,
  openPositions: ReadonlyArray<{ floatingPnlEur: number }>
): { balanceEur: number; floatingPnlEur: number; equityEur: number } {
  const balanceEur = Number((Number.isFinite(cashBalanceEur) ? cashBalanceEur : 0).toFixed(2));
  const rawFloating = openPositions.reduce(
    (sum, p) => sum + (Number.isFinite(p.floatingPnlEur) ? p.floatingPnlEur : 0),
    0
  );
  const floatingPnlEur = Number(rawFloating.toFixed(2));
  const equityEur = Number((balanceEur + floatingPnlEur).toFixed(2));
  return { balanceEur, floatingPnlEur, equityEur };
}
