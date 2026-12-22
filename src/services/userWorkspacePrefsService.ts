import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AcademyProgress } from '../utils/storage';
import { emitDataSync } from '../utils/dataSyncBus';
import {
  sanitizeJourneyStepIds,
  type JourneyProgressRecord,
} from '../utils/userJourney';

export type TradingSessionChoice =
  | 'Tutte'
  | 'Londra'
  | 'New York'
  | 'Overlap Londra/NY'
  | 'Asia';

export interface PersonalTradingPlan {
  maxRiskPct: number;
  maxDailyTrades: number;
  maxConsecutiveLosses: number;
  minRR: number;
  allowedSession: TradingSessionChoice;
  preferredMarkets: string[];
  requireStopLoss: boolean;
  rulesNote: string;
}

export interface PriceAlertItem {
  id: string;
  symbol: string;
  direction: 'above' | 'below';
  targetPrice: number;
  note: string;
  active: boolean;
  triggered: boolean;
  createdAtIso: string;
}

export interface PriceAlertsState {
  alerts: PriceAlertItem[];
  favorites: string[];
}

export const DEFAULT_TRADING_PLAN: PersonalTradingPlan = {
  maxRiskPct: 1.5,
  maxDailyTrades: 3,
  maxConsecutiveLosses: 2,
  minRR: 1.8,
  allowedSession: 'Overlap Londra/NY',
  preferredMarkets: ['Forex', 'Metalli'],
  requireStopLoss: true,
  rulesNote:
    'Non apro nuove posizioni nei 15 minuti prima/dopo news ad alto impatto. Dopo 2 stop consecutivi chiudo la sessione.',
};

const LOCAL_KEYS = {
  plan: 'apm_trading_plan_v1',
  alerts: 'apm_price_alerts_v1',
} as const;

export function loadLocalTradingPlan(): PersonalTradingPlan {
  try {
    if (typeof window === 'undefined') return DEFAULT_TRADING_PLAN;
    const raw = window.localStorage.getItem(LOCAL_KEYS.plan);
    if (!raw) return DEFAULT_TRADING_PLAN;
    const p = JSON.parse(raw) as Partial<PersonalTradingPlan>;
    return {
      maxRiskPct:
        typeof p.maxRiskPct === 'number'
          ? Math.min(10, Math.max(0.25, p.maxRiskPct))
          : DEFAULT_TRADING_PLAN.maxRiskPct,
      maxDailyTrades:
        typeof p.maxDailyTrades === 'number'
          ? Math.min(20, Math.max(1, Math.round(p.maxDailyTrades)))
          : DEFAULT_TRADING_PLAN.maxDailyTrades,
      maxConsecutiveLosses:
        typeof p.maxConsecutiveLosses === 'number'
          ? Math.min(10, Math.max(1, Math.round(p.maxConsecutiveLosses)))
          : DEFAULT_TRADING_PLAN.maxConsecutiveLosses,
      minRR:
        typeof p.minRR === 'number'
          ? Math.min(10, Math.max(0.5, p.minRR))
          : DEFAULT_TRADING_PLAN.minRR,
      allowedSession:
        p.allowedSession === 'Tutte' ||
        p.allowedSession === 'Londra' ||
        p.allowedSession === 'New York' ||
        p.allowedSession === 'Overlap Londra/NY' ||
        p.allowedSession === 'Asia'
          ? p.allowedSession
          : DEFAULT_TRADING_PLAN.allowedSession,
      preferredMarkets: Array.isArray(p.preferredMarkets)
        ? p.preferredMarkets.filter((m): m is string => typeof m === 'string').slice(0, 6)
        : DEFAULT_TRADING_PLAN.preferredMarkets,
      requireStopLoss:
        typeof p.requireStopLoss === 'boolean' ? p.requireStopLoss : true,
      rulesNote:
        typeof p.rulesNote === 'string'
          ? p.rulesNote.slice(0, 800)
          : DEFAULT_TRADING_PLAN.rulesNote,
    };
  } catch {
    return DEFAULT_TRADING_PLAN;
  }
}

export function saveLocalTradingPlan(plan: PersonalTradingPlan): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(LOCAL_KEYS.plan, JSON.stringify(plan));
    emitDataSync(LOCAL_KEYS.plan);
  } catch {
    // ignore quota errors
  }
}

export function loadLocalPriceAlerts(): PriceAlertsState {
  try {
    if (typeof window === 'undefined') return { alerts: [], favorites: ['XAUUSD', 'EURUSD'] };
    const raw = window.localStorage.getItem(LOCAL_KEYS.alerts);
    if (!raw) return { alerts: [], favorites: ['XAUUSD', 'EURUSD'] };
    const parsed = JSON.parse(raw) as Partial<PriceAlertsState>;
    return {
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts.slice(0, 30) : [],
      favorites: Array.isArray(parsed.favorites)
        ? parsed.favorites.filter((f): f is string => typeof f === 'string').slice(0, 40)
        : ['XAUUSD', 'EURUSD'],
    };
  } catch {
    return { alerts: [], favorites: ['XAUUSD', 'EURUSD'] };
  }
}

