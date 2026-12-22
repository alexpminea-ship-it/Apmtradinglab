import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity,
  BookMarked,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Pencil,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { PRE_TRADE_CHECKLIST_ITEMS } from './PreTradeChecklist';
import { TradingPlanAndAlertsPanel } from './TradingPlanAndAlertsPanel';
import { subscribeDataSync, SYNC_KEYS } from '../utils/dataSyncBus';
import type {
  AccountMode,
  AppLanguage,
  AssetClass,
  JournalDraftPreset,
  JournalEntry,
  MarketAsset,
  Timeframe,
  TradingAccount,
} from '../types/trading';
import { tMarket } from '../i18n/translations';
import {
  buildMonthlyCalendarGrid,
  calculateTradeFinancials,
  evaluateLiveSlTpStatus,
} from '../utils/calculations';

interface TradingJournalProps {
  entries: JournalEntry[];
  assets: MarketAsset[];
  accounts?: TradingAccount[];
  selectedAccountMode?: 'ALL' | AccountMode;
  selectedAccountId?: string;
  onSelectAccountMode?: (mode: 'ALL' | AccountMode) => void;
  onSelectAccountId?: (accountId: string) => void;
  onAddEntry: (entry: JournalEntry) => void;
  onUpdateEntry: (entry: JournalEntry) => void;
  onDeleteEntry: (id: string) => void;
  onShareToSocial?: (entry: JournalEntry) => void;
  presetDraft?: JournalDraftPreset | null;
  onClearPresetDraft?: () => void;
  onOpenChecklist?: () => void;
  userUid?: string | null;
  lang: AppLanguage;
}

const EMOTIONS: Array<JournalEntry['emotion']> = [
  'Disciplinato',
  'Paziente',
  'Ansioso',
  'FOMO',
  'Avventato',
];

const TIMEFRAMES: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily', '1W'];
const LOT_PRESETS = [0.01, 0.05, 0.1, 0.5, 1.0];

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

