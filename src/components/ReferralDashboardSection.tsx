import React from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { AppLanguage, AppSection } from '../types/trading';
import {
  CROWN_LEVELS,
  REFERRAL_DISCLAIMER_EN,
} from '../utils/crownCredits';
import { ReferralInviteCard } from './ReferralInviteCard';
import { RankBadgeIcon } from './RankBadgeIcon';

interface ReferralDashboardSectionProps {
  referralCode: string;
  userUid?: string | null;
  userDisplayName?: string | null;
  userEmail?: string | null;
  referredByCode?: string | null;
  lang: AppLanguage;
  onReferralShared?: () => void;
  onNavigateToSection: (section: AppSection) => void;
}

export const ReferralDashboardSection: React.FC<ReferralDashboardSectionProps> = ({
  referralCode,
  userUid = null,
  userDisplayName = null,
  userEmail = null,
  referredByCode = null,
  lang,
  onReferralShared,
  onNavigateToSection,
}) => {
  return (
    <section
      aria-label={
        lang === 'en'
          ? 'Invite Friends and Crown Credits'
          : lang === 'es'
            ? 'Invitar Amigos y Crown Credits'
            : 'Invita Amici e Crown Credits'
      }
      className="max-w-5xl mx-auto space-y-6"
    >
      {/* Top Intro */}
      <div className="obsidian-panel rounded-2xl p-5 sm:p-6 border border-[#59F6DB]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#59F6DB]">
            {lang === 'en'
              ? 'APM Trading Lab · Free Rewards & Learning'
              : lang === 'es'
                ? 'APM Trading Lab · Premios y Estudio Gratis'
                : 'APM Trading Lab · Premi Formativi & Referral Gratis'}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#F1F6FF]">
            {lang === 'en'
              ? 'Invite Friends & Unlock Educational Perks for Free'
              : lang === 'es'
                ? 'Invita Amigos y Desbloquea Contenidos Gratis'
                : 'Invita Amici e Sblocca Contenuti Formativi Gratis'}
          </h2>
          <p className="text-xs sm:text-sm text-[#A3B4CD] max-w-2xl leading-relaxed">
            {lang === 'en'
              ? 'Never pay for courses or study tools. Share your personal link so friends study for free too — earn Crown Credits to progress from Bronze to King and unlock daily reports, templates, and live reviews.'
              : lang === 'es'
                ? 'No pagues por cursos ni herramientas de estudio. Comparte tu enlace para que tus amigos estudien gratis y acumula Crown Credits para subir de Bronze a King.'
                : 'Su APM Trading Lab non paghi corsi né strumenti di studio. Condividi il tuo link per far studiare gratis anche i tuoi amici e accumula Crown Credits per passare da Bronze a King sbloccando report, template e analisi dedicate.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateToSection('premium')}
          className="min-h-[42px] px-4 py-2.5 rounded-xl gold-metallic-btn text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <span>
            {lang === 'en'
              ? 'Explore Free Unlocks'
              : lang === 'es'
                ? 'Ver Premios Gratis'
                : 'Esplora i Premi Gratis'}
          </span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Referral Hub Card (Reused single source of truth) */}
      <ReferralInviteCard
        referralCode={referralCode}
        userUid={userUid}
        userDisplayName={userDisplayName}
        userEmail={userEmail}
        referredByCode={referredByCode}
        lang={lang}
        onSignInToTrack={() => onNavigateToSection('account')}
        onOpenPremium={() => onNavigateToSection('premium')}
        onReferralShared={onReferralShared}
      />

      {/* Rank Ladder with matching reusable SVG badges */}
      <div className="obsidian-panel rounded-2xl p-5 border border-white/[0.08] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#F1F6FF]">
              {lang === 'en'
                ? 'Crown Ranks & Progression'
                : lang === 'es'
                  ? 'Niveles Crown y Progresión'
                  : 'Livelli Crown & Progressione'}
            </h3>
            <p className="text-xs text-[#A3B4CD]">
              {lang === 'en'
                ? 'Ranks are calculated automatically from your Crown Credits ledger.'
                : lang === 'es'
                  ? 'Los niveles se calculan automáticamente con tus Crown Credits.'
                  : 'I livelli si aggiornano automaticamente studiando e invitando amici con il tuo link.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToSection('academy')}
            className="text-xs font-semibold text-[#59F6DB] hover:text-white underline underline-offset-4"
          >
            {lang === 'en'
              ? 'Earn credits in Free Academy'
              : lang === 'es'
                ? 'Ganar créditos en Academy Gratis'
                : 'Guadagna crediti nella Academy Gratis'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CROWN_LEVELS.map((lvl) => (
            <div
              key={lvl.level}
              className={`rounded-xl bg-[#080E1B] border ${lvl.borderClass} p-4 flex flex-col gap-3`}
            >
              <div className="flex items-center gap-3">
                <RankBadgeIcon level={lvl.level} size={36} />
                <div>
                  <div className="text-sm font-bold" style={{ color: lvl.badgeTextHex }}>
                    {lvl.level}
                  </div>
                  <div className="text-[11px] font-mono text-[#A3B4CD]">
                    {lvl.maxCredits
                      ? `${lvl.minCredits.toLocaleString('en-US')}–${lvl.maxCredits.toLocaleString('en-US')} credits`
                      : `${lvl.minCredits.toLocaleString('en-US')}+ credits`}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#C5CBD6] leading-relaxed">{lvl.taglineEn}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Anti-Abuse & Privacy Note */}
      <div className="rounded-xl bg-[#080E1B] border border-white/[0.06] p-4 flex items-start gap-2.5 text-[11px] text-[#A3B4CD] leading-relaxed">
        <ShieldCheck className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong className="text-[#F1F6FF]">Fair Play &amp; Privacy:</strong> Self-referrals (same email, device, or abnormal IP activity) are automatically held for review or blocked. Full email addresses of invited friends are never shown. {REFERRAL_DISCLAIMER_EN}
        </span>
      </div>
    </section>
  );
};
