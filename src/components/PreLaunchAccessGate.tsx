import React from 'react';
import { ArrowRight, CheckCircle2, Lock, Rocket, UserPlus } from 'lucide-react';
import type {
  AppLanguage,
  AppLaunchConfig,
  AppSection,
  UnlockableSection,
  WaitlistSubscriberRecord,
} from '../types/trading';
import { getTranslations, tMarket } from '../i18n/translations';
import { ALL_MARKET_CLASSES, ALL_UNLOCKABLE_SECTIONS } from '../utils/accessControl';

interface PreLaunchAccessGateProps {
  lang: AppLanguage;
  requestedSection: AppSection;
  hasPrelaunchAccess: boolean;
  launchConfig: AppLaunchConfig;
  waitlistTicket: WaitlistSubscriberRecord | null;
  onGoToWaitlist: () => void;
  onGoToAccount: () => void;
  onNavigateToSection: (section: AppSection) => void;
}

export const PreLaunchAccessGate: React.FC<PreLaunchAccessGateProps> = ({
  lang,
  requestedSection,
  hasPrelaunchAccess,
  launchConfig,
  waitlistTicket,
  onGoToWaitlist,
  onGoToAccount,
  onNavigateToSection,
}) => {
  const t = getTranslations(lang);
  const sectionLabel = t.nav[requestedSection]?.label ?? requestedSection;

  const unlockedSectionItems = ALL_UNLOCKABLE_SECTIONS.filter((sec) =>
    launchConfig.unlockedSections.includes(sec)
  );
  const lockedSectionItems = ALL_UNLOCKABLE_SECTIONS.filter(
    (sec) => !launchConfig.unlockedSections.includes(sec)
  );

  return (
    <section className="max-w-3xl mx-auto py-4">
      <div className="obsidian-panel rounded-xl p-6 sm:p-8 border border-white/[0.12] space-y-6">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/40 flex items-center justify-center shrink-0 text-[#59F6DB]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-medium text-[#59F6DB]">
              {hasPrelaunchAccess
                ? lang === 'en'
                  ? `Pre-Launch Preview · VIP Queue ${waitlistTicket ? `#${waitlistTicket.queueNumber}` : 'Active'}`
                  : lang === 'es'
                    ? `Vista Previa Pre-Lanzamiento · Cola VIP ${waitlistTicket ? `#${waitlistTicket.queueNumber}` : 'Activa'}`
                    : `Anteprima Pre-Lancio · Coda VIP ${waitlistTicket ? `#${waitlistTicket.queueNumber}` : 'Attiva'}`
                : lang === 'en'
                  ? 'Pre-Launch Restricted Access'
                  : lang === 'es'
                    ? 'Acceso Restringido Pre-Lanzamiento'
                    : 'Accesso Riservato Pre-Lancio'}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#F1F6FF] tracking-tight">
              {hasPrelaunchAccess
                ? lang === 'en'
                  ? `${sectionLabel} opens at Full Launch`
                  : lang === 'es'
                    ? `${sectionLabel} se abrirá en el Lanzamiento Completo`
                    : `${sectionLabel} si sblocca al Lancio Completo`
                : lang === 'en'
                  ? 'Continue with Google to unlock full APM in pre-launch'
                  : lang === 'es'
                    ? 'Inicia sesión con Google para desbloquear APM completo'
                    : 'Accedi gratis con Google per sbloccare APM completo'}
            </h2>
            <p className="text-xs sm:text-sm text-[#A3B4CD] leading-relaxed">
              {hasPrelaunchAccess
                ? lang === 'en'
                  ? 'Your pre-launch access unlocks the platform modules during Q1 2027 early access.'
                  : lang === 'es'
                    ? 'Tu acceso anticipado desbloquea los módulos durante el pre-lanzamiento Q1 2027.'
                    : 'Il tuo accesso anticipato sblocca i moduli durante il pre-lancio Q1 2027.'
                : lang === 'en'
                  ? 'APM complete is free in pre-launch (Q1 2027). Sign in free with Google to unlock Academy, tools, Bot Demo, Crown Credits and referral — or keep exploring the preview first.'
                  : lang === 'es'
                    ? 'APM completo es gratis en pre-lanzamiento (Q1 2027). Entra con Google para desbloquear Academia, herramientas, Bot Demo, Crown Credits y referidos.'
                    : 'APM completo è gratuito in pre-lancio (Q1 2027). Accedi gratis con Google per sbloccare Academy, strumenti, Bot Demo, Crown Credits e referral.'}
            </p>
          </div>
        </div>

        {/* Summary of Unlocked vs Full Launch Categories */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.08]">
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#59F6DB]">
              {lang === 'en'
                ? 'Unlocked in Pre-Launch Preview'
                : lang === 'es'
                  ? 'Desbloqueado en Pre-Lanzamiento'
                  : 'Sbloccato per Iscritti in Pre-Lancio'}
            </div>
            <div className="space-y-1.5 text-xs text-[#E5E5E0]">
              <div className="text-[#A3B4CD]">
                {lang === 'en' ? 'Modules:' : lang === 'es' ? 'Secciones:' : 'Sezioni:'}{' '}
                <span className="text-[#F1F6FF] font-medium">
                  {unlockedSectionItems.length > 0
                    ? unlockedSectionItems.map((s) => t.nav[s].shortLabel).join(' · ')
                    : lang === 'en'
                      ? 'Waitlist pass only'
                      : 'Solo pass waitlist'}
                </span>
              </div>
              <div className="text-[#A3B4CD]">
                {lang === 'en' ? 'Markets:' : lang === 'es' ? 'Mercados:' : 'Mercati:'}{' '}
                <span className="text-[#F1F6FF] font-medium">
                  {launchConfig.unlockedMarkets.length > 0
                    ? launchConfig.unlockedMarkets.map((m) => tMarket(m, lang)).join(' · ')
                    : lang === 'en'
                      ? 'None yet'
                      : 'Nessuno attivo'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#080E1B] border border-white/10 p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#A3B4CD]">
              {lang === 'en'
                ? 'Unlocks at Full Launch'
                : lang === 'es'
                  ? 'Disponible en Lanzamiento Completo'
                  : 'Disponibile al Lancio Completo'}
            </div>
            <div className="space-y-1.5 text-xs text-[#A3B4CD]">
              <div>
                {lang === 'en' ? 'Locked modules:' : lang === 'es' ? 'Módulos cerrados:' : 'Sezioni future:'}{' '}
                <span className="text-[#E5E5E0]">
                  {lockedSectionItems.length > 0
                    ? lockedSectionItems.map((s) => t.nav[s].shortLabel).join(' · ')
                    : '—'}
                </span>
              </div>
              <div>
                {lang === 'en' ? 'Locked markets:' : lang === 'es' ? 'Mercados cerrados:' : 'Mercati futuri:'}{' '}
                <span className="text-[#E5E5E0]">
                  {ALL_MARKET_CLASSES.filter((m) => !launchConfig.unlockedMarkets.includes(m))
                    .map((m) => tMarket(m, lang))
                    .join(' · ') || '—'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        {!hasPrelaunchAccess ? (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoToWaitlist}
              className="min-h-[44px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Rocket className="h-4 w-4" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Join Waitlist to Unlock Preview'
                  : lang === 'es'
                    ? 'Inscribirme en Lista de Espera'
                    : "Iscriviti alla Lista d'Attesa"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onGoToAccount}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#080E1B] border border-white/[0.12] hover:border-[#59F6DB]/60 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Already registered? Sign in'
                  : lang === 'es'
                    ? '¿Ya registrado? Iniciar sesión'
                    : 'Già registrato? Accedi'}
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <div className="text-xs font-medium text-[#A3B4CD]">
              {lang === 'en'
                ? 'Jump to an unlocked preview section:'
                : lang === 'es'
                  ? 'Acceder a una sección desbloqueada:'
                  : 'Accedi subito alle sezioni sbloccate:'}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {unlockedSectionItems.map((sec: UnlockableSection) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onNavigateToSection(sec)}
                  className="min-h-[42px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t.nav[sec].label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={onGoToWaitlist}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#080E1B] border border-white/[0.12] hover:border-[#59F6DB]/60 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Rocket className="h-4 w-4" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'View VIP Waitlist Pass'
                    : lang === 'es'
                      ? 'Ver Pase VIP'
                      : 'Vedi Pass Lista d’Attesa'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
