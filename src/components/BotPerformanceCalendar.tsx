import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import type { AppLanguage, OwnerBotTrade } from '../types/trading';
import {
  buildMonthlyCalendarGrid,
  getBotTradeCalendarDateKey,
  mapBotTradesToCalendarEntries,
} from '../utils/calculations';

interface BotPerformanceCalendarProps {
  trades: OwnerBotTrade[];
  lang: AppLanguage;
  realizedPnlEur?: number;
}

function formatMonthLabel(year: number, monthIndex: number, lang: AppLanguage): string {
  try {
    const d = new Date(Date.UTC(year, monthIndex, 1));
    const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'it-IT';
    return d.toLocaleString(locale, { month: 'long', year: 'numeric' });
  } catch {
    return `${monthIndex + 1}/${year}`;
  }
}

function formatCompactEurCell(val: number): string {
  const sign = val >= 0 ? '+' : '-';
  const abs = Math.abs(val);
  if (abs >= 100) return `${sign}${Math.round(abs)}€`;
  return `${sign}${abs.toFixed(1)}€`;
}

function formatCompactPipsCell(val: number): string {
  const sign = val >= 0 ? '+' : '-';
  const abs = Math.abs(val);
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(1)}k`;
  return `${sign}${Math.round(abs)}p`;
}

export const BotPerformanceCalendar: React.FC<BotPerformanceCalendarProps> = ({
  trades,
  lang,
  realizedPnlEur,
}) => {
  const [calYear, setCalYear] = useState<number>(() => new Date().getUTCFullYear());
  const [calMonth, setCalMonth] = useState<number>(() => new Date().getUTCMonth());
  const [selectedDayFilter, setSelectedDayFilter] = useState<string | null>(null);

  const shiftMonth = (delta: number) => {
    let nextM = calMonth + delta;
    let nextY = calYear;
    if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    } else if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    }
    setCalMonth(nextM);
    setCalYear(nextY);
  };

  const closedJournalEntries = useMemo(
    () => mapBotTradesToCalendarEntries(trades),
    [trades]
  );

  const calendarSummary = useMemo(
    () => buildMonthlyCalendarGrid(closedJournalEntries, calYear, calMonth),
    [closedJournalEntries, calYear, calMonth]
  );

  const monthStats = useMemo(() => {
    const wins = calendarSummary.cells
      .filter((c) => c.inCurrentMonth)
      .reduce((acc, c) => acc + c.winsCount, 0);
    const losses = calendarSummary.cells
      .filter((c) => c.inCurrentMonth)
      .reduce((acc, c) => acc + c.lossesCount, 0);
    const openTrades = trades.filter((t) => t.status === 'OPEN').length;
    const totalClosedAllTime = closedJournalEntries.reduce(
      (acc, tr) => acc + tr.pnlEur,
      0
    );
    const hasReconciliationGap =
      typeof realizedPnlEur === 'number' &&
      Math.abs(totalClosedAllTime - realizedPnlEur) > 1.5;

    return {
      wins,
      losses,
      openTrades,
      totalClosedAllTime: Number(totalClosedAllTime.toFixed(2)),
      hasReconciliationGap,
    };
  }, [calendarSummary.cells, trades, closedJournalEntries, realizedPnlEur]);

  const weekdays =
    lang === 'en'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : lang === 'es'
        ? ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
        : ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

  const todayIso = new Date().toISOString().slice(0, 10);

  const selectedDayTrades = useMemo(() => {
    if (!selectedDayFilter) return [];
    return trades
      .filter((tr) => getBotTradeCalendarDateKey(tr) === selectedDayFilter)
      .sort((a, b) =>
        (b.closedAtIso || b.openedAtIso).localeCompare(a.closedAtIso || a.openedAtIso)
      );
  }, [trades, selectedDayFilter]);

  return (
    <div className="obsidian-panel rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-[#59F6DB]/15">
        <div className="flex items-start gap-3">
          <CalendarDays className="h-5 w-5 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-[#F1F6FF]">
              {lang === 'en'
                ? 'Bot Monthly Realized Performance'
                : lang === 'es'
                  ? 'Calendario Mensual Realizado del Bot'
                  : 'Calendario Mensile Realizzato Bot'}
            </h3>
            <p className="text-[11px] text-[#8EA2BF]">
              {lang === 'en'
                ? 'Closed executions by settlement date (TP, SL & autonomous profit/defense closes).'
                : lang === 'es'
                  ? 'Operaciones cerradas por fecha de cierre (TP, SL y cierres autónomos).'
                  : 'Operazioni chiuse per data di chiusura (TP, SL e chiusure autonome profit/difesa).'}
            </p>
          </div>
        </div>

        {/* Month Controls + Summary */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
            <span
              className={`px-2.5 py-1 rounded-lg border font-semibold ${
                calendarSummary.monthPnlEur >= 0
                  ? 'bg-[#22C55E]/10 border-[#22C55E]/30 text-[#4ADE80]'
                  : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#FF8AA3]'
              }`}
            >
              {calendarSummary.monthPnlEur >= 0 ? '+' : ''}
              {calendarSummary.monthPnlEur.toFixed(2)} €
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#080E1B] border border-[#59F6DB]/20 text-[#59F6DB]">
              {calendarSummary.monthPips >= 0 ? '+' : ''}
              {calendarSummary.monthPips.toFixed(1)} pips
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#080E1B] border border-[#59F6DB]/20 text-[#8EA2BF]">
              <span className="text-[#4ADE80]">{monthStats.wins}W</span> /{' '}
              <span className="text-[#FF8AA3]">{monthStats.losses}L</span> · WR{' '}
              <strong className="text-[#F1F6FF]">{calendarSummary.winRatePct}%</strong>
              <span className="hidden sm:inline text-[#8EA2BF]">
                {' '}
                ({calendarSummary.greenDays}g+/{calendarSummary.redDays}g-)
              </span>
            </span>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-[#080E1B] p-1 border border-[#59F6DB]/20">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#8EA2BF] hover:text-[#F1F6FF] hover:bg-white/[0.04]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="px-2 text-xs font-semibold text-[#59F6DB] min-w-[116px] text-center capitalize">
              {formatMonthLabel(calYear, calMonth, lang)}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#8EA2BF] hover:text-[#F1F6FF] hover:bg-white/[0.04]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {monthStats.hasReconciliationGap && typeof realizedPnlEur === 'number' && (
        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/20 px-3 py-2 text-[11px] text-[#8EA2BF] flex flex-wrap items-center justify-between gap-2">
          <span>
            {lang === 'en'
              ? `Archived trade log sum: ${monthStats.totalClosedAllTime >= 0 ? '+' : ''}${monthStats.totalClosedAllTime.toFixed(2)} € · Account Realized P&L: ${realizedPnlEur >= 0 ? '+' : ''}${realizedPnlEur.toFixed(2)} €`
              : `Storico trade registrati: ${monthStats.totalClosedAllTime >= 0 ? '+' : ''}${monthStats.totalClosedAllTime.toFixed(2)} € · P&L Realizzato Conto: ${realizedPnlEur >= 0 ? '+' : ''}${realizedPnlEur.toFixed(2)} €`}
          </span>
          {monthStats.openTrades > 0 && (
            <span className="font-mono text-[#59F6DB]">
              {monthStats.openTrades} {lang === 'en' ? 'open (floating excl.)' : 'aperte (escl. flottante)'}
            </span>
          )}
        </div>
      )}

      {/* 7-column Grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {weekdays.map((wd) => (
          <div
            key={wd}
            className="text-center text-[10px] font-mono uppercase tracking-wider text-[#8EA2BF] py-1"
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
              className={`min-h-[62px] sm:min-h-[78px] p-1 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-all ${
                !cell.inCurrentMonth
                  ? 'opacity-35 bg-[#060A14]/50 border-white/[0.04]'
                  : isSelected
                    ? 'bg-[#59F6DB]/18 border-[#59F6DB] ring-1 ring-[#59F6DB]/60'
                    : hasTrades && isPos
                      ? 'bg-[#22C55E]/10 border-[#22C55E]/35 hover:border-[#22C55E]/60'
                      : hasTrades && isNeg
                        ? 'bg-[#EF4444]/10 border-[#EF4444]/35 hover:border-[#EF4444]/60'
                        : hasTrades
                          ? 'bg-[#59F6DB]/10 border-[#59F6DB]/30'
                          : 'bg-[#080E1B] border-[#59F6DB]/10 hover:border-[#59F6DB]/30'
              }`}
            >
              <div className="flex items-center justify-between gap-0.5 w-full">
                <span
                  className={`text-[10px] sm:text-[11px] font-mono font-semibold leading-none ${
                    isToday
                      ? 'px-1 py-0.5 rounded bg-[#59F6DB] text-[#060A14]'
                      : 'text-[#F1F6FF]'
                  }`}
                >
                  {cell.dayNumber}
                </span>
                {hasTrades && (
                  <span className="text-[8px] sm:text-[9px] font-mono text-[#59F6DB]/90 tabular-nums leading-none shrink-0">
                    {cell.tradesCount}t
                  </span>
                )}
              </div>

              {hasTrades ? (
                <div className="space-y-0.5 mt-1 w-full">
                  <div
                    className={`text-[9px] sm:text-xs font-mono font-bold leading-tight tabular-nums tracking-tight sm:tracking-normal ${
                      cell.netPnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                    }`}
                  >
                    {formatCompactEurCell(cell.netPnlEur)}
                  </div>
                  <div className="text-[8px] sm:text-[10px] font-mono text-[#8EA2BF] tabular-nums leading-none">
                    {formatCompactPipsCell(cell.netPips)}
                  </div>
                </div>
              ) : (
                <span className="text-[9px] text-[#8EA2BF]/40">—</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Trades Drilldown */}
      {selectedDayFilter && (
        <div className="p-4 rounded-xl bg-[#060A14] border border-[#59F6DB]/30 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#59F6DB]">
              {lang === 'en' ? 'Bot Executions on ' : 'Esecuzioni Bot del '}
              {selectedDayFilter} ({selectedDayTrades.length})
            </span>
            <button
              type="button"
              onClick={() => setSelectedDayFilter(null)}
              className="text-xs text-[#8EA2BF] hover:text-[#F1F6FF]"
            >
              ✕ {lang === 'en' ? 'Close' : 'Chiudi'}
            </button>
          </div>

          {selectedDayTrades.length === 0 ? (
            <p className="text-xs text-[#8EA2BF]">
              {lang === 'en'
                ? 'No bot trades recorded on this date.'
                : 'Nessuna operazione registrata dal bot in questa data.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {selectedDayTrades.map((tr, idx) => {
                const timeIso = tr.status !== 'OPEN' ? tr.closedAtIso || tr.openedAtIso : tr.openedAtIso;
                const hhmm = timeIso ? timeIso.slice(11, 16) : '';
                return (
                  <div
                    key={`${tr.id}-${idx}`}
                    className="p-2.5 rounded-lg bg-[#080E1B] border border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          tr.direction === 'Rialzista'
                            ? 'bg-[#22C55E]/20 text-[#57EDC4]'
                            : 'bg-[#EF4444]/20 text-[#FF8AA3]'
                        }`}
                      >
                        {tr.direction === 'Rialzista' ? 'BUY' : 'SELL'}
                      </span>
                      <span className="font-bold text-[#F1F6FF]">{tr.symbol}</span>
                      <span className="text-[#8EA2BF] text-[11px]">
                        {tr.lots}L · {tr.status === 'OPEN' ? 'OPEN' : tr.status === 'TP_HIT' ? 'TP' : tr.status === 'SL_HIT' ? 'SL' : 'CLOSE'}
                      </span>
                      {hhmm && <span className="text-[10px] text-[#8EA2BF]">{hhmm}</span>}
                    </div>
                    <div
                      className={`font-bold tabular-nums ${
                        tr.pnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                      }`}
                    >
                      {tr.pnlEur >= 0 ? '+' : ''}
                      {tr.pnlEur.toFixed(2)} € ({tr.pips >= 0 ? '+' : ''}
                      {tr.pips}p)
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
