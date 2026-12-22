import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Gift,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { AppLanguage, AppSection } from '../types/trading';
import { buildReferralShareUrl } from '../utils/referral';
import type { JourneyStepId, JourneySummary } from '../utils/userJourney';

interface GuestPathRoadmapProps {
  lang: AppLanguage;
  onStartRegistration: (trigger: string) => void;
  onNavigateToSection: (section: AppSection) => void;
  onOpenMidasRoom?: () => void;
  compact?: boolean;
}

interface GuestStage {
  num: string;
  phase: string;
  title: string;
  detail: string;
  costLabel: string;
  actionLabel: string;
  actionType: 'register' | 'academy' | 'referral' | 'broker';
}

function getGuestStages(lang: AppLanguage): GuestStage[] {
  if (lang === 'en') {
    return [
      {
        num: '01',
        phase: 'Start Here',
        title: 'Create Free Account',
        detail:
          'Sign up with Google in 10 seconds to unlock your personal step-by-step roadmap, cloud sync, and welcome Crown Credits.',
        costLabel: '0 € · 10 seconds',
        actionLabel: 'Create Free Account',
        actionType: 'register',
      },
      {
        num: '02',
        phase: 'Study & Practice',
        title: 'Learn with Free Tools',
        detail:
          'You never pay for courses or study tools here. Use the 10-module Academy, Risk Calculator, and Demo Journal completely free.',
        costLabel: '0 € · Always Free',
        actionLabel: 'Preview Free Academy',
        actionType: 'academy',
      },
      {
        num: '03',
        phase: 'Invite & Unlock',
        title: 'Share Referral Link',
        detail:
          'Invite friends to learn for free too. Earn Crown Credits automatically to unlock reports, templates, and Silver/Gold/King ranks.',
        costLabel: 'Crown Credits Rewards',
        actionLabel: 'See Referral Perks',
        actionType: 'referral',
      },
      {
        num: '04',
        phase: 'When Ready',
        title: 'Move to Live Execution',
        detail:
          'Only after studying and practicing in demo: explore our official partner broker and the private MIDAS MARKET signal room.',
        costLabel: 'Optional · At Your Pace',
        actionLabel: 'Explore Partner & Room',
        actionType: 'broker',
      },
    ];
  }

  if (lang === 'es') {
    return [
      {
        num: '01',
        phase: 'Empieza Aquí',
        title: 'Regístrate Gratis',
        detail:
          'Entra con Google en 10 segundos para activar tu ruta paso a paso, guardado en la nube y Crown Credits de bienvenida.',
        costLabel: '0 € · 10 segundos',
        actionLabel: 'Crear Cuenta Gratis',
        actionType: 'register',
      },
      {
        num: '02',
        phase: 'Estudio y Práctica',
        title: 'Herramientas de Estudio Gratis',
        detail:
          'Aquí no pagas cursos ni herramientas. Estudia con la Academy de 10 módulos, Calculadora de Riesgo y Diario Demo a coste cero.',
        costLabel: '0 € · Siempre Gratis',
        actionLabel: 'Ver Academy Gratis',
        actionType: 'academy',
      },
      {
        num: '03',
        phase: 'Invita y Desbloquea',
        title: 'Comparte tu Enlace Referral',
        detail:
          'Invita a amigos a estudiar gratis y acumula Crown Credits para desbloquear reportes y niveles Silver, Gold y King sin pagar.',
        costLabel: 'Premios Crown Credits',
        actionLabel: 'Ver Programa Referral',
        actionType: 'referral',
      },
      {
        num: '04',
        phase: 'Más Adelante',
        title: 'Pasa a Operar Cuando Estés Listo',
        detail:
          'Solo cuando domines la base en demo: descubre el broker partner oficial y el acceso a la sala privada MIDAS MARKET.',
        costLabel: 'Opcional · A Tu Ritmo',
        actionLabel: 'Ver Broker y Sala',
        actionType: 'broker',
      },
    ];
  }

  return [
    {
      num: '01',
      phase: 'Inizia da Qui',
      title: 'Registrati Gratis (10s)',
      detail:
        'Crea il tuo profilo con Google in un clic per attivare il percorso guidato passo passo, il salvataggio cloud e i primi Crown Credits.',
      costLabel: '0 € · Nessuna carta',
      actionLabel: 'Crea Account Gratuito',
      actionType: 'register',
    },
    {
      num: '02',
      phase: 'Studia & Simula',
      title: 'Strumenti di Studio a 0 €',
      detail:
        'Non paghi corsi né strumenti: hai Academy da 10 moduli, Calcolatore Rischio, Grafici e Diario Demo completamente gratuiti.',
      costLabel: '0 € · Gratis per sempre',
      actionLabel: 'Esplora Academy Gratis',
      actionType: 'academy',
    },
    {
      num: '03',
      phase: 'Invita & Fidelizza',
      title: 'Invita Amici con il Referral',
      detail:
        'Condividi il tuo link personale con chi vuole imparare: accumuli Crown Credits gratuiti e sblocchi report e livelli Silver, Gold e King.',
      costLabel: 'Premi formativi gratis',
      actionLabel: 'Scopri i Premi Referral',
      actionType: 'referral',
    },
    {
      num: '04',
      phase: 'Più Avanti',
      title: 'Operatività & MIDAS MARKET',
      detail:
        'Solo quando hai studiato e testato il metodo in demo: scopri il broker partner ufficiale e la sala segnali privata MIDAS MARKET.',
      costLabel: 'Facoltativo · Quando sei pronto',
      actionLabel: 'Scopri Broker & Sala',
      actionType: 'broker',
    },
  ];
}

