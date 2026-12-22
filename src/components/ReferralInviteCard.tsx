import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  History,
  Link2,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  buildReferralShareUrl,
  buildTelegramShareHref,
  buildWhatsAppShareHref,
} from '../utils/referral';
import {
  CROWN_CREDIT_RULES,
  CROWN_LEVELS,
  REFERRAL_DISCLAIMER_EN,
  buildEmailShareHref,
  buildXShareHref,
  computeCrownSummaryFromLedger,
  getLedgerReasonLabel,
  type CrownSummary,
  type PointsLedgerRecord,
  type ReferralRecord,
  type UserLevelRecord,
} from '../utils/crownCredits';
import {
  ensureUserReferralPref,
  fetchMyReferrals,
  fetchReferralLeaderboard,
  fetchUserPointsLedger,
  saveReferralNotificationPreference,
  syncUserLevelFromLedger,
} from '../services/referralService';
import { RankBadgeIcon } from './RankBadgeIcon';

interface ReferralInviteCardProps {
  /** Personal referral code (from UID or waitlist ticket) */
  referralCode: string;
  /** If signed in, syncs referral pref, ledger, level, and referrals */
  userUid?: string | null;
  userDisplayName?: string | null;
  userEmail?: string | null;
  /** Optional captured referral code if user arrived via someone else's link */
  referredByCode?: string | null;
  lang: AppLanguage;
  compact?: boolean;
  /** Optional callback to navigate guests to Account */
  onSignInToTrack?: () => void;
  /** Optional callback to navigate to Premium unlocks page */
  onOpenPremium?: () => void;
  /** Optional callback fired when user copies their referral link */
  onReferralShared?: () => void;
}

const EMPTY_SUMMARY = computeCrownSummaryFromLedger([]);

