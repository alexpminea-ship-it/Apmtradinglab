import {
  DEFAULT_PARTNER_BROKERS,
  DEFAULT_SAVED_STRATEGIES,
} from '../data/marketData';
import type {
  AccountMode,
  AppLanguage,
  JournalEntry,
  PartnerBroker,
  SavedStrategy,
  TradingAccount,
} from '../types/trading';
import { emitDataSync } from './dataSyncBus';

const KEYS = {
  gateAccepted: 'apm_gate_accepted_v1',
  gateAcceptedLegacy: 'tradeforge_gate_accepted_v1',
  strategies: 'apm_strategies_v1',
  strategiesLegacy: 'tradeforge_strategies_v1',
  journal: 'apm_journal_v1',
  journalLegacy: 'tradeforge_journal_v1',
  accounts: 'apm_trading_accounts_v1',
  partners: 'apm_partners_v2',
  partnersLegacy: 'tradeforge_partners_v2',
  checklist: 'apm_checklist_v1',
  language: 'apm_language_v1',
  academyProgress: 'apm_academy_progress_v1',
  onboardingTourDone: 'apm_onboarding_tour_v3',
} as const;

export const DEFAULT_TRADING_ACCOUNTS: TradingAccount[] = [
  {
    id: 'acc_demo_fpmarkets',
    name: 'Conto Demo FP Trading',
    broker: 'FP Trading',
    mode: 'DEMO',
    startingBalanceEur: 1000,
    monthlyTargetPct: 8,
    maxDailyDrawdownPct: 3,
    maxTotalDrawdownPct: 8,
    currency: 'EUR',
    notes: 'Conto simulato per validare strategie e gestione del rischio.',
    createdAtIso: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'acc_live_main',
    name: 'Conto Live FP Trading',
    broker: 'FP Trading',
    mode: 'LIVE',
    startingBalanceEur: 300,
    monthlyTargetPct: 6,
    maxDailyDrawdownPct: 2,
    maxTotalDrawdownPct: 6,
    currency: 'EUR',
    notes: 'Conto reale FP Trading con disciplina stretta su drawdown e obiettivi mensili.',
    createdAtIso: '2026-01-01T00:00:00.000Z',
  },
];

export interface AcademyProgress {
  completedLessonIds: string[];
  quizScores: Record<string, { score: number; total: number; passed: boolean; dateIso: string }>;
  lastLessonId: string;
  visualQuizBestPct?: number;
  missedQuestionIds?: string[];
}

export function loadLanguage(): AppLanguage {
  try {
    if (typeof window === 'undefined') return 'en';
    const urlLang = new URLSearchParams(window.location.search).get('lang');
    if (urlLang === 'it' || urlLang === 'en' || urlLang === 'es') {
      return urlLang;
    }
    const stored = window.localStorage.getItem(KEYS.language);
    if (stored === 'it' || stored === 'en' || stored === 'es') {
      return stored;
    }
  } catch {
    // ignore storage access errors
  }
  return 'en';
}

export function saveLanguage(lang: AppLanguage): void {
  try {
    window.localStorage.setItem(KEYS.language, lang);
    emitDataSync(KEYS.language);
  } catch {
    // ignore storage quota errors
  }
}

export function isGateAccepted(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return true;
    return (
      window.localStorage.getItem(KEYS.gateAccepted) === 'true' ||
      window.localStorage.getItem(KEYS.gateAcceptedLegacy) === 'true'
    );
  } catch {
    return false;
  }
}