export const GuestPathRoadmap: React.FC<GuestPathRoadmapProps> = ({
  lang,
  onStartRegistration,
  onNavigateToSection,
  compact = false,
}) => {
  const stages = getGuestStages(lang);
  const [activeIdx, setActiveIdx] = useState(0);
  const selected = stages[activeIdx] ?? stages[0];

  const handleStageAction = (type: GuestStage['actionType']) => {
    if (type === 'register') {
      onStartRegistration('guest_roadmap_cta');
    } else if (type === 'academy') {
      onNavigateToSection('academy');
    } else if (type === 'referral') {
      onNavigateToSection('referral');
    } else {
      onNavigateToSection('broker');
    }
  };

  return (
    <div
      aria-label={
        lang === 'en'
          ? 'APM 4-Step Guided Path'
          : lang === 'es'
            ? 'Ruta Guiada APM en 4 Pasos'
            : 'Percorso Guidato APM in 4 Fasi'
      }
      className="rounded-2xl bg-[#080E1B] border border-white/[0.09] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-white/[0.07]">
        <div className="space-y-1.5 min-w-0">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
            {lang === 'en'
              ? 'HOW APM TRADING LAB WORKS · ZERO PAID COURSES'
              : lang === 'es'
                ? 'CÓMO FUNCIONA APM TRADING LAB · CERO CURSOS DE PAGO'
                : 'COME FUNZIONA IL PERCORSO APM · ZERO CORSI A PAGAMENTO'}
          </p>
          <h2 className="text-lg sm:text-xl font-display font-bold text-[#F1F6FF] tracking-tight [text-wrap:balance]">
            {lang === 'en'
              ? 'Register free, study with zero paywalls, invite friends, and trade only when ready.'
              : lang === 'es'
                ? 'Regístrate gratis, estudia sin pagar herramientas, invita amigos y opera solo cuando estés listo.'
                : 'Registrati gratis, studia senza pagare strumenti, invita amici e passa all’operatività solo quando sei pronto.'}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onStartRegistration('guest_roadmap_primary')}
          className="gold-metallic-btn min-h-[44px] px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'en'
              ? 'Start Step 01 · Free Sign Up'
              : lang === 'es'
                ? 'Empezar Paso 01 · Registro Gratis'
                : 'Inizia dal Passo 01 · Registrati Gratis'}
          </span>
        </button>
      </div>

      {/* 4-Step Interactive Horizontal Rail */}
      <div
        role="tablist"
        aria-label="Fasi del percorso APM"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {stages.map((st, idx) => {
          const isSelected = idx === activeIdx;
          return (
            <button
              key={st.num}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveIdx(idx)}
              className={`text-left rounded-xl p-4 border transition-colors flex flex-col justify-between gap-2.5 min-w-0 ${
                isSelected
                  ? 'bg-[#0C0F17] border-[#59F6DB]/60'
                  : 'bg-[#060B15] border-white/[0.07] hover:border-white/[0.18]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span
                    className={
                      isSelected
                        ? 'font-bold text-[#59F6DB] tabular-nums'
                        : 'font-semibold text-[#A3B4CD] tabular-nums'
                    }
                  >
                    {st.num} · {st.phase}
                  </span>
                </div>
                <div className="text-sm font-semibold text-[#F1F6FF] leading-snug">
                  {st.title}
                </div>
                {!compact && (
                  <p className="text-xs text-[#A3B4CD] leading-relaxed">
                    {st.detail}
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-white/[0.06] text-[11px] font-mono text-[#C5CBD6]">
                {st.costLabel}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Stage Focused Footer Action */}
      <div className="pt-3 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#C5CBD6] min-w-0">
          <ShieldCheck className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">
            <strong className="text-[#F1F6FF]">
              {selected.num}. {selected.title}:
            </strong>{' '}
            {selected.detail}
          </span>
        </div>

        <button
          type="button"
          onClick={() => handleStageAction(selected.actionType)}
          className="text-xs font-semibold text-[#59F6DB] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors min-h-[36px]"
        >
          <span>{selected.actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

interface AuthenticatedJourneyHubProps {
  summary: JourneySummary;
  lang: AppLanguage;
  referralCode: string;
  userDisplayName?: string | null;
  onNavigateToSection: (section: AppSection) => void;
  onCompleteStep: (stepId: JourneyStepId) => void;
  onOpenMidasRoom: () => void;
}

const STEP_ICON_MAP: Record<JourneyStepId, typeof UserCheck> = {
  profile: UserCheck,
  academy: BookOpen,
  practice: Calculator,
  referral: Gift,
  operate: Building2,
};

export const AuthenticatedJourneyHub: React.FC<AuthenticatedJourneyHubProps> = ({
  summary,
  lang,
  referralCode,
  userDisplayName,
  onNavigateToSection,
  onCompleteStep,
  onOpenMidasRoom,
}) => {
  const [selectedStepId, setSelectedStepId] = useState<JourneyStepId>(
    summary.currentStep?.id ?? 'operate'
  );
  const [collapsed, setCollapsed] = useState<boolean>(summary.isAllCompleted);
  const [copiedLink, setCopiedLink] = useState(false);

  // Automatically follow the active step whenever the user completes a milestone
  useEffect(() => {
    if (summary.currentStep) {
      setSelectedStepId(summary.currentStep.id);
    }
  }, [summary.currentStep?.id]);

  const focusedStep =
    summary.steps.find((s) => s.id === selectedStepId) ??
    summary.currentStep ??
    summary.steps[summary.steps.length - 1];

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://apm-trading-lab.ai.studio';
  const shareUrl = buildReferralShareUrl(origin, referralCode);

  const handleCopyReferralInline = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const el = document.createElement('textarea');
      el.value = shareUrl;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedLink(true);
    onCompleteStep('referral');
    window.setTimeout(() => setCopiedLink(false), 2400);
  };

  const handlePrimaryAction = (stepId: JourneyStepId) => {
    if (stepId === 'profile') {
      onNavigateToSection('account');
    } else if (stepId === 'academy') {
      onNavigateToSection('academy');
    } else if (stepId === 'practice') {
      onNavigateToSection('calcolatore');
    } else if (stepId === 'referral') {
      void handleCopyReferralInline();
    } else if (stepId === 'operate') {
      onCompleteStep('operate');
      onNavigateToSection('broker');
    }
  };

  const handleSecondaryAction = (stepId: JourneyStepId) => {
    if (stepId === 'practice') {
      onNavigateToSection('journal');
    } else if (stepId === 'referral') {
      onNavigateToSection('referral');
    } else if (stepId === 'operate') {
      onCompleteStep('operate');
      onOpenMidasRoom();
    }
  };

  const greetingName = userDisplayName?.trim().split(/\s+/)[0];

  return (
    <section
      aria-label={
        lang === 'en'
          ? 'Your Guided APM Roadmap'
          : lang === 'es'
            ? 'Tu Ruta Guiada APM'
            : 'Il Tuo Percorso Guidato APM'
      }
      className="obsidian-panel rounded-2xl border border-[#59F6DB]/30 p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono uppercase tracking-[0.15em] text-[#59F6DB]">
            <span>
              {lang === 'en'
                ? 'YOUR STEP-BY-STEP ROADMAP'
                : lang === 'es'
                  ? 'TU RUTA PASO A PASO'
                  : 'IL TUO PERCORSO GUIDATO PASSO PASSO'}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="tabular-nums text-[#59F6DB] font-bold">
              {summary.completedCount}/{summary.totalCount} ({summary.progressPct}%)
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-display font-bold text-[#F1F6FF] tracking-tight">
            {summary.isAllCompleted
              ? lang === 'en'
                ? 'All 5 milestones completed — keep growing with referrals & discipline.'
                : lang === 'es'
                  ? 'Los 5 pasos completados — sigue creciendo con disciplina y referidos.'
                  : 'Tutti i 5 passaggi completati — continua a crescere con metodo e referral.'
              : lang === 'en'
                ? `${greetingName ? `${greetingName}, ` : ''}follow your next free milestone`
                : lang === 'es'
                  ? `${greetingName ? `${greetingName}, ` : ''}sigue tu próximo paso gratuito`
                  : `${greetingName ? `${greetingName}, ` : ''}segui il prossimo passo del tuo percorso`}
          </h2>

          <p className="text-xs text-[#A3B4CD] leading-relaxed">
            {lang === 'en'
              ? 'Academy, Calculator & Demo Journal are 100% free forever. Study first, invite friends for rewards, and move to live execution only when you feel ready.'
              : lang === 'es'
                ? 'Academy, Calculadora y Diario Demo son 100% gratis. Estudia primero, invita amigos para premios y opera solo cuando te sientas listo.'
                : 'Academy, Calcolatore e Diario Demo sono 100% gratuiti: non devi pagare per studiare. Impara il metodo, invita amici con il referral e passa all’operatività solo quando sei pronto.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.1] hover:border-[#59F6DB]/45 text-xs font-medium text-[#C5CBD6] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center shrink-0 transition-colors"
        >
          <span>
            {collapsed
              ? lang === 'en'
                ? 'Show Roadmap'
                : lang === 'es'
                  ? 'Ver Ruta'
                  : 'Mostra Percorso'
              : lang === 'en'
                ? 'Minimize'
                : lang === 'es'
                  ? 'Minimizar'
                  : 'Riduci'}
          </span>
          {collapsed ? (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Hairline Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-[#060B15] overflow-hidden border border-white/[0.06]">
        <div
          className="h-full bg-gradient-to-r from-[#9B7A1E] via-[#59F6DB] to-[#59F6DB] transition-all duration-300"
          style={{ width: `${Math.max(4, summary.progressPct)}%` }}
        />
      </div>

      {!collapsed && (
        <>
          {/* 5-Step Interactive Rail */}
          <div
            role="tablist"
            aria-label="Passaggi del percorso guidato"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5"
          >
            {summary.steps.map((step) => {
              const Icon = STEP_ICON_MAP[step.id];
              const isSelected = focusedStep.id === step.id;
              const isDone = step.status === 'completed';
              const isCurrent = step.status === 'current';

              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedStepId(step.id)}
                  className={`text-left rounded-xl p-3.5 border transition-colors flex flex-col justify-between gap-2 min-w-0 ${
                    isSelected
                      ? 'bg-[#0C0F17] border-[#59F6DB]/65'
                      : isDone
                        ? 'bg-[#060908] border-emerald-500/25 hover:border-emerald-400/45'
                        : 'bg-[#060B15] border-white/[0.07] hover:border-white/[0.18]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-mono tabular-nums font-bold ${
                        isDone
                          ? 'text-emerald-400'
                          : isCurrent
                            ? 'text-[#59F6DB]'
                            : 'text-[#8A919E]'
                      }`}
                    >
                      0{step.order}
                    </span>
                    {isDone ? (
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isCurrent ? 'text-[#59F6DB]' : 'text-[#6E7582]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="space-y-0.5">
                    <div
                      className={`text-xs font-semibold leading-snug ${
                        isDone
                          ? 'text-[#D6F5E3]'
                          : isSelected || isCurrent
                            ? 'text-[#F1F6FF]'
                            : 'text-[#B0B5C0]'
                      }`}
                    >
                      {step.title}
                    </div>
                    <div className="text-[10px] font-mono text-[#8A919E]">
                      {isDone
                        ? lang === 'en'
                          ? 'Completed'
                          : lang === 'es'
                            ? 'Completado'
                            : 'Completato'
                        : isCurrent
                          ? lang === 'en'
                            ? 'Next step'
                            : lang === 'es'
                              ? 'Siguiente paso'
                              : 'Prossimo passo'
                          : step.rewardHint}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Focused Step Action Strip (separated cleanly by hairline border) */}
          <div className="pt-4 border-t border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
                <span className="text-[#59F6DB] font-semibold">
                  {focusedStep.phaseLabel}
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="text-[#A3B4CD]">{focusedStep.rewardHint}</span>
              </div>

              <h3 className="text-base font-bold text-[#F1F6FF]">
                {focusedStep.title}
              </h3>

              <p className="text-xs sm:text-sm text-[#B8BEC8] leading-relaxed">
                {focusedStep.subtitle}
              </p>

              <p className="text-[11px] text-[#57EDC4]">{focusedStep.benefitNote}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handlePrimaryAction(focusedStep.id)}
                className="gold-metallic-btn min-h-[44px] px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {focusedStep.id === 'referral' ? (
                  copiedLink ? (
                    <>
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {lang === 'en'
                          ? 'Link Copied!'
                          : lang === 'es'
                            ? '¡Enlace Copiado!'
                            : 'Link Copiato!'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{focusedStep.ctaLabel}</span>
                    </>
                  )
                ) : (
                  <>
                    <span>{focusedStep.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </>
                )}
              </button>

              {focusedStep.secondaryCtaLabel && (
                <button
                  type="button"
                  onClick={() => handleSecondaryAction(focusedStep.id)}
                  className="desk-btn-ghost min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <span>{focusedStep.secondaryCtaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
};

interface ContextualJourneyBarProps {
  isGuest: boolean;
  activeSection: AppSection;
  summary: JourneySummary;
  dismissed: boolean;
  lang: AppLanguage;
  onOpenRegistration: (trigger: string) => void;
  onNavigateToSection: (section: AppSection) => void;
  onCompleteStep: (stepId: JourneyStepId) => void;
  onDismiss: () => void;
}

export const ContextualJourneyBar: React.FC<ContextualJourneyBarProps> = ({
  isGuest,
  activeSection,
  summary,
  dismissed,
  lang,
  onOpenRegistration,
  onNavigateToSection,
  onCompleteStep,
  onDismiss,
}) => {
  // Never clutter dashboard (already shows full roadmap), legal, owner, bot, or settings
  if (
    activeSection === 'dashboard' ||
    activeSection === 'legale' ||
    activeSection === 'owner' ||
    activeSection === 'bot' ||
    activeSection === 'impostazioni'
  ) {
    return null;
  }

  // Guest Inline Guidance Bar (leads gently to registration from free tools)
  if (isGuest) {
    if (activeSection === 'account') return null;
    return (
      <div
        role="region"
        aria-label="Percorso gratuito verso la registrazione"
        className="mb-5 rounded-xl bg-[#080E1B] border border-[#59F6DB]/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#C5CBD6] min-w-0">
          <span className="font-mono font-bold text-[#59F6DB] whitespace-nowrap shrink-0">
            {lang === 'en' ? 'STEP 1/4' : lang === 'es' ? 'PASO 1/4' : 'PASSO 1/4'}
          </span>
          <span aria-hidden="true" className="text-white/25 hidden sm:inline">
            ·
          </span>
          <span className="leading-snug">
            {lang === 'en'
              ? 'Study tools & Academy are 100% free. Create your free account in 10s to unlock your personal roadmap, cloud saves, and referral rewards.'
              : lang === 'es'
                ? 'La Academy y las herramientas son 100% gratis. Crea tu cuenta gratuita en 10s para guardar progreso, desbloquear tu ruta y ganar Crown Credits.'
                : 'Academy e strumenti sono 100% gratuiti. Crea il tuo account in 10 secondi per seguire il percorso passo passo, salvare i progressi e sbloccare premi referral.'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenRegistration(`guest_bar_${activeSection}`)}
          className="gold-metallic-btn min-h-[36px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'en'
              ? 'Create Free Account'
              : lang === 'es'
                ? 'Crear Cuenta Gratis'
                : 'Registrati Gratis'}
          </span>
        </button>
      </div>
    );
  }

  // Authenticated Contextual Next-Step Bar
  if (dismissed || summary.isAllCompleted || !summary.currentStep) {
    return null;
  }

  const step = summary.currentStep;
  const isOnTargetSection =
    activeSection === step.targetSection ||
    (step.id === 'practice' &&
      (activeSection === 'journal' || activeSection === 'strategia'));

  return (
    <div
      role="region"
      aria-label="Prossimo passo del percorso guidato"
      className="mb-5 rounded-xl bg-[#080E1B] border border-[#59F6DB]/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#C5CBD6] min-w-0">
        <span className="font-mono font-bold text-[#59F6DB] tabular-nums whitespace-nowrap shrink-0">
          {lang === 'en'
            ? `STEP ${step.order}/${summary.totalCount}`
            : lang === 'es'
              ? `PASO ${step.order}/${summary.totalCount}`
              : `PASSO ${step.order}/${summary.totalCount}`}
        </span>
        <span aria-hidden="true" className="text-white/25 hidden sm:inline">
          ·
        </span>
        <span className="leading-snug">
          <strong className="text-[#F1F6FF]">{step.title}:</strong>{' '}
          {isOnTargetSection
            ? step.benefitNote
            : step.subtitle}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isOnTargetSection && step.id !== 'profile' ? (
          <button
            type="button"
            onClick={() => onCompleteStep(step.id)}
            className="min-h-[36px] px-3.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? 'Mark Step Done'
                : lang === 'es'
                  ? 'Marcar Paso Completado'
                  : 'Segna Completato'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigateToSection(step.targetSection)}
            className="gold-metallic-btn min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{step.ctaLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onDismiss}
          aria-label={
            lang === 'en'
              ? 'Hide guided bar'
              : lang === 'es'
                ? 'Ocultar barra guiada'
                : 'Nascondi barra percorso'
          }
          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#8A919E] hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
