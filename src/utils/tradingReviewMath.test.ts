import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeeklyReviewSummary,
  evaluatePriceAlerts,
  evaluateTradingPlanAdherence,
  formatJournalCsv,
} from './tradingReviewMath';
import type { JournalEntry, MarketAsset } from '../types/trading';
import type { PersonalTradingPlan, PriceAlertItem } from '../services/userWorkspacePrefsService';

const SAMPLE_PLAN: PersonalTradingPlan = {
  maxRiskPct: 1.5,
  maxDailyTrades: 2,
  maxConsecutiveLosses: 2,
  minRR: 2,
  allowedSession: 'Overlap Londra/NY',
  preferredMarkets: ['Forex', 'Metalli'],
  requireStopLoss: true,
  rulesNote: 'Test plan',
};

const makeEntry = (overrides: Partial<JournalEntry>): JournalEntry => ({
  id: 't1',
  symbol: 'XAUUSD',
  market: 'Metalli',
  timeframe: '1H',
  direction: 'Rialzista',
  entryPrice: 2650,
  exitPrice: 2670,
  stopLoss: 2640,
  takeProfit: 2670,
  sizeUnits: 0.1,
  pips: 20,
  pnlEur: 180,
  rrAchieved: 2,
  outcome: 'Profitto',
  emotion: 'Disciplinato',
  notes: 'Setup pulito, breakout + retest',
  dateIso: '2026-12-18',
  ...overrides,
});

test('evaluateTradingPlanAdherence detects SL missing and overtrading days', () => {
  const entries: JournalEntry[] = [
    makeEntry({ id: '1', dateIso: '2026-12-18', stopLoss: 2640, rrAchieved: 2.2 }),
    makeEntry({ id: '2', dateIso: '2026-12-18', stopLoss: 0, rrAchieved: 1.0, outcome: 'Profitto' }),
    makeEntry({ id: '3', dateIso: '2026-12-18', stopLoss: 2635, rrAchieved: 1.5, outcome: 'Perdita', pnlEur: -90 }),
  ];

  const res = evaluateTradingPlanAdherence(SAMPLE_PLAN, entries);
  assert.equal(res.totalChecked, 3);
  assert.equal(res.slCompliancePct, 67);
  assert.equal(res.maxDailyTradesViolations, 1);
  assert.ok(res.scorePct < 80);
  assert.ok(res.suggestions.length >= 2);
});

test('buildWeeklyReviewSummary aggregates period stats accurately', () => {
  const entries: JournalEntry[] = [
    makeEntry({ id: 'a', symbol: 'XAUUSD', pnlEur: 200, outcome: 'Profitto', dateIso: '2026-12-18', emotion: 'Disciplinato' }),
    makeEntry({ id: 'b', symbol: 'EURUSD', pnlEur: -80, outcome: 'Perdita', dateIso: '2026-12-17', emotion: 'FOMO', stopLoss: 1.05 }),
    makeEntry({ id: 'old', symbol: 'BTCUSD', pnlEur: 999, outcome: 'Profitto', dateIso: '2026-11-01', emotion: 'Disciplinato' }),
  ];

  const summary = buildWeeklyReviewSummary(entries, 7, '2026-12-19');
  assert.equal(summary.totalTrades, 2);
  assert.equal(summary.closedTrades, 2);
  assert.equal(summary.winRatePct, 50);
  assert.equal(summary.netPnlEur, 120);
  assert.equal(summary.bestSymbol, 'XAUUSD');
  assert.equal(summary.worstSymbol, 'EURUSD');
  assert.equal(summary.disciplinedPct, 50);
  assert.match(summary.coachingNote, /disciplina/i);
});

test('formatJournalCsv escapes quotes, commas, and neutralizes formula injection in text cells', () => {
  const csv = formatJournalCsv([
    makeEntry({
      notes: '=SUM(A1:A2), "quote" test',
      pnlEur: -45.5,
    }),
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^Data,Strumento,/);
  assert.match(lines[1], /-45\.5/);
  assert.match(lines[1], /"'=SUM\(A1:A2\), ""quote"" test"/);
});

test('evaluatePriceAlerts triggers active above/below alerts against live prices', () => {
  const alerts: PriceAlertItem[] = [
    {
      id: 'a1',
      symbol: 'XAUUSD',
      direction: 'above',
      targetPrice: 2700,
      note: 'Breakout',
      active: true,
      triggered: false,
      createdAtIso: '2026-12-19',
    },
    {
      id: 'a2',
      symbol: 'EURUSD',
      direction: 'below',
      targetPrice: 1.04,
      note: 'Supporto',
      active: true,
      triggered: false,
      createdAtIso: '2026-12-19',
    },
  ];

  const assets = [
    { symbol: 'XAUUSD', price: 2705.5 } as MarketAsset,
    { symbol: 'EURUSD', price: 1.055 } as MarketAsset,
  ];

  const { updatedAlerts, newlyTriggered } = evaluatePriceAlerts(alerts, assets);
  assert.equal(newlyTriggered.length, 1);
  assert.equal(newlyTriggered[0].id, 'a1');
  assert.equal(updatedAlerts[0].triggered, true);
  assert.equal(updatedAlerts[0].active, false);
  assert.equal(updatedAlerts[1].triggered, false);
  assert.equal(updatedAlerts[1].active, true);
});
