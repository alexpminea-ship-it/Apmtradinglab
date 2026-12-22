import type {
  AssetClass,
  JournalEntry,
  SocialScoreBreakdown,
  SocialScoreTier,
  SocialTradePost,
  SocialTraderProfile,
} from '../types/trading';

export type LeaderboardSortKey = 'score' | 'winRate' | 'roi' | 'avgRR' | 'followers';

export function getScoreTier(tradingScore: number): SocialScoreTier {
  if (tradingScore >= 750) return 'Master Analista';
  if (tradingScore >= 520) return 'Stratega';
  if (tradingScore >= 280) return 'Disciplinato';
  return 'Novizio Demo';
}

export function computeDemoTradingScore(
  entries: JournalEntry[],
  demoCapitalEur = 1000
): SocialScoreBreakdown {
  const safeCapital =
    Number.isFinite(demoCapitalEur) && demoCapitalEur > 0 ? demoCapitalEur : 1000;

  const totalTrades = entries.length;
  if (totalTrades === 0) {
    return {
      tradingScore: 0,
      tier: 'Novizio Demo',
      winRatePct: 0,
      totalTrades: 0,
      closedTrades: 0,
      openTrades: 0,
      netPnlEur: 0,
      roiPct: 0,
      avgRR: 0,
      profitFactor: 0,
      disciplinePct: 0,
      winRateScore: 0,
      expectancyScore: 0,
      disciplineScore: 0,
      roiAndConsistencyScore: 0,
    };
  }

  const closed = entries.filter((e) => e.outcome !== 'In corso');
  const openTrades = totalTrades - closed.length;
  const closedTrades = closed.length;

  const wins = closed.filter((e) => e.outcome === 'Profitto');
  const winRatePct =
    closedTrades > 0 ? Number(((wins.length / closedTrades) * 100).toFixed(1)) : 0;

  const netPnlEur = Number(
    closed.reduce((acc, item) => acc + (Number(item.pnlEur) || 0), 0).toFixed(2)
  );
  const roiPct = Number(((netPnlEur / safeCapital) * 100).toFixed(2));

  const avgRR =
    closedTrades > 0
      ? Number(
          (
            closed.reduce((acc, item) => acc + (Number(item.rrAchieved) || 0), 0) /
            closedTrades
          ).toFixed(2)
        )
      : 0;

  const grossProfit = closed
    .filter((e) => e.pnlEur > 0)
    .reduce((acc, e) => acc + e.pnlEur, 0);
  const grossLoss = Math.abs(
    closed
      .filter((e) => e.pnlEur < 0)
      .reduce((acc, e) => acc + e.pnlEur, 0)
  );

  const profitFactor =
    grossLoss > 0
      ? Number((grossProfit / grossLoss).toFixed(2))
      : grossProfit > 0
        ? 3.5
        : 0;

  const disciplinedCount = entries.filter(
    (e) => e.emotion === 'Disciplinato' || e.emotion === 'Paziente'
  ).length;
  const disciplinePct = Number(((disciplinedCount / totalTrades) * 100).toFixed(1));

  const slProtectedCount = entries.filter((e) => e.stopLoss > 0).length;
  const slUsagePct = (slProtectedCount / totalTrades) * 100;

  // Sample confidence scales smoothly from 0.30 (1 closed trade) to 1.00 (10+ closed trades)
  const sampleConfidence =
    closedTrades === 0 ? 0 : Math.min(1, 0.25 + (closedTrades / 10) * 0.75);

  // 1. Win Rate Score (0..250)
  const rawWinRateScore = Math.min(250, (winRatePct / 70) * 250);
  const winRateScore = Math.round(rawWinRateScore * sampleConfidence);

  // 2. Expectancy & Profit Factor Score (0..250)
  const rrComponent = Math.max(0, Math.min(130, ((avgRR + 0.5) / 2.5) * 130));
  const pfComponent = Math.max(0, Math.min(120, (profitFactor / 2.5) * 120));
  const expectancyScore = Math.round((rrComponent + pfComponent) * sampleConfidence);

  // 3. Risk & Emotional Discipline Score (0..250) — works even for open trades
  const discComponent = (disciplinePct / 100) * 175;
  const slComponent = (slUsagePct / 100) * 75;
  const activityWeight = Math.min(1, 0.4 + (totalTrades / 6) * 0.6);
  const disciplineScore = Math.round((discComponent + slComponent) * activityWeight);

  // 4. ROI & Consistency Score (0..250)
  const roiNormalized = Math.max(0, Math.min(170, ((roiPct + 10) / 35) * 170));
  const consistencyBonus = Math.min(80, totalTrades * 8);
  const roiAndConsistencyScore = Math.round(
    (roiNormalized * (closedTrades > 0 ? sampleConfidence : 0.2)) + consistencyBonus
  );

  const tradingScore = Math.max(
    0,
    Math.min(
      1000,
      winRateScore + expectancyScore + disciplineScore + roiAndConsistencyScore
    )
  );

  return {
    tradingScore,
    tier: getScoreTier(tradingScore),
    winRatePct,
    totalTrades,
    closedTrades,
    openTrades,
    netPnlEur,
    roiPct,
    avgRR,
    profitFactor,
    disciplinePct,
    winRateScore,
    expectancyScore,
    disciplineScore,
    roiAndConsistencyScore,
  };
}

export function sortSocialTraders(
  traders: SocialTraderProfile[],
  sortBy: LeaderboardSortKey,
  followersCountMap: Record<string, number> = {}
): SocialTraderProfile[] {
  return [...traders].sort((a, b) => {
    if (sortBy === 'winRate') {
      return b.winRatePct - a.winRatePct || b.tradingScore - a.tradingScore;
    }
    if (sortBy === 'roi') {
      return b.roiPct - a.roiPct || b.tradingScore - a.tradingScore;
    }
    if (sortBy === 'avgRR') {
      return b.avgRR - a.avgRR || b.tradingScore - a.tradingScore;
    }
    if (sortBy === 'followers') {
      const fa = followersCountMap[a.uid] ?? 0;
      const fb = followersCountMap[b.uid] ?? 0;
      return fb - fa || b.tradingScore - a.tradingScore;
    }
    return b.tradingScore - a.tradingScore || b.roiPct - a.roiPct;
  });
}

export function filterSocialPosts(
  posts: SocialTradePost[],
  filters: {
    onlyFollowing: boolean;
    followingUids: Set<string>;
    market: AssetClass | 'Tutti';
    outcome: SocialTradePost['outcome'] | 'Tutti';
    searchQuery?: string;
  }
): SocialTradePost[] {
  const q = (filters.searchQuery ?? '').trim().toLowerCase();
  return posts.filter((post) => {
    if (filters.onlyFollowing && !filters.followingUids.has(post.authorUid)) {
      return false;
    }
    if (filters.market !== 'Tutti' && post.market !== filters.market) {
      return false;
    }
    if (filters.outcome !== 'Tutti' && post.outcome !== filters.outcome) {
      return false;
    }
    if (q) {
      const matchSymbol = post.symbol.toLowerCase().includes(q);
      const matchAuthor = post.authorName.toLowerCase().includes(q);
      const matchNotes = post.rationale.toLowerCase().includes(q);
      if (!matchSymbol && !matchAuthor && !matchNotes) {
        return false;
      }
    }
    return true;
  });
}