export function setGateAccepted(): void {
  try {
    window.localStorage.setItem(KEYS.gateAccepted, 'true');
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedStrategies(): SavedStrategy[] {
  try {
    const raw =
      window.localStorage.getItem(KEYS.strategies) ||
      window.localStorage.getItem(KEYS.strategiesLegacy);
    if (!raw) return DEFAULT_SAVED_STRATEGIES;
    const parsed = JSON.parse(raw) as SavedStrategy[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_SAVED_STRATEGIES;
  } catch {
    return DEFAULT_SAVED_STRATEGIES;
  }
}

export function saveStrategies(strategies: SavedStrategy[]): void {
  try {
    window.localStorage.setItem(KEYS.strategies, JSON.stringify(strategies));
    emitDataSync(KEYS.strategies);
  } catch {
    // ignore storage errors
  }
}

export function loadPartnerBrokers(): PartnerBroker[] {
  try {
    const raw =
      window.localStorage.getItem(KEYS.partners) ||
      window.localStorage.getItem(KEYS.partnersLegacy);
    if (!raw) return DEFAULT_PARTNER_BROKERS;
    const parsed = JSON.parse(raw) as PartnerBroker[];
    if (!Array.isArray(parsed)) return DEFAULT_PARTNER_BROKERS;
    const filtered = parsed
      .filter(
        (p) =>
          p &&
          typeof p.id === 'string' &&
          p.id === 'partner-fpmarkets'
      )
      .map((p) => {
        const isLegacyFp =
          typeof p.partnerUrl === 'string' && /fptradingib\.com|478575/i.test(p.partnerUrl);
        if (isLegacyFp) {
          return DEFAULT_PARTNER_BROKERS[0];
        }
        return {
          ...p,
          name:
            typeof p.name === 'string' && /FP\s+(Markets|Trading)/i.test(p.name)
              ? DEFAULT_PARTNER_BROKERS[0].name
              : p.name,
          ctaLabel:
            typeof p.ctaLabel === 'string' && /FP\s+(Markets|Trading)/i.test(p.ctaLabel)
              ? DEFAULT_PARTNER_BROKERS[0].ctaLabel
              : p.ctaLabel,
          regulationNote:
            typeof p.regulationNote === 'string' && /ASIC AFSL|CySEC|478575/i.test(p.regulationNote)
              ? DEFAULT_PARTNER_BROKERS[0].regulationNote
              : p.regulationNote,
        };
      });
    return filtered.length > 0 ? filtered : DEFAULT_PARTNER_BROKERS;
  } catch {
    return DEFAULT_PARTNER_BROKERS;
  }
}

export function savePartnerBrokers(partners: PartnerBroker[]): void {
  try {
    window.localStorage.setItem(KEYS.partners, JSON.stringify(partners));
    emitDataSync(KEYS.partners);
  } catch {
    // ignore storage errors
  }
}

export function resetPartnerBrokers(): PartnerBroker[] {
  savePartnerBrokers(DEFAULT_PARTNER_BROKERS);
  return DEFAULT_PARTNER_BROKERS;
}

export function loadChecklistState(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(KEYS.checklist);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, boolean>;
  } catch {
    return {};
  }
}

export function saveChecklistState(state: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(KEYS.checklist, JSON.stringify(state));
    emitDataSync(KEYS.checklist);
  } catch {
    // ignore
  }
}

export function loadJournalEntries(): JournalEntry[] {
  try {
    const raw =
      window.localStorage.getItem(KEYS.journal) ||
      window.localStorage.getItem(KEYS.journalLegacy);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Partial<JournalEntry>>;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((e, idx) => ({
      id: typeof e.id === 'string' && e.id ? e.id : `trade_legacy_${idx}`,
      symbol: typeof e.symbol === 'string' && e.symbol ? e.symbol : 'XAUUSD',
      market: e.market ?? 'Metalli',
      timeframe: e.timeframe ?? '1H',
      direction: e.direction === 'Ribassista' ? 'Ribassista' : 'Rialzista',
      entryPrice: Number(e.entryPrice ?? 0),
      exitPrice: Number(e.exitPrice ?? 0),
      stopLoss: Number(e.stopLoss ?? 0),
      takeProfit: Number(e.takeProfit ?? 0),
      sizeUnits: Number(e.sizeUnits ?? 0.1),
      pips: Number(e.pips ?? 0),
      pnlEur: Number(e.pnlEur ?? 0),
      rrAchieved: Number(e.rrAchieved ?? 0),
      outcome:
        e.outcome === 'Profitto' || e.outcome === 'Perdita' || e.outcome === 'In corso'
          ? e.outcome
          : 'In corso',
      emotion: e.emotion ?? 'Disciplinato',
      notes: typeof e.notes === 'string' ? e.notes : '',
      dateIso:
        typeof e.dateIso === 'string' && e.dateIso.length >= 8
          ? e.dateIso
          : new Date().toISOString().slice(0, 10),
      accountId:
        typeof e.accountId === 'string' && e.accountId.trim().length > 0
          ? e.accountId.trim()
          : undefined,
      accountMode:
        e.accountMode === 'DEMO' || e.accountMode === 'LIVE'
          ? e.accountMode
          : undefined,
    }));
  } catch {
    return [];
  }
}

export function saveJournalEntries(entries: JournalEntry[]): void {
  try {
    window.localStorage.setItem(KEYS.journal, JSON.stringify(entries));
    emitDataSync(KEYS.journal);
  } catch {
    // ignore
  }
}

export function loadTradingAccounts(): TradingAccount[] {
  try {
    if (typeof window === 'undefined') return DEFAULT_TRADING_ACCOUNTS;
    const raw = window.localStorage.getItem(KEYS.accounts);
    if (!raw) return DEFAULT_TRADING_ACCOUNTS;
    const parsed = JSON.parse(raw) as Array<Partial<TradingAccount>>;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_TRADING_ACCOUNTS;
    }
    return parsed.map((a, idx) => ({
      id: typeof a.id === 'string' && a.id.trim() ? a.id.trim() : `acc_${idx + 1}`,
      name:
        typeof a.name === 'string' && a.name.trim()
          ? a.name.trim().replace(/FP\s+Markets/gi, 'FP Trading').slice(0, 60)
          : `Conto ${idx + 1}`,
      broker:
        typeof a.broker === 'string' && a.broker.trim()
          ? a.broker.trim().replace(/FP\s+Markets/gi, 'FP Trading').slice(0, 40)
          : 'FP Trading',
      mode: (a.mode === 'LIVE' ? 'LIVE' : 'DEMO') as AccountMode,
      startingBalanceEur: Math.max(1, Number(a.startingBalanceEur) || 500),
      monthlyTargetPct: Math.min(200, Math.max(0.5, Number(a.monthlyTargetPct) || 6)),
      maxDailyDrawdownPct: Math.min(50, Math.max(0.5, Number(a.maxDailyDrawdownPct) || 2)),
      maxTotalDrawdownPct: Math.min(80, Math.max(1, Number(a.maxTotalDrawdownPct) || 8)),
      currency: a.currency === 'USD' ? 'USD' : 'EUR',
      notes: typeof a.notes === 'string' ? a.notes.slice(0, 240) : '',
      createdAtIso:
        typeof a.createdAtIso === 'string' && a.createdAtIso
          ? a.createdAtIso
          : new Date().toISOString(),
    }));
  } catch {
    return DEFAULT_TRADING_ACCOUNTS;
  }
}

