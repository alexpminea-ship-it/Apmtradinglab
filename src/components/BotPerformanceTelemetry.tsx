import React, { useMemo } from 'react';
import { Award, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import type { AppLanguage, OwnerBotTrade } from '../types/trading';
import {
  computeBotSymbolBreakdown,
  type BotLiveMetrics,
} from '../utils/ownerBotEngine';

interface BotPerformanceTelemetryProps {
  lang: AppLanguage;
  metrics: BotLiveMetrics;
  trades: OwnerBotTrade[];
}

export const BotPerformanceTelemetry: React.FC<BotPerformanceTelemetryProps> = ({
  lang,
  metrics,
  trades,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  const symbolBreakdown = useMemo(
    () => computeBotSymbolBreakdown(trades).slice(0, 6),
    [trades]
  );

  const pfDisplay =
    metrics.closedTradesCount === 0
      ? '—'
      : metrics.profitFactor >= 99
        ? '∞'
        : metrics.profitFactor.toFixed(2);

  const rrDisplay =
    metrics.avgRealizedRR > 0 ? `1:${metrics.avgRealizedRR.toFixed(2)}` : '—';

  const streakLabel =
    metrics.currentStreak.type === 'WIN'
      ? `${metrics.currentStreak.count} ${isEn ? 'Wins' : isEs ? 'Ganadas' : 'Win'}`
      : metrics.currentStreak.type === 'LOSS'
        ? `${metrics.currentStreak.count} ${isEn ? 'Losses' : isEs ? 'Pérdidas' : 'Loss'}`
        : '—';

  return (
    <div className="space-y-3">
      {/* Single-Elevation Institutional Quality Strip */}
      <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-white/[0.06]">
        <div className="px-4 py-3">
          <div className="text-[11px] text-[#8EA2BF]">Profit Factor</div>
          <div
            className={`mt-1 text-base font-mono font-bold tabular-nums ${
              metrics.profitFactor >= 1.5
                ? 'text-[#4ADE80]'
                : metrics.profitFactor >= 1
                  ? 'text-[#59F6DB]'
                  : metrics.closedTradesCount > 0
                    ? 'text-[#FF8AA3]'
                    : 'text-[#F1F6FF]'
            }`}
          >
            {pfDisplay}
          </div>
          <div className="text-[10px] text-[#8EA2BF] font-mono tabular-nums mt-0.5">
            {isEn ? 'Best' : 'Max'} {metrics.bestTradeEur >= 0 ? '+' : ''}
            {metrics.bestTradeEur.toFixed(2)} €
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] text-[#8EA2BF]">
            {isEn ? 'Expectancy / Trade' : isEs ? 'Esperanza / Trade' : 'Aspettativa / Trade'}
          </div>
          <div
            className={`mt-1 text-base font-mono font-bold tabular-nums ${
              metrics.expectancyEur > 0
                ? 'text-[#4ADE80]'
                : metrics.expectancyEur < 0
                  ? 'text-[#FF8AA3]'
                  : 'text-[#F1F6FF]'
            }`}
          >
            {metrics.expectancyEur >= 0 ? '+' : ''}
            {metrics.expectancyEur.toFixed(2)} €
          </div>
          <div className="text-[10px] text-[#8EA2BF] font-mono tabular-nums mt-0.5">
            {isEn ? 'Worst' : 'Min'} {metrics.worstTradeEur.toFixed(2)} €
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] text-[#8EA2BF]">
            {isEn ? 'Realized R:R' : isEs ? 'R:R Realizado' : 'R:R Realizzato'}
          </div>
          <div className="mt-1 text-base font-mono font-bold tabular-nums text-[#F1F6FF]">
            {rrDisplay}
          </div>
          <div className="text-[10px] text-[#8EA2BF] font-mono tabular-nums mt-0.5">
            +{metrics.avgWinEur.toFixed(2)} € / -{metrics.avgLossEur.toFixed(2)} €
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="flex items-center justify-between text-[11px] text-[#8EA2BF]">
            <span>{isEn ? 'Open Risk Exposure' : 'Rischio Aperto'}</span>
            {metrics.protectedOpenCount > 0 && (
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#4ADE80] shrink-0"
                aria-hidden="true"
              />
            )}
          </div>
          <div
            className={`mt-1 text-base font-mono font-bold tabular-nums ${
              metrics.activeRiskPct >= 12
                ? 'text-[#FF8AA3]'
                : metrics.activeRiskPct > 0
                  ? 'text-[#59F6DB]'
                  : 'text-[#4ADE80]'
            }`}
          >
            {metrics.activeRiskEur.toFixed(2)} €{' '}
            <span className="text-xs font-normal text-[#8EA2BF]">
              ({metrics.activeRiskPct.toFixed(1)}%)
            </span>
          </div>
          <div className="text-[10px] text-[#8EA2BF] mt-0.5">
            {metrics.protectedOpenCount > 0
              ? isEn
                ? `${metrics.protectedOpenCount} trade at Breakeven`
                : `${metrics.protectedOpenCount} protetti a Breakeven`
              : isEn
                ? 'Live SL exposure'
                : 'Esposizione SL aperta'}
          </div>
        </div>

        <div className="px-4 py-3 col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-[11px] text-[#8EA2BF]">
            <span>{isEn ? 'Current Streak' : isEs ? 'Racha Actual' : 'Serie Attuale'}</span>
            {metrics.currentStreak.type === 'WIN' ? (
              <TrendingUp className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
            ) : metrics.currentStreak.type === 'LOSS' ? (
              <TrendingDown className="h-3.5 w-3.5 text-[#FF8AA3]" aria-hidden="true" />
            ) : (
              <Award className="h-3.5 w-3.5 text-[#8EA2BF]" aria-hidden="true" />
            )}
          </div>
          <div
            className={`mt-1 text-base font-mono font-bold tabular-nums ${
              metrics.currentStreak.type === 'WIN'
                ? 'text-[#4ADE80]'
                : metrics.currentStreak.type === 'LOSS'
                  ? 'text-[#FF8AA3]'
                  : 'text-[#F1F6FF]'
            }`}
          >
            {streakLabel}
          </div>
          <div className="text-[10px] text-[#8EA2BF] font-mono tabular-nums mt-0.5">
            DD {isEn ? 'Today' : 'Oggi'} -{metrics.dailyDrawdownPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Compact Per-Symbol Performance Leaderboard (only when closed history exists) */}
      {symbolBreakdown.length > 0 && (
        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/15 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F1F6FF]">
              {isEn
                ? 'Performance Breakdown by Instrument (Closed Demo Trades)'
                : isEs
                  ? 'Rendimiento por Instrumento (Demo Cerrados)'
                  : 'Rendimento per Strumento (Storico Demo Chiuso)'}
            </span>
            <span className="text-[11px] font-mono text-[#8EA2BF] tabular-nums">
              {symbolBreakdown.length} {isEn ? 'assets' : 'asset'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] text-[#8EA2BF]">
                  <th className="py-2 px-4 font-medium">Asset</th>
                  <th className="py-2 px-3 font-medium text-right">Trade</th>
                  <th className="py-2 px-3 font-medium text-right">Win Rate</th>
                  <th className="py-2 px-3 font-medium text-right">PF</th>
                  <th className="py-2 px-3 font-medium text-right">Pips</th>
                  <th className="py-2 px-4 font-medium text-right">P&amp;L Demo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04] font-mono tabular-nums">
                {symbolBreakdown.map((row) => (
                  <tr key={row.symbol} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-4 font-bold text-[#F1F6FF]">{row.symbol}</td>
                    <td className="py-2 px-3 text-right text-[#A3B4CD]">
                      {row.winsCount}/{row.tradesCount}
                    </td>
                    <td className="py-2 px-3 text-right text-[#F1F6FF]">
                      {row.winRatePct.toFixed(0)}%
                    </td>
                    <td className="py-2 px-3 text-right text-[#59F6DB]">
                      {row.profitFactor >= 99 ? '∞' : row.profitFactor.toFixed(2)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right ${
                        row.totalPips >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                      }`}
                    >
                      {row.totalPips >= 0 ? '+' : ''}
                      {row.totalPips.toFixed(1)}
                    </td>
                    <td
                      className={`py-2 px-4 text-right font-semibold ${
                        row.netPnlEur >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                      }`}
                    >
                      {row.netPnlEur >= 0 ? '+' : ''}
                      {row.netPnlEur.toFixed(2)} €
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
