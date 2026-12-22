import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { AppLanguage, JournalEntry, MarketAsset } from '../types/trading';
import {
  DEFAULT_TRADING_PLAN,
  fetchPriceAlertsRemote,
  fetchTradingPlanRemote,
  loadLocalPriceAlerts,
  loadLocalTradingPlan,
  persistPriceAlertsRemote,
  persistTradingPlanRemote,
  saveLocalPriceAlerts,
  saveLocalTradingPlan,
  subscribePriceAlertsRemote,
  subscribeTradingPlanRemote,
  type PersonalTradingPlan,
  type PriceAlertItem,
  type PriceAlertsState,
  type TradingSessionChoice,
} from '../services/userWorkspacePrefsService';
import { subscribeDataSync, SYNC_KEYS } from '../utils/dataSyncBus';
import {
  buildWeeklyReviewSummary,
  evaluatePriceAlerts,
  evaluateTradingPlanAdherence,
  formatJournalCsv,
} from '../utils/tradingReviewMath';

interface TradingPlanAndAlertsPanelProps {
  entries: JournalEntry[];
  assets: MarketAsset[];
  userUid?: string | null;
  lang: AppLanguage;
}

type ToolSubTab = 'piano' | 'revisione' | 'alert';

const SESSION_OPTIONS: TradingSessionChoice[] = [
  'Overlap Londra/NY',
  'Londra',
  'New York',
  'Asia',
  'Tutte',
];

const MARKET_CHOICES = ['Forex', 'Metalli', 'Materie Prime', 'Crypto', 'Azioni'];

