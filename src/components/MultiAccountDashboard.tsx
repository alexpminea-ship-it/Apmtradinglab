import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Building2,
  Calculator,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Lock,
  Pencil,
  Plus,
  Rocket,
  Share2,
  ShieldCheck,
  Target,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AccountMode,
  AppLanguage,
  AppSection,
  JournalEntry,
  MarketAsset,
  TradingAccount,
  WaitlistSubscriberRecord,
} from '../types/trading';
import { buildMonthlyCalendarGrid } from '../utils/calculations';
import { MarketSessionClock } from './MarketSessionClock';
import { HomeMiniCandlePreview } from './HomeMiniCandlePreview';
import { GuestPathRoadmap } from './GuidedJourneyHub';

export type DashboardAccountModeFilter = 'ALL' | AccountMode;

interface MultiAccountDashboardProps {
  accounts: TradingAccount[];
  journalEntries: JournalEntry[];
  assets: MarketAsset[];
  selectedMode: DashboardAccountModeFilter;
  selectedAccountId: string; // 'ALL' or specific account id
  onSelectMode: (mode: DashboardAccountModeFilter) => void;
  onSelectAccountId: (accountId: string) => void;
  onSaveAccount: (account: TradingAccount) => void;
  onDeleteAccount: (accountId: string) => void;
  onNavigateToSection: (section: AppSection) => void;
  onOpenRegistration?: (trigger: string) => void;
  onOpenInviteModal?: () => void;
  onSelectAssetFromDashboard?: (asset: MarketAsset) => void;
  onQuickLogTradeForAccount: (accountId: string | undefined, dateIso?: string) => void;
  isGuest?: boolean;
  waitlistTicket?: WaitlistSubscriberRecord | null;
  feedStatus?: {
    connected: boolean;
    sourceLabel: string;
    updatedAtIso: string | null;
  };
  lang: AppLanguage;
}

