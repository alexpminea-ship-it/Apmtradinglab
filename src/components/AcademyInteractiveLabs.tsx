import React, { useMemo, useState } from 'react';
import {
  CandlestickChart,
  Layers,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  ORDER_TYPE_SCENARIOS,
  TIMEFRAME_PRESETS,
  analyzeCandlestick,
  calculateRiskLab,
  type OrderTypeId,
  type TimeframePreset,
} from '../utils/academyLabMath';

type LabTab = 'grafico' | 'rischio' | 'ordini';

const CANDLE_PRESETS: Array<{
  id: string;
  label: string;
  o: number;
  h: number;
  l: number;
  c: number;
}> = [
  { id: 'bull', label: 'Impulso Long', o: 35, h: 86, l: 24, c: 76 },
  { id: 'bear', label: 'Impulso Short', o: 75, h: 84, l: 20, c: 30 },
  { id: 'hammer', label: 'Hammer', o: 68, h: 82, l: 16, c: 78 },
  { id: 'shooting', label: 'Shooting Star', o: 32, h: 88, l: 22, c: 24 },
  { id: 'doji', label: 'Doji', o: 52, h: 82, l: 20, c: 53 },
  { id: 'marubozu', label: 'Marubozu', o: 18, h: 86, l: 16, c: 84 },
];

