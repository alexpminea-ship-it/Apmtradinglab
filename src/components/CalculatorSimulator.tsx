import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { BarChart3, Calculator, RefreshCw } from 'lucide-react';
import type { AppLanguage, MarketAsset } from '../types/trading';
import { getTranslations, tMarket } from '../i18n/translations';
import {
  calculatePositionSize,
  getPipSize,
  getQuoteToEurRate,
  runTradeSimulation,
} from '../utils/calculations';

interface CalculatorSimulatorProps {
  assets: MarketAsset[];
  selectedAsset: MarketAsset;
  lang: AppLanguage;
}

const CAPITAL_PRESETS = [10, 50, 100, 500, 1000, 5000];

export const CalculatorSimulator: React.FC<CalculatorSimulatorProps> = ({
  assets,
  selectedAsset,
  lang,
}) => {
  const t = getTranslations(lang);
  const [assetSymbol, setAssetSymbol] = useState<string>(selectedAsset.symbol);
  const currentAsset = useMemo(
    () => assets.find((a) => a.symbol === assetSymbol) ?? selectedAsset,
    [assets, assetSymbol, selectedAsset]
  );

  const [capitalInput, setCapitalInput] = useState<string>('100');
  const [riskPctInput, setRiskPctInput] = useState<string>('1.5');
  const [entryInput, setEntryInput] = useState<string>(
    selectedAsset.price.toFixed(selectedAsset.decimals)
  );
  const [stopInput, setStopInput] = useState<string>(
    selectedAsset.invalidationLevel.toFixed(selectedAsset.decimals)
  );
  const [targetInput, setTargetInput] = useState<string>(
    selectedAsset.targetZone.toFixed(selectedAsset.decimals)
  );

  const [winRatePct, setWinRatePct] = useState<number>(48);
  const [avgRR, setAvgRR] = useState<number>(2.2);
  const [simSeed, setSimSeed] = useState<number>(42);
  const manualLevelsEditedRef = useRef(false);
  const prevSelectedSymbolRef = useRef(selectedAsset.symbol);

  useEffect(() => {
    if (prevSelectedSymbolRef.current !== selectedAsset.symbol) {
      prevSelectedSymbolRef.current = selectedAsset.symbol;
      manualLevelsEditedRef.current = false;
      setAssetSymbol(selectedAsset.symbol);
    }
  }, [selectedAsset.symbol]);

  useEffect(() => {
    if (manualLevelsEditedRef.current) return;
    setEntryInput(currentAsset.price.toFixed(currentAsset.decimals));
    setStopInput(currentAsset.invalidationLevel.toFixed(currentAsset.decimals));
    setTargetInput(currentAsset.targetZone.toFixed(currentAsset.decimals));
  }, [
    currentAsset.symbol,
    currentAsset.price,
    currentAsset.invalidationLevel,
    currentAsset.targetZone,
    currentAsset.decimals,
  ]);

  const handleAssetSwitch = (sym: string) => {
    manualLevelsEditedRef.current = false;
    setAssetSymbol(sym);
    const found = assets.find((a) => a.symbol === sym);
    if (found) {
      setEntryInput(found.price.toFixed(found.decimals));
      setStopInput(found.invalidationLevel.toFixed(found.decimals));
      setTargetInput(found.targetZone.toFixed(found.decimals));
    }
  };

  const capitalNum = Number(capitalInput);
  const riskPctNum = Number(riskPctInput);

  const posResult = useMemo(
    () =>
      calculatePositionSize({
        capitalEur: capitalNum,
        riskPct: riskPctNum,
        entryPrice: Number(entryInput),
        stopLossPrice: Number(stopInput),
        targetPrice: Number(targetInput),
        assetCategory: currentAsset.category,
        contractSize: currentAsset.contractSize,
        lang,
        quoteToEurRate: getQuoteToEurRate(currentAsset.symbol, assets),
        pipSize: getPipSize(currentAsset),
      }),
    [capitalNum, riskPctNum, entryInput, stopInput, targetInput, currentAsset, assets, lang]
  );

  const simResult = useMemo(
    () =>
      runTradeSimulation({
        initialCapital: Number.isFinite(capitalNum) && capitalNum > 0 ? capitalNum : 100,
        riskPct: Number.isFinite(riskPctNum) && riskPctNum > 0 ? riskPctNum : 1.5,
        winRatePct,
        avgRR,
        tradesCount: 50,
        seed: simSeed,
      }),
    [capitalNum, riskPctNum, winRatePct, avgRR, simSeed]
  );

  const chartW = 720;
  const chartH = 220;
  const padX = 48;
  const padY = 20;

  const { minEq, maxEq } = useMemo(() => {
    let mn = Infinity;
    let mx = -Infinity;
    simResult.points.forEach((p) => {
      if (p.capital < mn) mn = p.capital;
      if (p.capital > mx) mx = p.capital;
    });
    const span = mx - mn || 10;
    return { minEq: Math.max(0, mn - span * 0.12), maxEq: mx + span * 0.12 };
  }, [simResult.points]);

  const xEq = (idx: number) =>
    padX + (idx / 50) * (chartW - padX - 18);
  const yEq = (cap: number) =>
    padY + (1 - (cap - minEq) / (maxEq - minEq || 1)) * (chartH - padY * 2);

  const equityPath = simResult.points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xEq(p.tradeIndex).toFixed(1)} ${yEq(p.capital).toFixed(1)}`
    )
    .join(' ');

  const startCapitalSafe =
    Number.isFinite(capitalNum) && capitalNum > 0 ? capitalNum : 100;
  const baselineY = yEq(startCapitalSafe);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Panel 1: Position Size & R:R Calculator */}
        <section
          aria-label={t.calculator.ariaCalc}
          className="obsidian-panel rounded-xl p-5"
        >
          <div className="flex items-center gap-2.5 pb-4 border-b border-white/[0.08]">
            <Calculator
              className="h-5 w-5 text-[#59F6DB] shrink-0"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-lg font-semibold text-[#F1F6FF]">
                {t.calculator.title}
              </h2>
              <p className="text-xs text-[#A3B4CD]">
                {t.calculator.subtitle}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {/* Capital Presets */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="calc-capital"
                  className="text-xs font-medium text-[#A3B4CD]"
                >
                  {t.calculator.capitalLabel}
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  {CAPITAL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCapitalInput(String(preset))}
                      className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums transition-colors ${
                        Number(capitalInput) === preset
                          ? 'bg-[#59F6DB]/20 text-[#59F6DB] border border-[#59F6DB]/40'
                          : 'bg-[#080E1B] text-[#A3B4CD] hover:text-[#F1F6FF]'
                      }`}
                    >
                      {preset}€
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="calc-capital"
                type="number"
                min="1"
                step="any"
                value={capitalInput}
                onChange={(e) => setCapitalInput(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="calc-asset"
                  className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                >
                  {t.calculator.instrumentLabel}
                </label>
                <select
                  id="calc-asset"
                  value={currentAsset.symbol}
                  onChange={(e) => handleAssetSwitch(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                >
                  {assets.map((a) => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol} — {tMarket(a.category, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="calc-risk"
                  className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                >
                  {t.calculator.riskPctLabel}
                </label>
                <input
                  id="calc-risk"
                  type="number"
                  min="0.1"
                  max="100"
                  step="0.1"
                  value={riskPctInput}
                  onChange={(e) => setRiskPctInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="calc-entry"
                  className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                >
                  {t.calculator.entryLabel}
                </label>
                <input
                  id="calc-entry"
                  type="number"
                  step="any"
                  value={entryInput}
                  onChange={(e) => {
                    manualLevelsEditedRef.current = true;
                    setEntryInput(e.target.value);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div>
                <label
                  htmlFor="calc-stop"
                  className="block text-xs font-medium text-[#EF4444] mb-1.5"
                >
                  {t.calculator.stopLabel}
                </label>
                <input
                  id="calc-stop"
                  type="number"
                  step="any"
                  value={stopInput}
                  onChange={(e) => {
                    manualLevelsEditedRef.current = true;
                    setStopInput(e.target.value);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#EF4444]"
                />
              </div>

              <div>
                <label
                  htmlFor="calc-target"
                  className="block text-xs font-medium text-[#22C55E] mb-1.5"
                >
                  {t.calculator.targetLabel}
                </label>
                <input
                  id="calc-target"
                  type="number"
                  step="any"
                  value={targetInput}
                  onChange={(e) => {
                    manualLevelsEditedRef.current = true;
                    setTargetInput(e.target.value);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm font-mono tabular-nums text-[#F1F6FF] focus:outline-none focus:border-[#22C55E]"
                />
              </div>
            </div>

            {/* Output Summary */}
            {!posResult.valid ? (
              <div
                role="alert"
                className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-3 text-xs text-[#FF8AA3]"
              >
                {posResult.error}
              </div>
            ) : (
              <div className="pt-4 border-t border-white/[0.08] grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <div className="text-[11px] text-[#A3B4CD]">
                    {t.calculator.riskMoney}
                  </div>
                  <div className="text-lg font-mono font-semibold tabular-nums text-[#EF4444]">
                    {posResult.riskAmountEur.toFixed(2)} €
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#A3B4CD]">
                    {t.calculator.theoreticalRR}
                  </div>
                  <div className="text-lg font-mono font-semibold tabular-nums text-[#59F6DB]">
                    1 : {posResult.rrRatio.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#A3B4CD]">
                    {t.calculator.theoreticalPotential}
                  </div>
                  <div className="text-lg font-mono font-semibold tabular-nums text-[#22C55E]">
                    +{posResult.potentialProfitEur.toFixed(2)} €
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#A3B4CD]">
                    {t.calculator.sizeUnits}
                  </div>
                  <div className="text-sm font-mono font-semibold tabular-nums text-[#F1F6FF]">
                    {posResult.units < 1
                      ? posResult.units.toFixed(4)
                      : posResult.units.toFixed(2)}{' '}
                    u
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#A3B4CD]">
                    {t.calculator.lotsMicro}
                  </div>
                  <div className="text-sm font-mono font-semibold tabular-nums text-[#F1F6FF]">
                    {posResult.standardLots.toFixed(3)} ·{' '}
                    {posResult.microLots.toFixed(2)} mL
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#A3B4CD]">
                    {t.calculator.breakevenWR}
                  </div>
                  <div className="text-sm font-mono font-semibold tabular-nums text-[#F1F6FF]">
                    {posResult.breakevenWinRatePct.toFixed(1)}%
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-3 pt-3 border-t border-[#59F6DB]/10 grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-[10px] text-[#A3B4CD] uppercase">Pips Stop Loss</div>
                    <div className="font-mono font-semibold text-[#FF8AA3] tabular-nums">
                      -{posResult.stopPips ?? 0} pips
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#A3B4CD] uppercase">Pips Take Profit</div>
                    <div className="font-mono font-semibold text-[#4ADE80] tabular-nums">
                      +{posResult.targetPips ?? 0} pips
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#A3B4CD] uppercase">Valore Pip (Posizione)</div>
                    <div className="font-mono font-semibold text-[#59F6DB] tabular-nums">
                      {(posResult.positionPipValueEur ?? 0).toFixed(2)} €
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Panel 2: 50-Trade Statistical Simulator */}
        <section
          aria-label={t.calculator.ariaSim}
          className="obsidian-panel rounded-xl p-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <BarChart3
                className="h-5 w-5 text-[#59F6DB] shrink-0"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-lg font-semibold text-[#F1F6FF]">
                  {t.calculator.simTitle}
                </h2>
                <p className="text-xs text-[#A3B4CD]">
                  {t.calculator.simSubtitle}
                </p>
              </div>
            </div>
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => setSimSeed((s) => s + 17)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs font-medium text-[#59F6DB] hover:border-[#59F6DB] inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.calculator.newSequence}</span>
            </motion.button>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="sim-winrate" className="text-[#A3B4CD]">
                  {t.calculator.winRateLabel}
                </label>
                <span className="font-mono font-semibold tabular-nums text-[#F1F6FF]">
                  {winRatePct}%
                </span>
              </div>
              <input
                id="sim-winrate"
                type="range"
                min="20"
                max="80"
                step="1"
                value={winRatePct}
                onChange={(e) => setWinRatePct(Number(e.target.value))}
                className="w-full accent-[#59F6DB] h-2 bg-[#080E1B] rounded-lg"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="sim-rr" className="text-[#A3B4CD]">
                  {t.calculator.avgRRLabel}
                </label>
                <span className="font-mono font-semibold tabular-nums text-[#59F6DB]">
                  1 : {avgRR.toFixed(1)}
                </span>
              </div>
              <input
                id="sim-rr"
                type="range"
                min="0.8"
                max="4.5"
                step="0.1"
                value={avgRR}
                onChange={(e) => setAvgRR(Number(e.target.value))}
                className="w-full accent-[#59F6DB] h-2 bg-[#080E1B] rounded-lg"
              />
            </div>
          </div>

          {/* SVG Equity Curve */}
          <div className="mt-4 rounded-xl bg-[#080E1B] border border-white/[0.08] p-3">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto"
              role="img"
              aria-label={t.calculator.equityAria}
              data-testid="simulation-equity-svg"
            >
              {/* Baseline Initial Capital */}
              <line
                x1={padX}
                y1={baselineY}
                x2={chartW - 18}
                y2={baselineY}
                stroke="rgba(212,175,55,0.22)"
                strokeDasharray="4 4"
              />
              <text
                x={6}
                y={baselineY + 4}
                fill="#8EA2BF"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {startCapitalSafe.toFixed(0)}€
              </text>
              <text
                x={6}
                y={padY + 6}
                fill="#8EA2BF"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {maxEq.toFixed(0)}€
              </text>
              <text
                x={6}
                y={chartH - padY}
                fill="#8EA2BF"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {minEq.toFixed(0)}€
              </text>

              <motion.path
                key={`eq-${simSeed}-${winRatePct}-${avgRR}-${startCapitalSafe}`}
                initial={{ pathLength: 0, opacity: 0.45 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                d={equityPath}
                fill="none"
                stroke={
                  simResult.finalCapital >= startCapitalSafe
                    ? '#59F6DB'
                    : '#EF4444'
                }
                strokeWidth="2.4"
              />

              {/* End point */}
              <circle
                cx={xEq(50)}
                cy={yEq(simResult.finalCapital)}
                r="4"
                fill={
                  simResult.finalCapital >= startCapitalSafe
                    ? '#59F6DB'
                    : '#EF4444'
                }
              />
            </svg>
          </div>

          {/* Statistical Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 mt-4 border-t border-white/[0.08]">
            <div>
              <div className="text-[11px] text-[#A3B4CD]">
                {t.calculator.finalCapital}
              </div>
              <div
                className={`text-base font-mono font-semibold tabular-nums ${
                  simResult.finalCapital >= startCapitalSafe
                    ? 'text-[#22C55E]'
                    : 'text-[#EF4444]'
                }`}
              >
                {simResult.finalCapital.toFixed(2)} €
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#A3B4CD]">
                {t.calculator.netChange}
              </div>
              <div
                className={`text-base font-mono font-semibold tabular-nums ${
                  simResult.netReturnPct >= 0
                    ? 'text-[#22C55E]'
                    : 'text-[#EF4444]'
                }`}
              >
                {simResult.netReturnPct >= 0 ? '+' : ''}
                {simResult.netReturnPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#A3B4CD]">
                {t.calculator.maxDrawdown}
              </div>
              <div className="text-base font-mono font-semibold tabular-nums text-[#EF4444]">
                -{simResult.maxDrawdownPct.toFixed(1)}%
              </div>
              <div className="text-[10px] text-[#A3B4CD]">
                {lang === 'en' ? 'from equity peak' : lang === 'es' ? 'desde pico de equity' : 'dal picco di equity'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#A3B4CD]">
                {t.calculator.expectancy}
              </div>
              <div className="text-base font-mono font-semibold tabular-nums text-[#59F6DB]">
                {simResult.expectancyR >= 0 ? '+' : ''}
                {simResult.expectancyR.toFixed(2)}R
              </div>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-[#A3B4CD]">
            {t.calculator.simSummary(
              simResult.winsCount,
              simResult.lossesCount,
              simResult.maxConsecutiveLosses
            )}
          </p>
        </section>
      </div>
    </div>
  );
};