const WEEKDAYS_IT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function formatMonthLabel(year: number, monthIndex: number, lang: AppLanguage): string {
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'it-IT';
  const raw = new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function resolveEntryAccountMode(
  entry: JournalEntry,
  accountMap: Map<string, TradingAccount>
): AccountMode {
  if (entry.accountId && accountMap.has(entry.accountId)) {
    return accountMap.get(entry.accountId)!.mode;
  }
  if (entry.accountMode === 'LIVE' || entry.accountMode === 'DEMO') {
    return entry.accountMode;
  }
  return 'DEMO';
}

interface AccountHealthStats {
  startingBalance: number;
  realizedPnl: number;
  currentEquity: number;
  monthPnl: number;
  monthReturnPct: number;
  todayLossEur: number;
  todayLossPct: number;
  maxTotalDrawdownPct: number;
  winRatePct: number;
  closedCount: number;
  openCount: number;
}

function computeAccountHealth(
  startingBalance: number,
  entries: JournalEntry[],
  year: number,
  monthIndex: number,
  todayIso: string
): AccountHealthStats {
  const safeBase = Math.max(1, startingBalance);
  const sorted = [...entries].sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  const closed = sorted.filter((e) => e.outcome !== 'In corso');
  const openCount = sorted.length - closed.length;

  let realizedPnl = 0;
  let runningEquity = safeBase;
  let peakEquity = safeBase;
  let maxDdPct = 0;

  for (const trade of closed) {
    realizedPnl += trade.pnlEur;
    runningEquity += trade.pnlEur;
    if (runningEquity > peakEquity) {
      peakEquity = runningEquity;
    }
    const ddPct = peakEquity > 0 ? ((peakEquity - runningEquity) / peakEquity) * 100 : 0;
    if (ddPct > maxDdPct) {
      maxDdPct = ddPct;
    }
  }

  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const monthPnl = closed
    .filter((e) => e.dateIso.startsWith(monthPrefix))
    .reduce((acc, e) => acc + e.pnlEur, 0);

  const todayNetPnl = closed
    .filter((e) => e.dateIso.slice(0, 10) === todayIso)
    .reduce((acc, e) => acc + e.pnlEur, 0);
  const todayLossEur = todayNetPnl < 0 ? Math.abs(todayNetPnl) : 0;
  const todayLossPct = (todayLossEur / safeBase) * 100;

  const wins = closed.filter((e) => e.outcome === 'Profitto').length;
  const winRatePct = closed.length > 0 ? (wins / closed.length) * 100 : 0;

  return {
    startingBalance: safeBase,
    realizedPnl,
    currentEquity: safeBase + realizedPnl,
    monthPnl,
    monthReturnPct: (monthPnl / safeBase) * 100,
    todayLossEur,
    todayLossPct,
    maxTotalDrawdownPct: maxDdPct,
    winRatePct,
    closedCount: closed.length,
    openCount,
  };
}

function getRiskStatus(usedPct: number, limitPct: number, lang: AppLanguage): {
  label: string;
  tone: 'safe' | 'warn' | 'breach';
} {
  const ratio = limitPct > 0 ? usedPct / limitPct : 0;
  if (ratio >= 1) {
    return {
      label: lang === 'en' ? 'Limit Reached' : lang === 'es' ? 'Límite Alcanzado' : 'Limite Superato',
      tone: 'breach',
    };
  }
  if (ratio >= 0.65) {
    return {
      label: lang === 'en' ? 'Caution' : lang === 'es' ? 'Precaución' : 'Attenzione',
      tone: 'warn',
    };
  }
  return {
    label: lang === 'en' ? 'Safe' : lang === 'es' ? 'Seguro' : 'Sicuro',
    tone: 'safe',
  };
}

export const MultiAccountDashboard: React.FC<MultiAccountDashboardProps> = ({
  accounts,
  journalEntries,
  assets,
  selectedMode,
  selectedAccountId,
  onSelectMode,
  onSelectAccountId,
  onSaveAccount,
  onDeleteAccount,
  onNavigateToSection,
  onOpenRegistration,
  onOpenInviteModal,
  onSelectAssetFromDashboard,
  onQuickLogTradeForAccount,
  isGuest = false,
  waitlistTicket = null,
  feedStatus,
  lang,
}) => {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  const [calYear, setCalYear] = useState<number>(now.getUTCFullYear());
  const [calMonth, setCalMonth] = useState<number>(now.getUTCMonth());
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  // Account Create / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formBroker, setFormBroker] = useState('FP Trading');
  const [formMode, setFormMode] = useState<AccountMode>('DEMO');
  const [formBalance, setFormBalance] = useState('1000');
  const [formTargetPct, setFormTargetPct] = useState('8');
  const [formDailyDdPct, setFormDailyDdPct] = useState('2.5');
  const [formTotalDdPct, setFormTotalDdPct] = useState('8');
  const [formNotes, setFormNotes] = useState('');

  const accountMap = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc])),
    [accounts]
  );

  // Accounts matching the active Demo/Live/All switch
  const modeFilteredAccounts = useMemo(() => {
    if (selectedMode === 'ALL') return accounts;
    return accounts.filter((a) => a.mode === selectedMode);
  }, [accounts, selectedMode]);

  // Currently focused account (or null if viewing aggregate across visible accounts)
  const focusedAccount = useMemo(() => {
    if (selectedAccountId === 'ALL') return null;
    return modeFilteredAccounts.find((a) => a.id === selectedAccountId) ?? null;
  }, [modeFilteredAccounts, selectedAccountId]);

  // Journal entries scoped to current Demo/Live switch + focused account
  const scopedEntries = useMemo(() => {
    return journalEntries.filter((entry) => {
      if (focusedAccount) {
        if (entry.accountId) {
          return entry.accountId === focusedAccount.id;
        }
        // Unassigned legacy entries fall back to matching first account of same mode
        const fallbackMode = resolveEntryAccountMode(entry, accountMap);
        const firstOfMode = accounts.find((a) => a.mode === fallbackMode);
        return firstOfMode?.id === focusedAccount.id;
      }
      if (selectedMode === 'ALL') return true;
      return resolveEntryAccountMode(entry, accountMap) === selectedMode;
    });
  }, [journalEntries, focusedAccount, selectedMode, accountMap, accounts]);

  const activeScopeBalance = useMemo(() => {
    if (focusedAccount) return focusedAccount.startingBalanceEur;
    const sum = modeFilteredAccounts.reduce((acc, a) => acc + a.startingBalanceEur, 0);
    return Math.max(1, sum);
  }, [focusedAccount, modeFilteredAccounts]);

  const activeScopeLimits = useMemo(() => {
    if (focusedAccount) {
      return {
        monthlyTargetPct: focusedAccount.monthlyTargetPct,
        maxDailyDrawdownPct: focusedAccount.maxDailyDrawdownPct,
        maxTotalDrawdownPct: focusedAccount.maxTotalDrawdownPct,
      };
    }
    if (modeFilteredAccounts.length === 0) {
      return { monthlyTargetPct: 6, maxDailyDrawdownPct: 2.5, maxTotalDrawdownPct: 8 };
    }
    const count = modeFilteredAccounts.length;
    return {
      monthlyTargetPct:
        modeFilteredAccounts.reduce((a, c) => a + c.monthlyTargetPct, 0) / count,
      maxDailyDrawdownPct:
        modeFilteredAccounts.reduce((a, c) => a + c.maxDailyDrawdownPct, 0) / count,
      maxTotalDrawdownPct:
        modeFilteredAccounts.reduce((a, c) => a + c.maxTotalDrawdownPct, 0) / count,
    };
  }, [focusedAccount, modeFilteredAccounts]);

  const health = useMemo(
    () =>
      computeAccountHealth(
        activeScopeBalance,
        scopedEntries,
        calYear,
        calMonth,
        todayIso
      ),
    [activeScopeBalance, scopedEntries, calYear, calMonth, todayIso]
  );

  const calendarGrid = useMemo(
    () => buildMonthlyCalendarGrid(scopedEntries, calYear, calMonth),
    [scopedEntries, calYear, calMonth]
  );

  const selectedDayEntries = useMemo(() => {
    if (!selectedDayIso) return [];
    return scopedEntries.filter((e) => e.dateIso.slice(0, 10) === selectedDayIso);
  }, [scopedEntries, selectedDayIso]);

  const perAccountMetrics = useMemo(() => {
    return modeFilteredAccounts.map((acc) => {
      const accEntries = journalEntries.filter((e) => {
        if (e.accountId) return e.accountId === acc.id;
        const firstOfMode = accounts.find((candidate) => candidate.mode === resolveEntryAccountMode(e, accountMap));
        return firstOfMode?.id === acc.id;
      });
      return {
        account: acc,
        stats: computeAccountHealth(
          acc.startingBalanceEur,
          accEntries,
          calYear,
          calMonth,
          todayIso
        ),
      };
    });
  }, [modeFilteredAccounts, journalEntries, accounts, accountMap, calYear, calMonth, todayIso]);

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(calYear, calMonth + delta, 1));
    setCalYear(next.getUTCFullYear());
    setCalMonth(next.getUTCMonth());
    setSelectedDayIso(null);
  };

  const openCreateModal = () => {
    setEditingAccountId(null);
    setFormName('');
    setFormBroker('FP Trading');
    setFormMode(selectedMode === 'LIVE' ? 'LIVE' : 'DEMO');
    setFormBalance(selectedMode === 'LIVE' ? '500' : '1000');
    setFormTargetPct('6');
    setFormDailyDdPct('2.5');
    setFormTotalDdPct('8');
    setFormNotes('');
    setModalOpen(true);
  };

  const openEditModal = (acc: TradingAccount) => {
    setEditingAccountId(acc.id);
    setFormName(acc.name);
    setFormBroker(acc.broker);
    setFormMode(acc.mode);
    setFormBalance(String(acc.startingBalanceEur));
    setFormTargetPct(String(acc.monthlyTargetPct));
    setFormDailyDdPct(String(acc.maxDailyDrawdownPct));
    setFormTotalDdPct(String(acc.maxTotalDrawdownPct));
    setFormNotes(acc.notes ?? '');
    setModalOpen(true);
  };

  const handleSaveAccountForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = formName.trim() || (formMode === 'LIVE' ? 'Conto Live' : 'Conto Demo');
    const existing = editingAccountId ? accountMap.get(editingAccountId) : undefined;
    const nextAccount: TradingAccount = {
      id:
        editingAccountId ??
        `acc_${formMode.toLowerCase()}_${Date.now().toString(36)}`,
      name: trimmedName.slice(0, 60),
      broker: formBroker.trim().slice(0, 40) || 'FP Trading',
      mode: formMode,
      startingBalanceEur: Math.max(10, Number(formBalance) || 500),
      monthlyTargetPct: Math.min(200, Math.max(0.5, Number(formTargetPct) || 6)),
      maxDailyDrawdownPct: Math.min(50, Math.max(0.5, Number(formDailyDdPct) || 2.5)),
      maxTotalDrawdownPct: Math.min(80, Math.max(1, Number(formTotalDdPct) || 8)),
      currency: 'EUR',
      notes: formNotes.trim().slice(0, 240),
      createdAtIso: existing?.createdAtIso ?? new Date().toISOString(),
    };
    onSaveAccount(nextAccount);
    onSelectAccountId(nextAccount.id);
    setModalOpen(false);
  };

  const targetProgressRatio =
    activeScopeLimits.monthlyTargetPct > 0
      ? Math.max(0, Math.min(100, (health.monthReturnPct / activeScopeLimits.monthlyTargetPct) * 100))
      : 0;
  const targetEurAmount =
    (activeScopeBalance * activeScopeLimits.monthlyTargetPct) / 100;
  const remainingToTargetEur = Math.max(0, targetEurAmount - health.monthPnl);

  const dailyRiskStatus = getRiskStatus(
    health.todayLossPct,
    activeScopeLimits.maxDailyDrawdownPct,
    lang
  );
  const totalRiskStatus = getRiskStatus(
    health.maxTotalDrawdownPct,
    activeScopeLimits.maxTotalDrawdownPct,
    lang
  );
  const remainingTotalDdPct = Math.max(
    0,
    activeScopeLimits.maxTotalDrawdownPct - health.maxTotalDrawdownPct
  );

  const weekdays =
    lang === 'en' ? WEEKDAYS_EN : lang === 'es' ? WEEKDAYS_ES : WEEKDAYS_IT;

  const topSpotQuotes = useMemo(() => {
    const preferred = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'BTCUSD', 'NASDAQ', 'US30', 'USOIL'];
    return preferred
      .map((sym) => assets.find((a) => a.symbol === sym))
      .filter((a): a is MarketAsset => Boolean(a))
      .slice(0, 6);
  }, [assets]);

  const marketSnapshotUpdated = feedStatus?.updatedAtIso
    ? new Date(feedStatus.updatedAtIso).toLocaleTimeString('it-IT', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const isFeedConnecting =
    !feedStatus?.connected &&
    (feedStatus?.sourceLabel ?? '').toLowerCase().includes('connessione');

  const marketSnapshotBlock = (
    <div className="obsidian-panel rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            {feedStatus?.connected ? (
              <>
                <span className="px-2 py-0.5 rounded bg-[#22C55E]/15 border border-[#22C55E]/35 text-[#4ADE80] font-bold uppercase tracking-wider">
                  Mercati · Dati Reali
                </span>
                <span className="text-[#A3B4CD]">
                  Fonte: {feedStatus.sourceLabel}
                </span>
                {marketSnapshotUpdated && (
                  <span className="text-[#A3B4CD]">
                    · Agg. {marketSnapshotUpdated} IT
                  </span>
                )}
                <span className="text-[#A3B4CD]">· Ritardo indicativo ~5s</span>
              </>
            ) : isFeedConnecting ? (
              <>
                <span className="px-2 py-0.5 rounded bg-[#59F6DB]/15 border border-[#59F6DB]/30 text-[#59F6DB] font-bold uppercase tracking-wider">
                  Connessione TradingView Live…
                </span>
                <span className="text-[#A3B4CD]">
                  · Sincronizzazione quotazioni reali in corso
                </span>
              </>
            ) : (
              <>
                <span className="px-2 py-0.5 rounded bg-[#59F6DB]/15 border border-white/[0.12] text-[#59F6DB] font-bold uppercase tracking-wider">
                  Mercati Dimostrativi (Simulazione Didattica)
                </span>
                <span className="text-[#A3B4CD]">
                  · Feed reale non connesso — prezzi indicativi statici
                </span>
              </>
            )}
          </div>
          <p className="text-[11px] text-[#A3B4CD]">
            {feedStatus?.connected
              ? 'Quotazioni indicative a scopo di studio e simulazione demo (soldi finti). Nessuna consulenza finanziaria o promessa di guadagno.'
              : isFeedConnecting
                ? 'Connessione al feed reale TradingView in corso: le quotazioni live compaiono automaticamente entro pochi istanti.'
                : 'Dati di esempio non in tempo reale. I prezzi reali con fonte e orario compaiono automaticamente quando il feed di mercato è attivo.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateToSection('analisi')}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB] text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5"
          >
            <span>Mercati &amp; Grafici</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#59F6DB]" />
          </button>
          {!isGuest && (
            <>
              <button
                type="button"
                onClick={() => onNavigateToSection('calcolatore')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB] text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5"
              >
                <Calculator className="h-3.5 w-3.5 text-[#59F6DB]" />
                <span>Calcolatore R:R</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateToSection('journal')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB] text-xs font-medium text-[#59F6DB] inline-flex items-center gap-1.5"
              >
                <span>Apri Journal Completo</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#59F6DB]" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-white/[0.06]">
        {topSpotQuotes.map((asset) => (
          <button
            key={asset.symbol}
            type="button"
            onClick={() => {
              if (onSelectAssetFromDashboard) {
                onSelectAssetFromDashboard(asset);
              } else {
                onNavigateToSection('analisi');
              }
            }}
            className="p-3 rounded-xl bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/50 text-left transition-colors group"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-mono font-bold text-[#F1F6FF] group-hover:text-[#59F6DB] transition-colors">
                {asset.symbol}
              </span>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  asset.changePct24h >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                }`}
              >
                {asset.changePct24h >= 0 ? '+' : ''}
                {asset.changePct24h.toFixed(2)}%
              </span>
            </div>
            <div className="text-sm font-mono font-semibold text-[#59F6DB] tabular-nums mt-1">
              {asset.price.toFixed(asset.decimals)}
            </div>
            <div className="flex items-center justify-between gap-1 text-[10px] mt-0.5">
              <span className="text-[#A3B4CD] truncate">
                {feedStatus?.connected
                  ? feedStatus.sourceLabel
                  : isFeedConnecting
                    ? 'Caricamento live…'
                    : 'Esempio statico'}
              </span>
              <span
                className={`font-mono font-semibold shrink-0 ${
                  asset.bias === 'Rialzista'
                    ? 'text-[#4ADE80]'
                    : asset.bias === 'Ribassista'
                      ? 'text-[#FF8AA3]'
                      : 'text-[#A3B4CD]'
                }`}
              >
                {asset.bias === 'Rialzista' ? '↑' : asset.bias === 'Ribassista' ? '↓' : '•'}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  if (isGuest) {
    const triggerSignup = (trigger: string) => {
      if (onOpenRegistration) {
        onOpenRegistration(trigger);
      } else {
        onNavigateToSection('account');
      }
    };

    const guestCopy =
      lang === 'en'
        ? {
            kicker: 'APM TRADING LAB · FOREX & GOLD · FREE EDUCATIONAL WORKSPACE',
            headline: 'Analyze markets with institutional method and risk discipline.',
            subtitle:
              'An independent workspace for Forex and Gold (XAUUSD). Start immediately with our 10-module Academy and Risk Calculator, or create a free account in 10 seconds to save your demo portfolio, strategies, and trading journal in the cloud.',
            ctaPrimary: 'Create Free Account',
            ctaSecondary: 'Explore Free Academy',
            trustNote: '1-click Google sign-up · 100% free · No credit card · Educational demo workspace',
            stat1Value: '10 Modules',
            stat1Label: 'Zero-to-Pro Academy & A–Z Glossary',
            stat2Value: 'Live Feed',
            stat2Label: 'Forex, Gold (XAUUSD) & Key Sessions',
            stat3Value: 'Cloud Sync',
            stat3Label: 'Multi-Account Journal & Risk Rules',
            bento1Eyebrow: '01 · ANALYSIS & RISK DESK',
            bento1Title: 'Real-Time Charts, Scanner & Lot Size Calculator',
            bento1Body:
              'Inspect key technical zones, confluence scores, and exact lot sizing before placing any demo setup. Designed to remove guesswork and enforce consistent position sizing.',
            bento1LinkA: 'Open Live Analysis',
            bento1LinkB: 'Risk Calculator',
            bento2Eyebrow: '02 · STRUCTURED LEARNING',
            bento2Title: '10-Module Academy, Visual Quizzes & OHLC Labs',
            bento2Body:
              '30 focused lessons covering market structure, candlestick anatomy, sessions, and risk management — open immediately with no paywall.',
            bento2Link: 'Start Learning',
            bento3Eyebrow: '03 · PERSONAL WORKSPACE (FREE ACCOUNT)',
            bento3Title: 'Unlock Multi-Account Portfolio & Trading Journal',
            bento3Body:
              'Sign in with Google to track demo & live accounts, monthly P&L calendar, drawdown limits, and cloud-synced strategies across all your devices.',
            bento3Cta: 'Activate Free Profile',
          }
        : lang === 'es'
          ? {
              kicker: 'APM TRADING LAB · FOREX Y ORO · WORKSPACE EDUCATIVO GRATUITO',
              headline: 'Analiza los mercados con método institucional y disciplina de riesgo.',
              subtitle:
                'Plataforma educativa independiente para Forex y Oro (XAUUSD). Explora gratis la Academy de 10 módulos y la Calculadora de Riesgo, o crea tu cuenta gratuita en 10 segundos para sincronizar diario, estrategias y cuentas demo en la nube.',
              ctaPrimary: 'Crear Cuenta Gratuita',
              ctaSecondary: 'Explorar Academy Gratis',
              trustNote: 'Registro Google en 10 s · 100% gratis · Sin tarjeta · Entorno educativo',
              stat1Value: '10 Módulos',
              stat1Label: 'Academy Completa y Glosario A–Z',
              stat2Value: 'Feed Live',
              stat2Label: 'Forex, Oro (XAUUSD) y Sesiones',
              stat3Value: 'Cloud Sync',
              stat3Label: 'Diario Multi-Cuenta y Riesgo',
              bento1Eyebrow: '01 · DESK DE ANÁLISIS Y RIESGO',
              bento1Title: 'Gráficos Live, Scanner Técnico y Cálculo de Lotes',
              bento1Body:
                'Analiza zonas clave, confluencias y tamaño exacto de posición antes de cada práctica demo. Diseñado para eliminar la improvisación.',
              bento1LinkA: 'Abrir Análisis Live',
              bento1LinkB: 'Calculadora de Riesgo',
              bento2Eyebrow: '02 · FORMACIÓN ESTRUCTURADA',
              bento2Title: 'Academy de 10 Módulos, Quiz Visuales y Labs OHLC',
              bento2Body:
                '30 lecciones prácticas sobre estructura de mercado, velas, sesiones y gestión de riesgo abiertas desde el primer minuto.',
              bento2Link: 'Empezar Academy',
              bento3Eyebrow: '03 · WORKSPACE PERSONAL (CUENTA GRATIS)',
              bento3Title: 'Desbloquea Portafolio Multi-Cuenta y Diario de Trading',
              bento3Body:
                'Inicia sesión con Google para guardar cuentas, calendario P&L mensual, control de drawdown y estrategias sincronizadas en la nube.',
              bento3Cta: 'Activar Perfil Gratis',
            }
          : {
              kicker: 'APM TRADING LAB · FOREX & ORO · WORKSPACE EDUCATIVO GRATUITO',
              headline: 'Analizza i mercati con metodo istituzionale e disciplina del rischio.',
              subtitle:
                'La piattaforma educativa indipendente per Forex e Oro (XAUUSD). Inizia subito con Academy da 10 moduli e Calcolatore Rischio aperti a tutti, oppure crea il tuo account gratuito in 10 secondi per salvare portafoglio, strategie e diario operativo nel cloud.',
              ctaPrimary: 'Crea Account Gratuito',
              ctaSecondary: 'Esplora Academy Gratis',
              trustNote: 'Accesso Google in 10 secondi · 100% gratuito · Nessuna carta richiesta · Solo studio e simulazione',
              stat1Value: '10 Moduli',
              stat1Label: 'Academy Da Zero a Esperto & Glossario A–Z',
              stat2Value: 'Dati Live',
              stat2Label: 'Forex, Oro (XAUUSD) & Sessioni Globali',
              stat3Value: 'Cloud Sync',
              stat3Label: 'Multi-Conto, Diario P&L & Strategie',
              bento1Eyebrow: '01 · DESK DI ANALISI & CONTROLLO RISCHIO',
              bento1Title: 'Grafici Live, Scanner Tecnico e Dimensionamento Lotti',
              bento1Body:
                'Valuta livelli chiave, confluenza multi-timeframe e rischio esatto in euro prima di ogni simulazione. Progettato per eliminare l’improvvisazione e proteggere il capitale.',
              bento1LinkA: 'Apri Analisi Mercati',
              bento1LinkB: 'Calcolatore Rischio',
              bento2Eyebrow: '02 · PERCORSO GUIDATO',
              bento2Title: 'Academy 10 Moduli, Quiz Visivi e Laboratori OHLC',
              bento2Body:
                '30 lezioni strutturate su lettura candele, struttura di mercato, falsi breakout e gestione drawdown — già sbloccate gratuitamente.',
              bento2Link: 'Vai alla Academy',
              bento3Eyebrow: '03 · WORKSPACE PERSONALE (ACCOUNT GRATUITO)',
              bento3Title: 'Sblocca Portafoglio Multi-Conto & Diario Operativo',
              bento3Body:
                'Con il profilo gratuito salvi conti Demo/Live, calendario P&L mensile, checklist di disciplina e strategie sincronizzate su tutti i dispositivi.',
              bento3Cta: 'Attiva Profilo Gratuito',
            };

    return (
      <section aria-label="APM Trading Lab Presentazione Pubblica" className="space-y-6">
        {/* Flagship Editorial Hero with Live Interactive Lab Preview */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B0D14] via-[#080E1B] to-[#060B15] border border-white/[0.09] p-5 sm:p-8 lg:p-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#59F6DB]/55 to-transparent"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            <div className="min-w-0 lg:col-span-7 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
                  {guestCopy.kicker}
                </p>

                <h1 className="font-display font-bold text-white tracking-tight leading-[1.08] text-[clamp(1.75rem,3.5vw,3.15rem)] [text-wrap:balance]">
                  {guestCopy.headline}
                </h1>

                <p className="text-sm sm:text-[15px] text-[#B0B5C0] leading-relaxed max-w-2xl">
                  {guestCopy.subtitle}
                </p>
              </div>

              <div className="space-y-4">
                {/* Clear 2-Action Hierarchy: 1 Dominant Primary CTA + 1 Secondary Action */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() => triggerSignup('hero_primary_cta')}
                    className="gold-metallic-btn min-h-[48px] px-6 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{guestCopy.ctaPrimary}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateToSection('academy')}
                    className="desk-btn-ghost min-h-[48px] px-5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <BookOpen className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
                    <span>{guestCopy.ctaSecondary}</span>
                  </button>
                </div>

                {/* Quiet Trust & Quick Links Line */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#A3B4CD]">
                  <span>{guestCopy.trustNote}</span>
                  <span className="text-white/20 hidden sm:inline" aria-hidden="true">|</span>
                  <button
                    type="button"
                    onClick={() => onNavigateToSection('calcolatore')}
                    className="text-[#59F6DB] hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap"
                  >
                    {lang === 'en' ? 'Risk Calculator' : lang === 'es' ? 'Calculadora' : 'Calcolatore Rischio'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateToSection('waitlist')}
                    className="text-[#A3B4CD] hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap"
                  >
                    {waitlistTicket
                      ? `Pass #${waitlistTicket.queueNumber}`
                      : lang === 'en'
                        ? 'Waitlist'
                        : lang === 'es'
                          ? 'Lista de Espera'
                          : "Lista d'Attesa"}
                  </button>
                  {onOpenInviteModal && (
                    <button
                      type="button"
                      onClick={onOpenInviteModal}
                      className="text-[#A3B4CD] hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap"
                    >
                      {lang === 'en' ? 'Invite Friends' : lang === 'es' ? 'Invitar Amigos' : 'Invita Amici'}
                    </button>
                  )}
                </div>

                {/* Factual Platform Scope Strip */}
                <div className="pt-4 border-t border-white/[0.08] grid grid-cols-3 gap-3 sm:gap-4">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-base font-mono font-bold text-[#F1F6FF] tabular-nums">
                      {guestCopy.stat1Value}
                    </div>
                    <div className="text-[11px] text-[#A3B4CD] mt-0.5 leading-snug">
                      {guestCopy.stat1Label}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-base font-mono font-bold text-[#59F6DB] tabular-nums">
                      {guestCopy.stat2Value}
                    </div>
                    <div className="text-[11px] text-[#A3B4CD] mt-0.5 leading-snug">
                      {guestCopy.stat2Label}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-base font-mono font-bold text-[#57EDC4] tabular-nums">
                      {guestCopy.stat3Value}
                    </div>
                    <div className="text-[11px] text-[#A3B4CD] mt-0.5 leading-snug">
                      {guestCopy.stat3Label}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-5">
              <HomeMiniCandlePreview
                lang={lang}
                onOpenLabs={() => onNavigateToSection('academy')}
                onOpenCalculator={() => onNavigateToSection('calcolatore')}
              />
            </div>
          </div>
        </div>

        {/* 4-Stage Guided Path: Free Registration -> Free Study Tools -> Referral Rewards -> Optional Live Execution */}
        <GuestPathRoadmap
          lang={lang}
          onStartRegistration={triggerSignup}
          onNavigateToSection={onNavigateToSection}
        />

        {/* Asymmetric 2+1 Editorial Capabilities Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Dominant Feature Card (7 cols) */}
          <div className="lg:col-span-7 rounded-xl bg-[#080E1B] border border-white/[0.08] p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
                {guestCopy.bento1Eyebrow}
              </p>
              <h2 className="text-lg sm:text-xl font-display font-bold text-white tracking-tight">
                {guestCopy.bento1Title}
              </h2>
              <p className="text-xs sm:text-sm text-[#A3B4CD] leading-relaxed max-w-xl">
                {guestCopy.bento1Body}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#F1F6FF]">
                  {lang === 'en' ? 'Multi-Market Scanner' : 'Scanner Multi-Mercato'}
                </div>
                <p className="text-[11px] text-[#A3B4CD] leading-relaxed">
                  {lang === 'en'
                    ? 'Forex majors, XAUUSD Gold, Commodities, Crypto & Equities with structured technical levels.'
                    : 'Forex major, Oro XAUUSD, Materie Prime, Crypto e Azioni con livelli tecnici e invalidazione.'}
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#F1F6FF]">
                  {lang === 'en' ? 'Bar Replay & Risk Rules' : 'Simulazione & Regole di Rischio'}
                </div>
                <p className="text-[11px] text-[#A3B4CD] leading-relaxed">
                  {lang === 'en'
                    ? 'Test execution discipline in a zero-risk environment before ever touching live markets.'
                    : 'Allena la disciplina operativa su grafici reali e calcola stop-loss, R:R e drawdown senza rischi.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => onNavigateToSection('analisi')}
                className="text-xs font-semibold text-[#59F6DB] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>{guestCopy.bento1LinkA}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateToSection('calcolatore')}
                className="text-xs font-medium text-[#A3B4CD] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Calculator className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>{guestCopy.bento1LinkB}</span>
              </button>
            </div>
          </div>

          {/* Right Stacked Column (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-5 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
                  {guestCopy.bento2Eyebrow}
                </p>
                <h2 className="text-base font-semibold text-white">
                  {guestCopy.bento2Title}
                </h2>
                <p className="text-xs text-[#A3B4CD] leading-relaxed">
                  {guestCopy.bento2Body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToSection('academy')}
                className="self-start text-xs font-semibold text-[#59F6DB] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>{guestCopy.bento2Link}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl bg-gradient-to-br from-[#0F1118] to-[#080E1B] border border-[#59F6DB]/30 p-5 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#57EDC4]">
                  {guestCopy.bento3Eyebrow}
                </p>
                <h2 className="text-base font-semibold text-white">
                  {guestCopy.bento3Title}
                </h2>
                <p className="text-xs text-[#B4B9C4] leading-relaxed">
                  {guestCopy.bento3Body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerSignup('portfolio_lock_cta')}
                className="self-start min-h-[38px] px-4 py-1.5 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 border border-[#59F6DB]/45 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{guestCopy.bento3Cta}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Global Liquidity Sessions */}
        <MarketSessionClock lang={lang} compact />

        {/* Truthful Market Snapshot */}
        {marketSnapshotBlock}
      </section>
    );
  }

  return (
    <section aria-label="Dashboard Multi-Conto" className="space-y-6">
      {/* Header Row: Title + Demo/Live Switch + Account Selector + CTA */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#59F6DB]">
            {lang === 'en'
              ? 'Personal Study Accounts · Demo First'
              : lang === 'es'
                ? 'Cuentas Personales de Estudio · Demo'
                : 'Diario Conti Personali · Demo & Studio (Nessuna Promessa di Rendimento)'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F1F6FF] tracking-tight">
            {focusedAccount
              ? focusedAccount.name
              : selectedMode === 'LIVE'
                ? lang === 'en'
                  ? 'Live Accounts Overview'
                  : 'Panoramica Conti Live'
                : selectedMode === 'DEMO'
                  ? lang === 'en'
                    ? 'Demo Accounts Overview'
                    : 'Panoramica Conti Demo'
                  : lang === 'en'
                    ? 'Portfolio Dashboard'
                    : 'Dashboard Portafoglio'}
          </h1>
          <p className="text-xs text-[#A3B4CD]">
            {focusedAccount
              ? `${focusedAccount.broker} · ${focusedAccount.mode} · Capitale iniziale ${focusedAccount.startingBalanceEur.toFixed(0)} €`
              : `${modeFilteredAccounts.length} ${modeFilteredAccounts.length === 1 ? 'conto attivo' : 'conti attivi'} · Calendario P&L, obiettivi mensili e controllo drawdown`}
          </p>
        </div>

        {/* Right Controls: Demo/Live Switch + Account Selector + New Account */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Demo / Live Segmented Switch */}
          <div
            data-tour-id="tour-dashboard-mode"
            role="group"
            aria-label="Modalità conti Demo o Live"
            className="inline-flex items-center rounded-xl bg-[#0E1728] p-1 border border-white/[0.08]"
          >
            {(
              [
                { id: 'ALL', label: lang === 'en' ? 'All' : lang === 'es' ? 'Todos' : 'Tutti' },
                { id: 'DEMO', label: 'Demo' },
                { id: 'LIVE', label: 'Live' },
              ] as const
            ).map((opt) => {
              const active = selectedMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelectMode(opt.id);
                    onSelectAccountId('ALL');
                  }}
                  aria-pressed={active}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'gold-metallic-btn text-[#060A14]'
                      : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Account Selector Dropdown */}
          <select
            aria-label="Seleziona conto investimento"
            value={focusedAccount ? focusedAccount.id : 'ALL'}
            onChange={(e) => onSelectAccountId(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0E1728] border border-white/[0.08] text-xs font-medium text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
          >
            <option value="ALL">
              {selectedMode === 'ALL'
                ? `Tutti i conti (${modeFilteredAccounts.length})`
                : `Tutti i conti ${selectedMode} (${modeFilteredAccounts.length})`}
            </option>
            {modeFilteredAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                [{acc.mode}] {acc.name} · {acc.startingBalanceEur.toFixed(0)} €
              </option>
            ))}
          </select>

          {onOpenInviteModal && (
            <button
              type="button"
              onClick={onOpenInviteModal}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#0E1728] border border-white/[0.12] hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'en' ? 'Invite' : lang === 'es' ? 'Invitar' : 'Invita'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#0E1728] border border-white/[0.12] hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'en' ? 'Add Account' : 'Nuovo Conto'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onQuickLogTradeForAccount(focusedAccount?.id, selectedDayIso ?? todayIso)
            }
            className="gold-metallic-btn min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'en' ? 'Log Trade' : 'Registra Trade'}</span>
          </button>
        </div>
      </div>

      {/* Live Global Liquidity Sessions */}
      <MarketSessionClock lang={lang} compact />

      {/* Unified 4-KPI Bar (Single-Elevation, Divided by Hairlines) */}
      <div className="obsidian-panel rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-white/[0.06]">
        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{lang === 'en' ? 'Current Equity' : 'Equity Attuale'}</span>
            <Wallet className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-[#F1F6FF] tabular-nums">
            {health.currentEquity.toFixed(2)} €
          </div>
          <div className="text-[11px] font-mono text-[#A3B4CD] tabular-nums">
            Base {health.startingBalance.toFixed(0)} € ·{' '}
            <span className={health.realizedPnl >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'}>
              {health.realizedPnl >= 0 ? '+' : ''}
              {health.realizedPnl.toFixed(2)} €
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{lang === 'en' ? 'Month P&L' : 'P&L Mese Corrente'}</span>
            <Target className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div
            className={`text-xl sm:text-2xl font-mono font-bold tabular-nums ${
              health.monthPnl >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
            }`}
          >
            {health.monthPnl >= 0 ? '+' : ''}
            {health.monthPnl.toFixed(2)} €
          </div>
          <div className="text-[11px] font-mono text-[#A3B4CD] tabular-nums">
            {health.monthReturnPct >= 0 ? '+' : ''}
            {health.monthReturnPct.toFixed(2)}% vs target +{activeScopeLimits.monthlyTargetPct.toFixed(1)}%
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>Win Rate</span>
            <Activity className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-[#59F6DB] tabular-nums">
            {health.winRatePct.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono text-[#A3B4CD] tabular-nums">
            {health.closedCount} chiusi · {health.openCount} aperti
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{lang === 'en' ? 'Drawdown Buffer' : 'Margine Drawdown'}</span>
            <ShieldCheck className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div
            className={`text-xl sm:text-2xl font-mono font-bold tabular-nums ${
              totalRiskStatus.tone === 'breach'
                ? 'text-[#EF4444]'
                : totalRiskStatus.tone === 'warn'
                  ? 'text-[#59F6DB]'
                  : 'text-[#4ADE80]'
            }`}
          >
            {remainingTotalDdPct.toFixed(2)}%
          </div>
          <div className="text-[11px] font-mono text-[#A3B4CD] tabular-nums">
            {totalRiskStatus.label} · Usato {health.maxTotalDrawdownPct.toFixed(2)}% /{' '}
            {activeScopeLimits.maxTotalDrawdownPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Main 12-Col Workspace: Monthly P&L Calendar (Left 7) + Targets & Drawdown (Right 5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Multi-Account Demo/Live P&L Calendar */}
        <div
          data-tour-id="tour-dashboard-calendar"
          className="xl:col-span-7 obsidian-panel rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="h-5 w-5 text-[#59F6DB] shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-[#F1F6FF]">
                  {lang === 'en'
                    ? 'Demo & Live P&L Calendar'
                    : 'Calendario P&L Demo & Live'}
                </h2>
                <p className="text-[11px] text-[#A3B4CD]">
                  {calendarGrid.greenDays} giorni verdi · {calendarGrid.redDays} giorni rossi ·{' '}
                  {calendarGrid.totalTrades} operazioni
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl bg-[#080E1B] p-1 border border-white/[0.08] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Mese precedente"
                className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-white/[0.04]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="px-2.5 text-xs font-semibold text-[#59F6DB] min-w-[122px] text-center">
                {formatMonthLabel(calYear, calMonth, lang)}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Mese successivo"
                className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-white/[0.04]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  setCalYear(d.getUTCFullYear());
                  setCalMonth(d.getUTCMonth());
                  setSelectedDayIso(null);
                }}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-[#59F6DB] hover:bg-[#59F6DB]/15"
              >
                {lang === 'en' ? 'Today' : 'Oggi'}
              </button>
            </div>
          </div>

          {/* 7-Column Calendar Matrix */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {weekdays.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-mono uppercase tracking-wider text-[#A3B4CD] py-1"
              >
                {wd}
              </div>
            ))}
            {calendarGrid.cells.map((cell) => {
              const isSelected = selectedDayIso === cell.dateIso;
              const isToday = cell.dateIso === todayIso;
              const hasTrades = cell.tradesCount > 0;
              const isPos = cell.netPnlEur > 0;
              const isNeg = cell.netPnlEur < 0;

              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() =>
                    setSelectedDayIso((prev) =>
                      prev === cell.dateIso ? null : cell.dateIso
                    )
                  }
                  className={`min-h-[56px] sm:min-h-[68px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                    !cell.inCurrentMonth
                      ? 'opacity-30 bg-[#060B15]/50 border-white/[0.04]'
                      : isSelected
                        ? 'bg-[#59F6DB]/18 border-[#59F6DB]'
                        : hasTrades && isPos
                          ? 'bg-[#22C55E]/10 border-[#22C55E]/35 hover:border-[#22C55E]/60'
                          : hasTrades && isNeg
                            ? 'bg-[#EF4444]/10 border-[#EF4444]/35 hover:border-[#EF4444]/60'
                            : hasTrades
                              ? 'bg-[#59F6DB]/10 border-white/[0.12]'
                              : 'bg-[#080E1B] border-white/[0.06] hover:border-white/[0.12]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-[10px] sm:text-[11px] font-mono font-semibold ${
                        isToday
                          ? 'px-1.5 py-0.5 rounded bg-[#59F6DB] text-[#060A14]'
                          : 'text-[#F1F6FF]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {hasTrades && (
                      <span className="text-[9px] font-mono text-[#59F6DB]">
                        {cell.tradesCount}
                      </span>
                    )}
                  </div>

                  {hasTrades ? (
                    <div
                      className={`text-[10px] sm:text-[11px] font-mono font-bold tabular-nums truncate ${
                        isPos
                          ? 'text-[#4ADE80]'
                          : isNeg
                            ? 'text-[#FF8AA3]'
                            : 'text-[#59F6DB]'
                      }`}
                    >
                      {cell.netPnlEur >= 0 ? '+' : ''}
                      {cell.netPnlEur.toFixed(0)}€
                    </div>
                  ) : (
                    <span className="text-[9px] text-transparent select-none">·</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Day Detail Bar */}
          {selectedDayIso && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#59F6DB] font-mono">
                  {selectedDayIso} · {selectedDayEntries.length}{' '}
                  {selectedDayEntries.length === 1 ? 'operazione' : 'operazioni'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onQuickLogTradeForAccount(focusedAccount?.id, selectedDayIso)
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#59F6DB]/15 border border-white/[0.12] text-[11px] font-semibold text-[#59F6DB] hover:bg-[#59F6DB]/25"
                  >
                    + Registra in questa data
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDayIso(null)}
                    aria-label="Chiudi dettaglio giorno"
                    className="p-1 text-[#A3B4CD] hover:text-[#F1F6FF]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {selectedDayEntries.length === 0 ? (
                <p className="text-xs text-[#A3B4CD]">
                  Nessuna operazione registrata per questo conto in questa data.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {selectedDayEntries.map((entry) => {
                    const acc = entry.accountId ? accountMap.get(entry.accountId) : null;
                    return (
                      <div
                        key={entry.id}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-[#F1F6FF]">
                            {entry.symbol}
                          </span>
                          <span className="text-[#A3B4CD] font-mono">
                            {entry.direction === 'Rialzista' ? 'BUY' : 'SELL'} · {entry.timeframe}
                          </span>
                          {acc && (
                            <span className="text-[11px] text-[#A3B4CD] truncate hidden sm:inline">
                              · {acc.name} ({acc.mode})
                            </span>
                          )}
                        </div>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            entry.pnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                          }`}
                        >
                          {entry.pnlEur >= 0 ? '+' : ''}
                          {entry.pnlEur.toFixed(2)} €
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right 5 cols: Monthly Targets, Drawdown Controls & Account Portfolio List */}
        <div
          data-tour-id="tour-dashboard-targets"
          className="xl:col-span-5 space-y-5"
        >
          {/* Monthly Goal & Drawdown Control Panel */}
          <div className="obsidian-panel rounded-xl p-4 sm:p-5 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div>
                <h2 className="text-base font-semibold text-[#F1F6FF]">
                  {lang === 'en'
                    ? 'Monthly Targets & Drawdown Control'
                    : 'Obiettivi Mensili & Controllo Drawdown'}
                </h2>
                <p className="text-[11px] text-[#A3B4CD]">
                  {focusedAccount
                    ? `Parametri del conto ${focusedAccount.name}`
                    : 'Media dei limiti configurati sui conti visibili'}
                </p>
              </div>
              {focusedAccount && (
                <button
                  type="button"
                  onClick={() => openEditModal(focusedAccount)}
                  className="px-2.5 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] text-[11px] font-medium text-[#59F6DB] hover:border-[#59F6DB]"
                >
                  Modifica Limiti
                </button>
              )}
            </div>

            {/* 1. Monthly Profit Target Bar */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-[#F1F6FF]">
                  Obiettivo Personale di Studio (+{activeScopeLimits.monthlyTargetPct.toFixed(1)}% · non rendimento atteso)
                </span>
                <span className="font-mono font-semibold text-[#59F6DB] tabular-nums">
                  {health.monthReturnPct >= 0 ? '+' : ''}
                  {health.monthReturnPct.toFixed(2)}% ({health.monthPnl >= 0 ? '+' : ''}
                  {health.monthPnl.toFixed(2)} €)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#12141E] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#59F6DB] to-[#22C55E] transition-all duration-300"
                  style={{ width: `${targetProgressRatio}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#A3B4CD] font-mono tabular-nums">
                <span>Target: +{targetEurAmount.toFixed(2)} €</span>
                <span>
                  {remainingToTargetEur <= 0
                    ? 'Obiettivo raggiunto'
                    : `Mancano ${remainingToTargetEur.toFixed(2)} €`}
                </span>
              </div>
            </div>

            {/* 2. Daily Drawdown Limit Bar */}
            <div className="space-y-2 pt-3 border-t border-white/[0.06]">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-[#F1F6FF]">
                  Drawdown Giornaliero Max ({activeScopeLimits.maxDailyDrawdownPct.toFixed(1)}%)
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    dailyRiskStatus.tone === 'breach'
                      ? 'text-[#EF4444]'
                      : dailyRiskStatus.tone === 'warn'
                        ? 'text-[#59F6DB]'
                        : 'text-[#4ADE80]'
                  }`}
                >
                  {dailyRiskStatus.label} · {health.todayLossPct.toFixed(2)}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#12141E] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    dailyRiskStatus.tone === 'breach'
                      ? 'bg-[#EF4444]'
                      : dailyRiskStatus.tone === 'warn'
                        ? 'bg-[#59F6DB]'
                        : 'bg-[#22C55E]'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      activeScopeLimits.maxDailyDrawdownPct > 0
                        ? (health.todayLossPct / activeScopeLimits.maxDailyDrawdownPct) * 100
                        : 0
                    )}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#A3B4CD] font-mono tabular-nums">
                <span>Perdita oggi: -{health.todayLossEur.toFixed(2)} €</span>
                <span>
                  Limite: -{((activeScopeBalance * activeScopeLimits.maxDailyDrawdownPct) / 100).toFixed(2)} €
                </span>
              </div>
            </div>

            {/* 3. Total Max Drawdown Limit Bar */}
            <div className="space-y-2 pt-3 border-t border-white/[0.06]">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-[#F1F6FF]">
                  Drawdown Totale Max ({activeScopeLimits.maxTotalDrawdownPct.toFixed(1)}%)
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    totalRiskStatus.tone === 'breach'
                      ? 'text-[#EF4444]'
                      : totalRiskStatus.tone === 'warn'
                        ? 'text-[#59F6DB]'
                        : 'text-[#4ADE80]'
                  }`}
                >
                  {totalRiskStatus.label} · {health.maxTotalDrawdownPct.toFixed(2)}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#12141E] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    totalRiskStatus.tone === 'breach'
                      ? 'bg-[#EF4444]'
                      : totalRiskStatus.tone === 'warn'
                        ? 'bg-[#59F6DB]'
                        : 'bg-[#22C55E]'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      activeScopeLimits.maxTotalDrawdownPct > 0
                        ? (health.maxTotalDrawdownPct / activeScopeLimits.maxTotalDrawdownPct) *
                            100
                        : 0
                    )}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#A3B4CD] font-mono tabular-nums">
                <span>Peak-to-trough storico</span>
                <span>Residuo: {remainingTotalDdPct.toFixed(2)}%</span>
              </div>
            </div>
          </div>

          {/* Multi-Account List */}
          <div className="obsidian-panel rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-sm font-semibold text-[#F1F6FF]">
                {lang === 'en' ? 'Your Investment Accounts' : 'I Tuoi Conti di Investimento'}
              </h2>
              <button
                type="button"
                onClick={openCreateModal}
                className="text-xs font-semibold text-[#59F6DB] hover:underline"
              >
                + Aggiungi
              </button>
            </div>

            {perAccountMetrics.length === 0 ? (
              <p className="text-xs text-[#A3B4CD] py-4 text-center">
                Nessun conto in modalità {selectedMode}. Clicca "+ Aggiungi" per crearne uno.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {perAccountMetrics.map(({ account, stats }) => {
                  const isFocused = focusedAccount?.id === account.id;
                  return (
                    <div
                      key={account.id}
                      className={`py-3 flex items-center justify-between gap-3 transition-colors ${
                        isFocused ? 'text-[#59F6DB]' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onSelectAccountId(isFocused ? 'ALL' : account.id)
                        }
                        className="flex-1 text-left min-w-0 group"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#F1F6FF] group-hover:text-[#59F6DB] truncate">
                            {account.name}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold uppercase ${
                              account.mode === 'LIVE'
                                ? 'text-[#4ADE80]'
                                : 'text-[#59F6DB]'
                            }`}
                          >
                            {account.mode}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[#A3B4CD] tabular-nums mt-0.5">
                          {account.broker} · Equity {stats.currentEquity.toFixed(0)} € · Target +
                          {account.monthlyTargetPct}% · DD Max {account.maxTotalDrawdownPct}%
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right font-mono tabular-nums">
                          <div
                            className={`text-xs font-bold ${
                              stats.monthPnl >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                            }`}
                          >
                            {stats.monthPnl >= 0 ? '+' : ''}
                            {stats.monthPnl.toFixed(2)} €
                          </div>
                          <div className="text-[10px] text-[#A3B4CD]">mese</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditModal(account)}
                          aria-label={`Modifica conto ${account.name}`}
                          className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#59F6DB] hover:bg-white/[0.04]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {accounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (selectedAccountId === account.id) {
                                onSelectAccountId('ALL');
                              }
                              onDeleteAccount(account.id);
                            }}
                            aria-label={`Elimina conto ${account.name}`}
                            className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#EF4444] hover:bg-[#EF4444]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Truthful Market Snapshot + Quick Actions Strip */}
      {marketSnapshotBlock}

      {/* Create / Edit Account Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="obsidian-panel rounded-xl w-full max-w-lg p-5 sm:p-6 space-y-5 border border-white/[0.12] shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <h3 className="text-base font-semibold text-[#F1F6FF]">
                  {editingAccountId
                    ? 'Modifica Conto Investimento'
                    : 'Nuovo Conto Investimento (Demo / Live)'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Chiudi"
                  className="p-1 text-[#A3B4CD] hover:text-[#F1F6FF]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveAccountForm} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      Nome Conto
                    </label>
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Es. FP Trading Live Oro / Demo"
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      Broker / Piattaforma
                    </label>
                    <input
                      type="text"
                      value={formBroker}
                      onChange={(e) => setFormBroker(e.target.value)}
                      placeholder="Es. FP Trading"
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      Tipologia Conto
                    </label>
                    <select
                      value={formMode}
                      onChange={(e) => setFormMode(e.target.value as AccountMode)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                    >
                      <option value="DEMO">DEMO (Simulato)</option>
                      <option value="LIVE">LIVE (Reale)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      Capitale Iniziale (€)
                    </label>
                    <input
                      type="number"
                      min="10"
                      step="any"
                      value={formBalance}
                      onChange={(e) => setFormBalance(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] font-mono text-[#F1F6FF]"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      Target Mese (%)
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      max="200"
                      step="0.5"
                      value={formTargetPct}
                      onChange={(e) => setFormTargetPct(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-[#22C55E]/30 font-mono text-[#4ADE80]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      DD Giorno (%)
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      max="50"
                      step="0.5"
                      value={formDailyDdPct}
                      onChange={(e) => setFormDailyDdPct(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.12] font-mono text-[#59F6DB]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      DD Totale (%)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="80"
                      step="0.5"
                      value={formTotalDdPct}
                      onChange={(e) => setFormTotalDdPct(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-[#EF4444]/30 font-mono text-[#FF8AA3]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#A3B4CD] mb-1 font-medium">
                    Note operative del conto
                  </label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Es. Rischio fisso 1% a operazione, max 2 trade al giorno..."
                    className="w-full px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                  />
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#080E1B] text-[#A3B4CD] hover:text-[#F1F6FF]"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    className="gold-metallic-btn px-5 py-2 rounded-xl font-semibold text-xs"
                  >
                    {editingAccountId ? 'Salva Modifiche' : 'Crea Conto'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};