export const AcademyInteractiveLabs: React.FC = () => {
  const [activeLab, setActiveLab] = useState<LabTab>('grafico');

  // Lab 1: Candlestick OHLC state (0..100 normalized scale)
  const [openVal, setOpenVal] = useState(35);
  const [highVal, setHighVal] = useState(86);
  const [lowVal, setLowVal] = useState(24);
  const [closeVal, setCloseVal] = useState(76);
  const [tfId, setTfId] = useState<TimeframePreset['id']>('1H');

  // Lab 2: Risk & Drawdown state
  const [capital, setCapital] = useState(10000);
  const [riskPct, setRiskPct] = useState(1.5);
  const [stopLossPips, setStopLossPips] = useState(20);
  const [rewardRatio, setRewardRatio] = useState(2);

  // Lab 3: Order types state
  const [orderType, setOrderType] = useState<OrderTypeId>('buy_limit');

  const candle = useMemo(
    () => analyzeCandlestick(openVal, highVal, lowVal, closeVal),
    [openVal, highVal, lowVal, closeVal]
  );

  const activeTimeframe = useMemo(
    () => TIMEFRAME_PRESETS.find((t) => t.id === tfId) ?? TIMEFRAME_PRESETS[2],
    [tfId]
  );

  const riskMetrics = useMemo(
    () =>
      calculateRiskLab({
        capital,
        riskPct,
        stopLossPips,
        pipValuePerLot: 10,
        rewardRatio,
      }),
    [capital, riskPct, stopLossPips, rewardRatio]
  );

  const activeOrder = useMemo(
    () =>
      ORDER_TYPE_SCENARIOS.find((s) => s.id === orderType) ??
      ORDER_TYPE_SCENARIOS[1],
    [orderType]
  );

  // SVG Y-mapper for 0..100 normalized price
  const mapCandleY = (v: number) => 200 - (v / 100) * 168 - 16;
  const bodyTop = mapCandleY(Math.max(candle.open, candle.close));
  const bodyBottom = mapCandleY(Math.min(candle.open, candle.close));
  const bodyHeight = Math.max(4, bodyBottom - bodyTop);
  const isBull = candle.direction === 'rialzista';
  const isBear = candle.direction === 'ribassista';
  const candleFill = isBull ? '#10B981' : isBear ? '#F43F5E' : '#A3B4CD';

  const applyPreset = (o: number, h: number, l: number, c: number) => {
    setOpenVal(o);
    setHighVal(h);
    setLowVal(l);
    setCloseVal(c);
  };

  // Order ladder SVG mapping (84..116)
  const mapOrderY = (lvl: number) => 210 - ((lvl - 84) / 32) * 176 - 16;

  // Timeframe sparkline SVG points
  const tfPointsStr = activeTimeframe.points
    .map((p, idx) => {
      const x =
        28 + (idx / Math.max(1, activeTimeframe.points.length - 1)) * 420;
      const y = 148 - (p / 100) * 116;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <section
      aria-label="Laboratori interattivi di trading"
      className="space-y-5"
    >
      {/* Clean Underline Lab Switcher */}
      <div className="flex flex-wrap items-center gap-1 border-b border-white/[0.08]">
        {[
          { id: 'grafico' as LabTab, label: 'Candela & Struttura', icon: CandlestickChart },
          { id: 'rischio' as LabTab, label: 'Rischio & Drawdown', icon: ShieldAlert },
          { id: 'ordini' as LabTab, label: 'Tipi di Ordine', icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeLab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveLab(tab.id)}
              className={`h-[44px] px-4 text-xs sm:text-[13px] font-medium inline-flex items-center gap-2 whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-[#59F6DB] text-[#59F6DB]'
                  : 'border-transparent text-[#A3B4CD] hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* LAB 1: Candlestick Anatomy + Timeframe Noise */}
      {activeLab === 'grafico' && (
        <div className="space-y-5">
          <div className="grid lg:grid-cols-12 gap-5">
            {/* Stage */}
            <div className="lg:col-span-7 desk-surface p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-white/[0.06]">
                <div>
                  <h3 className="text-base font-display font-semibold text-white">
                    {candle.patternName}
                  </h3>
                  <p className="text-xs text-[#A3B4CD] mt-0.5">
                    Direzione: <span className={isBull ? 'text-emerald-400' : isBear ? 'text-rose-400' : 'text-[#D4D7DE]'}>{candle.direction.toUpperCase()}</span>
                    {' · '}Corpo {candle.bodyPct}%
                    {' · '}Ombra sup. {candle.upperWickPct}%
                    {' · '}Ombra inf. {candle.lowerWickPct}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => applyPreset(35, 86, 24, 76)}
                  className="text-xs text-[#A3B4CD] hover:text-white inline-flex items-center gap-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="desk-sub p-4">
                <svg
                  viewBox="0 0 420 216"
                  className="w-full h-[220px]"
                  role="img"
                  aria-label={`Candela giapponese ${candle.patternName} con apertura ${candle.open}, massimo ${candle.high}, minimo ${candle.low}, chiusura ${candle.close}`}
                >
                  {/* Grid lines */}
                  {[20, 40, 60, 80].map((tick) => {
                    const y = mapCandleY(tick);
                    return (
                      <g key={tick}>
                        <line
                          x1="28"
                          y1={y}
                          x2="392"
                          y2={y}
                          stroke="rgba(255,255,255,0.06)"
                          strokeDasharray="3 4"
                        />
                        <text
                          x="20"
                          y={y + 3}
                          textAnchor="end"
                          fill="#636872"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  {/* High / Low Wick */}
                  <line
                    x1="205"
                    y1={mapCandleY(candle.high)}
                    x2="205"
                    y2={mapCandleY(candle.low)}
                    stroke={candleFill}
                    strokeWidth="3"
                  />

                  {/* Body */}
                  <rect
                    x="175"
                    y={bodyTop}
                    width="60"
                    height={bodyHeight}
                    rx="3"
                    fill={candleFill}
                    fillOpacity="0.9"
                  />

                  {/* OHLC Annotations */}
                  <line x1="205" y1={mapCandleY(candle.high)} x2="296" y2={mapCandleY(candle.high)} stroke="rgba(255,255,255,0.2)" strokeDasharray="2 3" />
                  <text x="302" y={mapCandleY(candle.high) + 3} fill="#F1F6FF" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    HIGH {candle.high.toFixed(0)}
                  </text>

                  <line x1="205" y1={mapCandleY(candle.low)} x2="296" y2={mapCandleY(candle.low)} stroke="rgba(255,255,255,0.2)" strokeDasharray="2 3" />
                  <text x="302" y={mapCandleY(candle.low) + 3} fill="#F1F6FF" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    LOW  {candle.low.toFixed(0)}
                  </text>

                  <line x1="112" y1={mapCandleY(candle.open)} x2="175" y2={mapCandleY(candle.open)} stroke="#59F6DB" strokeDasharray="2 3" />
                  <text x="106" y={mapCandleY(candle.open) + 3} textAnchor="end" fill="#59F6DB" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    OPEN {candle.open.toFixed(0)}
                  </text>

                  <line x1="112" y1={mapCandleY(candle.close)} x2="175" y2={mapCandleY(candle.close)} stroke={candleFill} strokeDasharray="2 3" />
                  <text x="106" y={mapCandleY(candle.close) + 12} textAnchor="end" fill={candleFill} fontSize="10" fontFamily="JetBrains Mono, monospace">
                    CLOSE {candle.close.toFixed(0)}
                  </text>
                </svg>
              </div>

              {/* Pressure bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#A3B4CD]">Chiusura rispetto al range totale (pressione compratori)</span>
                  <span className="font-mono tabular-nums text-white">{candle.buyerPressurePct}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full transition-all duration-200"
                    style={{
                      width: `${candle.buyerPressurePct}%`,
                      backgroundColor: candleFill,
                    }}
                  />
                </div>
                <p className="text-xs text-[#C5CBD6] leading-relaxed pt-1">
                  {candle.patternSummary}
                </p>
              </div>
            </div>

            {/* Controls */}
            <div className="lg:col-span-5 desk-surface p-5 space-y-5">
              <div>
                <h4 className="text-sm font-semibold text-white">
                  Modella la candela (OHLC)
                </h4>
                <p className="text-xs text-[#A3B4CD] mt-1">
                  Sposta gli slider o carica un pattern classico per capire subito chi ha controllato il prezzo.
                </p>
              </div>

              <div className="space-y-4">
                {[
                  { id: 'sl-open', label: 'Apertura (Open)', value: openVal, onChange: setOpenVal },
                  { id: 'sl-high', label: 'Massimo (High)', value: highVal, onChange: (v: number) => setHighVal(Math.max(v, openVal, closeVal)) },
                  { id: 'sl-low', label: 'Minimo (Low)', value: lowVal, onChange: (v: number) => setLowVal(Math.min(v, openVal, closeVal)) },
                  { id: 'sl-close', label: 'Chiusura (Close)', value: closeVal, onChange: setCloseVal },
                ].map((ctrl) => (
                  <div key={ctrl.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor={ctrl.id} className="text-[#C5CBD6]">
                        {ctrl.label}
                      </label>
                      <span className="font-mono tabular-nums text-[#59F6DB]">
                        {ctrl.value}
                      </span>
                    </div>
                    <input
                      id={ctrl.id}
                      type="range"
                      min={5}
                      max={95}
                      value={ctrl.value}
                      onChange={(e) => ctrl.onChange(Number(e.target.value))}
                      className="desk-slider w-full"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-white/[0.06] space-y-2">
                <p className="text-xs text-[#A3B4CD]">Pattern rapidi da osservare</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CANDLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.o, preset.h, preset.l, preset.c)}
                      className="px-2.5 py-2 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/50 text-xs text-[#D4D7DE] hover:text-white transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Timeframe & Structure Comparator */}
          <div className="desk-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                  <span>Stesso movimento su Timeframe diversi: rumore vs struttura</span>
                </h3>
                <p className="text-xs text-[#A3B4CD] mt-0.5">
                  Ruolo: {activeTimeframe.role} · Rumore: {activeTimeframe.noiseLevel}
                </p>
              </div>
              <div className="inline-flex rounded-lg bg-[#080E1B] p-0.5 border border-white/[0.08]">
                {TIMEFRAME_PRESETS.map((tf) => (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => setTfId(tf.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors ${
                      tfId === tf.id
                        ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                        : 'text-[#A3B4CD] hover:text-white'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-8 desk-sub p-3">
                <svg viewBox="0 0 476 164" className="w-full h-[156px]" role="img" aria-label={`Struttura di prezzo su timeframe ${activeTimeframe.label}`}>
                  {/* Support band */}
                  <rect x="24" y="106" width="430" height="14" fill="rgba(212,175,55,0.08)" />
                  <line x1="24" y1="113" x2="454" y2="113" stroke="rgba(212,175,55,0.35)" strokeDasharray="4 4" />
                  <text x="28" y="102" fill="#59F6DB" fontSize="9" fontFamily="JetBrains Mono, monospace">
                    ZONA DI SUPPORTO
                  </text>

                  {/* Trendline */}
                  <line x1="28" y1="120" x2="448" y2="48" stroke="rgba(16,185,129,0.28)" strokeWidth="1.5" strokeDasharray="5 5" />

                  <polyline
                    fill="none"
                    stroke="#F4F5F7"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={tfPointsStr}
                  />

                  {activeTimeframe.points.map((p, idx) => {
                    const x =
                      28 +
                      (idx / Math.max(1, activeTimeframe.points.length - 1)) * 420;
                    const y = 148 - (p / 100) * 116;
                    return (
                      <circle
                        key={`${activeTimeframe.id}-${idx}`}
                        cx={x}
                        cy={y}
                        r={tfId === '1m' ? 2 : 3}
                        fill="#59F6DB"
                      />
                    );
                  })}
                </svg>
              </div>
              <div className="md:col-span-4 space-y-2 text-xs text-[#C5CBD6] leading-relaxed">
                <p className="text-white font-medium">
                  Lettura su {activeTimeframe.label}
                </p>
                <p>{activeTimeframe.summary}</p>
                <p className="text-[#A3B4CD] pt-1 border-t border-white/[0.06]">
                  Regola d’oro: identifica la direzione sul timeframe superiore (4H / Daily) ed entra su quello inferiore (15m / 1H).
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LAB 2: Risk, Lots & Drawdown Asymmetry */}
      {activeLab === 'rischio' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 desk-surface p-5 space-y-5">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                Parametri di rischio simulati
              </h3>
              <p className="text-xs text-[#A3B4CD] mt-1">
                Vedi cosa succede davvero al conto dopo una serie negativa di 5 Stop Loss consecutivi (riferimento EUR/USD, 10$ per pip/lotto).
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="risk-cap" className="text-[#C5CBD6]">Capitale conto</label>
                  <span className="font-mono tabular-nums text-white">{capital.toLocaleString('it-IT')} €</span>
                </div>
                <input id="risk-cap" type="range" min={1000} max={100000} step={500} value={capital} onChange={(e) => setCapital(Number(e.target.value))} className="desk-slider w-full" />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="risk-pct" className="text-[#C5CBD6]">Rischio per trade (%)</label>
                  <span className={`font-mono tabular-nums ${riskPct <= 1.5 ? 'text-emerald-400' : riskPct <= 3 ? 'text-amber-300' : 'text-rose-400'}`}>
                    {riskPct.toFixed(1)}%
                  </span>
                </div>
                <input id="risk-pct" type="range" min={0.5} max={10} step={0.5} value={riskPct} onChange={(e) => setRiskPct(Number(e.target.value))} className="desk-slider w-full" />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="risk-sl" className="text-[#C5CBD6]">Distanza Stop Loss</label>
                  <span className="font-mono tabular-nums text-white">{stopLossPips} pips</span>
                </div>
                <input id="risk-sl" type="range" min={5} max={80} step={1} value={stopLossPips} onChange={(e) => setStopLossPips(Number(e.target.value))} className="desk-slider w-full" />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="risk-rr" className="text-[#C5CBD6]">Rapporto Rischio / Rendimento (1:R)</label>
                  <span className="font-mono tabular-nums text-[#59F6DB]">1 : {rewardRatio.toFixed(1)}</span>
                </div>
                <input id="risk-rr" type="range" min={0.5} max={5} step={0.5} value={rewardRatio} onChange={(e) => setRewardRatio(Number(e.target.value))} className="desk-slider w-full" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="desk-kpi-strip grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06]">
              <div className="p-4">
                <p className="text-[11px] text-[#A3B4CD]">Rischio in euro</p>
                <p className="text-lg font-mono font-semibold tabular-nums text-white mt-1">
                  {riskMetrics.riskAmount.toLocaleString('it-IT')} €
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] text-[#A3B4CD]">Size ideale</p>
                <p className="text-lg font-mono font-semibold tabular-nums text-[#59F6DB] mt-1">
                  {riskMetrics.recommendedLots.toFixed(2)} lotti
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] text-[#A3B4CD]">Profitto target</p>
                <p className="text-lg font-mono font-semibold tabular-nums text-emerald-400 mt-1">
                  +{riskMetrics.targetProfit.toLocaleString('it-IT')} €
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] text-[#A3B4CD]">Win-rate pareggio</p>
                <p className="text-lg font-mono font-semibold tabular-nums text-white mt-1">
                  {riskMetrics.breakEvenWinRatePct}%
                </p>
              </div>
            </div>

            <div className="desk-surface p-5 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">
                  Simulazione 5 Stop Loss consecutivi
                </h4>
                <span className="text-xs font-mono tabular-nums text-rose-400">
                  Drawdown: -{riskMetrics.drawdownFiveLossesPct}%
                </span>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#A3B4CD]">Con rischio prudente (1.0%)</span>
                    <span className="font-mono tabular-nums text-emerald-400">
                      {riskMetrics.afterFiveLossesSafe1Pct.toLocaleString('it-IT')} € residui
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-200"
                      style={{
                        width: `${Math.max(2, (riskMetrics.afterFiveLossesSafe1Pct / capital) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-white">Con il tuo rischio ({riskPct.toFixed(1)}%)</span>
                    <span className={`font-mono tabular-nums ${riskPct <= 2 ? 'text-[#59F6DB]' : 'text-rose-400'}`}>
                      {riskMetrics.afterFiveLosses.toLocaleString('it-IT')} € residui
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        riskPct <= 2 ? 'bg-[#59F6DB]' : 'bg-rose-500'
                      }`}
                      style={{
                        width: `${Math.max(2, (riskMetrics.afterFiveLosses / capital) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[#A3B4CD]">Profitto necessario per tornare a pari</span>
                  <p className="font-mono tabular-nums text-white mt-0.5 text-sm">
                    +{riskMetrics.drawdownRecoveryNeededPct}%
                  </p>
                </div>
                <div>
                  <span className="text-[#A3B4CD]">Aspettativa matematica (con 45% win-rate)</span>
                  <p className={`font-mono tabular-nums mt-0.5 text-sm ${riskMetrics.expectancyAt45Pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {riskMetrics.expectancyAt45Pct >= 0 ? '+' : ''}
                    {riskMetrics.expectancyAt45Pct}R per trade
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LAB 3: Order Types Visualizer */}
      {activeLab === 'ordini' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 desk-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
              <div>
                <h3 className="text-base font-display font-semibold text-white">
                  {activeOrder.label}
                </h3>
                <p className="text-xs text-[#A3B4CD] mt-0.5">
                  Direzione: <span className={activeOrder.direction === 'LONG' ? 'text-emerald-400' : 'text-rose-400'}>{activeOrder.direction}</span>
                  {' · '}Tipo: {activeOrder.category}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#59F6DB]">
                Prezzo live ref.: 100.00
              </span>
            </div>

            <div className="desk-sub p-4">
              <svg viewBox="0 0 460 220" className="w-full h-[220px]" role="img" aria-label={`Schema ordine ${activeOrder.label}`}>
                {/* Current price line */}
                <line x1="36" y1={mapOrderY(100)} x2="424" y2={mapOrderY(100)} stroke="#59F6DB" strokeWidth="1.5" strokeDasharray="5 4" />
                <text x="36" y={mapOrderY(100) - 6} fill="#59F6DB" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  PREZZO ATTUALE 100
                </text>

                {/* TP Zone */}
                <line x1="160" y1={mapOrderY(activeOrder.tpLevel)} x2="424" y2={mapOrderY(activeOrder.tpLevel)} stroke="#10B981" strokeWidth="2" />
                <text x="424" y={mapOrderY(activeOrder.tpLevel) - 5} textAnchor="end" fill="#10B981" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  TAKE PROFIT ({activeOrder.tpLevel})
                </text>

                {/* SL Zone */}
                <line x1="160" y1={mapOrderY(activeOrder.slLevel)} x2="424" y2={mapOrderY(activeOrder.slLevel)} stroke="#F43F5E" strokeWidth="2" />
                <text x="424" y={mapOrderY(activeOrder.slLevel) + 13} textAnchor="end" fill="#F43F5E" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  STOP LOSS ({activeOrder.slLevel})
                </text>

                {/* Entry line */}
                <line x1="160" y1={mapOrderY(activeOrder.entryLevel)} x2="424" y2={mapOrderY(activeOrder.entryLevel)} stroke="#FFFFFF" strokeWidth="2" />
                <circle cx="160" cy={mapOrderY(activeOrder.entryLevel)} r="5" fill="#FFFFFF" />
                <text x="150" y={mapOrderY(activeOrder.entryLevel) + 4} textAnchor="end" fill="#FFFFFF" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {activeOrder.label.toUpperCase()} ({activeOrder.entryLevel})
                </text>

                {/* Expected path */}
                <path
                  d={`M 48 ${mapOrderY(100)} L 160 ${mapOrderY(activeOrder.entryLevel)} L 340 ${mapOrderY(activeOrder.tpLevel)}`}
                  fill="none"
                  stroke={activeOrder.direction === 'LONG' ? '#10B981' : '#F43F5E'}
                  strokeWidth="2"
                  strokeOpacity="0.55"
                  strokeDasharray="3 3"
                />
              </svg>
            </div>
          </div>

          <div className="lg:col-span-5 desk-surface p-5 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
              {ORDER_TYPE_SCENARIOS.map((sc) => {
                const active = sc.id === orderType;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setOrderType(sc.id)}
                    className={`px-3 py-2.5 rounded-lg text-left text-xs border transition-colors ${
                      active
                        ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB]'
                        : 'bg-[#080E1B] border-white/[0.08] text-[#C5CBD6] hover:text-white'
                    }`}
                  >
                    <div className="font-semibold">{sc.label}</div>
                    <div className="text-[11px] text-[#A3B4CD] mt-0.5">
                      {sc.direction} · {sc.category}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 pt-3 border-t border-white/[0.06] text-xs leading-relaxed">
              <div>
                <p className="text-[#A3B4CD]">Come funziona</p>
                <p className="text-white mt-0.5">{activeOrder.summary}</p>
              </div>
              <div>
                <p className="text-[#A3B4CD]">Quando usarlo</p>
                <p className="text-[#C5CBD6] mt-0.5">{activeOrder.whenToUse}</p>
              </div>
              <div className="pt-2 border-t border-white/[0.06]">
                <p className="text-amber-300 font-medium">Attenzione</p>
                <p className="text-[#C5CBD6] mt-0.5">{activeOrder.riskNote}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