export const TradingJournal: React.FC<TradingJournalProps> = ({
  entries,
  assets,
  accounts = [],
  selectedAccountMode = 'ALL',
  selectedAccountId = 'ALL',
  onSelectAccountMode,
  onSelectAccountId,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onShareToSocial,
  presetDraft,
  onClearPresetDraft,
  onOpenChecklist,
  userUid = null,
  lang,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const nowDate = new Date();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterOutcome, setFilterOutcome] = useState<'Tutti' | 'Profitto' | 'Perdita' | 'In corso'>('Tutti');
  const [selectedDayFilter, setSelectedDayFilter] = useState<string | null>(null);
  const [showCalendar, setShowCalendar] = useState(true);
  const [calYear, setCalYear] = useState<number>(nowDate.getUTCFullYear());
  const [calMonth, setCalMonth] = useState<number>(nowDate.getUTCMonth());
  const [localModeFilter, setLocalModeFilter] = useState<'ALL' | AccountMode>('ALL');
  const [checklistCount, setChecklistCount] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(SYNC_KEYS.pretradeChecklist);
      const parsed = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
      return PRE_TRADE_CHECKLIST_ITEMS.filter((i) => parsed[i.id]).length;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    return subscribeDataSync([SYNC_KEYS.pretradeChecklist], () => {
      try {
        const raw = localStorage.getItem(SYNC_KEYS.pretradeChecklist);
        const parsed = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
        setChecklistCount(PRE_TRADE_CHECKLIST_ITEMS.filter((i) => parsed[i.id]).length);
      } catch {
        setChecklistCount(0);
      }
    });
  }, []);
  const [localAccountFilter, setLocalAccountFilter] = useState<string>('ALL');

  const activeModeFilter = onSelectAccountMode ? selectedAccountMode : localModeFilter;
  const activeAccountFilter = onSelectAccountId ? selectedAccountId : localAccountFilter;
  const handleModeFilterChange = (mode: 'ALL' | AccountMode) => {
    if (onSelectAccountMode) {
      onSelectAccountMode(mode);
      onSelectAccountId?.('ALL');
    } else {
      setLocalModeFilter(mode);
      setLocalAccountFilter('ALL');
    }
  };
  const handleAccountFilterChange = (accId: string) => {
    if (onSelectAccountId) {
      onSelectAccountId(accId);
    } else {
      setLocalAccountFilter(accId);
    }
  };

  const accountMap = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc])),
    [accounts]
  );

  // Form state
  const defaultAsset = assets[0];
  const [symbol, setSymbol] = useState(defaultAsset?.symbol ?? 'XAUUSD');
  const [market, setMarket] = useState<AssetClass>(defaultAsset?.category ?? 'Metalli');
  const [timeframe, setTimeframe] = useState<Timeframe>(defaultAsset?.timeframe ?? '1H');
  const [direction, setDirection] = useState<'Rialzista' | 'Ribassista'>('Rialzista');
  const [entryPrice, setEntryPrice] = useState(
    defaultAsset ? defaultAsset.price.toFixed(defaultAsset.decimals) : '2680'
  );
  const [stopLoss, setStopLoss] = useState(
    defaultAsset ? defaultAsset.invalidationLevel.toFixed(defaultAsset.decimals) : '2660'
  );
  const [takeProfit, setTakeProfit] = useState(
    defaultAsset ? defaultAsset.targetZone.toFixed(defaultAsset.decimals) : '2720'
  );
  const [exitPrice, setExitPrice] = useState(
    defaultAsset ? defaultAsset.targetZone.toFixed(defaultAsset.decimals) : '2720'
  );
  const [sizeUnits, setSizeUnits] = useState('0.1');
  const [manualOverride, setManualOverride] = useState(false);
  const [manualPnlEur, setManualPnlEur] = useState('0');
  const [manualPips, setManualPips] = useState('0');
  const [manualRr, setManualRr] = useState('2.0');
  const [outcome, setOutcome] = useState<JournalEntry['outcome']>('In corso');
  const [emotion, setEmotion] = useState<JournalEntry['emotion']>('Disciplinato');
  const [notes, setNotes] = useState('');
  const [dateIso, setDateIso] = useState(todayIso);
  const [formAccountId, setFormAccountId] = useState<string>(
    accounts[0]?.id ?? ''
  );

  const selectedFormAsset = useMemo(
    () => assets.find((a) => a.symbol === symbol) ?? assets[0],
    [assets, symbol]
  );

  // Open modal pre-filled when sent from InteractiveChartPanel or MultiAccountDashboard
  useEffect(() => {
    if (!presetDraft) return;
    const found = assets.find((a) => a.symbol === presetDraft.symbol);
    const dec = found?.decimals ?? 2;
    setEditingId(null);
    setSymbol(presetDraft.symbol);
    setMarket(presetDraft.market);
    setTimeframe(presetDraft.timeframe);
    setDirection(presetDraft.direction);
    setEntryPrice(presetDraft.entryPrice.toFixed(dec));
    setStopLoss(presetDraft.stopLoss.toFixed(dec));
    setTakeProfit(presetDraft.takeProfit.toFixed(dec));
    setExitPrice(presetDraft.exitPrice.toFixed(dec));
    setSizeUnits('0.10');
    setOutcome('In corso');
    setEmotion('Disciplinato');
    setNotes(presetDraft.notes ?? '');
    setDateIso(presetDraft.dateIso ?? new Date().toISOString().slice(0, 10));
    setFormAccountId(
      presetDraft.accountId ??
        (activeAccountFilter !== 'ALL' ? activeAccountFilter : accounts[0]?.id ?? '')
    );
    setManualOverride(false);
    setModalOpen(true);
    onClearPresetDraft?.();
  }, [presetDraft, assets, accounts, activeAccountFilter, onClearPresetDraft]);

  const liveFormFinancials = useMemo(() => {
    if (!selectedFormAsset) {
      return {
        pipSize: 0.01,
        quoteCurrency: 'USD',
        quoteToEurRate: 0.94,
        pips: 0,
        slPips: 0,
        tpPips: 0,
        pipValuePerLotEur: 0,
        positionPipValueEur: 0,
        pnlEur: 0,
        plannedRR: 0,
        realizedRR: 0,
      };
    }
    const ePrice = Number(entryPrice) || 0;
    const slPrice = Number(stopLoss) || 0;
    const tpPrice = Number(takeProfit) || 0;
    const exPrice =
      outcome === 'In corso'
        ? selectedFormAsset.price
        : Number(exitPrice) || 0;
    const lots = Number(sizeUnits) || 0;

    return calculateTradeFinancials({
      asset: selectedFormAsset,
      direction,
      entryPrice: ePrice,
      comparePrice: exPrice,
      stopLoss: slPrice,
      takeProfit: tpPrice,
      lots,
      assets,
    });
  }, [
    selectedFormAsset,
    direction,
    entryPrice,
    stopLoss,
    takeProfit,
    exitPrice,
    sizeUnits,
    outcome,
    assets,
  ]);

  const handleAssetChange = (sym: string) => {
    setSymbol(sym);
    const found = assets.find((a) => a.symbol === sym);
    if (found) {
      setMarket(found.category);
      setTimeframe(found.timeframe);
      setDirection(found.bias === 'Ribassista' ? 'Ribassista' : 'Rialzista');
      setEntryPrice(found.price.toFixed(found.decimals));
      setStopLoss(found.invalidationLevel.toFixed(found.decimals));
      setTakeProfit(found.targetZone.toFixed(found.decimals));
      setExitPrice(found.targetZone.toFixed(found.decimals));
    }
  };

  const applyLiveLevelsForSymbol = () => {
    if (!selectedFormAsset) return;
    setMarket(selectedFormAsset.category);
    setDirection(selectedFormAsset.bias === 'Ribassista' ? 'Ribassista' : 'Rialzista');
    setEntryPrice(selectedFormAsset.price.toFixed(selectedFormAsset.decimals));
    setStopLoss(selectedFormAsset.invalidationLevel.toFixed(selectedFormAsset.decimals));
    setTakeProfit(selectedFormAsset.targetZone.toFixed(selectedFormAsset.decimals));
    setExitPrice(selectedFormAsset.targetZone.toFixed(selectedFormAsset.decimals));
  };

  const openNewTradeModal = (overrideDateIso?: string) => {
    const base = assets[0];
    setEditingId(null);
    if (base) {
      setSymbol(base.symbol);
      setMarket(base.category);
      setTimeframe(base.timeframe);
      setDirection(base.bias === 'Ribassista' ? 'Ribassista' : 'Rialzista');
      setEntryPrice(base.price.toFixed(base.decimals));
      setStopLoss(base.invalidationLevel.toFixed(base.decimals));
      setTakeProfit(base.targetZone.toFixed(base.decimals));
      setExitPrice(base.targetZone.toFixed(base.decimals));
    }
    setSizeUnits('0.10');
    setOutcome('In corso');
    setEmotion('Disciplinato');
    setNotes('');
    setDateIso(overrideDateIso ?? new Date().toISOString().slice(0, 10));
    setFormAccountId(
      activeAccountFilter !== 'ALL'
        ? activeAccountFilter
        : (activeModeFilter !== 'ALL'
            ? accounts.find((a) => a.mode === activeModeFilter)?.id
            : accounts[0]?.id) ?? ''
    );
    setManualOverride(false);
    setModalOpen(true);
  };

  const openEditModal = (item: JournalEntry) => {
    const found = assets.find((a) => a.symbol === item.symbol);
    const dec = found?.decimals ?? 2;
    setEditingId(item.id);
    setSymbol(item.symbol);
    setMarket(item.market);
    setTimeframe(item.timeframe ?? '1H');
    setDirection(item.direction);
    setEntryPrice(item.entryPrice > 0 ? item.entryPrice.toFixed(dec) : '0');
    setStopLoss(item.stopLoss > 0 ? item.stopLoss.toFixed(dec) : '0');
    setTakeProfit(item.takeProfit > 0 ? item.takeProfit.toFixed(dec) : '0');
    setExitPrice(item.exitPrice > 0 ? item.exitPrice.toFixed(dec) : '0');
    setSizeUnits(String(item.sizeUnits));
    setOutcome(item.outcome);
    setEmotion(item.emotion);
    setNotes(item.notes);
    setDateIso(item.dateIso.slice(0, 10));
    setFormAccountId(item.accountId ?? accounts[0]?.id ?? '');
    setManualOverride(false);
    setManualPnlEur(String(item.pnlEur));
    setManualPips(String(item.pips ?? 0));
    setManualRr(String(item.rrAchieved));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedEntry = Number(entryPrice) || 0;
    const parsedSl = Number(stopLoss) || 0;
    const parsedTp = Number(takeProfit) || 0;
    const parsedExit = outcome === 'In corso' ? Number(exitPrice) || 0 : Number(exitPrice) || 0;
    const parsedLots = Math.max(0.001, Number(sizeUnits) || 0.01);

    const computedPips = manualOverride
      ? Number(manualPips) || 0
      : liveFormFinancials.pips;
    const computedPnlEur = manualOverride
      ? Number(manualPnlEur) || 0
      : liveFormFinancials.pnlEur;
    const computedRr = manualOverride
      ? Number(manualRr) || 0
      : outcome === 'In corso'
        ? liveFormFinancials.plannedRR
        : liveFormFinancials.realizedRR;

    const linkedAccount = formAccountId ? accountMap.get(formAccountId) : undefined;
    const payload: JournalEntry = {
      id:
        editingId ??
        `trade_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      symbol,
      market,
      timeframe,
      direction,
      entryPrice: parsedEntry,
      exitPrice: parsedExit,
      stopLoss: parsedSl,
      takeProfit: parsedTp,
      sizeUnits: parsedLots,
      pips: Number(computedPips.toFixed(1)),
      pnlEur: Number(computedPnlEur.toFixed(2)),
      rrAchieved: Number(computedRr.toFixed(2)),
      outcome,
      emotion,
      notes:
        notes.trim() ||
        (lang === 'en'
          ? 'Educational trade review'
          : lang === 'es'
            ? 'Revisión educativa'
            : 'Revisione operazione didattica'),
      dateIso: dateIso || new Date().toISOString().slice(0, 10),
      accountId: linkedAccount?.id,
      accountMode: linkedAccount?.mode,
    };

    if (editingId) {
      onUpdateEntry(payload);
    } else {
      onAddEntry(payload);
    }
    setModalOpen(false);
    setEditingId(null);
    setNotes('');
  };

  const handleQuickCloseTrade = (
    item: JournalEntry,
    mode: 'tp' | 'sl' | 'live'
  ) => {
    const asset = assets.find((a) => a.symbol === item.symbol);
    if (!asset) return;
    const closePrice =
      mode === 'tp' && item.takeProfit > 0
        ? item.takeProfit
        : mode === 'sl' && item.stopLoss > 0
          ? item.stopLoss
          : asset.price;

    const fin = calculateTradeFinancials({
      asset,
      direction: item.direction,
      entryPrice: item.entryPrice,
      comparePrice: closePrice,
      stopLoss: item.stopLoss,
      takeProfit: item.takeProfit,
      lots: item.sizeUnits,
      assets,
    });

    const nextOutcome: JournalEntry['outcome'] =
      mode === 'tp'
        ? 'Profitto'
        : mode === 'sl'
          ? 'Perdita'
          : fin.pnlEur >= 0
            ? 'Profitto'
            : 'Perdita';

    onUpdateEntry({
      ...item,
      exitPrice: Number(closePrice.toFixed(asset.decimals)),
      pips: fin.pips,
      pnlEur: fin.pnlEur,
      rrAchieved: fin.realizedRR,
      outcome: nextOutcome,
    });
  };

  const accountScopedEntries = useMemo(() => {
    if (accounts.length === 0) return entries;
    return entries.filter((en) => {
      if (activeAccountFilter !== 'ALL') {
        if (en.accountId) return en.accountId === activeAccountFilter;
        const entryMode = en.accountMode ?? 'DEMO';
        const firstMatching = accounts.find((a) => a.mode === entryMode);
        return firstMatching?.id === activeAccountFilter;
      }
      if (activeModeFilter === 'ALL') return true;
      const resolvedMode =
        (en.accountId ? accountMap.get(en.accountId)?.mode : undefined) ??
        en.accountMode ??
        'DEMO';
      return resolvedMode === activeModeFilter;
    });
  }, [entries, accounts, accountMap, activeAccountFilter, activeModeFilter]);

  const calendarSummary = useMemo(
    () => buildMonthlyCalendarGrid(accountScopedEntries, calYear, calMonth),
    [accountScopedEntries, calYear, calMonth]
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(calYear, calMonth + delta, 1));
    setCalYear(d.getUTCFullYear());
    setCalMonth(d.getUTCMonth());
  };

  const filteredEntries = useMemo(
    () =>
      accountScopedEntries.filter((en) => {
        if (filterOutcome !== 'Tutti' && en.outcome !== filterOutcome) return false;
        if (selectedDayFilter && en.dateIso.slice(0, 10) !== selectedDayFilter) {
          return false;
        }
        return true;
      }),
    [accountScopedEntries, filterOutcome, selectedDayFilter]
  );

  const totalTrades = accountScopedEntries.length;
  const closedTrades = accountScopedEntries.filter((e) => e.outcome !== 'In corso');
  const winningTrades = closedTrades.filter((e) => e.outcome === 'Profitto');
  const winRate =
    closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;
  const totalPnl = accountScopedEntries.reduce((acc, curr) => acc + curr.pnlEur, 0);
  const totalPips = accountScopedEntries.reduce((acc, curr) => acc + (curr.pips ?? 0), 0);
  const avgRR =
    closedTrades.length > 0
      ? closedTrades.reduce((acc, curr) => acc + curr.rrAchieved, 0) / closedTrades.length
      : 0;

  const weekdays =
    lang === 'en' ? WEEKDAYS_EN : lang === 'es' ? WEEKDAYS_ES : WEEKDAYS_IT;

  return (
    <section aria-label="Trading Journal" className="space-y-6">
      {/* Header Banner */}
      <div className="obsidian-panel rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#59F6DB]/15 border border-white/[0.12] text-[#59F6DB] shrink-0">
            <BookMarked className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-display text-[#F1F6FF]">
              {lang === 'en'
                ? 'Personal Trading Journal'
                : lang === 'es'
                  ? 'Diario de Trading Personal'
                  : 'Trading Journal Personale'}
            </h2>
            <p className="text-xs text-[#A3B4CD] mt-1 max-w-xl">
              {lang === 'en'
                ? 'Track entries, SL/TP in real time, accurate pips & EUR P&L conversion, monthly calendar performance, and full trade editing.'
                : lang === 'es'
                  ? 'Registra entradas, SL/TP en tiempo real, pips exactos en EUR, calendario mensual y edición de operaciones.'
                : 'Registra ingressi, uscite, SL e TP con precisione statistica, calcolo di Pips e P&L in EUR, calendario mensile e modifica completa delle operazioni.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCalendar((v) => !v)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs font-medium text-[#59F6DB] hover:border-[#59F6DB] inline-flex items-center gap-2"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            <span>
              {showCalendar
                ? lang === 'en'
                  ? 'Hide Calendar'
                  : lang === 'es'
                    ? 'Ocultar Calendario'
                    : 'Nascondi Calendario'
                : lang === 'en'
                  ? 'Show Calendar'
                  : lang === 'es'
                    ? 'Mostrar Calendario'
                    : 'Mostra Calendario'}
            </span>
          </button>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            data-testid="new-journal-trade-btn"
            onClick={() => openNewTradeModal(selectedDayFilter ?? undefined)}
            className="gold-metallic-btn min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 justify-center shadow-lg"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? '+ New Trade Entry'
                : lang === 'es'
                  ? '+ Nueva Operación'
                  : '+ Nuova Operazione'}
            </span>
          </motion.button>
        </div>
      </div>

      {/* Demo / Live & Multi-Account Filter Strip */}
      {accounts.length > 0 && (
        <div className="obsidian-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#A3B4CD]">
              {lang === 'en'
                ? 'Account Filter:'
                : lang === 'es'
                  ? 'Filtro Cuenta:'
                  : 'Filtro Conto:'}
            </span>
            <div
              role="group"
              aria-label={
                lang === 'en'
                  ? 'Filter Demo or Live accounts'
                  : lang === 'es'
                    ? 'Filtrar cuentas Demo o Live'
                    : 'Filtro conti Demo o Live'
              }
              className="inline-flex rounded-lg bg-[#080E1B] p-0.5 border border-white/[0.08]"
            >
              {(['ALL', 'DEMO', 'LIVE'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModeFilterChange(m)}
                  aria-pressed={activeModeFilter === m}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    activeModeFilter === m
                      ? 'gold-metallic-btn text-[#060A14]'
                      : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  {m === 'ALL'
                    ? lang === 'en'
                      ? 'All'
                      : lang === 'es'
                        ? 'Todas'
                        : 'Tutti'
                    : m === 'DEMO'
                      ? 'Demo'
                      : 'Live'}
                </button>
              ))}
            </div>
          </div>

          <select
            aria-label={
              lang === 'en'
                ? 'Filter journal by trading account'
                : lang === 'es'
                  ? 'Filtrar diario por cuenta'
                  : 'Filtra journal per conto investimento'
            }
            value={activeAccountFilter}
            onChange={(e) => handleAccountFilterChange(e.target.value)}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
          >
            <option value="ALL">
              {activeModeFilter === 'ALL'
                ? lang === 'en'
                  ? `All accounts (${accounts.length})`
                  : lang === 'es'
                    ? `Todas las cuentas (${accounts.length})`
                    : `Tutti i conti (${accounts.length})`
                : lang === 'en'
                  ? `All ${activeModeFilter} accounts`
                  : lang === 'es'
                    ? `Todas las cuentas ${activeModeFilter}`
                    : `Tutti i conti ${activeModeFilter}`}
            </option>
            {accounts
              .filter((a) => activeModeFilter === 'ALL' || a.mode === activeModeFilter)
              .map((acc) => (
                <option key={acc.id} value={acc.id}>
                  [{acc.mode}] {acc.name} ({acc.broker})
                </option>
              ))}
          </select>
        </div>
      )}

      {/* Pre-Trade Checklist Connection Strip */}
      {(() => {
        const checkedCount = checklistCount;
        const total = PRE_TRADE_CHECKLIST_ITEMS.length;
        const ready = checkedCount === total;
        return (
          <div className="obsidian-panel rounded-xl px-4 py-3 border border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#A3B4CD]">
              <ListChecks className={`h-4 w-4 shrink-0 ${ready ? 'text-[#22C55E]' : 'text-[#59F6DB]'}`} />
              <span>
                <strong className="text-[#F1F6FF]">
                  {lang === 'en'
                    ? 'Academy Pre-Trade Checklist:'
                    : lang === 'es'
                      ? 'Checklist Pre-Operación Academy:'
                      : 'Checklist Pre-Operazione Academy:'}
                </strong>{' '}
                <span className={ready ? 'text-[#57EDC4] font-semibold' : 'text-[#59F6DB] font-semibold'}>
                  {checkedCount}/{total}{' '}
                  {lang === 'en'
                    ? 'checks completed'
                    : lang === 'es'
                      ? 'controles marcados'
                      : 'controlli spuntati'}
                </span>
              </span>
            </div>
            {onOpenChecklist ? (
              <button
                type="button"
                onClick={onOpenChecklist}
                className="text-xs font-semibold text-[#59F6DB] hover:underline whitespace-nowrap"
              >
                {lang === 'en'
                  ? 'Open Pre-Trade Checklist →'
                  : lang === 'es'
                    ? 'Abrir Checklist Pre-Operación →'
                    : 'Apri Checklist Pre-Operazione →'}
              </button>
            ) : (
              <span className="text-[11px] text-[#A3B4CD]">
                {lang === 'en'
                  ? 'Complete all 7 checks in the Academy before logging new setups.'
                  : lang === 'es'
                    ? 'Completa los 7 controles en la Academy antes de registrar nuevos setups.'
                    : 'Completa i 7 controlli nell’Academy prima di registrare nuovi setup.'}
              </span>
            )}
          </div>
        );
      })()}

      {/* Statistics Banner (5 KPI Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="obsidian-panel rounded-xl p-4">
          <div className="text-xs text-[#A3B4CD]">
            {lang === 'en' ? 'Total Trades' : lang === 'es' ? 'Operaciones' : 'Operazioni Totali'}
          </div>
          <div className="text-xl font-mono font-bold text-[#F1F6FF] mt-1 tabular-nums">
            {totalTrades}
          </div>
        </div>
        <div className="obsidian-panel rounded-xl p-4">
          <div className="text-xs text-[#A3B4CD]">Win Rate</div>
          <div className="text-xl font-mono font-bold text-[#59F6DB] mt-1 tabular-nums">
            {winRate.toFixed(1)}%
          </div>
        </div>
        <div className="obsidian-panel rounded-xl p-4">
          <div className="text-xs text-[#A3B4CD]">P&L Totale (€)</div>
          <div
            className={`text-xl font-mono font-bold mt-1 tabular-nums ${
              totalPnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
            }`}
          >
            {totalPnl >= 0 ? '+' : ''}
            {totalPnl.toFixed(2)} €
          </div>
        </div>
        <div className="obsidian-panel rounded-xl p-4">
          <div className="text-xs text-[#A3B4CD]">Pips Netti</div>
          <div
            className={`text-xl font-mono font-bold mt-1 tabular-nums ${
              totalPips >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
            }`}
          >
            {totalPips >= 0 ? '+' : ''}
            {totalPips.toFixed(1)} p
          </div>
        </div>
        <div className="obsidian-panel rounded-xl p-4 col-span-2 sm:col-span-1">
          <div className="text-xs text-[#A3B4CD]">R:R Medio</div>
          <div className="text-xl font-mono font-bold text-[#59F6DB] mt-1 tabular-nums">
            1 : {avgRR.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Personal Trading Plan, Weekly Review + CSV Export, Price Alerts & Watchlist */}
      <TradingPlanAndAlertsPanel
        entries={accountScopedEntries}
        assets={assets}
        userUid={userUid}
        lang={lang}
      />

      {/* Monthly Trading Calendar */}
      {showCalendar && (
        <div
          data-testid="journal-monthly-calendar"
          className="obsidian-panel rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <CalendarDays className="h-5 w-5 text-[#59F6DB]" aria-hidden="true" />
              <div>
                <h3 className="text-base font-semibold text-[#F1F6FF]">
                  {lang === 'en'
                    ? 'Monthly Performance Calendar'
                    : lang === 'es'
                      ? 'Calendario Mensual de Trading'
                      : 'Calendario Mensile Operazioni'}
                </h3>
                <p className="text-[11px] text-[#A3B4CD]">
                  {lang === 'en'
                    ? 'Click any day to filter or add a trade on that date'
                    : 'Clicca su un giorno per filtrare o registrare una nuova operazione'}
                </p>
              </div>
            </div>

            {/* Month Controls + Monthly Summary */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span
                  className={`px-2.5 py-1 rounded-lg border ${
                    calendarSummary.monthPnlEur >= 0
                      ? 'bg-[#22C55E]/10 border-[#22C55E]/30 text-[#4ADE80]'
                      : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#FF8AA3]'
                  }`}
                >
                  {calendarSummary.monthPnlEur >= 0 ? '+' : ''}
                  {calendarSummary.monthPnlEur.toFixed(2)} €
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] text-[#59F6DB]">
                  {calendarSummary.monthPips >= 0 ? '+' : ''}
                  {calendarSummary.monthPips.toFixed(1)} pips
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] text-[#A3B4CD]">
                  <span className="text-[#4ADE80]">{calendarSummary.greenDays}V</span> /{' '}
                  <span className="text-[#FF8AA3]">{calendarSummary.redDays}R</span> · WR{' '}
                  {calendarSummary.winRatePct}%
                </span>
              </div>

              <div className="inline-flex items-center gap-1 rounded-xl bg-[#080E1B] p-1 border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Mese precedente"
                  className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-white/[0.04]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="px-2.5 text-xs font-semibold text-[#59F6DB] min-w-[120px] text-center">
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
                    const n = new Date();
                    setCalYear(n.getUTCFullYear());
                    setCalMonth(n.getUTCMonth());
                  }}
                  className="px-2 py-1 rounded-lg text-[11px] font-medium text-[#59F6DB] hover:bg-[#59F6DB]/15"
                >
                  {lang === 'en' ? 'Today' : lang === 'es' ? 'Hoy' : 'Oggi'}
                </button>
              </div>
            </div>
          </div>

          {/* 7-column Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {weekdays.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-mono uppercase tracking-wider text-[#A3B4CD] py-1"
              >
                {wd}
              </div>
            ))}
            {calendarSummary.cells.map((cell) => {
              const isSelected = selectedDayFilter === cell.dateIso;
              const isToday = cell.dateIso === todayIso;
              const hasTrades = cell.tradesCount > 0;
              const isPos = cell.netPnlEur > 0;
              const isNeg = cell.netPnlEur < 0;

              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() =>
                    setSelectedDayFilter((prev) =>
                      prev === cell.dateIso ? null : cell.dateIso
                    )
                  }
                  className={`min-h-[58px] sm:min-h-[74px] p-1 sm:p-2 rounded-xl border text-left flex flex-col justify-between overflow-hidden transition-all ${
                    !cell.inCurrentMonth
                      ? 'opacity-35 bg-[#060B15]/50 border-white/[0.04]'
                      : isSelected
                        ? 'bg-[#59F6DB]/18 border-[#59F6DB] ring-1 ring-[#59F6DB]/60'
                        : hasTrades && isPos
                          ? 'bg-[#22C55E]/10 border-[#22C55E]/35 hover:border-[#22C55E]/60'
                          : hasTrades && isNeg
                            ? 'bg-[#EF4444]/10 border-[#EF4444]/35 hover:border-[#EF4444]/60'
                            : hasTrades
                              ? 'bg-[#59F6DB]/10 border-white/[0.12]'
                              : 'bg-[#080E1B] border-[#59F6DB]/10 hover:border-white/[0.12]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-0.5 w-full min-w-0">
                    <span
                      className={`text-[10px] sm:text-[11px] font-mono font-semibold leading-tight ${
                        isToday
                          ? 'px-1 sm:px-1.5 py-0.5 rounded bg-[#59F6DB] text-[#060A14]'
                          : 'text-[#F1F6FF]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {hasTrades && (
                      <span className="text-[8px] sm:text-[9px] font-mono px-1 py-0.5 leading-none rounded bg-black/40 text-[#59F6DB] shrink-0">
                        {cell.tradesCount}
                      </span>
                    )}
                  </div>

                  {hasTrades ? (
                    <div className="mt-1 space-y-0.5 leading-tight">
                      <div
                        className={`text-[10px] sm:text-[11px] font-mono font-bold tabular-nums truncate ${
                          cell.netPnlEur > 0
                            ? 'text-[#4ADE80]'
                            : cell.netPnlEur < 0
                              ? 'text-[#FF8AA3]'
                              : 'text-[#59F6DB]'
                        }`}
                      >
                        {cell.netPnlEur >= 0 ? '+' : ''}
                        {cell.netPnlEur.toFixed(0)}€
                      </div>
                      <div className="hidden sm:block text-[9px] font-mono text-[#A3B4CD] tabular-nums truncate">
                        {cell.netPips >= 0 ? '+' : ''}
                        {cell.netPips.toFixed(0)}p
                      </div>
                    </div>
                  ) : (
                    <span className="text-[9px] text-transparent select-none">·</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Tabs + Day Filter Chip */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          className="inline-flex rounded-xl bg-[#080E1B] p-1 border border-white/[0.08]"
          role="group"
          aria-label={
            lang === 'en'
              ? 'Outcome filter'
              : lang === 'es'
                ? 'Filtro de resultado'
                : 'Filtro esito'
          }
        >
          {(['Tutti', 'Profitto', 'Perdita', 'In corso'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterOutcome(tab)}
              aria-pressed={filterOutcome === tab}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filterOutcome === tab
                  ? 'gold-metallic-btn font-semibold'
                  : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
              }`}
            >
              {tab === 'Tutti'
                ? lang === 'en'
                  ? 'All'
                  : lang === 'es'
                    ? 'Todos'
                    : 'Tutti'
                : tab === 'Profitto'
                  ? lang === 'en'
                    ? 'Profit'
                    : lang === 'es'
                      ? 'Beneficio'
                      : 'Profitto'
                  : tab === 'Perdita'
                    ? lang === 'en'
                      ? 'Loss'
                      : lang === 'es'
                        ? 'Pérdida'
                        : 'Perdita'
                    : lang === 'en'
                      ? 'Open'
                      : lang === 'es'
                        ? 'Abiertas'
                        : 'In corso'}
            </button>
          ))}
        </div>

        {selectedDayFilter && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#59F6DB]/15 border border-white/[0.12] text-xs font-mono text-[#59F6DB]">
              <span>
                {lang === 'en' ? 'Date' : lang === 'es' ? 'Fecha' : 'Data'}: {selectedDayFilter}
              </span>
              <button
                type="button"
                onClick={() => setSelectedDayFilter(null)}
                aria-label={
                  lang === 'en'
                    ? 'Clear date filter'
                    : lang === 'es'
                      ? 'Quitar filtro de fecha'
                      : 'Rimuovi filtro data'
                }
                className="hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
            <button
              type="button"
              onClick={() => openNewTradeModal(selectedDayFilter)}
              className="px-3 py-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs font-medium text-[#59F6DB] hover:border-[#59F6DB]"
            >
              {lang === 'en'
                ? `+ New on ${selectedDayFilter}`
                : lang === 'es'
                  ? `+ Nueva el ${selectedDayFilter}`
                  : `+ Nuova il ${selectedDayFilter}`}
            </button>
          </div>
        )}
      </div>

      {/* Entries Cards with Real-Time SL / TP Monitor & Edit */}
      <div className="space-y-3">
        {filteredEntries.length === 0 ? (
          <div className="obsidian-panel rounded-xl p-12 text-center space-y-3">
            <BookMarked className="h-10 w-10 text-[#59F6DB]/40 mx-auto" aria-hidden="true" />
            <p className="text-sm text-[#A3B4CD]">
              {selectedDayFilter
                ? lang === 'en'
                  ? `No trades recorded for ${selectedDayFilter}.`
                  : lang === 'es'
                    ? `No hay operaciones registradas para el ${selectedDayFilter}.`
                    : `Nessuna operazione registrata per il ${selectedDayFilter}.`
                : lang === 'en'
                  ? 'No journal entries found. Click "+ New Trade Entry" to record your first setup.'
                  : lang === 'es'
                    ? 'No hay registros en el diario. Haz clic en "+ Nueva Operación" para añadir la primera.'
                    : 'Nessuna operazione registrata nel journal. Clicca su "+ Nuova Operazione" per iniziare.'}
            </p>
          </div>
        ) : (
          filteredEntries.map((item) => {
            const matchedAsset = assets.find((a) => a.symbol === item.symbol);
            const dec = matchedAsset?.decimals ?? 2;
            const isWin = item.outcome === 'Profitto';
            const isOpen = item.outcome === 'In corso';
            const hasSlOrTp = item.stopLoss > 0 || item.takeProfit > 0;

            const liveEval = matchedAsset
              ? evaluateLiveSlTpStatus({
                  entry: item,
                  asset: matchedAsset,
                  assets,
                })
              : null;

            const displayPips = isOpen && liveEval ? liveEval.floatingPips : item.pips ?? 0;
            const displayPnl = isOpen && liveEval ? liveEval.floatingPnlEur : item.pnlEur;
            const displayRR = isOpen && liveEval ? liveEval.floatingRR : item.rrAchieved;

            return (
              <article
                key={item.id}
                data-testid={`journal-entry-${item.id}`}
                className="obsidian-panel rounded-xl p-4 sm:p-5 space-y-3 border border-white/[0.08] hover:border-white/[0.12] transition-colors"
              >
                {/* Top Row */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs text-[#A3B4CD]">
                      {item.dateIso}
                    </span>
                    <span className="font-mono text-base font-bold text-[#F1F6FF]">
                      {item.symbol}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#080E1B] border border-white/[0.08] font-mono text-[11px] text-[#59F6DB]">
                      {item.timeframe ?? '1H'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold ${
                        item.direction === 'Rialzista'
                          ? 'bg-[#22C55E]/12 text-[#4ADE80]'
                          : 'bg-[#EF4444]/12 text-[#FF8AA3]'
                      }`}
                    >
                      {item.direction === 'Rialzista' ? (
                        <TrendingUp className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <TrendingDown className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{item.direction}</span>
                    </span>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        isOpen
                          ? 'bg-[#59F6DB]/15 text-[#59F6DB] border border-[#59F6DB]/30'
                          : isWin
                            ? 'bg-[#22C55E]/15 text-[#4ADE80] border border-[#22C55E]/30'
                            : 'bg-[#EF4444]/15 text-[#FF8AA3] border border-[#EF4444]/30'
                      }`}
                    >
                      {item.outcome}
                    </span>
                    <span className="text-[11px] text-[#A3B4CD] px-2 py-0.5 rounded bg-white/[0.03]">
                      {item.sizeUnits} lotti · {item.emotion}
                    </span>
                    {(() => {
                      const linkedAcc = item.accountId ? accountMap.get(item.accountId) : null;
                      const badgeMode = linkedAcc?.mode ?? item.accountMode;
                      if (!linkedAcc && !badgeMode) return null;
                      return (
                        <span
                          className={`text-[11px] font-mono font-semibold ${
                            badgeMode === 'LIVE' ? 'text-[#4ADE80]' : 'text-[#59F6DB]'
                          }`}
                        >
                          · {linkedAcc ? `${linkedAcc.name} (${linkedAcc.mode})` : badgeMode}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Right Stats + Edit/Delete */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
                    <div className="flex items-center gap-4 font-mono tabular-nums">
                      <div className="text-right">
                        <div className="text-[10px] text-[#A3B4CD] uppercase">
                          {isOpen ? 'Pips Live' : 'Pips'}
                        </div>
                        <div
                          className={`text-sm font-bold ${
                            displayPips >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                          }`}
                        >
                          {displayPips >= 0 ? '+' : ''}
                          {displayPips.toFixed(1)} p
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-[#A3B4CD] uppercase">
                          {isOpen ? 'Floating €' : 'P&L Netto'}
                        </div>
                        <div
                          className={`text-sm font-bold ${
                            displayPnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
                          }`}
                        >
                          {displayPnl >= 0 ? '+' : ''}
                          {displayPnl.toFixed(2)} €{' '}
                          <span className="text-[11px] text-[#A3B4CD] font-normal">
                            ({displayRR >= 0 ? '+' : ''}
                            {displayRR.toFixed(2)}R)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {onShareToSocial && (
                        <button
                          type="button"
                          onClick={() => onShareToSocial(item)}
                          aria-label={
                            lang === 'en'
                              ? `Share ${item.symbol} to Social Demo`
                              : lang === 'es'
                                ? `Compartir ${item.symbol} en Social Demo`
                                : `Condividi ${item.symbol} su Social Demo`
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#59F6DB]/12 border border-white/[0.12] text-xs font-medium text-[#59F6DB] hover:border-[#59F6DB] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">
                            {lang === 'en' ? 'Share' : lang === 'es' ? 'Compartir' : 'Social'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={
                          lang === 'en'
                            ? `Edit trade ${item.symbol}`
                            : lang === 'es'
                              ? `Editar operación ${item.symbol}`
                              : `Modifica operazione ${item.symbol}`
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs font-medium text-[#59F6DB] hover:border-[#59F6DB] inline-flex items-center gap-1 transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {lang === 'en' ? 'Edit' : lang === 'es' ? 'Editar' : 'Modifica'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(item.id)}
                        aria-label={
                          lang === 'en'
                            ? `Delete trade ${item.symbol}`
                            : lang === 'es'
                              ? `Eliminar operación ${item.symbol}`
                              : `Elimina operazione ${item.symbol}`
                        }
                        className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Price Levels Strip: Entry / SL / TP / Exit */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                  <div className="px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.06]">
                    <span className="text-[10px] text-[#A3B4CD] block">
                      {lang === 'en' ? 'ENTRY' : lang === 'es' ? 'ENTRADA' : 'INGRESSO'}
                    </span>
                    <span className="text-[#F1F6FF] font-semibold">
                      {item.entryPrice.toFixed(dec)}
                    </span>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#080E1B] border border-[#EF4444]/20">
                    <span className="text-[10px] text-[#FF8AA3] block">STOP LOSS (SL)</span>
                    <span className="text-[#FF8AA3] font-semibold">
                      {item.stopLoss > 0 ? item.stopLoss.toFixed(dec) : '—'}
                    </span>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#080E1B] border border-[#22C55E]/20">
                    <span className="text-[10px] text-[#4ADE80] block">TAKE PROFIT (TP)</span>
                    <span className="text-[#4ADE80] font-semibold">
                      {item.takeProfit > 0 ? item.takeProfit.toFixed(dec) : '—'}
                    </span>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08]">
                    <span className="text-[10px] text-[#59F6DB] block">
                      {isOpen
                        ? lang === 'en'
                          ? 'LIVE PRICE'
                          : lang === 'es'
                            ? 'PRECIO LIVE'
                            : 'PREZZO LIVE'
                        : lang === 'en'
                          ? 'EXIT'
                          : lang === 'es'
                            ? 'SALIDA'
                            : 'USCITA'}
                    </span>
                    <span className="text-[#59F6DB] font-semibold">
                      {isOpen && matchedAsset
                        ? matchedAsset.price.toFixed(dec)
                        : item.exitPrice > 0
                          ? item.exitPrice.toFixed(dec)
                          : '—'}
                    </span>
                  </div>
                </div>

                {/* Real-Time SL / TP Monitor Bar */}
                {liveEval && (isOpen || hasSlOrTp) && (
                  <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                      <div className="flex items-center gap-2">
                        <Activity className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                        <span className="text-[#A3B4CD]">
                          Live {item.symbol}:{' '}
                          <strong className="text-[#F1F6FF]">
                            {liveEval.livePrice.toFixed(dec)}
                          </strong>
                        </span>
                        {liveEval.status === 'tp_hit' && (
                          <span className="px-2 py-0.5 rounded bg-[#22C55E]/20 text-[#4ADE80] border border-[#22C55E]/40 font-semibold">
                            {lang === 'en'
                              ? 'TP Hit Live!'
                              : lang === 'es'
                                ? '¡TP Alcanzado!'
                                : 'TP Raggiunto Live!'}
                          </span>
                        )}
                        {liveEval.status === 'sl_hit' && (
                          <span className="px-2 py-0.5 rounded bg-[#EF4444]/20 text-[#FF8AA3] border border-[#EF4444]/40 font-semibold">
                            {lang === 'en'
                              ? 'SL Hit Live!'
                              : lang === 'es'
                                ? '¡SL Alcanzado!'
                                : 'SL Toccato Live!'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.stopLoss > 0 && (
                          <span className="text-[#FF8AA3]">
                            Dist SL: {liveEval.distanceToSlPips.toFixed(1)}p
                          </span>
                        )}
                        {item.takeProfit > 0 && (
                          <span className="text-[#4ADE80]">
                            Dist TP: {liveEval.distanceToTpPips.toFixed(1)}p
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Visual SL -> Entry -> TP Progress Track */}
                    <div className="relative h-2.5 w-full rounded-full bg-[#12141E] overflow-hidden border border-white/10">
                      <div
                        className="h-full transition-all duration-300 rounded-full"
                        style={{
                          width: `${liveEval.progressPct}%`,
                          background:
                            liveEval.progressPct >= liveEval.entryMarkerPct
                              ? 'linear-gradient(90deg, #59F6DB 0%, #22C55E 100%)'
                              : 'linear-gradient(90deg, #EF4444 0%, #59F6DB 100%)',
                        }}
                      />
                      {/* Entry Tick */}
                      <div
                        title={lang === 'en' ? 'Entry' : lang === 'es' ? 'Entrada' : 'Ingresso'}
                        className="absolute top-0 bottom-0 w-0.5 bg-[#59F6DB]"
                        style={{ left: `${liveEval.entryMarkerPct}%` }}
                      />
                    </div>

                    {/* Quick Close Actions for Open Trades */}
                    {isOpen && (
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        {item.takeProfit > 0 && (
                          <button
                            type="button"
                            onClick={() => handleQuickCloseTrade(item, 'tp')}
                            className="px-2.5 py-1 rounded-lg bg-[#22C55E]/15 hover:bg-[#22C55E]/25 border border-[#22C55E]/35 text-[11px] font-mono font-semibold text-[#4ADE80] transition-colors"
                          >
                            {lang === 'en'
                              ? 'Close at TP'
                              : lang === 'es'
                                ? 'Cerrar en TP'
                                : 'Chiudi a TP'}
                          </button>
                        )}
                        {item.stopLoss > 0 && (
                          <button
                            type="button"
                            onClick={() => handleQuickCloseTrade(item, 'sl')}
                            className="px-2.5 py-1 rounded-lg bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/35 text-[11px] font-mono font-semibold text-[#FF8AA3] transition-colors"
                          >
                            {lang === 'en'
                              ? 'Close at SL'
                              : lang === 'es'
                                ? 'Cerrar en SL'
                                : 'Chiudi a SL'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleQuickCloseTrade(item, 'live')}
                          className="px-2.5 py-1 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 border border-white/[0.12] text-[11px] font-mono font-semibold text-[#59F6DB] transition-colors"
                        >
                          {lang === 'en'
                            ? 'Close at Live Price'
                            : lang === 'es'
                              ? 'Cerrar al Precio Live'
                              : 'Chiudi al Prezzo Live'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {item.notes && (
                  <p className="text-xs text-[#A3B4CD] leading-relaxed">
                    {item.notes}
                  </p>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Add / Edit Trade Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="obsidian-panel rounded-xl w-full max-w-2xl p-5 sm:p-6 space-y-5 border border-white/[0.12] shadow-2xl relative max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <h3 className="text-lg font-semibold text-[#F1F6FF]">
                  {editingId
                    ? lang === 'en'
                      ? 'Edit Journal Trade'
                      : lang === 'es'
                        ? 'Editar Operación'
                        : 'Modifica Operazione Journal'
                    : lang === 'en'
                      ? 'Record New Journal Trade'
                      : lang === 'es'
                        ? 'Nueva Operación en el Diario'
                        : 'Registra Nuova Operazione'}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={applyLiveLevelsForSymbol}
                    className="px-2.5 py-1 rounded-lg bg-[#59F6DB]/15 border border-white/[0.12] text-[11px] font-medium text-[#59F6DB] hover:bg-[#59F6DB]/25 inline-flex items-center gap-1"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {lang === 'en'
                        ? 'Load Live Levels'
                        : lang === 'es'
                          ? 'Cargar Niveles Live'
                          : 'Carica Livelli Live'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    aria-label={lang === 'en' ? 'Close' : lang === 'es' ? 'Cerrar' : 'Chiudi'}
                    className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#F1F6FF]"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[#A3B4CD] mb-1 font-medium">Asset</label>
                    <select
                      value={symbol}
                      onChange={(e) => handleAssetChange(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                    >
                      {assets.map((a) => (
                        <option key={a.symbol} value={a.symbol}>
                          {a.symbol} ({tMarket(a.category, lang)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">Timeframe</label>
                    <select
                      value={timeframe}
                      onChange={(e) => setTimeframe(e.target.value as Timeframe)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF] font-mono"
                    >
                      {TIMEFRAMES.map((tf) => (
                        <option key={tf} value={tf}>
                          {tf}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">Direzione</label>
                    <select
                      value={direction}
                      onChange={(e) =>
                        setDirection(e.target.value as 'Rialzista' | 'Ribassista')
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                    >
                      <option value="Rialzista">Rialzista (Long)</option>
                      <option value="Ribassista">Ribassista (Short)</option>
                    </select>
                  </div>
                </div>

                {/* Prices: Entry, SL, TP, Exit */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      Ingresso (Entry)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={entryPrice}
                      onChange={(e) => setEntryPrice(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] font-mono text-[#F1F6FF]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[#FF8AA3] mb-1 font-medium">
                      Stop Loss (SL)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={stopLoss}
                      onChange={(e) => setStopLoss(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-[#EF4444]/35 font-mono text-[#FF8AA3]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#4ADE80] mb-1 font-medium">
                      Take Profit (TP)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={takeProfit}
                      onChange={(e) => setTakeProfit(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-[#22C55E]/35 font-mono text-[#4ADE80]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#59F6DB] mb-1 font-medium">
                      Uscita {outcome === 'In corso' ? '(Live)' : '(Exit)'}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={
                        outcome === 'In corso' && selectedFormAsset
                          ? selectedFormAsset.price.toFixed(selectedFormAsset.decimals)
                          : exitPrice
                      }
                      disabled={outcome === 'In corso'}
                      onChange={(e) => setExitPrice(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] font-mono text-[#F1F6FF] disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Lots + Date + Outcome */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[#A3B4CD] font-medium">Lotti</label>
                      <div className="flex items-center gap-1">
                        {LOT_PRESETS.map((lp) => (
                          <button
                            key={lp}
                            type="button"
                            onClick={() => setSizeUnits(String(lp))}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                              Number(sizeUnits) === lp
                                ? 'bg-[#59F6DB]/25 text-[#59F6DB]'
                                : 'bg-[#080E1B] text-[#A3B4CD]'
                            }`}
                          >
                            {lp}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0.001"
                      step="any"
                      value={sizeUnits}
                      onChange={(e) => setSizeUnits(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] font-mono text-[#F1F6FF]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">Data</label>
                    <input
                      type="date"
                      value={dateIso}
                      onChange={(e) => setDateIso(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] font-mono text-[#F1F6FF]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">Esito</label>
                    <select
                      value={outcome}
                      onChange={(e) =>
                        setOutcome(e.target.value as JournalEntry['outcome'])
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                    >
                      <option value="In corso">In corso (Monitor SL/TP Live)</option>
                      <option value="Profitto">Profitto</option>
                      <option value="Perdita">Perdita</option>
                    </select>
                  </div>
                </div>

                {/* Live Accurate Pips & EUR P&L Calculation Box */}
                <div className="rounded-xl bg-[#08090F] border border-white/[0.08] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#59F6DB]">
                      Calcolo Automatico Pips & Guadagno in EUR ({liveFormFinancials.quoteCurrency} → EUR:{' '}
                      {liveFormFinancials.quoteToEurRate.toFixed(4)})
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#A3B4CD] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={manualOverride}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setManualOverride(next);
                          if (next) {
                            setManualPips(String(liveFormFinancials.pips));
                            setManualPnlEur(String(liveFormFinancials.pnlEur));
                            setManualRr(
                              String(
                                outcome === 'In corso'
                                  ? liveFormFinancials.plannedRR
                                  : liveFormFinancials.realizedRR
                              )
                            );
                          }
                        }}
                        className="accent-[#59F6DB]"
                      />
                      <span>
                        {lang === 'en'
                          ? 'Manual override €'
                          : lang === 'es'
                            ? 'Ajuste manual €'
                            : 'Override manuale €'}
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
                    <div className="p-2 rounded-lg bg-[#060B15] border border-white/5">
                      <span className="text-[10px] text-[#A3B4CD] block">PIPS</span>
                      <span
                        data-testid="journal-calc-pips"
                        className={`text-sm font-bold ${
                          liveFormFinancials.pips >= 0
                            ? 'text-[#4ADE80]'
                            : 'text-[#FF8AA3]'
                        }`}
                      >
                        {liveFormFinancials.pips >= 0 ? '+' : ''}
                        {liveFormFinancials.pips.toFixed(1)} p
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-[#060B15] border border-white/5">
                      <span className="text-[10px] text-[#A3B4CD] block">P&L (€)</span>
                      <span
                        data-testid="journal-calc-pnl"
                        className={`text-sm font-bold ${
                          liveFormFinancials.pnlEur >= 0
                            ? 'text-[#22C55E]'
                            : 'text-[#EF4444]'
                        }`}
                      >
                        {liveFormFinancials.pnlEur >= 0 ? '+' : ''}
                        {liveFormFinancials.pnlEur.toFixed(2)} €
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-[#060B15] border border-white/5">
                      <span className="text-[10px] text-[#A3B4CD] block">SL / TP PIPS</span>
                      <span className="text-xs font-semibold text-[#F1F6FF]">
                        -{liveFormFinancials.slPips} / +{liveFormFinancials.tpPips}
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-[#060B15] border border-white/5">
                      <span className="text-[10px] text-[#A3B4CD] block">
                        {lang === 'en'
                          ? 'VALUE / 1 PIP'
                          : lang === 'es'
                            ? 'VALOR 1 PIP'
                            : 'VALORE 1 PIP'}
                      </span>
                      <span className="text-xs font-semibold text-[#59F6DB]">
                        {liveFormFinancials.positionPipValueEur.toFixed(2)} €
                      </span>
                    </div>
                  </div>

                  {manualOverride && (
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
                      <div>
                        <label className="block text-[10px] text-[#A3B4CD] mb-1">
                          {lang === 'en' ? 'Manual Pips' : lang === 'es' ? 'Pips Manuales' : 'Pips Manuali'}
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={manualPips}
                          onChange={(e) => setManualPips(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#060B15] border border-white/[0.08] font-mono text-[#F1F6FF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#A3B4CD] mb-1">
                          {lang === 'en' ? 'Manual PnL (€)' : lang === 'es' ? 'PnL Manual (€)' : 'PnL Manuale (€)'}
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={manualPnlEur}
                          onChange={(e) => setManualPnlEur(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#060B15] border border-white/[0.08] font-mono text-[#F1F6FF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#A3B4CD] mb-1">
                          {lang === 'en' ? 'Manual R:R' : lang === 'es' ? 'R:R Manual' : 'R:R Manuale'}
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={manualRr}
                          onChange={(e) => setManualRr(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#060B15] border border-white/[0.08] font-mono text-[#F1F6FF]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#A3B4CD] mb-1 font-medium">
                      {lang === 'en'
                        ? 'Emotional / Psychological State'
                        : lang === 'es'
                          ? 'Estado Emocional / Psicológico'
                          : 'Stato Emotivo / Psicologico'}
                    </label>
                    <select
                      value={emotion}
                      onChange={(e) =>
                        setEmotion(e.target.value as JournalEntry['emotion'])
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                    >
                      {EMOTIONS.map((em) => (
                        <option key={em} value={em}>
                          {em}
                        </option>
                      ))}
                    </select>
                  </div>

                  {accounts.length > 0 && (
                    <div>
                      <label className="block text-[#A3B4CD] mb-1 font-medium">
                        {lang === 'en'
                          ? 'Trading Account (Demo / Live)'
                          : lang === 'es'
                            ? 'Cuenta de Trading (Demo / Live)'
                            : 'Conto Investimento (Demo / Live)'}
                      </label>
                      <select
                        value={formAccountId}
                        onChange={(e) => setFormAccountId(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                      >
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            [{acc.mode}] {acc.name} · {acc.broker}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[#A3B4CD] mb-1 font-medium">
                    Note e Lezione Appresa
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Es. Ingresso su TF 1H su supporto con SL sotto swing..."
                    className="w-full px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                  />
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#080E1B] text-[#A3B4CD] hover:text-[#F1F6FF]"
                  >
                    Annulla
                  </button>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    data-testid="save-journal-trade-btn"
                    className="gold-metallic-btn px-5 py-2 rounded-xl font-semibold text-xs"
                  >
                    {editingId ? 'Aggiorna Operazione' : 'Salva Operazione'}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};
