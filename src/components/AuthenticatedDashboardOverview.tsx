import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Bot,
  Calculator,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  LifeBuoy,
  Share2,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { AppLanguage, AppSection, JournalEntry } from '../types/trading';
import type { JourneySummary } from '../utils/userJourney';
import {
  computeCrownSummaryFromLedger,
  getLevelFromCredits,
  getNextLevelConfig,
} from '../utils/crownCredits';
import { fetchUserPointsLedger } from '../services/referralService';
import { RankBadgeIcon } from './RankBadgeIcon';

interface AuthenticatedDashboardOverviewProps {
  lang: AppLanguage;
  userUid: string;
  userDisplayName: string | null;
  referralCode: string;
  academyCompletedCount: number;
  journalEntries: JournalEntry[];
  journeySummary: JourneySummary;
  totalAccounts: number;
  onNavigateToSection: (section: AppSection) => void;
  onOpenMidasRoom: () => void;
  onOpenMultiAccounts: () => void;
  multiAccountsExpanded: boolean;
  onReferralCopied?: () => void;
}

interface BotDemoSnapshot {
  equityEur: number | null;
  totalTrades: number;
}

/**
 * Calm, structured trader home dashboard following the midnight-blue/turquoise
 * layout model: welcome banner, 4 real KPI stat cards (dashes/empty state when
 * no user data exists), quick actions, roadmap & next lesson, referral card,
 * Bot Demo live paper summary, and MIDAS/support access.
 */
