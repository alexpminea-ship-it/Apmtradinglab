import type { AppLanguage, AppSection } from '../types/trading';
import { emitDataSync } from './dataSyncBus';

export type GuestGoalId = 'learn' | 'risk' | 'bot' | 'journal';

export type GuestMilestoneId =
  | 'chart_setup_done'
  | 'market_quiz_done'
  | 'risk_simulator_done'
  | 'academy_lesson_1'
  | 'calculator_done';

export const MILESTONE_CROWN_CREDITS: Record<GuestMilestoneId, number> = {
  chart_setup_done: 15,
  market_quiz_done: 20,
  risk_simulator_done: 10,
  academy_lesson_1: 20,
  calculator_done: 10,
};

export interface GuestIncentiveState {
  visitedSections: string[];
  interactionCount: number;
  selectedGoal: GuestGoalId | null;
  lastSymbol: string;
  firstSeenMs: number;
  dismissedUntilMs: number;
  completedMilestones: GuestMilestoneId[];
  guestCrownCredits: number;
  dismissedMilestoneCount: number;
  lastCompletedMilestone: GuestMilestoneId | null;
}

const STORAGE_KEY = 'apm_guest_incentive_v1';
export const DISMISS_SNOOZE_MS = 24 * 60 * 60 * 1000; // Kept exported for backward compatibility
export const MIN_ENGAGEMENT_DELAY_MS = 12_000; // Legacy export; dock no longer triggers on timer

const VALID_MILESTONES: ReadonlySet<GuestMilestoneId> = new Set([
  'chart_setup_done',
  'market_quiz_done',
  'risk_simulator_done',
  'academy_lesson_1',
  'calculator_done',
]);

export function createInitialGuestIncentiveState(nowMs = Date.now()): GuestIncentiveState {
  return {
    visitedSections: [],
    interactionCount: 0,
    selectedGoal: null,
    lastSymbol: '',
    firstSeenMs: nowMs,
    dismissedUntilMs: 0,
    completedMilestones: [],
    guestCrownCredits: 0,
    dismissedMilestoneCount: 0,
    lastCompletedMilestone: null,
  };
}

export function loadGuestIncentiveState(nowMs = Date.now()): GuestIncentiveState {
  if (typeof window === 'undefined') {
    return createInitialGuestIncentiveState(nowMs);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialGuestIncentiveState(nowMs);
    const parsed = JSON.parse(raw) as Partial<GuestIncentiveState>;
    const validGoal =
      parsed.selectedGoal === 'learn' ||
      parsed.selectedGoal === 'risk' ||
      parsed.selectedGoal === 'bot' ||
      parsed.selectedGoal === 'journal'
        ? parsed.selectedGoal
        : null;
    const completedMilestones = Array.isArray(parsed.completedMilestones)
      ? Array.from(
          new Set(
            parsed.completedMilestones.filter((m): m is GuestMilestoneId =>
              typeof m === 'string' && VALID_MILESTONES.has(m as GuestMilestoneId)
            )
          )
        )
      : [];
    const lastMilestone =
      typeof parsed.lastCompletedMilestone === 'string' &&
      VALID_MILESTONES.has(parsed.lastCompletedMilestone as GuestMilestoneId)
        ? (parsed.lastCompletedMilestone as GuestMilestoneId)
        : (completedMilestones[completedMilestones.length - 1] ?? null);
    const derivedCredits = completedMilestones.reduce(
      (sum, m) => sum + (MILESTONE_CROWN_CREDITS[m] ?? 0),
      0
    );
    const guestCrownCredits =
      typeof parsed.guestCrownCredits === 'number' && Number.isFinite(parsed.guestCrownCredits)
        ? Math.max(derivedCredits, Math.min(500, Math.floor(parsed.guestCrownCredits)))
        : derivedCredits;

    return {
      visitedSections: Array.isArray(parsed.visitedSections)
        ? parsed.visitedSections.filter((s): s is string => typeof s === 'string').slice(0, 12)
        : [],
      interactionCount:
        typeof parsed.interactionCount === 'number' && Number.isFinite(parsed.interactionCount)
          ? Math.max(0, Math.min(500, Math.floor(parsed.interactionCount)))
          : 0,
      selectedGoal: validGoal,
      lastSymbol: typeof parsed.lastSymbol === 'string' ? parsed.lastSymbol.slice(0, 20) : '',
      firstSeenMs:
        typeof parsed.firstSeenMs === 'number' && Number.isFinite(parsed.firstSeenMs)
          ? parsed.firstSeenMs
          : nowMs,
      dismissedUntilMs:
        typeof parsed.dismissedUntilMs === 'number' && Number.isFinite(parsed.dismissedUntilMs)
          ? parsed.dismissedUntilMs
          : 0,
      completedMilestones,
      guestCrownCredits,
      dismissedMilestoneCount:
        typeof parsed.dismissedMilestoneCount === 'number' &&
        Number.isFinite(parsed.dismissedMilestoneCount)
          ? Math.max(0, Math.min(20, Math.floor(parsed.dismissedMilestoneCount)))
          : 0,
      lastCompletedMilestone: lastMilestone,
    };
  } catch {
    return createInitialGuestIncentiveState(nowMs);
  }
}

