import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import type { AppSection } from '../types/trading';
import { buildReferralShareUrl } from '../utils/referral';
import {
  computeCrownSummaryFromLedger,
  type CrownSummary,
} from '../utils/crownCredits';
import { fetchUserPointsLedger } from '../services/referralService';
import { RankBadgeIcon } from './RankBadgeIcon';

interface DashboardCrownCardProps {
  referralCode: string;
  userUid?: string | null;
  lang?: 'it' | 'en' | 'es';
  onReferralShared?: () => void;
  onNavigateToSection: (section: AppSection) => void;
}

export const DashboardCrownCard: React.FC<DashboardCrownCardProps> = ({
  referralCode,
  userUid = null,
  lang = 'it',
  onReferralShared,
  onNavigateToSection,
}) => {
  const [summary, setSummary] = useState<CrownSummary>(() =>
    computeCrownSummaryFromLedger([])
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!userUid) return;
    fetchUserPointsLedger(userUid)
      .then((rows) => {
        if (!cancelled) setSummary(computeCrownSummaryFromLedger(rows));
      })
      .catch(() => {
        // Keep Bronze default quietly on guest/offline
      });
    return () => {
      cancelled = true;
    };
  }, [userUid]);

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://apm-trading-lab.ai.studio';
  const shareUrl = buildReferralShareUrl(origin, referralCode);

  const handleCopy = async () => {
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
    setCopied(true);
    onReferralShared?.();
    window.setTimeout(() => setCopied(false), 2000);
  };

  const copy =
    lang === 'en'
      ? {
          kicker: 'Crown Credits · Free Educational Rewards',
          rankSuffix: 'Rank',
          nextUnlock: summary.nextPremiumItem
            ? `Next free unlock: ${summary.nextPremiumItem.titleEn} (${summary.creditsToNextPremium} left)`
            : 'All Silver, Gold & King unlocks available',
          copied: 'Link Copied',
          copyBtn: 'Copy Referral Link',
          inviteBtn: 'Invite Friends',
          premiumBtn: 'Rewards',
          disclaimer: 'Zero cost · No payment required · Invite friends & study to unlock perks',
          toNext: summary.nextLevel
            ? `${summary.creditsToNextLevel} to ${summary.nextLevel}`
            : 'Max Rank',
        }
      : lang === 'es'
        ? {
            kicker: 'Crown Credits · Premios Educativos Gratis',
            rankSuffix: 'Nivel',
            nextUnlock: summary.nextPremiumItem
              ? `Próximo desbloqueo gratis: ${summary.nextPremiumItem.titleEn} (faltan ${summary.creditsToNextPremium})`
              : 'Todos los niveles Silver, Gold y King desbloqueados',
            copied: 'Enlace Copiado',
            copyBtn: 'Copiar Enlace',
            inviteBtn: 'Invitar Amigos',
            premiumBtn: 'Premios',
            disclaimer: '0 € · Sin pagos · Estudia e invita amigos para desbloquear ventajas',
            toNext: summary.nextLevel
              ? `${summary.creditsToNextLevel} para ${summary.nextLevel}`
              : 'Nivel Máximo',
          }
        : {
            kicker: 'Crown Credits · Premi Formativi & Referral (Gratis)',
            rankSuffix: 'Livello',
            nextUnlock: summary.nextPremiumItem
              ? `Prossimo sblocco gratis: ${summary.nextPremiumItem.titleEn} (${summary.creditsToNextPremium} crediti mancanti)`
              : 'Tutti i contenuti Silver, Gold e King sbloccati',
            copied: 'Link Copiato',
            copyBtn: 'Copia Link Invito',
            inviteBtn: 'Invita Amici',
            premiumBtn: 'Premi',
            disclaimer: 'Zero costi · Nessun pagamento richiesto · Studia e invita amici per sbloccare contenuti',
            toNext: summary.nextLevel
              ? `${summary.creditsToNextLevel} crediti per ${summary.nextLevel}`
              : 'Livello Massimo',
          };

  return (
    <div className="obsidian-panel rounded-2xl p-4 sm:p-5 border border-[#59F6DB]/30 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <RankBadgeIcon level={summary.level} size={40} className="shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#A3B4CD]">
              {copy.kicker}
            </div>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-lg font-bold font-mono tabular-nums text-[#59F6DB]">
                {summary.totalCredits.toLocaleString('it-IT')}
              </span>
              <span
                className="text-xs font-bold"
                style={{ color: summary.levelConfig.badgeTextHex }}
              >
                {copy.rankSuffix} {summary.level}
              </span>
            </div>
            <div className="text-[11px] text-[#A3B4CD] truncate">
              {copy.nextUnlock}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-[#59F6DB]/40 hover:bg-[#59F6DB]/15 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.copied}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.copyBtn}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigateToSection('referral')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl gold-metallic-btn text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{copy.inviteBtn}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateToSection('premium')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-white/[0.1] hover:border-[#59F6DB]/40 text-xs font-semibold text-[#F1F6FF] whitespace-nowrap"
          >
            {copy.premiumBtn}
          </button>
        </div>
      </div>

      {/* Slim Progress Bar */}
      <div className="space-y-1">
        <div className="w-full h-1.5 rounded-full bg-[#060B15] overflow-hidden border border-white/[0.06]">
          <div
            className="h-full bg-gradient-to-r from-[#8B6914] via-[#59F6DB] to-[#59F6DB] transition-all duration-300"
            style={{ width: `${summary.progressPct}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#7D8593]">
          <span>{copy.disclaimer}</span>
          <span className="font-mono tabular-nums">{copy.toNext}</span>
        </div>
      </div>
    </div>
  );
};
