import type { AppLanguage, AppSection } from '../types/trading';

export type JourneyStepId =
  | 'profile'
  | 'academy'
  | 'practice'
  | 'referral'
  | 'operate';

export const JOURNEY_STEP_IDS: readonly JourneyStepId[] = [
  'profile',
  'academy',
  'practice',
  'referral',
  'operate',
] as const;

export type JourneyPhase =
  | 'onboarding'
  | 'learning'
  | 'practice'
  | 'referral'
  | 'monetization'
  | 'graduated';

export interface JourneyProgressRecord {
  completedSteps: JourneyStepId[];
  dismissedBanner: boolean;
}

export interface JourneyEvaluationInput {
  hasProfile: boolean;
  completedLessonsCount: number;
  strategiesCount: number;
  journalEntriesCount: number;
  referralInvitedCount: number;
  savedSteps: JourneyStepId[];
}

export interface JourneyStepView {
  id: JourneyStepId;
  order: number;
  phaseLabel: string;
  title: string;
  subtitle: string;
  benefitNote: string;
  ctaLabel: string;
  secondaryCtaLabel?: string;
  targetSection: AppSection;
  status: 'completed' | 'current' | 'upcoming';
  rewardHint: string;
}

export interface JourneySummary {
  steps: JourneyStepView[];
  completedCount: number;
  totalCount: number;
  progressPct: number;
  currentStep: JourneyStepView | null;
  phase: JourneyPhase;
  isAllCompleted: boolean;
  effectiveCompletedIds: JourneyStepId[];
}

export function sanitizeJourneyStepIds(input: unknown): JourneyStepId[] {
  if (!Array.isArray(input)) return [];
  const valid = new Set<JourneyStepId>(JOURNEY_STEP_IDS);
  const out: JourneyStepId[] = [];
  for (const item of input) {
    if (typeof item === 'string' && valid.has(item as JourneyStepId)) {
      if (!out.includes(item as JourneyStepId)) {
        out.push(item as JourneyStepId);
      }
    }
  }
  return out;
}

export function mergeJourneyRecords(
  local: JourneyProgressRecord,
  remote: Partial<JourneyProgressRecord> | null
): JourneyProgressRecord {
  if (!remote) return local;
  const mergedSteps = sanitizeJourneyStepIds([
    ...local.completedSteps,
    ...(Array.isArray(remote.completedSteps) ? remote.completedSteps : []),
  ]);
  return {
    completedSteps: mergedSteps,
    dismissedBanner: Boolean(local.dismissedBanner || remote.dismissedBanner),
  };
}

export function addJourneyStep(
  record: JourneyProgressRecord,
  stepId: JourneyStepId
): JourneyProgressRecord {
  if (record.completedSteps.includes(stepId)) return record;
  return {
    ...record,
    completedSteps: sanitizeJourneyStepIds([...record.completedSteps, stepId]),
  };
}

export function getJourneyStorageKey(uid: string): string {
  return `apm_user_journey_v1_${uid}`;
}

export function loadLocalJourneyRecord(uid: string): JourneyProgressRecord {
  if (typeof window === 'undefined' || !uid) {
    return { completedSteps: [], dismissedBanner: false };
  }
  try {
    const raw = window.localStorage.getItem(getJourneyStorageKey(uid));
    if (!raw) return { completedSteps: [], dismissedBanner: false };
    const parsed = JSON.parse(raw) as Partial<JourneyProgressRecord>;
    return {
      completedSteps: sanitizeJourneyStepIds(parsed.completedSteps),
      dismissedBanner: Boolean(parsed.dismissedBanner),
    };
  } catch {
    return { completedSteps: [], dismissedBanner: false };
  }
}