export function saveGuestIncentiveState(state: GuestIncentiveState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    emitDataSync(STORAGE_KEY);
  } catch {
    // ignore storage quota errors
  }
}

export function clearGuestIncentiveProgress(nowMs = Date.now()): GuestIncentiveState {
  const fresh = createInitialGuestIncentiveState(nowMs);
  saveGuestIncentiveState(fresh);
  return fresh;
}

export function recordGuestSectionVisit(
  state: GuestIncentiveState,
  section: string,
  symbol?: string
): GuestIncentiveState {
  const visited = state.visitedSections.includes(section)
    ? state.visitedSections
    : [...state.visitedSections, section].slice(0, 12);
  return {
    ...state,
    visitedSections: visited,
    interactionCount: state.interactionCount + 1,
    lastSymbol: symbol ? symbol.trim().slice(0, 20) : state.lastSymbol,
  };
}

/**
 * Records a genuine completed guest milestone, awards local Crown Credits once,
 * and allows the compact Google prompt to appear cleanly for this new milestone.
 */
export function recordGuestMilestone(
  state: GuestIncentiveState,
  milestone: GuestMilestoneId,
  customCredits?: number
): { nextState: GuestIncentiveState; isNew: boolean; creditsAwarded: number } {
  if (state.completedMilestones.includes(milestone)) {
    return { nextState: state, isNew: false, creditsAwarded: 0 };
  }
  const creditsAwarded = Math.max(
    0,
    Math.min(50, Math.round(customCredits ?? MILESTONE_CROWN_CREDITS[milestone] ?? 10))
  );
  const nextMilestones = [...state.completedMilestones, milestone];
  return {
    isNew: true,
    creditsAwarded,
    nextState: {
      ...state,
      completedMilestones: nextMilestones,
      guestCrownCredits: state.guestCrownCredits + creditsAwarded,
      lastCompletedMilestone: milestone,
      interactionCount: state.interactionCount + 1,
      // Reset time snooze only because a genuinely new milestone was just earned
      dismissedUntilMs: 0,
    },
  };
}

export function selectGuestGoal(
  state: GuestIncentiveState,
  goal: GuestGoalId
): GuestIncentiveState {
  return {
    ...state,
    selectedGoal: goal,
    interactionCount: state.interactionCount + 1,
  };
}

/**
 * Dismissing the Google prompt snoozes it strictly until the guest completes
 * the NEXT distinct milestone (never re-opening on page change or timer).
 */
export function snoozeGuestDock(
  state: GuestIncentiveState,
  nowMs = Date.now(),
  _durationMs = DISMISS_SNOOZE_MS
): GuestIncentiveState {
  return {
    ...state,
    dismissedUntilMs: nowMs,
    dismissedMilestoneCount: state.completedMilestones.length,
  };
}

/**
 * Strictly milestone-gated visibility rule:
 * - Never appears on arrival, after a timer, or merely from browsing pages.
 * - Appears ONLY after the guest completes at least one real milestone
 *   (60s chart setup, 5-question quiz, risk simulator, first Academy lesson, or calculator).
 * - If skipped with X, stays hidden until the guest completes another distinct milestone.
 */
export function shouldShowSmartSignupDock(
  state: GuestIncentiveState,
  activeSection: AppSection,
  _nowMs = Date.now()
): boolean {
  if (activeSection === 'account' || activeSection === 'legale') {
    return false;
  }
  const count = state.completedMilestones.length;
  if (count === 0) {
    return false;
  }
  return count > state.dismissedMilestoneCount;
}

