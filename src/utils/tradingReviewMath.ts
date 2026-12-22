import type { JournalEntry, MarketAsset } from '../types/trading';
import type {
  PersonalTradingPlan,
  PriceAlertItem,
} from '../services/userWorkspacePrefsService';

export interface TradingPlanAdherence {
  scorePct: number;
  slCompliancePct: number;
  maxDailyTradesViolations: number;
  avgRR: number;
  rrCompliantPct: number;
  totalChecked: number;
  suggestions: string[];
}

export interface WeeklyReviewSummary {
  periodDays: number;
  totalTrades: number;
  closedTrades: number;
  winRatePct: number;
  netPnlEur: number;
  avgRR: number;
  bestSymbol: string | null;
  worstSymbol: string | null;
  slSetPct: number;
  disciplinedPct: number;
  emotionBreakdown: Array<{ emotion: JournalEntry['emotion']; count: number }>;
  coachingNote: string;
}

const DISCIPLINED_EMOTIONS = new Set<JournalEntry['emotion']>([
  'Disciplinato',
  'Paziente',
]);

export function evaluateTradingPlanAdherence(
  plan: PersonalTradingPlan,
  entries: JournalEntry[]
): TradingPlanAdherence {
  if (entries.length === 0) {
    return {
      scorePct: 100,
      slCompliancePct: 100,
      maxDailyTradesViolations: 0,
      avgRR: 0,
      rrCompliantPct: 100,
      totalChecked: 0,
      suggestions: [
        'Registra le prime operazioni nel Journal per misurare automaticamente l’aderenza al tuo piano.',
      ],
    };
  }

  const totalChecked = entries.length;
  const withSl = entries.filter((e) => e.stopLoss > 0).length;
  const slCompliancePct = Math.round((withSl / totalChecked) * 100);

  const byDay = new Map<string, number>();
  for (const e of entries) {
    const day = e.dateIso.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  let maxDailyTradesViolations = 0;
  for (const count of byDay.values()) {
    if (count > plan.maxDailyTrades) {
      maxDailyTradesViolations += 1;
    }
  }
  const dayCount = Math.max(1, byDay.size);
  const dailyCompliancePct = Math.round(
    ((dayCount - maxDailyTradesViolations) / dayCount) * 100
  );

  const rrEntries = entries.filter((e) => e.rrAchieved > 0);
  const avgRR =
    rrEntries.length > 0
      ? Number(
          (
            rrEntries.reduce((acc, e) => acc + e.rrAchieved, 0) / rrEntries.length
          ).toFixed(2)
        )
      : 0;
  const rrCompliantCount = entries.filter((e) => {
    if (e.outcome === 'In corso') return true;
    return Math.abs(e.rrAchieved) >= plan.minRR || e.outcome === 'Perdita';
  }).length;
  const rrCompliantPct = Math.round((rrCompliantCount / totalChecked) * 100);

  const scorePct = Math.round(
    (plan.requireStopLoss ? slCompliancePct * 0.45 : 45) +
      dailyCompliancePct * 0.3 +
      rrCompliantPct * 0.25
  );

  const suggestions: string[] = [];
  if (plan.requireStopLoss && slCompliancePct < 100) {
    suggestions.push(
      `Stop Loss mancante sul ${100 - slCompliancePct}% dei trade registrati: impostalo sempre prima dell’ingresso.`
    );
  }
  if (maxDailyTradesViolations > 0) {
    suggestions.push(
      `Hai superato il limite di ${plan.maxDailyTrades} trade/giorno in ${maxDailyTradesViolations} giornata/e.`
    );
  }
  if (avgRR > 0 && avgRR < plan.minRR) {
    suggestions.push(
      `Il tuo R:R medio (${avgRR.toFixed(2)}) è sotto l’obiettivo minimo (${plan.minRR.toFixed(1)}): valuta target più puliti.`
    );
  }
  if (suggestions.length === 0) {
    suggestions.push(
      'Ottima aderenza: continui a rispettare Stop Loss, limite giornaliero e rapporto Rischio/Rendimento.'
    );
  }

  return {
    scorePct: Math.min(100, Math.max(0, scorePct)),
    slCompliancePct,
    maxDailyTradesViolations,
    avgRR,
    rrCompliantPct,
    totalChecked,
    suggestions,
  };
}

export function buildWeeklyReviewSummary(
  entries: JournalEntry[],
  days = 7,
  referenceDateIso?: string
): WeeklyReviewSummary {
  const refMs = referenceDateIso
    ? Date.parse(`${referenceDateIso.slice(0, 10)}T23:59:59Z`)
    : Date.now();
  const windowStartMs = refMs - days * 24 * 60 * 60 * 1000;

  const periodEntries = entries.filter((e) => {
    const t = Date.parse(`${e.dateIso.slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(t)) return false;
    return t >= windowStartMs && t <= refMs;
  });

  const totalTrades = periodEntries.length;
  const closed = periodEntries.filter((e) => e.outcome !== 'In corso');
  const wins = closed.filter((e) => e.outcome === 'Profitto').length;
  const winRatePct =
    closed.length > 0 ? Number(((wins / closed.length) * 100).toFixed(1)) : 0;
  const netPnlEur = Number(
    periodEntries.reduce((acc, e) => acc + e.pnlEur, 0).toFixed(2)
  );
  const avgRR =
    closed.length > 0
      ? Number(
          (
            closed.reduce((acc, e) => acc + Math.abs(e.rrAchieved), 0) /
            closed.length
          ).toFixed(2)
        )
      : 0;

  const pnlBySymbol = new Map<string, number>();
  const emotionMap = new Map<JournalEntry['emotion'], number>();
  let withSl = 0;
  let disciplined = 0;

  for (const e of periodEntries) {
    pnlBySymbol.set(e.symbol, (pnlBySymbol.get(e.symbol) ?? 0) + e.pnlEur);
    emotionMap.set(e.emotion, (emotionMap.get(e.emotion) ?? 0) + 1);
    if (e.stopLoss > 0) withSl += 1;
    if (DISCIPLINED_EMOTIONS.has(e.emotion)) disciplined += 1;
  }

  let bestSymbol: string | null = null;
  let bestVal = -Infinity;
  let worstSymbol: string | null = null;
  let worstVal = Infinity;
  for (const [sym, pnl] of pnlBySymbol.entries()) {
    if (pnl > bestVal) {
      bestVal = pnl;
      bestSymbol = sym;
    }
    if (pnl < worstVal) {
      worstVal = pnl;
      worstSymbol = sym;
    }
  }

  const emotionBreakdown = Array.from(emotionMap.entries())
    .map(([emotion, count]) => ({ emotion, count }))
    .sort((a, b) => b.count - a.count);

  const slSetPct = totalTrades > 0 ? Math.round((withSl / totalTrades) * 100) : 100;
  const disciplinedPct =
    totalTrades > 0 ? Math.round((disciplined / totalTrades) * 100) : 100;

  let coachingNote =
    'Periodo senza operazioni registrate: usa il Bar Replay per esercitarti prima di aprire nuove posizioni.';
  if (totalTrades > 0) {
    if (disciplinedPct < 60) {
      coachingNote =
        'Attenzione alla disciplina emotiva: diversi trade risultano segnati come Ansioso, FOMO o Avventato. Riduci la frequenza nella prossima settimana.';
    } else if (slSetPct < 100) {
      coachingNote =
        'Alcune operazioni mancano di Stop Loss registrato. Completa sempre la checklist pre-trade prima dell’ingresso.';
    } else if (netPnlEur >= 0) {
      coachingNote =
        'Settimana solida e disciplinata: mantieni invariata la percentuale di rischio senza farti tentare dall’overconfidence.';
    } else {
      coachingNote =
        'Drawdown contenuto con buona disciplina: rivedi gli screenshot dei setup in perdita e verifica se hanno seguito il trend HTF.';
    }
  }

  return {
    periodDays: days,
    totalTrades,
    closedTrades: closed.length,
    winRatePct,
    netPnlEur,
    avgRR,
    bestSymbol,
    worstSymbol: worstSymbol === bestSymbol ? null : worstSymbol,
    slSetPct,
    disciplinedPct,
    emotionBreakdown,
    coachingNote,
  };
}

function escapeCsvCell(raw: string | number | undefined, neutralizeFormula = false): string {
  const s = raw === undefined || raw === null ? '' : String(raw);
  const safe =
    neutralizeFormula && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatJournalCsv(entries: JournalEntry[]): string {
  const headers = [
    'Data',
    'Strumento',
    'Mercato',
    'Timeframe',
    'Direzione',
    'Lotti',
    'Entry',
    'StopLoss',
    'TakeProfit',
    'Exit',
    'Pips',
    'PnL_EUR',
    'RR',
    'Esito',
    'Emozione',
    'Note',
  ];

  const rows = entries.map((e) =>
    [
      escapeCsvCell(e.dateIso.slice(0, 10), true),
      escapeCsvCell(e.symbol, true),
      escapeCsvCell(e.market, true),
      escapeCsvCell(e.timeframe, true),
      escapeCsvCell(e.direction, true),
      escapeCsvCell(e.sizeUnits),
      escapeCsvCell(e.entryPrice),
      escapeCsvCell(e.stopLoss),
      escapeCsvCell(e.takeProfit),
      escapeCsvCell(e.exitPrice),
      escapeCsvCell(e.pips ?? 0),
      escapeCsvCell(e.pnlEur),
      escapeCsvCell(e.rrAchieved),
      escapeCsvCell(e.outcome, true),
      escapeCsvCell(e.emotion, true),
      escapeCsvCell(e.notes, true),
    ].join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}

export function evaluatePriceAlerts(
  alerts: PriceAlertItem[],
  assets: MarketAsset[]
): { updatedAlerts: PriceAlertItem[]; newlyTriggered: PriceAlertItem[] } {
  if (alerts.length === 0 || assets.length === 0) {
    return { updatedAlerts: alerts, newlyTriggered: [] };
  }
  const priceMap = new Map(assets.map((a) => [a.symbol, a.price]));
  const newlyTriggered: PriceAlertItem[] = [];

  const updatedAlerts = alerts.map((al) => {
    if (!al.active || al.triggered) return al;
    const live = priceMap.get(al.symbol);
    if (live === undefined || !Number.isFinite(live)) return al;
    const hit =
      (al.direction === 'above' && live >= al.targetPrice) ||
      (al.direction === 'below' && live <= al.targetPrice);
    if (hit) {
      const next: PriceAlertItem = { ...al, triggered: true, active: false };
      newlyTriggered.push(next);
      return next;
    }
    return al;
  });

  return { updatedAlerts, newlyTriggered };
}
