import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Calculator,
  Check,
  LineChart,
  UserPlus,
} from 'lucide-react';
import type { AppLanguage, AppSection } from '../types/trading';
import {
  getGuestGoalOptions,
  type GuestGoalId,
} from '../utils/signupIncentive';

interface GuestGoalStarterCardProps {
  lang: AppLanguage;
  selectedGoal: GuestGoalId | null;
  onSelectGoal: (goal: GuestGoalId) => void;
  onStartRegistration: (trigger: string) => void;
  onNavigateToSection: (section: AppSection) => void;
}

const GOAL_ICON_MAP: Record<GuestGoalId, typeof BookOpen> = {
  learn: BookOpen,
  risk: Calculator,
  bot: Bot,
  journal: LineChart,
};

export const GuestGoalStarterCard: React.FC<GuestGoalStarterCardProps> = ({
  lang,
  selectedGoal,
  onSelectGoal,
  onStartRegistration,
  onNavigateToSection,
}) => {
  const options = getGuestGoalOptions(lang);
  const activeOption = options.find((o) => o.id === selectedGoal) ?? options[0];

  const eyebrow =
    lang === 'en'
      ? 'PERSONALIZE YOUR FREE ACCESS · 3 SECONDS'
      : lang === 'es'
        ? 'PERSONALIZA TU ACCESO GRATIS · 3 SEGUNDOS'
        : 'PERSONALIZZA IL TUO ACCESSO GRATIS · 3 SECONDI';

  const heading =
    lang === 'en'
      ? 'What do you want to unlock first?'
      : lang === 'es'
        ? '¿Qué quieres desbloquear primero?'
        : 'Cosa vuoi sbloccare per primo?';

  const subheading =
    lang === 'en'
      ? 'No forced sign-up: pick your goal to see what stays saved in your free Google account.'
      : lang === 'es'
        ? 'Sin registro obligatorio: elige tu objetivo para ver qué se guarda gratis en tu cuenta Google.'
        : 'Nessuna registrazione obbligatoria: scegli il tuo obiettivo per vedere cosa salvi gratis con il tuo account Google.';

  const tryFirstLabel =
    lang === 'en'
      ? 'Try tool without account'
      : lang === 'es'
        ? 'Probar sin cuenta'
        : 'Prova prima senza account';

  const readyLabel =
    lang === 'en'
      ? 'Included free with Google sign-in (10s):'
      : lang === 'es'
        ? 'Incluido gratis con tu cuenta Google (10s):'
        : 'Incluso gratis con accesso Google (10s):';

  const referralHint =
    lang === 'en'
      ? 'Tip: invite friends later to earn Crown Credits free (+100 per signup, +50 for your friend).'
      : lang === 'es'
        ? 'Extra: invita amigos más adelante para ganar Crown Credits gratis (+100 por registro, +50 para tu amigo).'
        : 'Bonus: invitando amici accumuli Crown Credits gratis (+100 per iscrizione, +50 per il tuo amico).';

  return (
    <section
      aria-label={heading}
      className="rounded-2xl bg-[#080E1B] border border-[#59F6DB]/25 p-5 sm:p-6 space-y-5 min-w-0 max-w-full"
    >
      <div className="space-y-1.5 min-w-0">
        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
          {eyebrow}
        </p>
        <h2 className="text-lg sm:text-xl font-display font-bold text-[#F1F6FF] tracking-tight">
          {heading}
        </h2>
        <p className="text-xs sm:text-sm text-[#A3B4CD] max-w-2xl leading-relaxed">
          {subheading}
        </p>
      </div>

      {/* 4 Interactive Goal Choices */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {options.map((option) => {
          const Icon = GOAL_ICON_MAP[option.id];
          const isSelected = selectedGoal === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelectGoal(option.id)}
              aria-pressed={isSelected}
              className={`text-left rounded-xl p-4 border transition-all flex flex-col gap-2 min-w-0 ${
                isSelected
                  ? 'bg-[#0C0F17] border-[#59F6DB] shadow-[0_0_24px_rgba(212,175,55,0.12)]'
                  : 'bg-[#060B15] border-white/[0.08] hover:border-white/[0.22]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`h-8 w-8 rounded-lg flex items-center justify-center border ${
                    isSelected
                      ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                      : 'bg-white/[0.04] border-white/[0.08] text-[#A3B4CD]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                {isSelected && (
                  <span className="h-5 w-5 rounded-full bg-[#59F6DB] text-[#060B15] inline-flex items-center justify-center shrink-0">
                    <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-semibold text-[#F1F6FF] leading-snug">
                  {option.title}
                </div>
                <div className="text-xs text-[#A3B4CD] leading-snug">
                  {option.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tailored Unlock Preview Panel */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.09] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 min-w-0">
        <div className="space-y-2.5 min-w-0">
          <div className="text-xs font-semibold text-[#59F6DB]">
            {readyLabel}{' '}
            <span className="text-[#F1F6FF]">{activeOption.title}</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#C5CBD6]">
            {activeOption.unlocks.map((item) => (
              <li key={item} className="flex items-start gap-2 min-w-0">
                <Check
                  className="h-3.5 w-3.5 text-[#10B981] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-[#A3B4CD] pt-0.5 leading-relaxed">
            {referralHint}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onStartRegistration(`goal_picker_${activeOption.id}`)}
            className="gold-metallic-btn min-h-[44px] px-5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{activeOption.ctaLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToSection(activeOption.recommendedSection)}
            className="min-h-[38px] px-4 rounded-xl bg-transparent border border-white/[0.12] hover:border-[#59F6DB]/45 text-xs font-medium text-[#C5CBD6] hover:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <span>{tryFirstLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
