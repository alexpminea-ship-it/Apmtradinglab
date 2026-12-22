import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDemoTradingScore,
  filterSocialPosts,
  getScoreTier,
  sortSocialTraders,
} from './socialScoring';
import type {
  JournalEntry,
  SocialTradePost,
  SocialTraderProfile,
} from '../types/trading';

function makeEntry(overrides: Partial<JournalEntry>): JournalEntry {
  return {
    id: 'e1',
    symbol: 'XAUUSD',
    market: 'Metalli',
    timeframe: '1H',
    direction: 'Rialzista',
    entryPrice: 2680,
    exitPrice: 2700,
    stopLoss: 2670,
    takeProfit: 2710,
    sizeUnits: 0.1,
    pips: 200,
    pnlEur: 180,
    rrAchieved: 2.0,
    outcome: 'Profitto',
    emotion: 'Disciplinato',
    notes: 'Setup pullback EMA20',
    dateIso: '2026-12-10',
    ...overrides,
  };
}

describe('socialScoring - Demo Trading Score & Leaderboard', () => {
  it('returns 0 score and Novizio Demo tier when journal is empty', () => {
    const res = computeDemoTradingScore([], 1000);
    assert.equal(res.tradingScore, 0);
    assert.equal(res.tier, 'Novizio Demo');
    assert.equal(res.totalTrades, 0);
    assert.equal(res.winRatePct, 0);
  });

  it('rewards disciplined multi-trade track record higher than a single lucky trade', () => {
    const oneLuckyTrade = computeDemoTradingScore([makeEntry({ pnlEur: 50, rrAchieved: 2 })], 1000);

    const tenDisciplinedTrades = computeDemoTradingScore(
      [
        makeEntry({ id: '1', pnlEur: 60, rrAchieved: 2.2, outcome: 'Profitto', emotion: 'Disciplinato' }),
        makeEntry({ id: '2', pnlEur: -25, rrAchieved: -1.0, outcome: 'Perdita', emotion: 'Paziente' }),
        makeEntry({ id: '3', pnlEur: 75, rrAchieved: 2.5, outcome: 'Profitto', emotion: 'Disciplinato' }),
        makeEntry({ id: '4', pnlEur: 55, rrAchieved: 2.0, outcome: 'Profitto', emotion: 'Disciplinato' }),
        makeEntry({ id: '5', pnlEur: -25, rrAchieved: -1.0, outcome: 'Perdita', emotion: 'Disciplinato' }),
        makeEntry({ id: '6', pnlEur: 80, rrAchieved: 2.8, outcome: 'Profitto', emotion: 'Paziente' }),
        makeEntry({ id: '7', pnlEur: 65, rrAchieved: 2.1, outcome: 'Profitto', emotion: 'Disciplinato' }),
        makeEntry({ id: '8', pnlEur: -20, rrAchieved: -0.9, outcome: 'Perdita', emotion: 'Disciplinato' }),
        makeEntry({ id: '9', pnlEur: 70, rrAchieved: 2.4, outcome: 'Profitto', emotion: 'Disciplinato' }),
        makeEntry({ id: '10', pnlEur: 60, rrAchieved: 2.0, outcome: 'Profitto', emotion: 'Paziente' }),
      ],
      1000
    );

    assert.ok(tenDisciplinedTrades.tradingScore > oneLuckyTrade.tradingScore);
    assert.ok(tenDisciplinedTrades.tradingScore >= 750);
    assert.equal(tenDisciplinedTrades.tier, 'Master Analista');
    assert.equal(tenDisciplinedTrades.winRatePct, 70);
    assert.equal(tenDisciplinedTrades.disciplinePct, 100);
  });

  it('penalizes reckless FOMO trades without stop loss', () => {
    const disciplined = computeDemoTradingScore(
      [
        makeEntry({ id: 'a1', emotion: 'Disciplinato', stopLoss: 2670 }),
        makeEntry({ id: 'a2', emotion: 'Paziente', stopLoss: 2670 }),
      ],
      1000
    );
    const reckless = computeDemoTradingScore(
      [
        makeEntry({ id: 'b1', emotion: 'FOMO', stopLoss: 0 }),
        makeEntry({ id: 'b2', emotion: 'Avventato', stopLoss: 0 }),
      ],
      1000
    );
    assert.ok(disciplined.disciplineScore > reckless.disciplineScore);
    assert.ok(disciplined.tradingScore > reckless.tradingScore);
  });

  it('maps score thresholds to expected tiers', () => {
    assert.equal(getScoreTier(120), 'Novizio Demo');
    assert.equal(getScoreTier(320), 'Disciplinato');
    assert.equal(getScoreTier(580), 'Stratega');
    assert.equal(getScoreTier(820), 'Master Analista');
  });

  it('sorts leaderboard traders by score, winRate, roi, avgRR, and followers', () => {
    const t1: SocialTraderProfile = {
      uid: 'u1',
      displayName: 'Marco',
      experienceLevel: 'Avanzato',
      preferredMarket: 'Metalli',
      bio: '',
      photoUrl: '',
      demoCapitalEur: 1000,
      tradingScore: 810,
      scoreTier: 'Master Analista',
      winRatePct: 68,
      totalTrades: 14,
      closedTrades: 12,
      netPnlEur: 320,
      roiPct: 32,
      avgRR: 2.4,
      disciplinePct: 95,
      isPublic: true,
      createdAtIso: '2026-12-01',
      updatedAtIso: '2026-12-10',
    };
    const t2: SocialTraderProfile = {
      ...t1,
      uid: 'u2',
      displayName: 'Elena',
      tradingScore: 740,
      winRatePct: 75,
      roiPct: 18,
      avgRR: 1.8,
    };

    assert.equal(sortSocialTraders([t2, t1], 'score')[0].uid, 'u1');
    assert.equal(sortSocialTraders([t1, t2], 'winRate')[0].uid, 'u2');
    assert.equal(sortSocialTraders([t2, t1], 'roi')[0].uid, 'u1');
    assert.equal(sortSocialTraders([t2, t1], 'avgRR')[0].uid, 'u1');
    assert.equal(sortSocialTraders([t1, t2], 'followers', { u1: 2, u2: 9 })[0].uid, 'u2');
  });

  it('filters social posts by following set, market, outcome, and search query', () => {
    const p1: SocialTradePost = {
      id: 'post1',
      authorUid: 'u1',
      authorName: 'Marco',
      authorScore: 810,
      authorTier: 'Master Analista',
      sourceEntryId: 'j1',
      symbol: 'XAUUSD',
      market: 'Metalli',
      timeframe: '1H',
      direction: 'Rialzista',
      entryPrice: 2680,
      exitPrice: 2700,
      stopLoss: 2670,
      takeProfit: 2710,
      sizeUnits: 0.1,
      pips: 200,
      pnlEur: 180,
      rrAchieved: 2,
      outcome: 'In corso',
      emotion: 'Disciplinato',
      rationale: 'Breakout sessione Londra',
      tradeDateIso: '2026-12-13',
      visibility: 'public',
      createdAtIso: '2026-12-13T10:00:00Z',
      updatedAtIso: '2026-12-13T10:00:00Z',
    };
    const p2: SocialTradePost = {
      ...p1,
      id: 'post2',
      authorUid: 'u2',
      authorName: 'Elena',
      symbol: 'EURUSD',
      market: 'Forex',
      outcome: 'Profitto',
      rationale: 'Pullback supporto',
    };

    const followedOnly = filterSocialPosts([p1, p2], {
      onlyFollowing: true,
      followingUids: new Set(['u2']),
      market: 'Tutti',
      outcome: 'Tutti',
    });
    assert.equal(followedOnly.length, 1);
    assert.equal(followedOnly[0].id, 'post2');

    const searchResult = filterSocialPosts([p1, p2], {
      onlyFollowing: false,
      followingUids: new Set(),
      market: 'Metalli',
      outcome: 'In corso',
      searchQuery: 'londra',
    });
    assert.equal(searchResult.length, 1);
    assert.equal(searchResult[0].id, 'post1');
  });
});