export function saveTradingAccounts(accounts: TradingAccount[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(KEYS.accounts, JSON.stringify(accounts));
    emitDataSync(KEYS.accounts);
  } catch {
    // ignore
  }
}

export function loadAcademyProgress(): AcademyProgress {
  const fallback: AcademyProgress = {
    completedLessonIds: [],
    quizScores: {},
    lastLessonId: 'les-1-1',
  };
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(KEYS.academyProgress);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AcademyProgress>;
    return {
      completedLessonIds: Array.isArray(parsed.completedLessonIds) ? parsed.completedLessonIds : [],
      quizScores: parsed.quizScores && typeof parsed.quizScores === 'object' ? parsed.quizScores : {},
      lastLessonId: typeof parsed.lastLessonId === 'string' && parsed.lastLessonId ? parsed.lastLessonId : 'les-0-1',
      visualQuizBestPct:
        typeof parsed.visualQuizBestPct === 'number'
          ? Math.max(0, Math.min(100, parsed.visualQuizBestPct))
          : undefined,
      missedQuestionIds: Array.isArray(parsed.missedQuestionIds)
        ? parsed.missedQuestionIds.filter((x): x is string => typeof x === 'string').slice(0, 100)
        : [],
    };
  } catch {
    return fallback;
  }
}

export function saveAcademyProgress(progress: AcademyProgress): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(KEYS.academyProgress, JSON.stringify(progress));
    emitDataSync(KEYS.academyProgress);
  } catch {
    // ignore
  }
}

export function isOnboardingTourCompleted(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(KEYS.onboardingTourDone) === 'true';
  } catch {
    return false;
  }
}

export function setOnboardingTourCompleted(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(KEYS.onboardingTourDone, 'true');
  } catch {
    // ignore
  }
}