export const ReferralInviteCard: React.FC<ReferralInviteCardProps> = ({
  referralCode,
  userUid = null,
  userDisplayName = null,
  userEmail = null,
  referredByCode = null,
  lang,
  compact = false,
  onSignInToTrack,
  onOpenPremium,
  onReferralShared,
}) => {
  const isIt = lang === 'it';
  const isEs = lang === 'es';
  const locale = isIt ? 'it-IT' : isEs ? 'es-ES' : 'en-US';
  const [activeCode, setActiveCode] = useState(referralCode);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ledger, setLedger] = useState<PointsLedgerRecord[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [summary, setSummary] = useState<CrownSummary>(EMPTY_SUMMARY);
  const [leaderboard, setLeaderboard] = useState<UserLevelRecord[]>([]);
  const [notifyOptIn, setNotifyOptIn] = useState(false);
  const [notifyChannel, setNotifyChannel] = useState<'none' | 'email' | 'telegram'>('none');
  const [publicBadge, setPublicBadge] = useState(true);
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [subTab, setSubTab] = useState<'earn' | 'invites' | 'ledger' | 'ranking'>('earn');

  useEffect(() => {
    setActiveCode(referralCode);
  }, [referralCode]);

  const loadData = useCallback(async () => {
    if (!userUid) return;
    setLoading(true);
    try {
      const persistedCode = await ensureUserReferralPref(userUid, referredByCode);
      setActiveCode(persistedCode);

      const [synced, refs, board] = await Promise.all([
        syncUserLevelFromLedger({
          uid: userUid,
          displayName: userDisplayName,
          email: userEmail,
          referralCode: persistedCode,
        }).catch(async () => {
          const fallbackLedger = await fetchUserPointsLedger(userUid).catch(() => []);
          return {
            levelDoc: null,
            summary: computeCrownSummaryFromLedger(fallbackLedger),
            ledger: fallbackLedger,
          };
        }),
        fetchMyReferrals(userUid),
        compact ? Promise.resolve([]) : fetchReferralLeaderboard(15),
      ]);

      setLedger(synced.ledger);
      setSummary(synced.summary);
      setReferrals(refs);
      if (!compact) setLeaderboard(board);
      if (synced.levelDoc) {
        setNotifyOptIn(synced.levelDoc.notify_opt_in);
        setNotifyChannel(synced.levelDoc.notify_channel);
        setPublicBadge(synced.levelDoc.public_badge);
      }
    } finally {
      setLoading(false);
    }
  }, [userUid, userDisplayName, userEmail, referredByCode, compact]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://apm-trading-lab.ai.studio';
  const shareUrl = buildReferralShareUrl(origin, activeCode);
  const shareLang = isIt ? 'it' : isEs ? 'es' : 'en';
  const whatsappHref = buildWhatsAppShareHref(shareUrl, shareLang);
  const telegramHref = buildTelegramShareHref(shareUrl, shareLang);
  const xHref = buildXShareHref(shareUrl);
  const emailHref = buildEmailShareHref(shareUrl, activeCode);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    onReferralShared?.();
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handleSaveNotifyPrefs = async () => {
    if (!userUid) return;
    const channel = notifyOptIn
      ? notifyChannel === 'none'
        ? 'email'
        : notifyChannel
      : 'none';
    const ok = await saveReferralNotificationPreference({
      uid: userUid,
      notifyOptIn,
      notifyChannel: channel,
      publicBadge,
    });
    if (ok) {
      setNotifyChannel(channel);
      setPrefsSaved(true);
      window.setTimeout(() => setPrefsSaved(false), 2500);
    }
  };

  const activeInvitesCount = referrals.filter(
    (r) => r.status !== 'blocked' && r.status !== 'revoked'
  ).length;
  const pendingInvitesCount = referrals.filter((r) => r.status === 'pending_review').length;

  return (
    <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/30 p-4 sm:p-5 space-y-5">
      {/* Header + Rank Emblem */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#59F6DB]">
            <Link2 className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
            <span>
              {isIt
                ? 'Invita Amici · Programma Crown Credits (Gratis)'
                : isEs
                  ? 'Invita Amigos · Programa Crown Credits (Gratis)'
                  : 'Invite Friends · Crown Credits Program'}
            </span>
          </div>
          <p className="text-xs text-[#A3B4CD] leading-relaxed max-w-2xl">
            {isIt
              ? 'Invita amici gratuitamente per studiare senza costi e sbloccare report, strumenti formativi e livelli Silver/Gold/King con i Crown Credits. Zero costi o depositi richiesti.'
              : isEs
                ? 'Invita a amigos gratis para estudiar sin pagar y desbloquear reportes, herramientas educativas y niveles con Crown Credits. Sin pagos ni depósitos requeridos.'
                : 'Invite friends free to unlock educational tools, reports, and badges with Crown Credits. Zero cash value, no deposit or broker account required.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className={`px-3 py-1.5 rounded-lg bg-[#0E1728] border ${summary.levelConfig.borderClass} inline-flex items-center gap-2`}>
            <RankBadgeIcon level={summary.level} size={22} />
            <div className="leading-tight">
              <div className="text-[10px] uppercase tracking-wider text-[#A3B4CD]">
                {isIt ? 'Livello' : isEs ? 'Nivel' : 'Rank'}
              </div>
              <div className="text-xs font-bold" style={{ color: summary.levelConfig.badgeTextHex }}>
                {summary.level}
              </div>
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[#0E1728] border border-white/[0.08] font-mono text-xs">
            <span className="text-[#A3B4CD] block text-[10px]">
              {isIt ? 'Codice' : isEs ? 'Código' : 'Code'}
            </span>
            <strong className="text-[#59F6DB]">{activeCode}</strong>
          </div>
        </div>
      </div>

      {/* Signed-in KPI Strip */}
      {userUid && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-3 min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-[#A3B4CD]">Crown Credits</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#59F6DB] mt-0.5">
              {loading ? '…' : summary.totalCredits.toLocaleString(locale)}
            </div>
            <div className="text-[10px] text-[#7D8593] mt-0.5">
              Ref: {summary.referralCredits} · {isIt ? 'Personali' : isEs ? 'Personales' : 'Personal'}: {summary.personalCredits}
            </div>
          </div>

          <div className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-3 min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-[#A3B4CD]">
              {isIt ? 'Inviti Verificati' : isEs ? 'Invitados Verificados' : 'Verified Invites'}
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
              {loading ? '…' : activeInvitesCount}
            </div>
            <div className="text-[10px] text-[#7D8593] mt-0.5">
              {pendingInvitesCount > 0
                ? isIt
                  ? `${pendingInvitesCount} in verifica`
                  : isEs
                    ? `${pendingInvitesCount} en revisión`
                    : `${pendingInvitesCount} under review`
                : isIt
                  ? 'Attivi e verificati'
                  : isEs
                    ? 'Activos y verificados'
                    : 'Active & verified'}
            </div>
          </div>

          <div className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-3 col-span-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#A3B4CD]">
              <span>
                {summary.nextLevel
                  ? isIt
                    ? `Prossimo Livello: ${summary.nextLevel}`
                    : isEs
                      ? `Siguiente Nivel: ${summary.nextLevel}`
                      : `Next Rank: ${summary.nextLevel}`
                  : isIt
                    ? 'Livello Massimo Raggiunto'
                    : isEs
                      ? 'Nivel Máximo Alcanzado'
                      : 'Highest Rank Achieved'}
              </span>
              <span className="font-mono text-[#59F6DB]">
                {summary.nextLevel
                  ? isIt
                    ? `${summary.creditsToNextLevel} crediti mancanti`
                    : isEs
                      ? `Faltan ${summary.creditsToNextLevel} créditos`
                      : `${summary.creditsToNextLevel} credits left`
                  : 'King'}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#060B15] border border-white/[0.06] overflow-hidden mt-2">
              <div
                className="h-full bg-gradient-to-r from-[#8B6914] via-[#59F6DB] to-[#59F6DB] transition-all duration-300"
                style={{ width: `${summary.progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#A3B4CD] mt-1.5">
              <span className="truncate">
                {summary.nextPremiumItem
                  ? isIt
                    ? `Prossimo sblocco gratis: ${summary.nextPremiumItem.titleEn}`
                    : isEs
                      ? `Próximo desbloqueo gratis: ${summary.nextPremiumItem.titleEn}`
                      : `Next unlock: ${summary.nextPremiumItem.titleEn}`
                  : isIt
                    ? 'Tutti i premi Silver, Gold e King sbloccati'
                    : isEs
                      ? 'Todos los premios Silver, Gold y King disponibles'
                      : 'All Silver, Gold & King unlocks available'}
              </span>
              {onOpenPremium && (
                <button
                  type="button"
                  onClick={onOpenPremium}
                  className="text-[#59F6DB] hover:text-white font-semibold whitespace-nowrap shrink-0 underline underline-offset-2"
                >
                  {isIt ? 'Vedi Premi' : isEs ? 'Ver Premios' : 'View Premium'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Copyable Referral Link */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
        <input
          type="text"
          readOnly
          value={shareUrl}
          aria-label={
            isIt
              ? 'Link referral personale'
              : isEs
                ? 'Enlace personal de referido'
                : 'Personal referral link'
          }
          onFocus={(e) => e.currentTarget.select()}
          className="flex-1 min-w-0 w-full min-h-[42px] px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-xs font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
        />
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="min-h-[42px] px-4 py-2 rounded-lg gold-metallic-btn text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isIt ? 'Link Copiato!' : isEs ? '¡Enlace Copiado!' : 'Link Copied'}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isIt ? 'Copia Link Invito' : isEs ? 'Copiar Enlace' : 'Copy Link'}</span>
            </>
          )}
        </button>
      </div>

      {/* Share Actions: WhatsApp / Telegram / X / Email */}
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onReferralShared?.()}
          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0E1728] border border-white/[0.08] hover:border-emerald-500/50 text-xs font-medium text-[#F1F6FF] hover:text-emerald-300 inline-flex items-center gap-1.5 transition-colors"
        >
          <MessageCircle className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>
        <a
          href={telegramHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onReferralShared?.()}
          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0E1728] border border-white/[0.08] hover:border-sky-500/50 text-xs font-medium text-[#F1F6FF] hover:text-sky-300 inline-flex items-center gap-1.5 transition-colors"
        >
          <Send className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          <span>Telegram</span>
        </a>
        <a
          href={xHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onReferralShared?.()}
          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0E1728] border border-white/[0.08] hover:border-white/40 text-xs font-medium text-[#F1F6FF] hover:text-white inline-flex items-center gap-1.5 transition-colors"
        >
          <span className="font-bold text-[11px] leading-none" aria-hidden="true">X</span>
          <span>{isIt ? 'Condividi su X' : isEs ? 'Publicar en X' : 'Post on X'}</span>
        </a>
        <a
          href={emailHref}
          onClick={() => onReferralShared?.()}
          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0E1728] border border-white/[0.08] hover:border-[#59F6DB]/50 text-xs font-medium text-[#F1F6FF] hover:text-[#59F6DB] inline-flex items-center gap-1.5 transition-colors"
        >
          <Mail className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          <span>Email</span>
        </a>
      </div>

      {/* Guest Callout */}
      {!userUid && (
        <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A3B4CD]">
          <span>
            {isIt
              ? 'Il tuo link è già pronto. Registrati gratis con Google per tracciare i tuoi Crown Credits, gli inviti verificati e sbloccare contenuti Silver, Gold e King.'
              : isEs
                ? 'Tu enlace ya está listo. Regístrate gratis con Google para seguir tus Crown Credits, invitados verificados y desbloquear niveles Silver, Gold y King.'
                : 'Your link is ready right away. Sign in free with Google to track Crown Credits, verified milestones, and unlock Silver, Gold & King educational content.'}
          </span>
          {onSignInToTrack && (
            <button
              type="button"
              onClick={onSignInToTrack}
              className="text-[#59F6DB] hover:text-white font-semibold underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {isIt
                ? 'Registrati gratis per tracciare'
                : isEs
                  ? 'Regístrate gratis para seguir'
                  : 'Sign in free to track'}
            </button>
          )}
        </div>
      )}

      {/* Full Dashboard Tabs */}
      {!compact && (
        <div className="space-y-4 pt-2 border-t border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: 'earn',
                  label: isIt ? 'Come Guadagnare' : isEs ? 'Cómo Ganar' : 'How to Earn',
                  icon: Sparkles,
                },
                {
                  id: 'invites',
                  label: isIt
                    ? `Amici (${activeInvitesCount})`
                    : isEs
                      ? `Amigos (${activeInvitesCount})`
                      : `Friends (${activeInvitesCount})`,
                  icon: Users,
                },
                {
                  id: 'ledger',
                  label: isIt
                    ? `Storico Crediti (${ledger.length})`
                    : isEs
                      ? `Historial (${ledger.length})`
                      : `Credits History (${ledger.length})`,
                  icon: History,
                },
                {
                  id: 'ranking',
                  label: isIt ? 'Classifica' : isEs ? 'Clasificación' : 'Leaderboard',
                  icon: Trophy,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubTab(item.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                    active
                      ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                      : 'bg-[#0E1728] border-white/[0.08] text-[#A3B4CD] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {subTab === 'earn' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {Object.values(CROWN_CREDIT_RULES).map((rule) => (
                <div
                  key={rule.reason}
                  className="rounded-lg bg-[#0E1728] border border-white/[0.06] p-3 flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-[#F4F5F7]">
                      {isIt ? rule.labelIt : rule.labelEn}
                    </div>
                    <p className="text-[11px] text-[#A3B4CD] leading-snug">
                      {rule.descriptionEn}
                    </p>
                    <span className="inline-block text-[10px] font-mono text-[#7D8593] uppercase pt-0.5">
                      {rule.source === 'personal'
                        ? isIt
                          ? 'Personale (studio gratis)'
                          : isEs
                            ? 'Personal (estudio gratis)'
                            : 'Personal (non-referral)'
                        : isIt
                          ? 'Traguardo referral'
                          : isEs
                            ? 'Hito referral'
                            : 'Referral milestone'}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[#59F6DB] shrink-0 text-sm tabular-nums">
                    +{rule.delta}
                  </span>
                </div>
              ))}
            </div>
          )}

          {subTab === 'invites' && (
            <div className="space-y-2.5">
              {referrals.length === 0 ? (
                <p className="text-xs text-[#A3B4CD] bg-[#0E1728] border border-white/[0.06] rounded-lg p-4">
                  No invited friends yet. Share your link above — every verified free signup appears here with masked privacy protection.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-white/[0.08]">
                  <table className="w-full text-left text-xs min-w-[460px]">
                    <thead className="bg-[#0E1728] text-[#A3B4CD] text-[10px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3">Friend</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Milestones</th>
                        <th className="py-2.5 px-3 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] bg-[#060B15]">
                      {referrals.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 px-3 font-mono text-[#F4F5F7]">{r.invitee_masked}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-block text-[10px] font-semibold uppercase tracking-wide ${
                                r.status === 'verified'
                                  ? 'text-emerald-400'
                                  : r.status === 'pending_review'
                                    ? 'text-[#59F6DB]'
                                    : 'text-rose-400'
                              }`}
                            >
                              {r.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-[#A3B4CD]">
                            {[
                              r.milestones.signup && 'Signup',
                              r.milestones.email_verified && 'Email',
                              r.milestones.academy_mod1 && 'Mod 1',
                              r.milestones.telegram_or_profile && 'Profile/TG',
                              r.milestones.checklist && 'Checklist',
                            ]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#7D8593]">
                            {r.created_at_iso.slice(0, 10)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {subTab === 'ledger' && (
            <div className="space-y-2">
              {ledger.length === 0 ? (
                <p className="text-xs text-[#A3B4CD] bg-[#0E1728] border border-white/[0.06] rounded-lg p-4">
                  Your immutable Crown Credits history will appear here after your first verified learning or referral action.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-white/[0.08]">
                  <table className="w-full text-left text-xs min-w-[460px]">
                    <thead className="bg-[#0E1728] text-[#A3B4CD] text-[10px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3">Reason</th>
                        <th className="py-2.5 px-3">Ref</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Credits</th>
                        <th className="py-2.5 px-3 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] bg-[#060B15]">
                      {ledger.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3 text-[#F4F5F7]">
                            {getLedgerReasonLabel(item.reason, 'en')}
                            <span className="block text-[10px] text-[#7D8593] uppercase">
                              {item.source === 'personal'
                                ? 'Personal'
                                : item.source === 'admin_reversal'
                                  ? 'Reversal'
                                  : item.source === 'admin_grant'
                                    ? 'Admin Grant'
                                    : 'Referral'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[#A3B4CD]">
                            {item.ref_label_masked}
                          </td>
                          <td className="py-2.5 px-3 text-[10px] uppercase font-semibold">
                            <span
                              className={
                                item.status === 'approved'
                                  ? 'text-emerald-400'
                                  : item.status === 'pending_review'
                                    ? 'text-[#59F6DB]'
                                    : 'text-rose-400'
                              }
                            >
                              {item.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                              item.delta >= 0 ? 'text-[#59F6DB]' : 'text-rose-400'
                            }`}
                          >
                            {item.delta >= 0 ? `+${item.delta}` : item.delta}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#7D8593]">
                            {item.created_at_iso.slice(0, 10)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {subTab === 'ranking' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CROWN_LEVELS.map((lvl) => (
                  <div
                    key={lvl.level}
                    className={`rounded-lg bg-[#0E1728] border ${lvl.borderClass} p-2.5 flex items-center gap-2`}
                  >
                    <RankBadgeIcon level={lvl.level} size={22} />
                    <div className="leading-tight">
                      <div className="text-xs font-bold" style={{ color: lvl.badgeTextHex }}>
                        {lvl.level}
                      </div>
                      <div className="text-[10px] font-mono text-[#A3B4CD]">
                        {lvl.maxCredits ? `${lvl.minCredits}-${lvl.maxCredits}` : `${lvl.minCredits}+`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {leaderboard.length === 0 ? (
                <p className="text-xs text-[#A3B4CD] bg-[#0E1728] border border-white/[0.06] rounded-lg p-4">
                  Community leaderboard populates as verified members opt in with public badges.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {leaderboard.map((row, idx) => (
                    <div
                      key={row.user_id}
                      className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-[#7D8593] w-5 text-right tabular-nums">
                          #{idx + 1}
                        </span>
                        <RankBadgeIcon level={row.level} size={20} />
                        <span className="font-mono text-[#F4F5F7] truncate">
                          {row.display_name_masked}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono">
                        <span className="text-[11px] text-[#A3B4CD]">
                          {row.invited_count} invites
                        </span>
                        <span className="font-bold text-[#59F6DB] tabular-nums">
                          {row.total_credits.toLocaleString('en-US')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Optional Opt-in Notifications */}
          {userUid && (
            <div className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F5F7]">
                  <Bell className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                  <span>Optional Alerts &amp; Public Badge</span>
                </div>
                {prefsSaved && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Saved
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#C5CBD6]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyOptIn}
                    onChange={(e) => {
                      setNotifyOptIn(e.target.checked);
                      if (e.target.checked && notifyChannel === 'none') {
                        setNotifyChannel('email');
                      }
                    }}
                    className="accent-[#59F6DB]"
                  />
                  <span>Notify me on new signups or rank unlocks (opt-in)</span>
                </label>

                {notifyOptIn && (
                  <select
                    value={notifyChannel === 'none' ? 'email' : notifyChannel}
                    onChange={(e) =>
                      setNotifyChannel(e.target.value as 'email' | 'telegram')
                    }
                    className="min-h-[32px] px-2.5 rounded-lg bg-[#060B15] border border-white/[0.1] text-xs text-[#F4F5F7]"
                  >
                    <option value="email">Email</option>
                    <option value="telegram">Telegram</option>
                  </select>
                )}

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publicBadge}
                    onChange={(e) => setPublicBadge(e.target.checked)}
                    className="accent-[#59F6DB]"
                  />
                  <span>Show rank badge on leaderboard</span>
                </label>

                <button
                  type="button"
                  onClick={() => void handleSaveNotifyPrefs()}
                  className="sm:ml-auto min-h-[34px] px-3 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/40 text-xs font-semibold text-[#59F6DB] hover:bg-[#59F6DB]/25"
                >
                  Save Preferences
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mandatory Compliance Disclaimer */}
      <div className="pt-3 border-t border-white/[0.06] flex items-start gap-2 text-[11px] text-[#7D8593] leading-relaxed">
        <ShieldCheck className="h-3.5 w-3.5 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {isIt
            ? 'Solo scopo educativo. I Crown Credits non hanno valore in denaro, non sono trasferibili e servono esclusivamente a sbloccare strumenti e contenuti formativi gratuiti. Nessun deposito o conto broker richiesto per invitare amici.'
            : isEs
              ? 'Solo uso educativo. Los Crown Credits no tienen valor monetario y solo sirven para desbloquear contenido educativo gratis. No se requiere depósito ni cuenta broker para invitar amigos.'
              : REFERRAL_DISCLAIMER_EN}
        </span>
      </div>
    </div>
  );
};
