import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type { AppSection } from '../types/trading';
import {
  FREE_FEATURES_EN,
  PREMIUM_CATALOG,
  REFERRAL_DISCLAIMER_EN,
  canUnlockPremiumItem,
  computeCrownSummaryFromLedger,
  type CrownSummary,
  type PremiumTier,
  type PremiumUnlockItem,
} from '../utils/crownCredits';
import {
  claimPremiumItemUnlock,
  fetchMyPremiumUnlocks,
  fetchUserPointsLedger,
} from '../services/referralService';
import { RankBadgeIcon } from './RankBadgeIcon';

interface PremiumRewardsSectionProps {
  userUid?: string | null;
  onNavigateToSection: (section: AppSection) => void;
  onOpenChecklist?: () => void;
}

const TIERS: Array<{ tier: PremiumTier; credits: number; subtitle: string }> = [
  {
    tier: 'Silver',
    credits: 500,
    subtitle: 'Daily educational reports, weekly journal template & saveable checklist',
  },
  {
    tier: 'Gold',
    credits: 1500,
    subtitle: 'Demo bot decision logs, extra case studies & custom watchlist alerts',
  },
  {
    tier: 'King',
    credits: 4000,
    subtitle: 'Live educational Q&A, early access releases & winged King badge',
  },
];