export function saveLocalPriceAlerts(state: PriceAlertsState): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(LOCAL_KEYS.alerts, JSON.stringify(state));
    emitDataSync(LOCAL_KEYS.alerts);
  } catch {
    // ignore quota errors
  }
}

export function mergeAcademyProgress(
  local: AcademyProgress,
  remote: Partial<AcademyProgress> | null
): AcademyProgress {
  if (!remote) return local;
  const completedLessonIds = Array.from(
    new Set([
      ...(local.completedLessonIds ?? []),
      ...(Array.isArray(remote.completedLessonIds) ? remote.completedLessonIds : []),
    ])
  ).slice(0, 100);

  const quizScores: AcademyProgress['quizScores'] = { ...local.quizScores };
  if (remote.quizScores && typeof remote.quizScores === 'object') {
    for (const [k, v] of Object.entries(remote.quizScores)) {
      if (!v || typeof v.score !== 'number') continue;
      if (!quizScores[k] || v.score >= quizScores[k].score) {
        quizScores[k] = v;
      }
    }
  }

  const visualQuizBestPct = Math.max(
    local.visualQuizBestPct ?? 0,
    typeof remote.visualQuizBestPct === 'number' ? remote.visualQuizBestPct : 0
  );

  const missedQuestionIds = Array.from(
    new Set([
      ...(Array.isArray(remote.missedQuestionIds) ? remote.missedQuestionIds : []),
      ...(local.missedQuestionIds ?? []),
    ])
  ).slice(0, 100);

  return {
    completedLessonIds,
    quizScores,
    lastLessonId:
      typeof remote.lastLessonId === 'string' && remote.lastLessonId
        ? remote.lastLessonId
        : local.lastLessonId,
    visualQuizBestPct: visualQuizBestPct > 0 ? visualQuizBestPct : undefined,
    missedQuestionIds,
  };
}

