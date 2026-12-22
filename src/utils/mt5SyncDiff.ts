import type {
  MarketAsset,
  Mt5BridgeStatus,
  Mt5CommandAction,
  OwnerBotTrade,
} from '../types/trading';
import { syncAssetWithLiveData } from './liveMarketSync';
import {
  DEFAULT_MAX_STALE_MS,
  MAX_TICK_JUMP_PCT_BY_CATEGORY,
  isAssetExplicitlyDisabled,
  validatePriceTick,
} from './marketGuard';

export interface Mt5TradeSyncCommandInput {
  action: Mt5CommandAction;
  tradeRefId: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  lots: number;
  stopLoss: number;
  takeProfit: number;
  entryPrice?: number;
  plannedRR?: number;
}

export function normalizeOrderDirection(dir: unknown): 'BUY' | 'SELL' {
  if (typeof dir === 'string') {
    const s = dir.trim().toUpperCase();
    if (s === 'SELL' || s === 'RIBASSISTA' || s === 'SHORT') return 'SELL';
    if (s === 'BUY' || s === 'RIALZISTA' || s === 'LONG') return 'BUY';
  }
  return 'BUY';
}

export function diffBotTradesForMt5(
  prevTrades: OwnerBotTrade[],
  nextTrades: OwnerBotTrade[]
): Mt5TradeSyncCommandInput[] {
  const prevById = new Map(prevTrades.map((t) => [t.id, t]));
  const commands: Mt5TradeSyncCommandInput[] = [];

  for (const nextTrade of nextTrades) {
    const prevTrade = prevById.get(nextTrade.id);
    const direction = normalizeOrderDirection(nextTrade.direction);

    if (!prevTrade) {
      if (nextTrade.status === 'OPEN') {
        commands.push({
          action: 'OPEN',
          tradeRefId: nextTrade.id,
          symbol: nextTrade.symbol,
          direction,
          lots: nextTrade.lots,
          stopLoss: nextTrade.stopLoss,
          takeProfit: nextTrade.takeProfit,
          entryPrice: nextTrade.entryPrice,
          plannedRR: nextTrade.plannedRR,
        });
      }
      continue;
    }

    if (prevTrade.status === 'OPEN' && nextTrade.status !== 'OPEN') {
      commands.push({
        action: 'CLOSE',
        tradeRefId: nextTrade.id,
        symbol: nextTrade.symbol,
        direction,
        lots: nextTrade.lots,
        stopLoss: nextTrade.stopLoss,
        takeProfit: nextTrade.takeProfit,
        entryPrice: nextTrade.exitPrice || nextTrade.entryPrice,
      });
      continue;
    }

    if (
      prevTrade.status === 'OPEN' &&
      nextTrade.status === 'OPEN' &&
      (prevTrade.stopLoss !== nextTrade.stopLoss ||
        prevTrade.takeProfit !== nextTrade.takeProfit)
    ) {
      commands.push({
        action: 'MODIFY',
        tradeRefId: nextTrade.id,
        symbol: nextTrade.symbol,
        direction,
        lots: nextTrade.lots,
        stopLoss: nextTrade.stopLoss,
        takeProfit: nextTrade.takeProfit,
        entryPrice: nextTrade.entryPrice,
        plannedRR: nextTrade.plannedRR,
      });
    }
  }

  return commands;
}

/**
 * Overlays connected MT5 live broker prices (both EA Bridge & MetaApi Cloud)
 * onto MarketAssets, also shifting attached candle OHLC by the broker basis
 * (within 5% sanity range) so EMA, swing highs/lows, and wick-based SL/TP
 * align identically with MT5.
 */
export function applyMt5BrokerQuotesToAssets(
  assets: MarketAsset[],
  mt5Status: Mt5BridgeStatus | null | undefined
): MarketAsset[] {
  const mappings = mt5Status?.siteSymbolMappings;
  if (!mt5Status?.connected || !mappings || mappings.length === 0) {
    return assets;
  }

  const mappingByAppSym = new Map(mappings.map((m) => [m.appSymbol.toUpperCase(), m]));
  let modified = false;

  const synced = assets.map((asset) => {
    if (isAssetExplicitlyDisabled(asset.symbol) || asset.feedStatus === 'DISABLED') {
      return asset;
    }
    const m = mappingByAppSym.get(asset.symbol.toUpperCase());
    if (!m || m.bid <= 0 || m.ask <= 0) return asset;

    const digits = m.digits > 0 ? m.digits : asset.decimals;
    const brokerMid = Number(((m.bid + m.ask) / 2).toFixed(digits));
    if (!Number.isFinite(brokerMid) || brokerMid <= 0) return asset;

    const tickIso = m.lastTickIso || new Date().toISOString();
    const tickMs = Date.parse(tickIso);
    const sanity = validatePriceTick({
      symbol: asset.symbol,
      category: asset.category,
      price: brokerMid,
      timestampMs: Number.isFinite(tickMs) ? tickMs : Date.now(),
      maxStaleMs: DEFAULT_MAX_STALE_MS,
    });
    if (!sanity.valid) return asset;

    const maxRelDiff = Math.max(
      0.01,
      (MAX_TICK_JUMP_PCT_BY_CATEGORY[asset.category] ?? 2) / 100
    );
    const relDiff = asset.price > 0 ? Math.abs(brokerMid - asset.price) / asset.price : 0;
    if (relDiff <= 0.00005 || relDiff > maxRelDiff) return asset;

    modified = true;
    const baseBars = asset.bars ?? [];
    let shiftedBars = baseBars;
    if (baseBars.length > 0) {
      const lastClose = baseBars[baseBars.length - 1]?.close ?? 0;
      const barDiff = lastClose > 0 ? brokerMid - lastClose : 0;
      if (lastClose > 0 && Math.abs(barDiff) / brokerMid <= maxRelDiff) {
        shiftedBars = baseBars.map((b) => ({
          ...b,
          open: b.open + barDiff,
          high: b.high + barDiff,
          low: b.low + barDiff,
          close: b.close + barDiff,
        }));
      }
    }

    return syncAssetWithLiveData(asset, {
      price: brokerMid,
      changePct24h: asset.changePct24h,
      bars: shiftedBars.length >= 15 ? shiftedBars : undefined,
      fetchedAtIso: tickIso,
      source: 'mt5',
    });
  });

  return modified ? synced : assets;
}