export const PremiumRewardsSection: React.FC<PremiumRewardsSectionProps> = ({
  userUid = null,
  onNavigateToSection,
  onOpenChecklist,
}) => {
  const [summary, setSummary] = useState<CrownSummary>(() =>
    computeCrownSummaryFromLedger([])
  );
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());
  const [savingId, setSavingId] = useState('');
  const [notice, setNotice] = useState('');

  const loadState = useCallback(async () => {
    if (!userUid) return;
    const [ledger, unlocks] = await Promise.all([
      fetchUserPointsLedger(userUid).catch(() => []),
      fetchMyPremiumUnlocks(userUid),
    ]);
    setSummary(computeCrownSummaryFromLedger(ledger));
    setUnlockedIds(new Set(unlocks.map((u) => u.item_id)));
  }, [userUid]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleOpenItem = async (item: PremiumUnlockItem) => {
    if (userUid && !unlockedIds.has(item.id) && canUnlockPremiumItem(summary.totalCredits, item)) {
      setSavingId(item.id);
      const ok = await claimPremiumItemUnlock(userUid, item);
      setSavingId('');
      if (ok) {
        setUnlockedIds((prev) => new Set(prev).add(item.id));
        setNotice(`Unlocked "${item.titleEn}" with your ${summary.level} rank.`);
        window.setTimeout(() => setNotice(''), 3000);
      }
    }

    if (item.actionTarget === 'checklist') {
      if (onOpenChecklist) {
        onOpenChecklist();
      } else {
        onNavigateToSection('academy');
      }
      return;
    }
    if (item.actionTarget === 'alerts') {
      onNavigateToSection('analisi');
      return;
    }
    onNavigateToSection(item.actionTarget);
  };

  return (
    <section
      aria-label="Premium Educational Unlocks"
      className="max-w-5xl mx-auto space-y-6"
    >
      {/* Hero Banner */}
      <div className="obsidian-panel rounded-2xl p-5 sm:p-6 border border-[#59F6DB]/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#59F6DB]">
            No Cash Required · Unlock With Crown Credits
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#F1F6FF]">
            Free Desk vs Premium Unlocks
          </h2>
          <p className="text-xs sm:text-sm text-[#A3B4CD] max-w-2xl leading-relaxed">
            Core learning tools remain 100% free forever. Silver, Gold, and King content unlocks purely through verified Crown Credits earned by learning and inviting friends — no subscriptions sold here, no deposit requirements.
          </p>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/35 px-4 py-3 flex items-center gap-3 shrink-0">
          <RankBadgeIcon level={summary.level} size={36} />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#A3B4CD]">
              Your Rank &amp; Balance
            </div>
            <div className="text-sm font-bold text-[#59F6DB] font-mono tabular-nums">
              {summary.level} · {summary.totalCredits.toLocaleString('en-US')} Credits
            </div>
            <button
              type="button"
              onClick={() => onNavigateToSection(userUid ? 'referral' : 'account')}
              className="text-[11px] text-[#F1F6FF] hover:text-[#59F6DB] underline underline-offset-2 mt-0.5"
            >
              {userUid ? 'Earn more Crown Credits' : 'Sign in free to track credits'}
            </button>
          </div>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-4 py-2.5 text-xs font-semibold text-emerald-300 flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Always Free Box */}
      <div className="obsidian-panel rounded-2xl p-5 border border-white/[0.08] space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <Unlock className="h-4 w-4" aria-hidden="true" />
          <span>Included Free For Everyone</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FREE_FEATURES_EN.map((feat) => (
            <div
              key={feat.title}
              className="rounded-xl bg-[#080E1B] border border-white/[0.06] p-3.5 space-y-1"
            >
              <div className="text-xs font-semibold text-[#F1F6FF] flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{feat.title}</span>
              </div>
              <p className="text-[11px] text-[#A3B4CD] leading-relaxed">{feat.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tier Sections: Silver / Gold / King */}
      {TIERS.map((tierInfo) => {
        const items = PREMIUM_CATALOG.filter((i) => i.tier === tierInfo.tier);
        const tierUnlocked = summary.totalCredits >= tierInfo.credits;
        const missing = Math.max(0, tierInfo.credits - summary.totalCredits);

        return (
          <div key={tierInfo.tier} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-3">
                <RankBadgeIcon level={tierInfo.tier} size={32} />
                <div>
                  <h3 className="text-base font-bold text-[#F1F6FF]">
                    {tierInfo.tier} Tier · {tierInfo.credits.toLocaleString('en-US')} Crown Credits
                  </h3>
                  <p className="text-xs text-[#A3B4CD]">{tierInfo.subtitle}</p>
                </div>
              </div>

              <div className="text-xs font-mono font-semibold">
                {tierUnlocked ? (
                  <span className="text-emerald-400 inline-flex items-center gap-1.5">
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    Unlocked
                  </span>
                ) : (
                  <span className="text-[#59F6DB] inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    {missing.toLocaleString('en-US')} credits left
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {items.map((item) => {
                const isUnlocked = canUnlockPremiumItem(summary.totalCredits, item);
                const isSaved = unlockedIds.has(item.id);
                const remaining = Math.max(0, item.requiredCredits - summary.totalCredits);

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl p-4 sm:p-5 border flex flex-col justify-between gap-4 transition-colors ${
                      isUnlocked
                        ? 'obsidian-panel border-[#59F6DB]/45'
                        : 'bg-[#080E1B] border-white/[0.08]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                          <RankBadgeIcon level={item.tier} size={18} showHalo={false} />
                          <span className={isUnlocked ? 'text-[#59F6DB]' : 'text-[#A3B4CD]'}>
                            {item.tier} · {item.requiredCredits.toLocaleString('en-US')} Credits
                          </span>
                        </div>
                        {isUnlocked ? (
                          <Unlock className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                        ) : (
                          <Lock className="h-4 w-4 text-[#7D8593] shrink-0" aria-hidden="true" />
                        )}
                      </div>

                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-[#F1F6FF]">{item.titleEn}</h4>
                        <div className="text-[11px] text-[#59F6DB]">{item.subtitleEn}</div>
                      </div>

                      <p className="text-xs text-[#A3B4CD] leading-relaxed">
                        {item.descriptionEn}
                      </p>

                      <ul className="space-y-1.5 text-[11px] text-[#C5CBD6]">
                        {item.highlightsEn.map((hl) => (
                          <li key={hl} className="flex items-start gap-2">
                            <Sparkles className="h-3 w-3 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {isUnlocked ? (
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => void handleOpenItem(item)}
                        className="w-full min-h-[40px] px-3.5 py-2 rounded-xl gold-metallic-btn text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <span>
                          {savingId === item.id
                            ? 'Unlocking...'
                            : isSaved
                              ? item.actionLabelEn
                              : `Unlock & ${item.actionLabelEn}`}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <div className="pt-3 border-t border-white/[0.06] space-y-2">
                        <div className="text-[11px] text-[#A3B4CD] leading-snug">
                          Requires <strong className="text-[#59F6DB]">{item.requiredCredits.toLocaleString('en-US')}</strong> Crown Credits ({remaining.toLocaleString('en-US')} left). Earn credits by inviting friends free (+100 signup, +200 Academy Mod 1) or completing learning milestones.
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateToSection('referral')}
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0E1728] border border-white/[0.1] hover:border-[#59F6DB]/50 text-xs font-semibold text-[#59F6DB] transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <span>Earn Crown Credits</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Disclaimer */}
      <div className="rounded-xl bg-[#080E1B] border border-white/[0.06] p-4 flex items-start gap-2.5 text-[11px] text-[#A3B4CD] leading-relaxed">
        <ShieldCheck className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
        <span>{REFERRAL_DISCLAIMER_EN}</span>
      </div>
    </section>
  );
};