export async function fetchAcademyProgressRemote(
  uid: string
): Promise<Partial<AcademyProgress> | null> {
  const path = `users/${uid}/preferences/academy_progress`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'academy_progress'));
    if (!snap.exists()) return null;
    return snap.data() as Partial<AcademyProgress>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function persistAcademyProgressRemote(
  uid: string,
  progress: AcademyProgress
): Promise<void> {
  const path = `users/${uid}/preferences/academy_progress`;
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'academy_progress'), {
      uid,
      completedLessonIds: progress.completedLessonIds.slice(0, 100),
      quizScores: progress.quizScores,
      lastLessonId: (progress.lastLessonId || 'les-0-1').slice(0, 64),
      visualQuizBestPct:
        typeof progress.visualQuizBestPct === 'number'
          ? Math.max(0, Math.min(100, Math.round(progress.visualQuizBestPct)))
          : 0,
      missedQuestionIds: (progress.missedQuestionIds ?? []).slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchTradingPlanRemote(
  uid: string
): Promise<PersonalTradingPlan | null> {
  const path = `users/${uid}/preferences/trading_plan`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'trading_plan'));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<PersonalTradingPlan>;
    return {
      maxRiskPct: typeof d.maxRiskPct === 'number' ? d.maxRiskPct : DEFAULT_TRADING_PLAN.maxRiskPct,
      maxDailyTrades: typeof d.maxDailyTrades === 'number' ? d.maxDailyTrades : DEFAULT_TRADING_PLAN.maxDailyTrades,
      maxConsecutiveLosses:
        typeof d.maxConsecutiveLosses === 'number'
          ? d.maxConsecutiveLosses
          : DEFAULT_TRADING_PLAN.maxConsecutiveLosses,
      minRR: typeof d.minRR === 'number' ? d.minRR : DEFAULT_TRADING_PLAN.minRR,
      allowedSession: d.allowedSession ?? DEFAULT_TRADING_PLAN.allowedSession,
      preferredMarkets: Array.isArray(d.preferredMarkets)
        ? d.preferredMarkets.slice(0, 6)
        : DEFAULT_TRADING_PLAN.preferredMarkets,
      requireStopLoss: typeof d.requireStopLoss === 'boolean' ? d.requireStopLoss : true,
      rulesNote: typeof d.rulesNote === 'string' ? d.rulesNote.slice(0, 800) : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function persistTradingPlanRemote(
  uid: string,
  plan: PersonalTradingPlan
): Promise<void> {
  const path = `users/${uid}/preferences/trading_plan`;
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'trading_plan'), {
      uid,
      maxRiskPct: Math.min(10, Math.max(0.25, plan.maxRiskPct)),
      maxDailyTrades: Math.min(20, Math.max(1, Math.round(plan.maxDailyTrades))),
      maxConsecutiveLosses: Math.min(10, Math.max(1, Math.round(plan.maxConsecutiveLosses))),
      minRR: Math.min(10, Math.max(0.5, plan.minRR)),
      allowedSession: plan.allowedSession,
      preferredMarkets: plan.preferredMarkets.slice(0, 6),
      requireStopLoss: Boolean(plan.requireStopLoss),
      rulesNote: plan.rulesNote.slice(0, 800),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPriceAlertsRemote(
  uid: string
): Promise<PriceAlertsState | null> {
  const path = `users/${uid}/preferences/price_alerts`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'price_alerts'));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<PriceAlertsState>;
    return {
      alerts: Array.isArray(d.alerts) ? d.alerts.slice(0, 30) : [],
      favorites: Array.isArray(d.favorites) ? d.favorites.slice(0, 40) : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function persistPriceAlertsRemote(
  uid: string,
  state: PriceAlertsState
): Promise<void> {
  const path = `users/${uid}/preferences/price_alerts`;
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'price_alerts'), {
      uid,
      alerts: state.alerts.slice(0, 30),
      favorites: state.favorites.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchJourneyProgressRemote(
  uid: string
): Promise<JourneyProgressRecord | null> {
  const path = `users/${uid}/preferences/journey_progress`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'journey_progress'));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<JourneyProgressRecord>;
    return {
      completedSteps: sanitizeJourneyStepIds(d.completedSteps),
      dismissedBanner: Boolean(d.dismissedBanner),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function persistJourneyProgressRemote(
  uid: string,
  record: JourneyProgressRecord
): Promise<void> {
  const path = `users/${uid}/preferences/journey_progress`;
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'journey_progress'), {
      uid,
      completedSteps: sanitizeJourneyStepIds(record.completedSteps).slice(0, 5),
      dismissedBanner: Boolean(record.dismissedBanner),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeAcademyProgressRemote(
  uid: string,
  onUpdate: (remote: Partial<AcademyProgress>) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'preferences', 'academy_progress'),
    (snap) => {
      if (!snap.exists()) return;
      onUpdate(snap.data() as Partial<AcademyProgress>);
    },
    () => {
      // Non-fatal offline fallback
    }
  );
}

export function subscribeTradingPlanRemote(
  uid: string,
  onUpdate: (plan: PersonalTradingPlan) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'preferences', 'trading_plan'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Partial<PersonalTradingPlan>;
      onUpdate({
        maxRiskPct: typeof d.maxRiskPct === 'number' ? d.maxRiskPct : DEFAULT_TRADING_PLAN.maxRiskPct,
        maxDailyTrades: typeof d.maxDailyTrades === 'number' ? d.maxDailyTrades : DEFAULT_TRADING_PLAN.maxDailyTrades,
        maxConsecutiveLosses:
          typeof d.maxConsecutiveLosses === 'number'
            ? d.maxConsecutiveLosses
            : DEFAULT_TRADING_PLAN.maxConsecutiveLosses,
        minRR: typeof d.minRR === 'number' ? d.minRR : DEFAULT_TRADING_PLAN.minRR,
        allowedSession: d.allowedSession ?? DEFAULT_TRADING_PLAN.allowedSession,
        preferredMarkets: Array.isArray(d.preferredMarkets)
          ? d.preferredMarkets.slice(0, 6)
          : DEFAULT_TRADING_PLAN.preferredMarkets,
        requireStopLoss: typeof d.requireStopLoss === 'boolean' ? d.requireStopLoss : true,
        rulesNote: typeof d.rulesNote === 'string' ? d.rulesNote.slice(0, 800) : '',
      });
    },
    () => {
      // Non-fatal offline fallback
    }
  );
}

export function subscribePriceAlertsRemote(
  uid: string,
  onUpdate: (state: PriceAlertsState) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'preferences', 'price_alerts'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Partial<PriceAlertsState>;
      onUpdate({
        alerts: Array.isArray(d.alerts) ? d.alerts.slice(0, 30) : [],
        favorites: Array.isArray(d.favorites) ? d.favorites.slice(0, 40) : [],
      });
    },
    () => {
      // Non-fatal offline fallback
    }
  );
}

export function subscribeJourneyProgressRemote(
  uid: string,
  onUpdate: (record: JourneyProgressRecord) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'preferences', 'journey_progress'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Partial<JourneyProgressRecord>;
      onUpdate({
        completedSteps: sanitizeJourneyStepIds(d.completedSteps),
        dismissedBanner: Boolean(d.dismissedBanner),
      });
    },
    () => {
      // Non-fatal offline fallback
    }
  );
}


