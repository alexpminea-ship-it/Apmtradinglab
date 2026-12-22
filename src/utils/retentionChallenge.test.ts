import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHART_CHALLENGES,
  computeRiskSimulation,
  MARKET_QUIZ_QUESTIONS,
} from './retentionChallenge.ts';

test('computeRiskSimulation calculates expectancy, breakeven win rate, and 5-loss drawdown accurately', () => {
  const safe = computeRiskSimulation({
    balanceEur: 1000,
    riskPct: 1,
    rewardRatio: 2,
    winRatePct: 50,
  });

  assert.equal(safe.riskPerTradeEur, 10);
  assert.equal(safe.targetPerTradeEur, 20);
  assert.ok(Math.abs(safe.expectedRPerTrade - 0.5) < 1e-6);
  assert.ok(Math.abs(safe.projected20TradesEur - 100) < 1e-6);
  assert.ok(Math.abs(safe.fiveLossDrawdownPct - (1 - Math.pow(0.99, 5)) * 100) < 1e-4);
  assert.ok(Math.abs(safe.breakevenWinRatePct - 33.3333) < 0.01);
  assert.equal(safe.curvePoints.length, 21);
  assert.equal(safe.riskLevel, 'safe');

  const danger = computeRiskSimulation({
    balanceEur: 1000,
    riskPct: 5,
    rewardRatio: 1,
    winRatePct: 40,
  });
  assert.equal(danger.riskLevel, 'danger');
  assert.ok(danger.projected20TradesEur < 0);
  assert.ok(danger.fiveLossDrawdownPct > 22);
});

test('all chart setups and quiz questions are well-formed and localized in IT, EN, ES', () => {
  assert.equal(CHART_CHALLENGES.length, 3);
  for (const c of CHART_CHALLENGES) {
    assert.ok(c.candles.length >= 5);
    assert.ok(c.titleIt && c.titleEn && c.titleEs);
    assert.ok(c.explainIt && c.explainEn && c.explainEs);
  }

  assert.equal(MARKET_QUIZ_QUESTIONS.length, 4);
  for (const q of MARKET_QUIZ_QUESTIONS) {
    assert.equal(q.optionsIt.length, 3);
    assert.equal(q.optionsEn.length, 3);
    assert.equal(q.optionsEs.length, 3);
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 2);
  }
});