export function getDockProgress(state: GuestIncentiveState): {
  completed: number;
  total: number;
  percent: number;
} {
  const total = 4;
  const completed = Math.min(total, state.completedMilestones.length);
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

export interface GoalOption {
  id: GuestGoalId;
  title: string;
  subtitle: string;
  unlocks: string[];
  recommendedSection: AppSection;
  ctaLabel: string;
}

export function getGuestGoalOptions(lang: AppLanguage): GoalOption[] {
  if (lang === 'en') {
    return [
      {
        id: 'learn',
        title: 'Learn from scratch',
        subtitle: '10-module Academy & visual quizzes',
        unlocks: [
          'Save lesson progress & quiz scores in the cloud',
          'Unlock the final completion certificate',
          'Keep your personal study roadmap synced on any device',
        ],
        recommendedSection: 'academy',
        ctaLabel: 'Unlock Study Plan Free',
      },
      {
        id: 'risk',
        title: 'Master lot size & risk',
        subtitle: 'Position calculator & drawdown discipline',
        unlocks: [
          'Save your risk presets and stop-loss templates',
          'Pre-trade checklist synced across desktop & mobile',
          'Zero-risk simulation rules for Forex & Gold',
        ],
        recommendedSection: 'calcolatore',
        ctaLabel: 'Save Risk Plan Free',
      },
      {
        id: 'bot',
        title: 'Follow the Bot Demo',
        subtitle: 'Read-only paper demo & pre-launch roadmap',
        unlocks: [
          'Track the paper demo journal & equity curve',
          'Keep pre-launch access to the upcoming MT5 Bot',
          'Access educational broker info & MIDAS MARKET details',
        ],
        recommendedSection: 'bot_preview',
        ctaLabel: 'Save Demo Access Free',
      },
      {
        id: 'journal',
        title: 'Track my P&L Journal',
        subtitle: 'Multi-account Demo & Live analytics',
        unlocks: [
          'Separate Demo and Live accounts cleanly in the cloud',
          'Monthly P&L calendar with win rate & drawdown stats',
          'Invite friends free to earn Crown Credits rewards',
        ],
        recommendedSection: 'dashboard',
        ctaLabel: 'Activate Journal Free',
      },
    ];
  }

  if (lang === 'es') {
    return [
      {
        id: 'learn',
        title: 'Aprender desde cero',
        subtitle: 'Academia de 10 módulos y quizzes visuales',
        unlocks: [
          'Guarda tu progreso y notas de quiz en la nube',
          'Desbloquea el certificado final de la Academia',
          'Accede a tu ruta de estudio desde cualquier dispositivo',
        ],
        recommendedSection: 'academy',
        ctaLabel: 'Activar Plan Gratis',
      },
      {
        id: 'risk',
        title: 'Calcular lotes y riesgo',
        subtitle: 'Calculadora de posición y control de drawdown',
        unlocks: [
          'Guarda tus plantillas de riesgo y stop loss',
          'Checklist pre-operación sincronizada en móvil y PC',
          'Reglas de simulación sin riesgo para Forex y Oro',
        ],
        recommendedSection: 'calcolatore',
        ctaLabel: 'Guardar Plan de Riesgo',
      },
      {
        id: 'bot',
        title: 'Seguir el Bot Demo',
        subtitle: 'Paper demo de solo lectura y hoja de ruta',
        unlocks: [
          'Sigue el diario paper demo y la curva de equity',
          'Acceso anticipado al próximo Bot MT5',
          'Información educativa del bróker y MIDAS MARKET',
        ],
        recommendedSection: 'bot_preview',
        ctaLabel: 'Guardar Acceso Gratis',
      },
      {
        id: 'journal',
        title: 'Llevar mi Diario P&L',
        subtitle: 'Analítica multi-cuenta Demo y Live',
        unlocks: [
          'Separa cuentas Demo y Live de forma ordenada en la nube',
          'Calendario mensual P&L con win rate y drawdown',
          'Invita amigos gratis y acumula Crown Credits',
        ],
        recommendedSection: 'dashboard',
        ctaLabel: 'Activar Diario Gratis',
      },
    ];
  }

  return [
    {
      id: 'learn',
      title: 'Imparare da zero',
      subtitle: 'Academy 10 moduli e quiz visivi',
      unlocks: [
        'Salva lezioni completate e punteggi quiz nel cloud',
        'Sblocca il certificato finale di completamento',
        'Riprendi il percorso di studio da smartphone o PC',
      ],
      recommendedSection: 'academy',
      ctaLabel: 'Attiva Piano Gratis',
    },
    {
      id: 'risk',
      title: 'Calcolare lotti e rischio',
      subtitle: 'Calcolatore posizione e controllo drawdown',
      unlocks: [
        'Salva i tuoi preset di rischio e stop-loss',
        'Checklist pre-trade sincronizzata su tutti i dispositivi',
        'Disciplina operativa senza rischi su Forex e Oro',
      ],
      recommendedSection: 'calcolatore',
      ctaLabel: 'Salva Piano Rischio',
    },
    {
      id: 'bot',
      title: 'Seguire il Bot Demo',
      subtitle: 'Paper demo in sola lettura e roadmap pre-lancio',
      unlocks: [
        'Segui il diario paper demo e la curva equity',
        'Accesso anticipato gratuito al futuro Bot MT5',
        'Info educative sul broker e MIDAS MARKET',
      ],
      recommendedSection: 'bot_preview',
      ctaLabel: 'Salva Accesso Gratis',
    },
    {
      id: 'journal',
      title: 'Tenere un Diario P&L',
      subtitle: 'Multi-conto Demo/Live e statistiche',
      unlocks: [
        'Separa conti Demo e Live salvati in automatico nel cloud',
        'Calendario P&L mensile con win rate e drawdown',
        'Invita amici gratis e accumula Crown Credits',
      ],
      recommendedSection: 'dashboard',
      ctaLabel: 'Attiva Diario Gratis',
    },
  ];
}

export interface ContextualDockCopy {
  eyebrow: string;
  headline: string;
  subtitle: string;
  benefits: string[];
  cta: string;
  dismiss: string;
  finePrint: string;
}

export function getMilestoneLabel(milestone: GuestMilestoneId | null, lang: AppLanguage): string {
  if (!milestone) return lang === 'en' ? 'Step completed' : lang === 'es' ? 'Paso completado' : 'Tappa completata';
  if (lang === 'en') {
    if (milestone === 'chart_setup_done') return 'Chart Setup step completed';
    if (milestone === 'market_quiz_done') return '5-question Quiz completed';
    if (milestone === 'risk_simulator_done') return 'Risk Simulator completed';
    if (milestone === 'academy_lesson_1') return 'First Academy lesson completed';
    return 'Risk Calculator step completed';
  }
  if (lang === 'es') {
    if (milestone === 'chart_setup_done') return 'Reto de gráfico completado';
    if (milestone === 'market_quiz_done') return 'Quiz de 5 preguntas completado';
    if (milestone === 'risk_simulator_done') return 'Simulador de riesgo completado';
    if (milestone === 'academy_lesson_1') return 'Primera lección completada';
    return 'Calculadora de riesgo completada';
  }
  if (milestone === 'chart_setup_done') return 'Sfida grafico completata';
  if (milestone === 'market_quiz_done') return 'Quiz 5 domande completato';
  if (milestone === 'risk_simulator_done') return 'Simulatore rischio completato';
  if (milestone === 'academy_lesson_1') return 'Prima lezione Academy completata';
  return 'Calcolatore rischio completato';
}

export function getContextualSignupCopy(
  _activeSection: AppSection,
  _selectedGoal: GuestGoalId | null,
  _lastSymbol: string,
  lang: AppLanguage,
  state?: GuestIncentiveState
): ContextualDockCopy {
  const credits = state?.guestCrownCredits ?? 0;
  const milestoneLabel = getMilestoneLabel(state?.lastCompletedMilestone ?? null, lang);

  if (lang === 'en') {
    return {
      eyebrow: credits > 0 ? `+${credits} CROWN CREDITS · ${milestoneLabel}` : milestoneLabel,
      headline: 'Save your progress, Crown Credits and referral link with Google.',
      subtitle: 'Free early access · Unlock the full APM pre-launch workspace in one click.',
      benefits: [
        'Keep your guest progress, quiz score & Crown Credits',
        'Unlock 10-module Academy, tools, Bot Demo & Journal',
        'Get your personal referral link (educational rewards only)',
      ],
      cta: 'Continue with Google',
      dismiss: 'Keep exploring as guest',
      finePrint: 'Pre-launch access Q1 2027 · Free · No card',
    };
  }

  if (lang === 'es') {
    return {
      eyebrow: credits > 0 ? `+${credits} CROWN CREDITS · ${milestoneLabel}` : milestoneLabel,
      headline: 'Guarda tu progreso, Crown Credits y enlace de referido con Google.',
      subtitle: 'Acceso anticipado gratis · Desbloquea APM completo en pre-lanzamiento.',
      benefits: [
        'Conserva tu progreso de invitado, quiz y Crown Credits',
        'Desbloquea Academia, herramientas, Bot Demo y Diario',
        'Obtén tu enlace de invitación (premios solo educativos)',
      ],
      cta: 'Continuar con Google',
      dismiss: 'Seguir como invitado',
      finePrint: 'Acceso anticipado Q1 2027 · Gratis · Sin tarjeta',
    };
  }

  return {
    eyebrow: credits > 0 ? `+${credits} CROWN CREDITS · ${milestoneLabel}` : milestoneLabel,
    headline: 'Salva progressi, Crown Credits e link referral con Google.',
    subtitle: 'Accesso anticipato gratuito · Sblocca APM completo in pre-lancio.',
    benefits: [
      'Unisci i progressi ospite, quiz e Crown Credits',
      'Sblocca Academy, strumenti, Bot Demo e Journal',
      'Ottieni il tuo link invito personale (premi educativi)',
    ],
    cta: 'Continua con Google',
    dismiss: 'Continua come ospite',
    finePrint: 'Pre-lancio Q1 2027 · Gratis · Nessuna carta',
  };
}
