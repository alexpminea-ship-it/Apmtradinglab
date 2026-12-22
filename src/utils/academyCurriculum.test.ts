import test from 'node:test';
import assert from 'node:assert/strict';
import { ACADEMY_CURRICULUM } from '../data/academyCurriculum';
import { ACADEMY_GLOSSARY, GLOSSARY_CATEGORIES } from '../data/academyGlossary';
import { VISUAL_QUIZ_SCENARIOS } from '../data/academyVisualQuiz';
import {
  ORDER_TYPE_SCENARIOS,
  TIMEFRAME_PRESETS,
  analyzeCandlestick,
  calculateRiskLab,
} from './academyLabMath';

test('Academy curriculum has 10 sequential modules from Beginner to Expert', () => {
  assert.equal(ACADEMY_CURRICULUM.length, 10);
  assert.equal(ACADEMY_CURRICULUM[0].id, 'modulo-0-leggere-il-grafico');
  assert.equal(ACADEMY_CURRICULUM[9].id, 'modulo-9-trading-sistematico-bot');

  const levels = new Set(ACADEMY_CURRICULUM.map((m) => m.level));
  assert.ok(levels.has('Principiante'));
  assert.ok(levels.has('Intermedio'));
  assert.ok(levels.has('Avanzato'));
  assert.ok(levels.has('Esperto'));

  const moduleIds = new Set<string>();
  const lessonIds = new Set<string>();
  const quizIds = new Set<string>();

  ACADEMY_CURRICULUM.forEach((mod, idx) => {
    assert.equal(mod.order, idx + 1);
    assert.ok(!moduleIds.has(mod.id), `Duplicate module id: ${mod.id}`);
    moduleIds.add(mod.id);
    assert.ok(mod.lessons.length >= 3);

    mod.lessons.forEach((les) => {
      assert.ok(!lessonIds.has(les.id), `Duplicate lesson id: ${les.id}`);
      lessonIds.add(les.id);
      assert.ok(les.title.trim().length > 0);
      assert.ok(les.objective.trim().length > 0);
      assert.ok(les.content.length >= 1);
      assert.ok(les.commonMistake.trim().length > 0);
      assert.equal(les.keyTakeaways.length, 3);
    });

    assert.ok(mod.quiz.questions.length >= 3);
    mod.quiz.questions.forEach((q) => {
      assert.ok(!quizIds.has(q.id), `Duplicate quiz id: ${q.id}`);
      quizIds.add(q.id);
      assert.ok(
        q.correctAnswerIndex >= 0 && q.correctAnswerIndex < q.options.length,
        `Invalid correctAnswerIndex in ${q.id}`
      );
      assert.ok(q.explanation.trim().length > 0);
    });
  });
});

test('analyzeCandlestick detects classic patterns and clamps OHLC bounds', () => {
  const hammer = analyzeCandlestick(68, 82, 16, 78);
  assert.equal(hammer.direction, 'rialzista');
  assert.match(hammer.patternName, /Hammer/i);
  assert.equal(hammer.bodyPct + hammer.upperWickPct + hammer.lowerWickPct, 100);

  const shooting = analyzeCandlestick(32, 88, 22, 24);
  assert.equal(shooting.direction, 'ribassista');
  assert.match(shooting.patternName, /Shooting Star/i);

  const doji = analyzeCandlestick(52, 82, 20, 53);
  assert.match(doji.patternName, /Doji/i);

  const maruBull = analyzeCandlestick(18, 86, 16, 84);
  assert.match(maruBull.patternName, /Marubozu Rialzista/i);

  const clamped = analyzeCandlestick(40, 20, 80, 60);
  assert.equal(clamped.high, 60);
  assert.equal(clamped.low, 40);
});

test('calculateRiskLab computes exact lots, break-even win-rate, and drawdown asymmetry', () => {
  const res = calculateRiskLab({
    capital: 10000,
    riskPct: 2,
    stopLossPips: 20,
    pipValuePerLot: 10,
    rewardRatio: 2,
  });

  assert.equal(res.riskAmount, 200);
  assert.equal(res.targetProfit, 400);
  assert.equal(res.recommendedLots, 1);
  assert.equal(res.breakEvenWinRatePct, 33.3);
  assert.equal(res.curveChosen.length, 6);
  assert.ok(res.afterFiveLosses < res.afterFiveLossesSafe1Pct);
  assert.ok(res.drawdownRecoveryNeededPct > res.drawdownFiveLossesPct);
  assert.ok(res.expectancyAt45Pct > 0);
});

test('Interactive lab datasets cover all 5 order types and 5 timeframes', () => {
  assert.equal(ORDER_TYPE_SCENARIOS.length, 5);
  assert.equal(TIMEFRAME_PRESETS.length, 5);
  for (const tf of TIMEFRAME_PRESETS) {
    assert.ok(tf.points.length >= 6);
  }
});

test('Academy glossary has 30+ unique terms and visual quiz has 8 valid scenarios', () => {
  assert.ok(ACADEMY_GLOSSARY.length >= 30);
  const gIds = new Set<string>();
  const validCats = new Set(GLOSSARY_CATEGORIES.filter((c) => c !== 'Tutti'));
  for (const g of ACADEMY_GLOSSARY) {
    assert.ok(!gIds.has(g.id), `Duplicate glossary id: ${g.id}`);
    gIds.add(g.id);
    assert.ok(validCats.has(g.category), `Invalid glossary category: ${g.category}`);
    assert.ok(g.term.trim().length > 0 && g.shortDef.trim().length > 0);
  }

  assert.equal(VISUAL_QUIZ_SCENARIOS.length, 8);
  const vIds = new Set<string>();
  for (const v of VISUAL_QUIZ_SCENARIOS) {
    assert.ok(!vIds.has(v.id), `Duplicate visual quiz id: ${v.id}`);
    vIds.add(v.id);
    assert.ok(v.correctIndex >= 0 && v.correctIndex < v.options.length);
    assert.ok(v.explanation.trim().length > 0);
  }
});