/**
 * Reconciles open site bot trades with actual MT5 broker execution fills & re-anchored SL/TP
 * from live openPositions and recent OPEN commands so the UI never diverges from MT5.
 */
export function reconcileBotTradesWithMt5(
  trades: OwnerBotTrade[],
  mt5Status: Mt5BridgeStatus | null | undefined
): { trades: OwnerBotTrade[]; changedTrades: OwnerBotTrade[] } {
  if (!mt5Status || trades.length === 0) {
    return { trades, changedTrades: [] };
  }

  const openCmdByTradeRef = new Map(
    (mt5Status.recentCommands ?? [])
      .filter((c) => c.action === 'OPEN' && c.tradeRefId)
      .map((c) => [c.tradeRefId, c])
  );
  const openPosByComment = new Map(
    (mt5Status.account?.openPositions ?? [])
      .filter((p) => Boolean(p.comment))
      .map((p) => [p.comment, p])
  );
  const openPosByTicket = new Map(
    (mt5Status.account?.openPositions ?? [])
      .filter((p) => Boolean(p.ticket))
      .map((p) => [p.ticket, p])
  );

  const changedTrades: OwnerBotTrade[] = [];
  const nextTrades = trades.map((trade) => {
    if (trade.status !== 'OPEN') return trade;

    const cmd = openCmdByTradeRef.get(trade.id);
    const pos =
      (cmd?.commentTag ? openPosByComment.get(cmd.commentTag) : undefined) ??
      (cmd?.ticket ? openPosByTicket.get(cmd.ticket) : undefined);

    const brokerEntry =
      pos && pos.openPrice > 0
        ? pos.openPrice
        : cmd && cmd.executedPrice > 0
          ? cmd.executedPrice
          : cmd && cmd.referenceEntryPrice && cmd.referenceEntryPrice > 0
            ? cmd.referenceEntryPrice
            : 0;
    const brokerSl =
      pos && pos.sl > 0 ? pos.sl : cmd && cmd.stopLoss > 0 ? cmd.stopLoss : 0;
    const brokerTp =
      pos && pos.tp > 0 ? pos.tp : cmd && cmd.takeProfit > 0 ? cmd.takeProfit : 0;

    if (brokerEntry <= 0) return trade;

    // Sanity check: never overwrite if broker price belongs to a different instrument (>5% gap)
    if (trade.entryPrice > 0 && Math.abs(brokerEntry - trade.entryPrice) / trade.entryPrice > 0.05) {
      return trade;
    }

    const isLong = normalizeOrderDirection(trade.direction) === 'BUY';
    const nextEntry = brokerEntry;
    const nextSl =
      brokerSl > 0 && ((isLong && brokerSl < nextEntry) || (!isLong && brokerSl > nextEntry))
        ? brokerSl
        : trade.stopLoss;
    const nextTp =
      brokerTp > 0 && ((isLong && brokerTp > nextEntry) || (!isLong && brokerTp < nextEntry))
        ? brokerTp
        : trade.takeProfit;

    const eps = Math.max(1e-5, nextEntry * 1e-6);
    const changed =
      Math.abs(nextEntry - trade.entryPrice) > eps ||
      Math.abs(nextSl - trade.stopLoss) > eps ||
      Math.abs(nextTp - trade.takeProfit) > eps;

    if (!changed) return trade;

    const riskDist = Math.abs(nextEntry - nextSl);
    const rewardDist = Math.abs(nextTp - nextEntry);
    const nextRR =
      riskDist > 0 && rewardDist > 0
        ? Number((rewardDist / riskDist).toFixed(2))
        : trade.plannedRR;

    const updated: OwnerBotTrade = {
      ...trade,
      entryPrice: nextEntry,
      stopLoss: nextSl,
      takeProfit: nextTp,
      plannedRR: nextRR,
    };
    changedTrades.push(updated);
    return updated;
  });

  return {
    trades: changedTrades.length > 0 ? nextTrades : trades,
    changedTrades,
  };
}