export function saveLocalJourneyRecord(
  uid: string,
  record: JourneyProgressRecord
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(
      getJourneyStorageKey(uid),
      JSON.stringify({
        completedSteps: sanitizeJourneyStepIds(record.completedSteps),
        dismissedBanner: Boolean(record.dismissedBanner),
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

interface StepCopy {
  phaseLabel: string;
  title: string;
  subtitle: string;
  benefitNote: string;
  ctaLabel: string;
  secondaryCtaLabel?: string;
  rewardHint: string;
}

function getStepCopy(id: JourneyStepId, lang: AppLanguage): StepCopy {
  if (lang === 'en') {
    switch (id) {
      case 'profile':
        return {
          phaseLabel: 'Step 01 · Free Setup',
          title: 'Complete Your Free Study Profile',
          subtitle:
            'Set your experience level and preferred market to unlock cloud sync across desktop and mobile.',
          benefitNote: '100% free forever — zero course paywalls or hidden fees.',
          ctaLabel: 'Complete Profile',
          rewardHint: '+100 Crown Credits',
        };
      case 'academy':
        return {
          phaseLabel: 'Step 02 · Study Free',
          title: 'Complete Your First Academy Lesson',
          subtitle:
            'Start with Module 0 on candlesticks and market structure. You never pay for study tools or Academy lessons here.',
          benefitNote: '10 structured modules, OHLC labs & glossary open at 0 €.',
          ctaLabel: 'Start Lesson 1 Free',
          rewardHint: '+150 Crown Credits',
        };
      case 'practice':
        return {
          phaseLabel: 'Step 03 · Risk & Demo',
          title: 'Practice Risk Sizing & Demo Journal',
          subtitle:
            'Test exact lot sizes on the Risk Calculator and log your first demo plan or simulation before ever risking real capital.',
          benefitNote: 'Master stop-loss discipline and risk/reward in demo first.',
          ctaLabel: 'Open Risk Calculator',
          secondaryCtaLabel: 'Open Demo Journal',
          rewardHint: 'Demo discipline',
        };
      case 'referral':
        return {
          phaseLabel: 'Step 04 · Invite & Grow',
          title: 'Invite Friends with Your Referral Link',
          subtitle:
            'Share your personal link so friends study for free too. Every verified invite earns Crown Credits to unlock advanced reports.',
          benefitNote: 'Unlock Silver, Gold & King educational perks without paying.',
          ctaLabel: 'Copy Referral Link',
          secondaryCtaLabel: 'Open Referral Hub',
          rewardHint: '+200 Credits / friend',
        };
      case 'operate':
        return {
          phaseLabel: 'Step 05 · When Ready',
          title: 'Explore Partner Broker & MIDAS MARKET',
          subtitle:
            'Only after studying and practicing in demo: discover the official partner broker and the private MIDAS MARKET signal room.',
          benefitNote: 'Optional next step when you feel ready to trade.',
          ctaLabel: 'Explore Partner Broker',
          secondaryCtaLabel: 'MIDAS MARKET Room',
          rewardHint: 'Operational access',
        };
    }
  }

  if (lang === 'es') {
    switch (id) {
      case 'profile':
        return {
          phaseLabel: 'Paso 01 · Inicio Gratis',
          title: 'Completa tu Perfil Gratuito',
          subtitle:
            'Elige tu nivel y mercado favorito para activar la sincronización en la nube entre móvil y escritorio.',
          benefitNote: '100% gratis siempre — sin cursos de pago ni costes ocultos.',
          ctaLabel: 'Completar Perfil',
          rewardHint: '+100 Crown Credits',
        };
      case 'academy':
        return {
          phaseLabel: 'Paso 02 · Estudia Gratis',
          title: 'Completa tu Primera Lección en Academy',
          subtitle:
            'Empieza por el Módulo 0 de velas y estructura. Aquí no pagas por la Academy ni por herramientas de estudio.',
          benefitNote: '10 módulos, laboratorios OHLC y glosario incluidos a 0 €.',
          ctaLabel: 'Empezar Lección 1 Gratis',
          rewardHint: '+150 Crown Credits',
        };
      case 'practice':
        return {
          phaseLabel: 'Paso 03 · Riesgo y Demo',
          title: 'Usa la Calculadora de Riesgo y Diario Demo',
          subtitle:
            'Calcula tu lotaje exacto y registra tu primera simulación demo antes de pensar en operar con capital real.',
          benefitNote: 'Aprende disciplina de stop-loss y R:R sin arriesgar dinero.',
          ctaLabel: 'Abrir Calculadora',
          secondaryCtaLabel: 'Abrir Diario Demo',
          rewardHint: 'Disciplina demo',
        };
      case 'referral':
        return {
          phaseLabel: 'Paso 04 · Invita y Desbloquea',
          title: 'Invita Amigos con tu Enlace Referral',
          subtitle:
            'Comparte tu enlace para que tus amigos estudien gratis y acumula Crown Credits para desbloquear reportes y niveles.',
          benefitNote: 'Desbloquea ventajas Silver, Gold y King sin pagar nada.',
          ctaLabel: 'Copiar Enlace Referral',
          secondaryCtaLabel: 'Abrir Panel Referral',
          rewardHint: '+200 Credits / amigo',
        };
      case 'operate':
        return {
          phaseLabel: 'Paso 05 · Cuando Estés Listo',
          title: 'Descubre el Broker Partner y MIDAS MARKET',
          subtitle:
            'Solo cuando ya dominas el estudio y la práctica demo: accede al broker partner oficial y a la sala privada MIDAS MARKET.',
          benefitNote: 'Paso opcional para cuando decidas operar más adelante.',
          ctaLabel: 'Ver Broker Partner',
          secondaryCtaLabel: 'Sala MIDAS MARKET',
          rewardHint: 'Acceso operativo',
        };
    }
  }

  // Italian (default)
  switch (id) {
    case 'profile':
      return {
        phaseLabel: 'Passo 01 · Attivazione Gratis',
        title: 'Completa il tuo Profilo Gratuito',
        subtitle:
          'Imposta livello ed asset preferito per sincronizzare progressi, strategie e diario tra smartphone e PC.',
        benefitNote: 'Zero corsi a pagamento: qui studi e usi gli strumenti gratis.',
        ctaLabel: 'Completa Profilo',
        rewardHint: '+100 Crown Credits',
      };
    case 'academy':
      return {
        phaseLabel: 'Passo 02 · Studia Gratis',
        title: 'Completa la Prima Lezione in Academy',
        subtitle:
          'Parti dal Modulo 0 su candele e struttura di mercato. Non devi pagare per Academy, laboratori OHLC o strumenti di studio.',
        benefitNote: '10 moduli completi, quiz visivi e glossario aperti a 0 €.',
        ctaLabel: 'Inizia Lezione 1 Gratis',
        rewardHint: '+150 Crown Credits',
      };
    case 'practice':
      return {
        phaseLabel: 'Passo 03 · Rischio & Demo',
        title: 'Prova Calcolatore Rischio e Diario Demo',
        subtitle:
          'Calcola i lotti esatti in base allo Stop Loss e salva la tua prima simulazione demo per allenare il metodo senza rischi.',
        benefitNote: 'Prima impari a proteggere il capitale in demo, poi decidi.',
        ctaLabel: 'Apri Calcolatore Rischio',
        secondaryCtaLabel: 'Apri Diario Demo',
        rewardHint: 'Metodo & disciplina',
      };
    case 'referral':
      return {
        phaseLabel: 'Passo 04 · Invita & Sblocca',
        title: 'Invita Amici con il tuo Link Referral',
        subtitle:
          'Condividi il link personale con chi vuole studiare gratis: per ogni amico registrato guadagni Crown Credits e sblocchi report e livelli.',
        benefitNote: 'Sblocca vantaggi Silver, Gold e King gratis invitando amici.',
        ctaLabel: 'Copia Link Referral',
        secondaryCtaLabel: 'Apri Area Referral',
        rewardHint: '+200 Credits / amico',
      };
    case 'operate':
      return {
        phaseLabel: 'Passo 05 · Quando Sei Pronto',
        title: 'Passa all’Operatività & Sala MIDAS MARKET',
        subtitle:
          'Solo dopo aver studiato e fatto pratica in demo: scopri il broker partner ufficiale e richiedi accesso alla sala privata MIDAS MARKET.',
        benefitNote: 'Scelta facoltativa per chi vuole operare con metodo.',
        ctaLabel: 'Scopri Broker Partner',
        secondaryCtaLabel: 'Sala MIDAS MARKET',
        rewardHint: 'Step operativo',
      };
  }
}

const STEP_TARGET_SECTIONS: Record<JourneyStepId, AppSection> = {
  profile: 'account',
  academy: 'academy',
  practice: 'calcolatore',
  referral: 'referral',
  operate: 'broker',
};

export function evaluateUserJourney(
  input: JourneyEvaluationInput,
  lang: AppLanguage = 'it'
): JourneySummary {
  const savedSet = new Set<JourneyStepId>(sanitizeJourneyStepIds(input.savedSteps));

  const completionMap: Record<JourneyStepId, boolean> = {
    profile: Boolean(input.hasProfile || savedSet.has('profile')),
    academy: Boolean(input.completedLessonsCount >= 1 || savedSet.has('academy')),
    practice: Boolean(
      input.strategiesCount >= 1 ||
        input.journalEntriesCount >= 1 ||
        savedSet.has('practice')
    ),
    referral: Boolean(input.referralInvitedCount >= 1 || savedSet.has('referral')),
    operate: Boolean(savedSet.has('operate')),
  };

  let assignedCurrent = false;
  const steps: JourneyStepView[] = JOURNEY_STEP_IDS.map((id, idx) => {
    const done = completionMap[id];
    let status: JourneyStepView['status'];
    if (done) {
      status = 'completed';
    } else if (!assignedCurrent) {
      status = 'current';
      assignedCurrent = true;
    } else {
      status = 'upcoming';
    }
    const copy = getStepCopy(id, lang);
    return {
      id,
      order: idx + 1,
      phaseLabel: copy.phaseLabel,
      title: copy.title,
      subtitle: copy.subtitle,
      benefitNote: copy.benefitNote,
      ctaLabel: copy.ctaLabel,
      secondaryCtaLabel: copy.secondaryCtaLabel,
      targetSection: STEP_TARGET_SECTIONS[id],
      status,
      rewardHint: copy.rewardHint,
    };
  });

  const effectiveCompletedIds = steps
    .filter((s) => s.status === 'completed')
    .map((s) => s.id);
  const completedCount = effectiveCompletedIds.length;
  const totalCount = steps.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);
  const currentStep = steps.find((s) => s.status === 'current') ?? null;
  const isAllCompleted = completedCount === totalCount;

  const phase: JourneyPhase = !currentStep
    ? 'graduated'
    : currentStep.id === 'profile'
      ? 'onboarding'
      : currentStep.id === 'academy'
        ? 'learning'
        : currentStep.id === 'practice'
          ? 'practice'
          : currentStep.id === 'referral'
            ? 'referral'
            : 'monetization';

  return {
    steps,
    completedCount,
    totalCount,
    progressPct,
    currentStep,
    phase,
    isAllCompleted,
    effectiveCompletedIds,
  };
}
