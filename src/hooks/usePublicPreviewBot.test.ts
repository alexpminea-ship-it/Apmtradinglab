import assert from 'node:assert/strict';
import test from 'node:test';
import { MARKET_ASSETS } from '../data/marketData.ts';
import {
  computeBotLiveMetrics,
  stepAutonomousBotCycle,
} from '../utils/ownerBotEngine.ts';
import {
  createInitialPublicPreviewBotState,
  PUBLIC_PREVIEW_BOT_STORAGE_KEY,
  PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR,
} from './usePublicPreviewBot.ts';

test('createInitialPublicPreviewBotState starts active with isolated demo capital and storage key', () => {
  const state = createInitialPublicPreviewBotState();
  assert.equal(state.active, true);
  assert.equal(state.config.initialCapitalEur, PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR);
  assert.equal(state.cashBalanceEur, PUBLIC_PREVIEW_DEFAULT_CAPITAL_EUR);
  assert.equal(PUBLIC_PREVIEW_BOT_STORAGE_KEY, 'apm_public_preview_bot_v1');
  assert.equal(state.trades.length, 0);
  assert.equal(state.equityCurve.length, 1);
});

test('public preview bot runs the same autonomous cycle logic cleanly on live market assets', () => {
  const initial = createInitialPublicPreviewBotState(300, '2026-12-19T12:00:00.000Z');
  const cycle = stepAutonomousBotCycle(
    initial,
    MARKET_ASSETS,
    '2026-12-19T12:01:00.000Z',
    'it'
  );
  const metrics = computeBotLiveMetrics(cycle.nextState, MARKET_ASSETS);

  assert.ok(cycle.nextState.decisionLog.length > 0, 'Expected engine decision logs to be recorded');
  assert.ok(Number.isFinite(metrics.currentEquityEur) && metrics.currentEquityEur > 0);
  assert.equal(cycle.nextState.config.initialCapitalEur, 300);
});