export const AuthenticatedDashboardOverview: React.FC<AuthenticatedDashboardOverviewProps> = ({
  lang,
  userUid,
  userDisplayName,
  referralCode,
  academyCompletedCount,
  journalEntries,
  journeySummary,
  totalAccounts,
  onNavigateToSection,
  onOpenMidasRoom,
  onOpenMultiAccounts,
  multiAccountsExpanded,
  onReferralCopied,
}) => {
  const isIt = lang === 'it';
  const isEs = lang === 'es';
  const [copied, setCopied] = useState(false);
  const [creditsLoaded, setCreditsLoaded] = useState(false);
  const [realCredits, setRealCredits] = useState<number>(0);
  const [botSnap, setBotSnap] = useState<BotDemoSnapshot>({
    equityEur: null,
    totalTrades: 0,
  });

  useEffect(() => {
    let active = true;
    const loadCredits = async () => {
      try {
        const ledger = await fetchUserPointsLedger(userUid);
        if (!active) return;
        const summary = computeCrownSummaryFromLedger(ledger);
        setRealCredits(Math.max(0, Number(summary.totalCredits ?? 0)));
      } catch {
        // leave 0/dash state if unreachable
      } finally {
        if (active) setCreditsLoaded(true);
      }
    };
    void loadCredits();
    return () => {
      active = false;
    };
  }, [userUid]);

  useEffect(() => {
    let active = true;
    const loadBot = async () => {
      try {
        const res = await fetch('/api/public-preview-bot');
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        const state = data?.botState || {};
        const trades = Array.isArray(state.trades) ? state.trades : [];
        const bal =
          typeof state.cashBalanceEur === 'number' && Number.isFinite(state.cashBalanceEur)
            ? state.cashBalanceEur
            : null;
        const floating = trades
          .filter((t: { status?: string }) => t?.status === 'OPEN')
          .reduce(
            (acc: number, t: { unrealizedPnlEur?: number }) =>
              acc + (Number.isFinite(t.unrealizedPnlEur) ? Number(t.unrealizedPnlEur) : 0),
            0
          );
        setBotSnap({
          equityEur: bal !== null ? bal + floating : null,
          totalTrades: trades.length,
        });
      } catch {
        // leave empty dashes cleanly if feed is unreachable
      }
    };
    void loadBot();
    return () => {
      active = false;
    };
  }, []);

  const crownLevel = getLevelFromCredits(realCredits);
  const nextLevel = getNextLevelConfig(crownLevel);
  const academyPct = Math.min(100, Math.round((academyCompletedCount / 30) * 100));
  const journalCount = journalEntries.length;
  const closedPnl = journalEntries.reduce(
    (sum, entry) => sum + (Number.isFinite(entry.pnlEur) ? entry.pnlEur : 0),
    0
  );

  const displayName = userDisplayName?.trim() || 'Trader';
  const referralUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://apm-trading-lab.ai.studio'}/?ref=${encodeURIComponent(referralCode)}`;

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      onReferralCopied?.();
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const quickActions: Array<{
    id: AppSection;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    sub: string;
    accent: string;
  }> = [
    {
      id: 'academy',
      icon: BookOpen,
      label: isIt ? 'Academy' : isEs ? 'Academia' : 'Academy',
      sub: `${academyCompletedCount}/30`,
      accent: 'text-[#59F6DB] bg-[#59F6DB]/10 border-[#59F6DB]/25',
    },
    {
      id: 'calcolatore',
      icon: Calculator,
      label: isIt ? 'Strumenti' : isEs ? 'Herramientas' : 'Risk Tools',
      sub: isIt ? 'Lotti & R:R' : 'Lots & R:R',
      accent: 'text-[#388AF8] bg-[#388AF8]/12 border-[#388AF8]/30',
    },
    {
      id: 'journal',
      icon: CalendarDays,
      label: isIt ? 'Journal & Calendario' : isEs ? 'Diario y Calendario' : 'Journal & Calendar',
      sub: journalCount > 0 ? `${journalCount} log` : isIt ? 'Inizia ora' : 'Start log',
      accent: 'text-[#57EDC4] bg-[#57EDC4]/10 border-[#57EDC4]/25',
    },
    {
      id: 'analisi',
      icon: Activity,
      label: isIt ? 'Mercati & Scanner' : isEs ? 'Mercados y Escáner' : 'Markets & Scanner',
      sub: isIt ? 'Live feed' : 'Live feed',
      accent: 'text-[#8154FF] bg-[#8154FF]/12 border-[#8154FF]/30',
    },
    {
      id: 'bot_preview',
      icon: Bot,
      label: 'Bot Demo',
      sub: isIt ? 'Paper trading' : 'Paper demo',
      accent: 'text-[#30F7D8] bg-[#30F7D8]/10 border-[#30F7D8]/25',
    },
    {
      id: 'referral',
      icon: Share2,
      label: isIt ? 'Referral & Credits' : isEs ? 'Referidos y Créditos' : 'Referral & Credits',
      sub: crownLevel,
      accent: 'text-[#59F6DB] bg-[#59F6DB]/10 border-[#59F6DB]/25',
    },
  ];

  const nextActionLabel =
    journeySummary.currentStep?.title ??
    (isIt ? 'Apri la prossima lezione' : isEs ? 'Abrir siguiente lección' : 'Continue next lesson');

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="relative rounded-[20px] bg-gradient-to-br from-[#0E1728] via-[#080E1B] to-[#060B15] border border-[#22314A] p-5 sm:p-7 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[#30F7D8]/10 blur-3xl"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isIt
                  ? 'PRE-LANCIO Q1 2027 · ACCESSO COMPLETO GRATUITO'
                  : isEs
                    ? 'PRE-LANZAMIENTO Q1 2027 · ACCESO COMPLETO GRATIS'
                    : 'PRE-LAUNCH Q1 2027 · FULL FREE ACCESS'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F1F6FF] tracking-tight">
              {isIt
                ? `Bentornato, ${displayName}`
                : isEs
                  ? `Bienvenido de nuevo, ${displayName}`
                  : `Welcome back, ${displayName}`}
            </h1>
            <p className="text-sm text-[#A3B4CD] max-w-2xl leading-relaxed">
              {isIt
                ? 'La tua area trader è pronta: riprendi l’Academy, pianifica il rischio, osserva il Bot Demo e gestisci il tuo link referral.'
                : isEs
                  ? 'Tu área trader está lista: continúa la Academia, planifica el riesgo, observa el Bot Demo y gestiona tu enlace de referido.'
                  : 'Your trader workspace is ready: resume the Academy, plan risk, watch Paper Bot Demo, and manage your referral link.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateToSection('academy')}
              className="gold-metallic-btn min-h-[46px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isIt
                  ? 'Continua Academy'
                  : isEs
                    ? 'Continuar Academia'
                    : 'Continue Academy'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateToSection('bot_preview')}
              className="desk-btn-ghost min-h-[46px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Bot Demo</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 Real KPI Stat Cards (empty dashes when no real user data) */}
      <section
        aria-label={isIt ? 'Riepilogo personale' : 'Account summary stats'}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
      >
        <button
          type="button"
          onClick={() => onNavigateToSection('academy')}
          className="text-left rounded-2xl bg-[#0E1728] border border-[#22314A] hover:border-[#59F6DB]/45 p-4 sm:p-5 space-y-2.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>{isIt ? 'Progresso Academy' : isEs ? 'Progreso Academia' : 'Academy Progress'}</span>
            <BookOpen className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-display font-bold text-[#F1F6FF] tabular-nums">
              {academyCompletedCount}/30
            </span>
            <span className="text-xs font-mono text-[#59F6DB] tabular-nums">{academyPct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#111E33] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#30F7D8] to-[#388AF8]"
              style={{ width: `${academyPct}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToSection('referral')}
          className="text-left rounded-2xl bg-[#0E1728] border border-[#22314A] hover:border-[#8154FF]/55 p-4 sm:p-5 space-y-2.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>Crown Credits</span>
            <RankBadgeIcon level={crownLevel} size={20} showHalo={false} />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-display font-bold text-[#F1F6FF] tabular-nums">
              {creditsLoaded ? realCredits : '—'}
            </span>
            <span className="text-xs font-mono text-[#8154FF]">{crownLevel}</span>
          </div>
          <p className="text-[11px] text-[#A3B4CD] truncate">
            {nextLevel
              ? `${Math.max(0, nextLevel.minCredits - realCredits)} ${isIt ? 'al prossimo livello' : isEs ? 'al siguiente nivel' : 'to next tier'}`
              : isIt
                ? 'Livello massimo raggiunto'
                : 'Top educational tier reached'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToSection('journal')}
          className="text-left rounded-2xl bg-[#0E1728] border border-[#22314A] hover:border-[#57EDC4]/45 p-4 sm:p-5 space-y-2.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>{isIt ? 'Journal Personale' : isEs ? 'Diario Personal' : 'Personal Journal'}</span>
            <CalendarDays className="h-4 w-4 text-[#57EDC4]" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-display font-bold text-[#F1F6FF] tabular-nums">
              {journalCount > 0 ? journalCount : '—'}
            </span>
            <span
              className={`text-xs font-mono tabular-nums ${
                journalCount === 0
                  ? 'text-[#A3B4CD]'
                  : closedPnl >= 0
                    ? 'text-[#57EDC4]'
                    : 'text-[#FF8AA3]'
              }`}
            >
              {journalCount > 0
                ? `${closedPnl >= 0 ? '+' : ''}${closedPnl.toFixed(2)} €`
                : isIt
                  ? 'nessun trade'
                  : isEs
                    ? 'sin trades'
                    : 'no trades yet'}
            </span>
          </div>
          <p className="text-[11px] text-[#A3B4CD] truncate">
            {journalCount > 0
              ? isIt
                ? 'Apri calendario P&L'
                : 'Open P&L calendar'
              : isIt
                ? 'Registra la tua prima operazione demo'
                : isEs
                  ? 'Registra tu primer trade demo'
                  : 'Log your first demo trade'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToSection('bot_preview')}
          className="text-left rounded-2xl bg-[#0E1728] border border-[#22314A] hover:border-[#388AF8]/50 p-4 sm:p-5 space-y-2.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#A3B4CD]">
            <span>Bot Demo · Paper</span>
            <Bot className="h-4 w-4 text-[#388AF8]" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-display font-bold text-[#F1F6FF] tabular-nums">
              {botSnap.equityEur !== null ? `${botSnap.equityEur.toFixed(2)} €` : '—'}
            </span>
            <span className="text-xs font-mono text-[#388AF8] tabular-nums">
              {botSnap.totalTrades > 0 ? `${botSnap.totalTrades} log` : ''}
            </span>
          </div>
          <p className="text-[11px] text-[#A3B4CD] truncate">
            {isIt
              ? 'Capitale virtuale · feed reale'
              : isEs
                ? 'Capital virtual · feed real'
                : 'Virtual funds · live feed'}
          </p>
        </button>
      </section>

      {/* Quick Actions Grid */}
      <section aria-label={isIt ? 'Azioni rapide' : 'Quick actions'} className="space-y-3">
        <h2 className="text-sm font-mono uppercase tracking-[0.12em] text-[#A3B4CD]">
          {isIt ? 'Azioni rapide' : isEs ? 'Acciones rápidas' : 'Quick actions'}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigateToSection(act.id)}
                className="group rounded-2xl bg-[#0E1728] border border-[#22314A] hover:border-[#59F6DB]/45 p-3.5 text-left space-y-2 transition-colors min-h-[96px]"
              >
                <div className={`h-8 w-8 rounded-xl border flex items-center justify-center ${act.accent}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F1F6FF] group-hover:text-[#59F6DB] truncate transition-colors">
                    {act.label}
                  </p>
                  <p className="text-[11px] text-[#A3B4CD] truncate tabular-nums">{act.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2-Column Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <div className="lg:col-span-7 space-y-4">
          <section className="rounded-2xl bg-[#0E1728] border border-[#22314A] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
                  {isIt ? 'ROADMAP & PROSSIMO PASSO' : isEs ? 'RUTA Y SIGUIENTE PASO' : 'ROADMAP & NEXT STEP'}
                </p>
                <h2 className="text-base sm:text-lg font-display font-bold text-[#F1F6FF] mt-0.5">
                  {nextActionLabel}
                </h2>
              </div>
              <span className="text-xs font-mono text-[#59F6DB] tabular-nums shrink-0">
                {journeySummary.completedCount}/{journeySummary.totalCount}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-[#111E33] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#30F7D8] via-[#388AF8] to-[#8154FF]"
                style={{ width: `${journeySummary.progressPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {journeySummary.steps.map((step) => {
                const done = step.status === 'completed';
                const current = step.status === 'current';
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() =>
                      step.id === 'operate'
                        ? onOpenMidasRoom()
                        : onNavigateToSection(step.targetSection)
                    }
                    className={`px-3 py-2.5 rounded-xl border text-left transition-colors ${
                      done
                        ? 'bg-[#57EDC4]/10 border-[#57EDC4]/40 text-[#57EDC4]'
                        : current
                          ? 'bg-[#59F6DB]/10 border-[#59F6DB]/45 text-[#F1F6FF]'
                          : 'bg-[#111E33] border-[#22314A] hover:border-[#59F6DB]/45 text-[#A3B4CD]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-mono opacity-80 tabular-nums">
                        0{step.order}
                      </span>
                      {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </div>
                    <p className="text-xs font-semibold truncate mt-0.5">{step.phaseLabel}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl bg-[#0E1728] border border-[#22314A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#388AF8]/12 border border-[#388AF8]/30 flex items-center justify-center text-[#388AF8] shrink-0">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-display font-bold text-[#F1F6FF]">
                  {isIt ? 'Conti & Riepilogo Completo' : isEs ? 'Cuentas y Resumen Completo' : 'Accounts & Full Desk'}
                </h2>
                <p className="text-xs text-[#A3B4CD] leading-relaxed">
                  {totalAccounts > 0
                    ? isIt
                      ? `${totalAccounts} conti configurati (Demo/Live personale). Mostra o nascondi il pannello dettagliato.`
                      : `${totalAccounts} accounts configured. Expand or collapse the detailed multi-account workspace.`
                    : isIt
                      ? 'Nessun conto personale configurato: apri per creare un conto Demo gratuito.'
                      : 'No personal accounts yet: open to create a free practice Demo account.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenMultiAccounts}
              className="desk-btn-ghost min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {multiAccountsExpanded
                ? isIt
                  ? 'Nascondi conti'
                  : isEs
                    ? 'Ocultar cuentas'
                    : 'Hide accounts'
                : isIt
                  ? 'Apri conti'
                  : isEs
                    ? 'Ver cuentas'
                    : 'Open accounts'}
            </button>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <section className="rounded-2xl bg-[#0E1728] border border-[#22314A] p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
                  REFERRAL &amp; CROWN CREDITS
                </p>
                <h2 className="text-base font-display font-bold text-[#F1F6FF] mt-0.5">
                  {isIt ? 'Il tuo link personale' : isEs ? 'Tu enlace personal' : 'Your personal invite link'}
                </h2>
              </div>
              <Crown className="h-4 w-4 text-[#59F6DB] shrink-0 mt-1" aria-hidden="true" />
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#111E33] border border-[#22314A] px-3 py-2">
              <span className="text-xs font-mono text-[#F1F6FF] truncate flex-1">
                {referralCode}
              </span>
              <button
                type="button"
                onClick={handleCopyReferral}
                className="min-h-[34px] px-3 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 text-[#59F6DB] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{copied ? (isIt ? 'Copiato' : 'Copied') : (isIt ? 'Copia' : 'Copy')}</span>
              </button>
            </div>

            <p className="text-[11px] text-[#A3B4CD] leading-relaxed">
              {isIt
                ? 'Solo premi educativi (badge, template demo, moduli extra). Zero denaro o bonus deposito.'
                : 'Educational rewards only (badges, templates, extra guides). No cash payouts or deposit bonuses.'}
            </p>

            <button
              type="button"
              onClick={() => onNavigateToSection('referral')}
              className="w-full desk-btn-ghost min-h-[40px] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <span>{isIt ? 'Apri dashboard referral' : isEs ? 'Abrir panel referidos' : 'Open referral dashboard'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </section>

          <section className="rounded-2xl bg-[#0E1728] border border-[#22314A] p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#388AF8]">
                  MIDAS MARKET · TELEGRAM
                </p>
                <h2 className="text-base font-display font-bold text-[#F1F6FF] mt-0.5">
                  {isIt ? 'Sala & Supporto' : isEs ? 'Sala y Soporte' : 'Signal Room & Support'}
                </h2>
              </div>
              <LifeBuoy className="h-4 w-4 text-[#388AF8] shrink-0 mt-1" aria-hidden="true" />
            </div>

            <p className="text-xs text-[#A3B4CD] leading-relaxed">
              {isIt
                ? 'Consulta stato reale e istruzioni di accesso alla sala MIDAS MARKET su Telegram o accedi all’informativa rischi e broker.'
                : 'View live status and Telegram instructions for MIDAS MARKET, or review risk and broker disclosures anytime.'}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenMidasRoom}
                className="desk-btn-ghost min-h-[40px] px-3 py-2 text-xs font-semibold"
              >
                MIDAS Room
              </button>
              <button
                type="button"
                onClick={() => onNavigateToSection('legale')}
                className="desk-btn-ghost min-h-[40px] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isIt ? 'Legale' : 'Legal'}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
