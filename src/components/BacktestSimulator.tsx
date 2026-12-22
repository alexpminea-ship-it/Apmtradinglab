import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Play,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  Activity,
  ShieldCheck,
  AlertTriangle,
  Award,
  BarChart3,
  Sliders,
  DollarSign,
  Layers,
} from 'lucide-react';
import type { AppLanguage, MarketAsset, SavedStrategy } from '../types/trading';
import { MARKET_ASSETS } from '../data/marketData';
import { BarReplaySimulator } from './BarReplaySimulator';

interface BacktestSimulatorProps {
  strategies: SavedStrategy[];
  assets?: MarketAsset[];
  lang: AppLanguage;
}

interface SimulatedTrade {
  tradeNum: number;
  isWin: boolean;
  pnlEur: number;
  balanceEur: number;
  peakEur: number;
  drawdownPct: number;
}

export const BacktestSimulator: React.FC<BacktestSimulatorProps> = ({
  strategies,
  assets,
  lang,
}) => {
  const [subTab, setSubTab] = useState<'montecarlo' | 'barreplay'>('montecarlo');
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>(
    strategies[0]?.id ?? 'custom'
  );
  const [initialCapital, setInitialCapital] = useState<number>(5000);
  const [winRatePct, setWinRatePct] = useState<number>(55);
  const [rrRatio, setRrRatio] = useState<number>(2.2);
  const [riskPct, setRiskPct] = useState<number>(1.5);
  const [tradeCount, setTradeCount] = useState<number>(50);
  const [feePerTrade, setFeePerTrade] = useState<number>(1.5);
  const [seed, setSeed] = useState<number>(1);
  const [hoveredTradeIdx, setHoveredTradeIdx] = useState<number | null>(null);

  // Sync inputs if user selects a pre-made strategy
  const handleSelectStrategy = (id: string) => {
    setSelectedStrategyId(id);
    const found = strategies.find((s) => s.id === id);
    if (found) {
      setRiskPct(found.riskPerTradePct);
      if (found.name.includes('ICT')) {
        setWinRatePct(52);
        setRrRatio(2.8);
      } else if (found.name.includes('London')) {
        setWinRatePct(56);
        setRrRatio(2.5);
      } else if (found.name.includes('Ribbon')) {
        setWinRatePct(50);
        setRrRatio(2.4);
      } else if (found.name.includes('Divergenza')) {
        setWinRatePct(58);
        setRrRatio(2.2);
      } else if (found.name.includes('Gold Momentum')) {
        setWinRatePct(54);
        setRrRatio(2.6);
      } else {
        setWinRatePct(55);
        setRrRatio(2.2);
      }
    }
  };

  // Run deterministic pseudo-random backtest simulation based on seed
  const simulationResults = useMemo(() => {
    let balance = initialCapital;
    let peak = initialCapital;
    let maxDrawdownEur = 0;
    let maxDrawdownPct = 0;

    let wins = 0;
    let losses = 0;
    let currentStreakWins = 0;
    let currentStreakLosses = 0;
    let maxStreakWins = 0;
    let maxStreakLosses = 0;

    let grossProfit = 0;
    let grossLoss = 0;

    const trades: SimulatedTrade[] = [];

    // Simple pseudo-random number generator using seed
    let s = seed * 16807;
    const nextRandom = () => {
      s = (s * 48271) % 2147483647;
      return (s & 2147483647) / 2147483647;
    };

    for (let i = 1; i <= tradeCount; i++) {
      const rand = nextRandom() * 100;
      const isWin = rand < winRatePct;
      const riskAmount = (balance * (riskPct / 100));

      let pnl = 0;
      if (isWin) {
        pnl = riskAmount * rrRatio - feePerTrade;
        wins++;
        currentStreakWins++;
        currentStreakLosses = 0;
        if (currentStreakWins > maxStreakWins) maxStreakWins = currentStreakWins;
        grossProfit += pnl;
      } else {
        pnl = -(riskAmount + feePerTrade);
        losses++;
        currentStreakLosses++;
        currentStreakWins = 0;
        if (currentStreakLosses > maxStreakLosses) maxStreakLosses = currentStreakLosses;
        grossLoss += Math.abs(pnl);
      }

      balance = Math.max(0, balance + pnl);
      if (balance > peak) peak = balance;

      const ddEur = peak - balance;
      const ddPct = peak > 0 ? (ddEur / peak) * 100 : 0;
      if (ddEur > maxDrawdownEur) maxDrawdownEur = ddEur;
      if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

      trades.push({
        tradeNum: i,
        isWin,
        pnlEur: pnl,
        balanceEur: balance,
        peakEur: peak,
        drawdownPct: ddPct,
      });

      if (balance <= 0) break; // Ruin
    }

    const netProfitEur = balance - initialCapital;
    const returnPct = initialCapital > 0 ? (netProfitEur / initialCapital) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99 : 0;
    const actualWinRate = trades.length > 0 ? (wins / trades.length) * 100 : 0;
    const expectedValue = trades.length > 0 ? netProfitEur / trades.length : 0;

    // Approximated Risk of Ruin based on Kelly formula & R:R
    const edge = (winRatePct / 100) * rrRatio - (1 - winRatePct / 100);
    const riskOfRuinPct =
      edge <= 0
        ? 100
        : Math.min(100, Math.max(0.01, Math.exp((-2 * edge * initialCapital) / (riskPct * 100))));

    return {
      trades,
      finalBalance: balance,
      netProfitEur,
      returnPct,
      profitFactor,
      maxDrawdownEur,
      maxDrawdownPct,
      wins,
      losses,
      maxStreakWins,
      maxStreakLosses,
      actualWinRate,
      expectedValue,
      riskOfRuinPct,
    };
  }, [initialCapital, winRatePct, rrRatio, riskPct, tradeCount, feePerTrade, seed]);

  // Equity Chart Calculations
  const chartW = 700;
  const chartH = 220;
  const padL = 60;
  const padR = 25;
  const padT = 20;
  const padB = 30;

  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const allBalances = [initialCapital, ...simulationResults.trades.map((t) => t.balanceEur)];
  const minBal = Math.min(...allBalances) * 0.96;
  const maxBal = Math.max(...allBalances) * 1.04;
  const rangeBal = maxBal - minBal || 1;

  const getX = (idx: number) => padL + (idx / simulationResults.trades.length) * innerW;
  const getY = (val: number) => padT + innerH - ((val - minBal) / rangeBal) * innerH;

  const points = simulationResults.trades.map((t, idx) => ({
    x: getX(idx + 1),
    y: getY(t.balanceEur),
    ...t,
  }));

  const pathD = `M ${getX(0)} ${getY(initialCapital)} ` + points.map((p) => `L ${p.x} ${p.y}`).join(' ');
  const areaD =
    `${pathD} L ${getX(simulationResults.trades.length)} ${padT + innerH} L ${getX(0)} ${
      padT + innerH
    } Z`;

  const isNetPositive = simulationResults.netProfitEur >= 0;

  return (
    <div className="space-y-6">
      {/* Top Sub-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-2.5 rounded-2xl bg-[#090A0F] border border-[#59F6DB]/20">
        <div className="inline-flex rounded-xl bg-[#060A14] p-1 border border-[#59F6DB]/15">
          <button
            type="button"
            onClick={() => setSubTab('montecarlo')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
              subTab === 'montecarlo'
                ? 'gold-metallic-btn font-bold'
                : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Monte Carlo & Statistiche</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('barreplay')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
              subTab === 'barreplay'
                ? 'gold-metallic-btn font-bold'
                : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
            }`}
          >
            <Play className="h-4 w-4" />
            <span>Bar Replay (Manuale)</span>
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#59F6DB]/25 text-[#59F6DB]">SIMULAZIONE</span>
          </button>
        </div>

        {subTab === 'montecarlo' && (
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="min-h-[38px] px-4 py-1.5 rounded-xl gold-metallic-btn font-semibold text-xs flex items-center justify-center gap-2 shrink-0 shadow-md"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? 'Run New Seed'
                : lang === 'es'
                ? 'Nueva Simulación'
                : 'Nuova Simulazione'}
            </span>
          </button>
        )}
      </div>

      {/* Mandatory Backtest / Simulation Separation Banner */}
      <div className="rounded-xl bg-[#0B0C10] border border-[#59F6DB]/30 px-4 py-3 text-[11px] sm:text-xs text-[#A3B4CD] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[#59F6DB]/20 border border-[#59F6DB]/40 text-[#59F6DB] font-mono font-bold text-[10px] uppercase">
            BACKTEST / SIMULAZIONE
          </span>
          <span>
            Separato dal demo su dati reali · Campione: <strong className="text-[#F1F6FF] font-mono">{tradeCount} trade simulati</strong> · Costi/Spread/Slippage inclusi: <strong className="text-[#F1F6FF] font-mono">{feePerTrade.toFixed(2)} € / trade</strong> (slippage extra di mercato non modellato).
          </span>
        </div>
        <span className="text-[11px] text-[#8EA2BF] font-mono">
          Soldi finti · Nessuna garanzia di risultati futuri
        </span>
      </div>

      {subTab === 'barreplay' ? (
        <BarReplaySimulator assets={assets && assets.length > 0 ? assets : MARKET_ASSETS} lang={lang} />
      ) : (
        <div className="space-y-6">

      {/* Simulator Controls & Settings Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Configuration Form (5 cols) */}
        <div className="lg:col-span-5 obsidian-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#59F6DB]/15">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F6FF]">
              <Sliders className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Backtest Parameters'
                  : lang === 'es'
                  ? 'Parámetros del Backtest'
                  : 'Parametri del Backtest'}
              </span>
            </div>
            <span className="text-xs font-mono text-[#59F6DB]">
              Seed #{seed}
            </span>
          </div>

          {/* Strategy Preset Selector */}
          <div>
            <label className="text-xs font-medium text-[#8EA2BF] block mb-1">
              {lang === 'en'
                ? 'Preset Strategy'
                : lang === 'es'
                ? 'Estrategia Predefinida'
                : 'Strategia Predefinita'}
            </label>
            <select
              value={selectedStrategyId}
              onChange={(e) => handleSelectStrategy(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/25 text-xs text-[#F1F6FF] font-mono focus:border-[#59F6DB] outline-none"
            >
              {strategies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.market} - {s.timeframe})
                </option>
              ))}
              <option value="custom">
                {lang === 'en' ? 'Custom Parameters' : lang === 'es' ? 'Parámetros Personalizados' : 'Parametri Personalizzati'}
              </option>
            </select>
          </div>

          {/* Initial Capital & Number of Trades */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#8EA2BF] block mb-1">
                {lang === 'en' ? 'Capital (€)' : lang === 'es' ? 'Capital (€)' : 'Capitale (€)'}
              </label>
              <input
                type="number"
                min={50}
                step={50}
                value={initialCapital}
                onChange={(e) => setInitialCapital(Math.max(10, Number(e.target.value) || 0))}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/25 text-xs font-mono text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#8EA2BF] block mb-1">
                {lang === 'en' ? 'Trades' : lang === 'es' ? 'Operaciones' : 'N. Operazioni'}
              </label>
              <select
                value={tradeCount}
                onChange={(e) => setTradeCount(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/25 text-xs font-mono text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
              >
                <option value={25}>25 trade</option>
                <option value={50}>50 trade</option>
                <option value={100}>100 trade</option>
                <option value={200}>200 trade</option>
              </select>
            </div>
          </div>

          {/* Win Rate Slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8EA2BF]">
                {lang === 'en' ? 'Target Win Rate' : lang === 'es' ? 'Tasa de Acierto' : 'Win Rate Stimato'}
              </span>
              <span className="font-mono font-bold text-[#59F6DB]">{winRatePct}%</span>
            </div>
            <input
              type="range"
              min={35}
              max={80}
              value={winRatePct}
              onChange={(e) => setWinRatePct(Number(e.target.value))}
              className="w-full accent-[#59F6DB] cursor-pointer"
            />
          </div>

          {/* R:R Ratio Slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8EA2BF]">
                {lang === 'en' ? 'Average R:R Ratio' : lang === 'es' ? 'Ratio R:R Medio' : 'Rapporto R:R Medio'}
              </span>
              <span className="font-mono font-bold text-[#59F6DB]">1 : {rrRatio.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={4.0}
              step={0.1}
              value={rrRatio}
              onChange={(e) => setRrRatio(Number(e.target.value))}
              className="w-full accent-[#59F6DB] cursor-pointer"
            />
          </div>

          {/* Risk Per Trade % Slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8EA2BF]">
                {lang === 'en' ? 'Risk Per Trade' : lang === 'es' ? 'Riesgo por Operación' : 'Rischio per Trade'}
              </span>
              <span className="font-mono font-bold text-[#59F6DB]">{riskPct.toFixed(1)}%</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={4.0}
              step={0.25}
              value={riskPct}
              onChange={(e) => setRiskPct(Number(e.target.value))}
              className="w-full accent-[#59F6DB] cursor-pointer"
            />
          </div>

          {/* Slippage & Fee per Trade */}
          <div>
            <label className="text-xs font-medium text-[#8EA2BF] block mb-1">
              {lang === 'en'
                ? 'Estimated Spread & Fees (€/trade)'
                : lang === 'es'
                ? 'Comisiones y Spread estimados (€/trade)'
                : 'Commissioni & Spread Stimati (€/trade)'}
            </label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={feePerTrade}
              onChange={(e) => setFeePerTrade(Math.max(0, Number(e.target.value) || 0))}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/25 text-xs font-mono text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
            />
          </div>
        </div>

        {/* Right: Performance Metrics & Interactive Equity Curve (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* 6 Key Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {/* 1: Final Balance */}
            <div className="obsidian-panel rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#8EA2BF] tracking-wider block">
                {lang === 'en' ? 'Final Balance' : lang === 'es' ? 'Saldo Final' : 'Capitale Finale'}
              </span>
              <div className="font-mono text-lg font-bold text-[#F1F6FF] mt-1 tabular-nums">
                € {simulationResults.finalBalance.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className={`font-mono text-xs font-semibold mt-0.5 ${isNetPositive ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                {isNetPositive ? '+' : ''}{simulationResults.returnPct.toFixed(1)}% (€ {simulationResults.netProfitEur >= 0 ? '+' : ''}{simulationResults.netProfitEur.toFixed(2)})
              </div>
            </div>

            {/* 2: Profit Factor */}
            <div className="obsidian-panel rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#8EA2BF] tracking-wider block">
                {lang === 'en' ? 'Profit Factor' : lang === 'es' ? 'Factor de Beneficio' : 'Profit Factor'}
              </span>
              <div className="font-mono text-lg font-bold text-[#59F6DB] mt-1 tabular-nums">
                {simulationResults.profitFactor >= 99 ? '∞' : simulationResults.profitFactor.toFixed(2)}
              </div>
              <div className="text-[10px] text-[#8EA2BF] mt-0.5">
                {simulationResults.profitFactor >= 1.5
                  ? (lang === 'en' ? 'Strong Edge' : lang === 'es' ? 'Ventaja Sólida' : 'Vantaggio Solido')
                  : (lang === 'en' ? 'Moderate' : lang === 'es' ? 'Moderado' : 'Marginale')}
              </div>
            </div>

            {/* 3: Max Drawdown */}
            <div className="obsidian-panel rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#EF4444] tracking-wider block">
                {lang === 'en' ? 'Max Drawdown' : lang === 'es' ? 'Máx. Drawdown' : 'Max Drawdown'}
              </span>
              <div className="font-mono text-lg font-bold text-[#FF8AA3] mt-1 tabular-nums">
                -{simulationResults.maxDrawdownPct.toFixed(1)}%
              </div>
              <div className="text-[10px] font-mono text-[#8EA2BF] mt-0.5">
                -€ {simulationResults.maxDrawdownEur.toFixed(2)} · {lang === 'en' ? 'from equity peak' : lang === 'es' ? 'desde pico de equity' : 'dal picco di equity'}
              </div>
            </div>

            {/* 4: Win/Loss Ratio */}
            <div className="obsidian-panel rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#8EA2BF] tracking-wider block">
                {lang === 'en' ? 'Trades Realized' : lang === 'es' ? 'Aciertos / Fallos' : 'Win / Loss'}
              </span>
              <div className="font-mono text-lg font-bold text-[#F1F6FF] mt-1 tabular-nums">
                {simulationResults.wins}W / {simulationResults.losses}L
              </div>
              <div className="text-[10px] font-mono text-[#59F6DB] mt-0.5">
                {simulationResults.actualWinRate.toFixed(1)}% effettivo
              </div>
            </div>

            {/* 5: Consecutive Streaks */}
            <div className="obsidian-panel rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#8EA2BF] tracking-wider block">
                {lang === 'en' ? 'Max Streaks' : lang === 'es' ? 'Rachas Máximas' : 'Strisce Max'}
              </span>
              <div className="font-mono text-sm font-semibold text-[#F1F6FF] mt-1.5 flex items-center justify-between">
                <span className="text-[#22C55E]">Max Win: {simulationResults.maxStreakWins}</span>
                <span className="text-[#EF4444]">Max Loss: {simulationResults.maxStreakLosses}</span>
              </div>
              <div className="text-[10px] text-[#8EA2BF] mt-0.5">
                {lang === 'en' ? 'Stress resilience' : lang === 'es' ? 'Prueba de estrés' : 'Resilienza psicologica'}
              </div>
            </div>

            {/* 6: Expected Value per Trade */}
            <div className="obsidian-panel rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#59F6DB] tracking-wider block">
                {lang === 'en' ? 'Expectancy / Trade' : lang === 'es' ? 'Esperanza / Trade' : 'Aspettativa / Trade'}
              </span>
              <div className={`font-mono text-lg font-bold mt-1 tabular-nums ${simulationResults.expectedValue >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                {simulationResults.expectedValue >= 0 ? '+' : ''}€ {simulationResults.expectedValue.toFixed(2)}
              </div>
              <div className="text-[10px] font-mono text-[#8EA2BF] mt-0.5">
                Rovina: {simulationResults.riskOfRuinPct < 0.1 ? '< 0.1%' : `${simulationResults.riskOfRuinPct.toFixed(1)}%`}
              </div>
            </div>
          </div>

          {/* Interactive SVG Equity Curve */}
          <div className="obsidian-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[#F1F6FF]">
                  {lang === 'en' ? 'Simulated Equity Growth Curve' : lang === 'es' ? 'Curva de Crecimiento del Capital' : 'Curva di Crescita dell’Equity'}
                </span>
              </div>
              {hoveredTradeIdx !== null && (
                <div className="text-xs font-mono text-[#59F6DB]">
                  Trade #{simulationResults.trades[hoveredTradeIdx]?.tradeNum}: € {simulationResults.trades[hoveredTradeIdx]?.balanceEur.toFixed(2)} ({simulationResults.trades[hoveredTradeIdx]?.isWin ? '+Win' : '-Loss'})
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-56 rounded-xl bg-[#060A14] border border-[#59F6DB]/15"
              >
                <defs>
                  <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#59F6DB" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#59F6DB" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Baseline (Initial Capital) */}
                <line
                  x1={padL}
                  y1={getY(initialCapital)}
                  x2={chartW - padR}
                  y2={getY(initialCapital)}
                  stroke="#8EA2BF"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={padL + 6}
                  y={getY(initialCapital) - 4}
                  fill="#8EA2BF"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  Start: €{initialCapital}
                </text>

                {/* Area under curve */}
                <path d={areaD} fill="url(#equityGrad)" />

                {/* Main Equity Line */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={isNetPositive ? '#59F6DB' : '#EF4444'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Interactive Points on Hover */}
                {points.map((p, idx) => (
                  <circle
                    key={p.tradeNum}
                    cx={p.x}
                    cy={p.y}
                    r={hoveredTradeIdx === idx ? 6 : 2.5}
                    fill={p.isWin ? '#22C55E' : '#EF4444'}
                    stroke="#060A14"
                    strokeWidth="1.5"
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setHoveredTradeIdx(idx)}
                    onMouseLeave={() => setHoveredTradeIdx(null)}
                  />
                ))}

                {/* Y-Axis Value Labels */}
                <text
                  x={padL - 8}
                  y={padT + 10}
                  textAnchor="end"
                  fill="#8EA2BF"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  €{Math.round(maxBal)}
                </text>
                <text
                  x={padL - 8}
                  y={padT + innerH}
                  textAnchor="end"
                  fill="#8EA2BF"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  €{Math.round(minBal)}
                </text>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Trade Log Table */}
      <div className="obsidian-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#59F6DB]/15">
          <h4 className="text-sm font-semibold text-[#F1F6FF]">
            {lang === 'en' ? 'Backtest Simulation Log (Last 15 Trades)' : lang === 'es' ? 'Registro de Simulación (Últimos 15 Trades)' : 'Registro Trade Simulati (Ultimi 15 trade)'}
          </h4>
          <span className="text-xs text-[#8EA2BF]">
            {simulationResults.trades.length} trade totali simulati
          </span>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#59F6DB]/15 text-[#8EA2BF]">
                <th className="py-2 px-3">#</th>
                <th className="py-2 px-3">{lang === 'en' ? 'Outcome' : lang === 'es' ? 'Resultado' : 'Esito'}</th>
                <th className="py-2 px-3">{lang === 'en' ? 'P&L (€)' : lang === 'es' ? 'P&L (€)' : 'P&L (€)'}</th>
                <th className="py-2 px-3">{lang === 'en' ? 'Balance (€)' : lang === 'es' ? 'Saldo (€)' : 'Saldo (€)'}</th>
                <th className="py-2 px-3">{lang === 'en' ? 'Drawdown' : lang === 'es' ? 'Drawdown' : 'Drawdown'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {simulationResults.trades.slice(-15).reverse().map((t) => (
                <tr key={t.tradeNum} className="hover:bg-white/[0.02]">
                  <td className="py-2 px-3 text-[#F1F6FF]">Trade #{t.tradeNum}</td>
                  <td className="py-2 px-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${t.isWin ? 'bg-[#22C55E]/15 text-[#57EDC4]' : 'bg-[#EF4444]/15 text-[#FF8AA3]'}`}>
                      {t.isWin ? 'TAKE PROFIT' : 'STOP LOSS'}
                    </span>
                  </td>
                  <td className={`py-2 px-3 font-semibold ${t.pnlEur >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                    {t.pnlEur >= 0 ? '+' : ''}€ {t.pnlEur.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-[#F1F6FF]">
                    € {t.balanceEur.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-[#8EA2BF]">
                    {t.drawdownPct > 0 ? `-${t.drawdownPct.toFixed(1)}%` : '0% (Peak)'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </div>
      )}
    </div>
  );
};
