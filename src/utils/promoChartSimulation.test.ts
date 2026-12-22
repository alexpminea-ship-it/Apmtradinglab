import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildTradeScenarioSeries } from './promoChartSimulation.ts';
import type { PromoAssetContext } from './promoStudioEngine.ts';

const SHORT_GOLD: PromoAssetContext = {
  symbol: 'XAUUSD',
  price: 3657.9,
  changePct: -1.01,
  timeframe: '15m',
  isBullish: false,
  entry: 3657.9,
  stopLoss: 3750.52,
  takeProfit: 3463.4,
  rrStr: '1:2.1',
};

const LONG_EUR: PromoAssetContext = {
  symbol: 'EURUSD',
  price: 1.0845,
  changePct: 0.42,
  timeframe: '1H',
  isBullish: true,
  entry: 1.0845,
  stopLoss: 1.0815,
  takeProfit: 1.0905,
  rrStr: '1:2.0',
};

describe('promoChartSimulation trade outcomes', () => {
  it('fits Entry, SL, and TP cleanly inside Y bounds and physically reaches TP on SHORT trades', () => {
    const series = buildTradeScenarioSeries(SHORT_GOLD, undefined, 'tp_hit');
    assert.ok(series.minPrice < SHORT_GOLD.takeProfit, 'minPrice must leave room below TP');
    assert.ok(series.maxPrice > SHORT_GOLD.stopLoss, 'maxPrice must leave room above SL');
    assert.equal(series.hitType, 'tp');
    assert.ok(series.hitBarIndex !== null && series.hitBarIndex > series.entryBarIndex);

    const hitBar = series.bars[series.hitBarIndex!];
    assert.ok(
      hitBar.low <= SHORT_GOLD.takeProfit,
      `SHORT TP hit candle (${hitBar.low}) must touch/cross TP (${SHORT_GOLD.takeProfit})`
    );
    const lastBar = series.bars[series.bars.length - 1];
    assert.ok(
      lastBar.close < SHORT_GOLD.takeProfit,
      'Final candle must finish decisively past TP, not stalled at break-even'
    );
  });

  it('physically reaches SL on sl_hit trades for disciplined risk management demos', () => {
    const series = buildTradeScenarioSeries(LONG_EUR, undefined, 'sl_hit');
    assert.ok(series.minPrice < LONG_EUR.stopLoss);
    assert.ok(series.maxPrice > LONG_EUR.takeProfit);
    assert.equal(series.hitType, 'sl');
    assert.ok(series.hitBarIndex !== null && series.hitBarIndex > series.entryBarIndex);

    const hitBar = series.bars[series.hitBarIndex!];
    assert.ok(
      hitBar.low <= LONG_EUR.stopLoss,
      `LONG SL hit candle (${hitBar.low}) must touch/cross SL (${LONG_EUR.stopLoss})`
    );
  });

  it('keeps tight live bars aligned to Entry while preserving exact SL/TP chart framing', () => {
    const tightLiveBars = Array.from({ length: 16 }, (_, i) => ({
      time: 1700000000 + i * 900,
      timeLabel: `10:${String(i).padStart(2, '0')}`,
      open: 3655 + (i % 3),
      high: 3662 + (i % 4),
      low: 3649 + (i % 3),
      close: 3657 + (i % 2),
      volume: 100 + i * 5,
    }));
    const series = buildTradeScenarioSeries(SHORT_GOLD, tightLiveBars, 'tp_hit');
    assert.equal(series.hasLiveHistory, true);
    assert.equal(series.bars[series.entryBarIndex].close, SHORT_GOLD.entry);
    assert.ok(series.minPrice < SHORT_GOLD.takeProfit);
    assert.ok(series.maxPrice > SHORT_GOLD.stopLoss);
    assert.equal(series.hitType, 'tp');
  });

  it('supports setup_only mode with zero projection candles appended', () => {
    const series = buildTradeScenarioSeries(LONG_EUR, undefined, 'setup_only');
    assert.equal(series.hitBarIndex, null);
    assert.equal(series.hitType, null);
    assert.ok(series.bars.every((b) => !b.isProjection));
    assert.ok(series.minPrice < LONG_EUR.stopLoss);
    assert.ok(series.maxPrice > LONG_EUR.takeProfit);
  });
});