export const TradingPlanAndAlertsPanel: React.FC<TradingPlanAndAlertsPanelProps> = ({
  entries,
  assets,
  userUid = null,
  lang,
}) => {
  const [subTab, setSubTab] = useState<ToolSubTab>('piano');
  const [plan, setPlan] = useState<PersonalTradingPlan>(() => loadLocalTradingPlan());
  const [planSavedHint, setPlanSavedHint] = useState(false);

  const [alertsState, setAlertsState] = useState<PriceAlertsState>(() =>
    loadLocalPriceAlerts()
  );
  const [newSymbol, setNewSymbol] = useState<string>(assets[0]?.symbol ?? 'XAUUSD');
  const [newDirection, setNewDirection] = useState<'above' | 'below'>('above');
  const [newTarget, setNewTarget] = useState<string>('');
  const [newNote, setNewNote] = useState<string>('');
  const [reviewDays, setReviewDays] = useState<7 | 30>(7);

  // Cross-tab & same-tab sync for trading plan and price alerts
  useEffect(() => {
    return subscribeDataSync(
      [SYNC_KEYS.tradingPlan, SYNC_KEYS.priceAlerts],
      (key) => {
        if (!key || key === SYNC_KEYS.tradingPlan) {
          setPlan(loadLocalTradingPlan());
        }
        if (!key || key === SYNC_KEYS.priceAlerts) {
          setAlertsState(loadLocalPriceAlerts());
        }
      }
    );
  }, []);

  // Cloud hydration + real-time multi-device sync when authenticated
  useEffect(() => {
    if (!userUid) return;
    let cancelled = false;
    (async () => {
      try {
        const [remotePlan, remoteAlerts] = await Promise.all([
          fetchTradingPlanRemote(userUid),
          fetchPriceAlertsRemote(userUid),
        ]);
        if (cancelled) return;
        if (remotePlan) {
          setPlan(remotePlan);
          saveLocalTradingPlan(remotePlan);
        }
        if (remoteAlerts) {
          setAlertsState(remoteAlerts);
          saveLocalPriceAlerts(remoteAlerts);
        }
      } catch {
        // Keep local state if offline
      }
    })();

    const unsubPlan = subscribeTradingPlanRemote(userUid, (remotePlan) => {
      if (cancelled) return;
      setPlan(remotePlan);
      saveLocalTradingPlan(remotePlan);
    });
    const unsubAlerts = subscribePriceAlertsRemote(userUid, (remoteAlerts) => {
      if (cancelled) return;
      setAlertsState(remoteAlerts);
      saveLocalPriceAlerts(remoteAlerts);
    });

    return () => {
      cancelled = true;
      unsubPlan();
      unsubAlerts();
    };
  }, [userUid]);

  // Evaluate active price alerts against live asset prices
  useEffect(() => {
    const { updatedAlerts, newlyTriggered } = evaluatePriceAlerts(
      alertsState.alerts,
      assets
    );
    if (newlyTriggered.length > 0) {
      const next: PriceAlertsState = { ...alertsState, alerts: updatedAlerts };
      setAlertsState(next);
      saveLocalPriceAlerts(next);
      if (userUid) {
        void persistPriceAlertsRemote(userUid, next).catch(() => {});
      }
    }
  }, [assets, alertsState, userUid]);

  const adherence = useMemo(
    () => evaluateTradingPlanAdherence(plan, entries),
    [plan, entries]
  );

  const weekly = useMemo(
    () => buildWeeklyReviewSummary(entries, reviewDays),
    [entries, reviewDays]
  );

  const triggeredAlerts = useMemo(
    () => alertsState.alerts.filter((a) => a.triggered),
    [alertsState.alerts]
  );

  const favoriteAssets = useMemo(
    () => assets.filter((a) => alertsState.favorites.includes(a.symbol)),
    [assets, alertsState.favorites]
  );

  const persistPlan = (next: PersonalTradingPlan) => {
    setPlan(next);
    saveLocalTradingPlan(next);
    setPlanSavedHint(true);
    window.setTimeout(() => setPlanSavedHint(false), 1800);
    if (userUid) {
      void persistTradingPlanRemote(userUid, next).catch(() => {});
    }
  };

  const persistAlerts = (next: PriceAlertsState) => {
    setAlertsState(next);
    saveLocalPriceAlerts(next);
    if (userUid) {
      void persistPriceAlertsRemote(userUid, next).catch(() => {});
    }
  };

  const handleToggleMarket = (market: string) => {
    const exists = plan.preferredMarkets.includes(market);
    const preferredMarkets = exists
      ? plan.preferredMarkets.filter((m) => m !== market)
      : [...plan.preferredMarkets, market];
    persistPlan({ ...plan, preferredMarkets });
  };

  const handleAddAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(newTarget);
    if (!newSymbol || !Number.isFinite(targetNum) || targetNum <= 0) return;
    const item: PriceAlertItem = {
      id: `al-${Date.now()}`,
      symbol: newSymbol,
      direction: newDirection,
      targetPrice: targetNum,
      note: newNote.trim().slice(0, 120),
      active: true,
      triggered: false,
      createdAtIso: new Date().toISOString().slice(0, 10),
    };
    persistAlerts({
      ...alertsState,
      alerts: [item, ...alertsState.alerts].slice(0, 30),
    });
    setNewTarget('');
    setNewNote('');
  };

  const handleToggleFavorite = (symbol: string) => {
    const exists = alertsState.favorites.includes(symbol);
    const favorites = exists
      ? alertsState.favorites.filter((s) => s !== symbol)
      : [...alertsState.favorites, symbol];
    persistAlerts({ ...alertsState, favorites });
  };

  const handleExportCsv = () => {
    const csv = formatJournalCsv(entries);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `apm-trading-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const t = (it: string, en: string, es: string) => (isEn ? en : isEs ? es : it);

  return (
    <div className="desk-surface p-4 sm:p-5 space-y-5">
      {/* Live Triggered Alert Banner */}
      {triggeredAlerts.length > 0 && (
        <div
          role="status"
          className="px-4 py-3 rounded-lg bg-[#59F6DB]/12 border border-[#59F6DB]/40 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-2 text-[#59F6DB]">
            <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>
                {triggeredAlerts.length}{' '}
                {t('alert prezzo raggiunto', 'price alert hit', 'alerta alcanzada')}:
              </strong>{' '}
              {triggeredAlerts
                .slice(0, 3)
                .map(
                  (a) =>
                    `${a.symbol} ${a.direction === 'above' ? '≥' : '≤'} ${a.targetPrice}`
                )
                .join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('alert')}
            className="text-[#59F6DB] hover:text-white font-semibold underline"
          >
            {t('Gestisci alert', 'Manage alerts', 'Gestionar alertas')}
          </button>
        </div>
      )}

      {/* Header + Segmented Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'piano' as ToolSubTab, label: t('Piano di Trading', 'Trading Plan', 'Plan de Trading'), icon: ClipboardCheck },
            { id: 'revisione' as ToolSubTab, label: t('Revisione & CSV', 'Weekly Review & CSV', 'Revisión y CSV'), icon: TrendingUp },
            {
              id: 'alert' as ToolSubTab,
              label: `${t('Alert & Watchlist', 'Alerts & Watchlist', 'Alertas y Favoritos')}${
                triggeredAlerts.length > 0 ? ` (${triggeredAlerts.length})` : ''
              }`,
              icon: Bell,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                    : 'text-[#A3B4CD] hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={entries.length === 0}
          className="desk-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-40 self-start md:self-auto whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          <span>{t('Esporta Journal CSV', 'Export Journal CSV', 'Exportar CSV')}</span>
        </button>
      </div>

      {/* TAB 1: PERSONAL TRADING PLAN */}
      {subTab === 'piano' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#A3B4CD]">Rischio max per trade (%)</span>
                <input
                  type="number"
                  min={0.25}
                  max={10}
                  step={0.25}
                  value={plan.maxRiskPct}
                  onChange={(e) =>
                    persistPlan({
                      ...plan,
                      maxRiskPct: Number(e.target.value) || DEFAULT_TRADING_PLAN.maxRiskPct,
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-white font-mono tabular-nums focus:outline-none focus:border-[#59F6DB]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#A3B4CD]">Operazioni max / giorno</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  step={1}
                  value={plan.maxDailyTrades}
                  onChange={(e) =>
                    persistPlan({
                      ...plan,
                      maxDailyTrades: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-white font-mono tabular-nums focus:outline-none focus:border-[#59F6DB]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#A3B4CD]">Stop consecutivi prima di fermarti</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  value={plan.maxConsecutiveLosses}
                  onChange={(e) =>
                    persistPlan({
                      ...plan,
                      maxConsecutiveLosses: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-white font-mono tabular-nums focus:outline-none focus:border-[#59F6DB]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#A3B4CD]">R:R minimo richiesto</span>
                <input
                  type="number"
                  min={0.5}
                  max={10}
                  step={0.1}
                  value={plan.minRR}
                  onChange={(e) =>
                    persistPlan({
                      ...plan,
                      minRR: Math.max(0.5, Number(e.target.value) || 1.5),
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-white font-mono tabular-nums focus:outline-none focus:border-[#59F6DB]"
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#A3B4CD]">Sessione operativa consentita</span>
                <select
                  value={plan.allowedSession}
                  onChange={(e) =>
                    persistPlan({
                      ...plan,
                      allowedSession: e.target.value as TradingSessionChoice,
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-white focus:outline-none focus:border-[#59F6DB]"
                >
                  {SESSION_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#F1F6FF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plan.requireStopLoss}
                    onChange={(e) =>
                      persistPlan({ ...plan, requireStopLoss: e.target.checked })
                    }
                    className="accent-[#59F6DB] h-4 w-4"
                  />
                  <span>Stop Loss obbligatorio su ogni trade</span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[#A3B4CD]">Mercati preferiti</span>
              <div className="flex flex-wrap gap-1.5">
                {MARKET_CHOICES.map((m) => {
                  const active = plan.preferredMarkets.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleToggleMarket(m)}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                        active
                          ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                          : 'bg-[#060B15] border-white/[0.08] text-[#A3B4CD] hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#A3B4CD]">Regole personali / Note operative</span>
                {planSavedHint && (
                  <span className="text-emerald-400 inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Salvato
                  </span>
                )}
              </div>
              <textarea
                rows={2}
                value={plan.rulesNote}
                onChange={(e) => persistPlan({ ...plan, rulesNote: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#060B15] border border-white/[0.08] text-white focus:outline-none focus:border-[#59F6DB]"
              />
            </label>
          </div>

          <div className="lg:col-span-5 desk-sub p-4 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-white">
                Aderenza al piano
              </h3>
              <span
                className={`text-2xl font-mono font-bold tabular-nums ${
                  adherence.scorePct >= 80
                    ? 'text-emerald-400'
                    : adherence.scorePct >= 60
                      ? 'text-[#59F6DB]'
                      : 'text-rose-400'
                }`}
              >
                {adherence.scorePct}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-xs">
              <div>
                <span className="text-[#A3B4CD]">Con SL</span>
                <p className="font-mono font-semibold tabular-nums text-white mt-0.5">
                  {adherence.slCompliancePct}%
                </p>
              </div>
              <div>
                <span className="text-[#A3B4CD]">R:R medio</span>
                <p className="font-mono font-semibold tabular-nums text-[#59F6DB] mt-0.5">
                  {adherence.avgRR.toFixed(2)}
                </p>
              </div>
              <div>
                <span className="text-[#A3B4CD]">Overtrade gg</span>
                <p className="font-mono font-semibold tabular-nums text-white mt-0.5">
                  {adherence.maxDailyTradesViolations}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
              {adherence.suggestions.map((s, i) => (
                <p key={i} className="text-xs text-[#C5CBD6] leading-relaxed">
                  · {s}
                </p>
              ))}
            </div>
            <p className="text-[11px] text-[#636872]">
              {userUid
                ? 'Sincronizzato sul tuo account cloud tra tutti i dispositivi.'
                : 'Salvato in locale su questo browser (accedi per sincronizzarlo).'}
            </p>
          </div>
        </div>
      )}

      {/* TAB 2: GUIDED WEEKLY REVIEW */}
      {subTab === 'revisione' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#A3B4CD]">
              Sintesi automatica basata sulle operazioni registrate nel Journal
            </p>
            <div className="inline-flex rounded-lg bg-[#060B15] p-0.5 border border-white/[0.08]">
              {([7, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setReviewDays(d)}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    reviewDays === d
                      ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                      : 'text-[#A3B4CD] hover:text-white'
                  }`}
                >
                  {d === 7 ? 'Ultimi 7 giorni' : 'Ultimi 30 giorni'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="desk-sub p-3.5">
              <span className="text-[#A3B4CD]">Operazioni / Chiuse</span>
              <p className="text-lg font-mono font-semibold tabular-nums text-white mt-0.5">
                {weekly.totalTrades} / {weekly.closedTrades}
              </p>
            </div>
            <div className="desk-sub p-3.5">
              <span className="text-[#A3B4CD]">Win Rate periodo</span>
              <p className="text-lg font-mono font-semibold tabular-nums text-[#59F6DB] mt-0.5">
                {weekly.winRatePct.toFixed(1)}%
              </p>
            </div>
            <div className="desk-sub p-3.5">
              <span className="text-[#A3B4CD]">P&L Netto periodo</span>
              <p
                className={`text-lg font-mono font-semibold tabular-nums mt-0.5 ${
                  weekly.netPnlEur >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {weekly.netPnlEur >= 0 ? '+' : ''}
                {weekly.netPnlEur.toFixed(2)} €
              </p>
            </div>
            <div className="desk-sub p-3.5">
              <span className="text-[#A3B4CD]">Disciplina emotiva</span>
              <p className="text-lg font-mono font-semibold tabular-nums text-white mt-0.5">
                {weekly.disciplinedPct}%
              </p>
            </div>
          </div>

          <div className="desk-sub p-4 space-y-2 text-xs">
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-[#C5CBD6]">
              <span>
                Miglior asset:{' '}
                <strong className="text-emerald-400 font-mono">
                  {weekly.bestSymbol ?? '—'}
                </strong>
              </span>
              <span>
                Peggior asset:{' '}
                <strong className="text-rose-400 font-mono">
                  {weekly.worstSymbol ?? '—'}
                </strong>
              </span>
              <span>
                Stop Loss presenti:{' '}
                <strong className="text-white font-mono">{weekly.slSetPct}%</strong>
              </span>
            </div>
            <p className="text-sm text-[#F1F6FF] pt-1 leading-relaxed">
              {weekly.coachingNote}
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: PRICE ALERTS & WATCHLIST */}
      {subTab === 'alert' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <form onSubmit={handleAddAlert} className="grid sm:grid-cols-12 gap-2 text-xs">
              <select
                value={newSymbol}
                onChange={(e) => setNewSymbol(e.target.value)}
                aria-label="Strumento alert"
                className="sm:col-span-3 h-9 px-2 rounded-lg bg-[#060B15] border border-white/[0.08] text-white"
              >
                {assets.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol}
                  </option>
                ))}
              </select>
              <select
                value={newDirection}
                onChange={(e) => setNewDirection(e.target.value as 'above' | 'below')}
                aria-label="Condizione alert"
                className="sm:col-span-2 h-9 px-2 rounded-lg bg-[#060B15] border border-white/[0.08] text-white"
              >
                <option value="above">≥ Sopra</option>
                <option value="below">≤ Sotto</option>
              </select>
              <input
                type="number"
                step="any"
                required
                placeholder="Prezzo target"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                className="sm:col-span-3 h-9 px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-white font-mono placeholder:text-[#636872]"
              />
              <input
                type="text"
                placeholder="Nota breve"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="sm:col-span-2 h-9 px-2.5 rounded-lg bg-[#060B15] border border-white/[0.08] text-white placeholder:text-[#636872]"
              />
              <button
                type="submit"
                className="sm:col-span-2 h-9 desk-btn-gold text-xs inline-flex items-center justify-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Crea</span>
              </button>
            </form>

            <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#060B15]">
              {alertsState.alerts.map((al) => {
                const liveAsset = assets.find((a) => a.symbol === al.symbol);
                return (
                  <div
                    key={al.id}
                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="text-white font-mono font-medium">
                        {al.symbol}{' '}
                        <span className="text-[#59F6DB]">
                          {al.direction === 'above' ? '≥' : '≤'} {al.targetPrice}
                        </span>
                        {liveAsset && (
                          <span className="text-[#A3B4CD] ml-2">
                            (live: {liveAsset.price.toFixed(liveAsset.decimals)})
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#A3B4CD]">
                        {al.triggered
                          ? 'Raggiunto'
                          : al.active
                            ? 'Attivo · controllo automatico'
                            : 'In pausa'}
                        {al.note ? ` · ${al.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {al.triggered && (
                        <button
                          type="button"
                          onClick={() =>
                            persistAlerts({
                              ...alertsState,
                              alerts: alertsState.alerts.map((x) =>
                                x.id === al.id
                                  ? { ...x, triggered: false, active: true }
                                  : x
                              ),
                            })
                          }
                          title="Riattiva alert"
                          className="p-1.5 text-[#A3B4CD] hover:text-[#59F6DB]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          persistAlerts({
                            ...alertsState,
                            alerts: alertsState.alerts.filter((x) => x.id !== al.id),
                          })
                        }
                        title="Elimina alert"
                        className="p-1.5 text-[#A3B4CD] hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {alertsState.alerts.length === 0 && (
                <p className="p-4 text-xs text-[#A3B4CD]">
                  Nessun alert impostato. Aggiungi un livello di prezzo per monitorarlo mentre tieni aperta la dashboard.
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 desk-sub p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Watchlist Preferiti ({favoriteAssets.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {assets.slice(0, 12).map((a) => {
                const starred = alertsState.favorites.includes(a.symbol);
                return (
                  <button
                    key={a.symbol}
                    type="button"
                    onClick={() => handleToggleFavorite(a.symbol)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono inline-flex items-center gap-1 border transition-colors ${
                      starred
                        ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                        : 'bg-[#060B15] border-white/[0.08] text-[#A3B4CD] hover:text-white'
                    }`}
                  >
                    <Star
                      className={`h-3 w-3 ${starred ? 'fill-[#59F6DB] text-[#59F6DB]' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{a.symbol}</span>
                  </button>
                );
              })}
            </div>
            <div className="divide-y divide-white/[0.06] pt-1">
              {favoriteAssets.map((a) => (
                <div
                  key={a.symbol}
                  className="py-2 flex items-center justify-between text-xs font-mono"
                >
                  <span className="text-white font-medium">{a.symbol}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-[#F1F6FF]">
                      {a.price.toFixed(a.decimals)}
                    </span>
                    <span
                      className={
                        a.changePct24h >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }
                    >
                      {a.changePct24h >= 0 ? '+' : ''}
                      {a.changePct24h.toFixed(2)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
