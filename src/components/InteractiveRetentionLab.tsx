import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  RotateCcw,
  Sliders,
  Trophy,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type { AppLanguage, AppSection } from '../types/trading';
import {
  CHART_CHALLENGES,
  computeRiskSimulation,
  MARKET_QUIZ_QUESTIONS,
  pickLocalizedText,
  type TradeDecision,
} from '../utils/retentionChallenge';

interface InteractiveRetentionLabProps {
  lang: AppLanguage;
  isAuthenticated: boolean;
  onStartRegistration: (trigger: string) => void;
  onNavigateToSection: (section: AppSection) => void;
  onEngaged?: () => void;
  onMilestoneComplete?: (milestone: 'chart_setup_done' | 'market_quiz_done' | 'risk_simulator_done') => void;
}

type LabMode = 'chart' | 'simulator' | 'quiz';

const BEST_QUIZ_STORAGE_KEY = 'apm_best_market_iq_v1';

function readBestScore(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const val = Number(window.localStorage.getItem(BEST_QUIZ_STORAGE_KEY) || 0);
    return Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = readBestScore();
    if (score > prev) {
      window.localStorage.setItem(BEST_QUIZ_STORAGE_KEY, String(score));
    }
  } catch {
    // ignore storage errors
  }
}

export const InteractiveRetentionLab: React.FC<InteractiveRetentionLabProps> = ({
  lang,
  isAuthenticated,
  onStartRegistration,
  onNavigateToSection,
  onEngaged,
  onMilestoneComplete,
}) => {
  const [mode, setMode] = useState<LabMode>('chart');

  // Chart setup challenge state
  const [chartIdx, setChartIdx] = useState(0);
  const [chartAnswer, setChartAnswer] = useState<TradeDecision | null>(null);
  const [chartScore, setChartScore] = useState(0);
  const [chartDone, setChartDone] = useState(false);

  // Risk & expectancy simulator state
  const [balanceEur, setBalanceEur] = useState(1000);
  const [riskPct, setRiskPct] = useState(1);
  const [rewardRatio, setRewardRatio] = useState(2);
  const [winRatePct, setWinRatePct] = useState(45);

  // Quick Market IQ quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [bestScore, setBestScore] = useState<number>(() => readBestScore());

  const activeChart = CHART_CHALLENGES[chartIdx] ?? CHART_CHALLENGES[0];
  const activeQuiz = MARKET_QUIZ_QUESTIONS[quizIdx] ?? MARKET_QUIZ_QUESTIONS[0];

  const sim = useMemo(
    () =>
      computeRiskSimulation({
        balanceEur,
        riskPct,
        rewardRatio,
        winRatePct,
      }),
    [balanceEur, riskPct, rewardRatio, winRatePct]
  );

  const curveSvgPath = useMemo(() => {
    const pts = sim.curvePoints;
    const min = Math.min(...pts) * 0.96;
    const max = Math.max(...pts) * 1.04;
    const span = Math.max(10, max - min);
    return pts
      .map((v, i) => {
        const x = (i / (pts.length - 1)) * 280;
        const y = 74 - ((v - min) / span) * 62;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [sim.curvePoints]);

  const handleChartPick = (decision: TradeDecision) => {
    if (chartAnswer !== null) return;
    setChartAnswer(decision);
    onEngaged?.();
    if (decision === activeChart.correctDecision) {
      setChartScore((s) => s + 1);
    }
  };

  const handleNextChart = () => {
    if (chartIdx + 1 >= CHART_CHALLENGES.length) {
      setChartDone(true);
      onMilestoneComplete?.('chart_setup_done');
    } else {
      setChartIdx((i) => i + 1);
      setChartAnswer(null);
    }
  };

  const resetChart = () => {
    setChartIdx(0);
    setChartAnswer(null);
    setChartScore(0);
    setChartDone(false);
  };

  const handleQuizPick = (idx: number) => {
    if (quizChoice !== null) return;
    setQuizChoice(idx);
    onEngaged?.();
    if (idx === activeQuiz.correctIndex) {
      setQuizScore((s) => s + 1);
    }
  };

  const handleNextQuiz = () => {
    if (quizIdx + 1 >= MARKET_QUIZ_QUESTIONS.length) {
      const finalScore = quizScore;
      saveBestScore(finalScore);
      setBestScore((prev) => Math.max(prev, finalScore));
      setQuizDone(true);
      onMilestoneComplete?.('market_quiz_done');
    } else {
      setQuizIdx((i) => i + 1);
      setQuizChoice(null);
    }
  };

  const resetQuiz = () => {
    setQuizIdx(0);
    setQuizChoice(null);
    setQuizScore(0);
    setQuizDone(false);
  };

  return (
    <section
      aria-label={pickLocalizedText(
        lang,
        'Sfida Rapida e Simulatore Interattivo',
        'Quick Trading Challenge & Interactive Simulator',
        'Reto Rápido y Simulador Interactivo'
      )}
      className="rounded-2xl bg-[#080E1B] border border-[#59F6DB]/30 p-4 sm:p-6 space-y-5 min-w-0 max-w-full"
    >
      {/* Header + 3 Wrapping Mode Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
            {pickLocalizedText(
              lang,
              'PALESTRA INTERATTIVA · NESSUN LOGIN RICHIESTO',
              'INTERACTIVE LAB · NO LOGIN REQUIRED',
              'LABORATORIO INTERACTIVO · SIN REGISTRO'
            )}
          </p>
          <h2 className="text-lg sm:text-xl font-display font-bold text-[#F1F6FF] tracking-tight">
            {pickLocalizedText(
              lang,
              'Mettiti alla prova in 60 secondi prima di aprire un grafico',
              'Test your trading eye in 60 seconds',
              'Pon a prueba tu criterio en 60 segundos'
            )}
          </h2>
        </div>

        <div
          role="tablist"
          aria-label={pickLocalizedText(lang, 'Modalità palestra', 'Lab mode', 'Modo laboratorio')}
          className="flex flex-wrap items-center gap-1.5"
        >
          {[
            {
              id: 'chart' as LabMode,
              icon: Activity,
              label: pickLocalizedText(lang, 'Leggi il Grafico', 'Chart Setup', 'Leer Gráfico'),
            },
            {
              id: 'simulator' as LabMode,
              icon: Sliders,
              label: pickLocalizedText(lang, 'Simulatore Rischio', 'Risk Simulator', 'Simulador Riesgo'),
            },
            {
              id: 'quiz' as LabMode,
              icon: Brain,
              label: pickLocalizedText(lang, 'IQ Mercati', 'Market IQ', 'IQ Mercados'),
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMode(tab.id);
                  onEngaged?.();
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/65 text-[#59F6DB]'
                    : 'bg-[#060B15] border-white/[0.08] text-[#C8D6EA] hover:text-white hover:border-white/[0.22]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MODE 1: Interactive 3-Round Chart Setup Challenge */}
      {mode === 'chart' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {chartDone ? (
            <div className="lg:col-span-12 rounded-xl bg-[#0E1728] border border-[#59F6DB]/35 p-6 text-center space-y-4">
              <div className="h-12 w-12 rounded-full bg-[#59F6DB]/15 border border-[#59F6DB]/45 text-[#59F6DB] inline-flex items-center justify-center mx-auto">
                <Trophy className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-display font-bold text-[#F1F6FF]">
                  {pickLocalizedText(
                    lang,
                    `Risultato: ${chartScore}/${CHART_CHALLENGES.length}`,
                    `Score: ${chartScore}/${CHART_CHALLENGES.length}`,
                    `Puntuación: ${chartScore}/${CHART_CHALLENGES.length}`
                  )}
                </h3>
                <p className="text-xs sm:text-sm text-[#A3B4CD] max-w-lg mx-auto">
                  {chartScore === CHART_CHALLENGES.length
                    ? pickLocalizedText(
                        lang,
                        'Ottima lettura della price action! Ora prova il Simulatore Rischio oppure salva i tuoi progressi gratis.',
                        'Sharp price-action reading! Try the Risk Simulator next or save your progress free.',
                        '¡Gran lectura de la acción del precio! Prueba el Simulador de Riesgo o guarda tu progreso gratis.'
                      )
                    : pickLocalizedText(
                        lang,
                        'Buon riscaldamento! Ogni setup si impara con pratica: prova anche il Simulatore Rischio o esplora l’Academy.',
                        'Solid warm-up! Practice sharpens execution — try the Risk Simulator or explore the free Academy.',
                        '¡Buen calentamiento! Sigue practicando en el Simulador de Riesgo o en la Academia gratuita.'
                      )}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={resetChart}
                  className="min-h-[40px] px-4 rounded-xl bg-[#080E1B] border border-white/[0.14] hover:border-[#59F6DB]/50 text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{pickLocalizedText(lang, 'Rigioca', 'Play again', 'Repetir')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('simulator')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#080E1B] border border-[#59F6DB]/40 hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5"
                >
                  <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{pickLocalizedText(lang, 'Prova Simulatore Rischio', 'Open Risk Simulator', 'Simulador Riesgo')}</span>
                </button>
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => onStartRegistration('retention_chart_done')}
                    className="gold-metallic-btn min-h-[40px] px-5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pickLocalizedText(lang, 'Salva Punteggio Gratis', 'Save Score Free', 'Guardar Puntuación')}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* SVG Mini Candlestick Chart */}
              <div className="lg:col-span-6 rounded-xl bg-[#060A14] border border-white/[0.08] p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[#59F6DB] font-semibold">
                    {activeChart.symbol} · {activeChart.timeframe}
                  </span>
                  <span className="text-[#A3B4CD]">{activeChart.zoneLabel}</span>
                </div>

                <svg
                  viewBox="0 0 320 140"
                  role="img"
                  aria-label={`${activeChart.symbol} ${activeChart.zoneLabel}`}
                  className="w-full h-40 overflow-visible"
                >
                  {/* Subtle grid lines */}
                  {[30, 70, 110].map((y) => (
                    <line
                      key={y}
                      x1="8"
                      y1={y}
                      x2="312"
                      y2={y}
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="3 4"
                    />
                  ))}
                  {/* Key horizontal level line */}
                  <line
                    x1="8"
                    y1={activeChart.correctDecision === 'long' ? 92 : activeChart.correctDecision === 'short' ? 42 : 70}
                    x2="312"
                    y2={activeChart.correctDecision === 'long' ? 92 : activeChart.correctDecision === 'short' ? 42 : 70}
                    stroke="rgba(212,175,55,0.45)"
                    strokeWidth="1.2"
                    strokeDasharray="5 4"
                  />
                  {activeChart.candles.map((c, idx) => {
                    const x = 36 + idx * 48;
                    const yHigh = 132 - c.high * 1.18;
                    const yLow = 132 - c.low * 1.18;
                    const yOpen = 132 - c.open * 1.18;
                    const yClose = 132 - c.close * 1.18;
                    const bullish = c.close >= c.open;
                    const color = bullish ? '#57EDC4' : '#FF8AA3';
                    const top = Math.min(yOpen, yClose);
                    const height = Math.max(4, Math.abs(yClose - yOpen));
                    return (
                      <g key={idx}>
                        <line x1={x} y1={yHigh} x2={x} y2={yLow} stroke={color} strokeWidth="2" />
                        <rect
                          x={x - 10}
                          y={top}
                          width="20"
                          height={height}
                          rx="2"
                          fill={color}
                          fillOpacity="0.88"
                        />
                      </g>
                    );
                  })}
                </svg>

                <div className="flex items-center justify-between text-[11px] font-mono text-[#A3B4CD]">
                  <span>
                    {pickLocalizedText(lang, 'Setup', 'Setup', 'Setup')} {chartIdx + 1}/{CHART_CHALLENGES.length}
                  </span>
                  <span className="text-[#59F6DB]">
                    {pickLocalizedText(lang, 'Punteggio', 'Score', 'Puntos')}: {chartScore}
                  </span>
                </div>
              </div>

              {/* Decision Controls */}
              <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <h3 className="text-base font-display font-bold text-[#F1F6FF]">
                    {pickLocalizedText(lang, activeChart.titleIt, activeChart.titleEn, activeChart.titleEs)}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#A3B4CD] leading-relaxed">
                    {pickLocalizedText(lang, activeChart.promptIt, activeChart.promptEn, activeChart.promptEs)}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'long' as TradeDecision, label: 'LONG ↑', accent: 'hover:border-[#57EDC4]/60 text-[#57EDC4]' },
                      { id: 'short' as TradeDecision, label: 'SHORT ↓', accent: 'hover:border-[#FF8AA3]/60 text-[#FF8AA3]' },
                      {
                        id: 'wait' as TradeDecision,
                        label: pickLocalizedText(lang, 'ASPETTA', 'WAIT', 'ESPERAR'),
                        accent: 'hover:border-[#59F6DB]/60 text-[#59F6DB]',
                      },
                    ]
                  ).map((btn) => {
                    const isPicked = chartAnswer === btn.id;
                    const isCorrect = activeChart.correctDecision === btn.id;
                    const reveal = chartAnswer !== null;
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        disabled={reveal}
                        onClick={() => handleChartPick(btn.id)}
                        className={`min-h-[44px] px-2 rounded-xl border text-xs font-bold font-mono transition-all ${
                          reveal
                            ? isCorrect
                              ? 'bg-[#57EDC4]/15 border-[#57EDC4] text-[#57EDC4]'
                              : isPicked
                                ? 'bg-[#FF8AA3]/15 border-[#FF8AA3] text-[#FF8AA3]'
                                : 'bg-[#060B15] border-white/[0.06] text-[#6B7280]'
                            : `bg-[#0E1728] border-white/[0.12] ${btn.accent}`
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>

                {chartAnswer !== null && (
                  <div className="rounded-xl bg-[#0E1728] border border-white/[0.10] p-3.5 space-y-2.5">
                    <div className="flex items-start gap-2 text-xs">
                      {chartAnswer === activeChart.correctDecision ? (
                        <CheckCircle2 className="h-4 w-4 text-[#57EDC4] shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[#FF8AA3] shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <p className="text-[#C8D6EA] leading-relaxed">
                        {pickLocalizedText(lang, activeChart.explainIt, activeChart.explainEn, activeChart.explainEs)}
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextChart}
                        className="gold-metallic-btn min-h-[36px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <span>
                          {chartIdx + 1 >= CHART_CHALLENGES.length
                            ? pickLocalizedText(lang, 'Vedi Risultato', 'See Result', 'Ver Resultado')
                            : pickLocalizedText(lang, 'Prossimo Setup', 'Next Setup', 'Siguiente Setup')}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* MODE 2: Interactive Risk & 20-Trade Expectancy Simulator */}
      {mode === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-6 space-y-4">
            {[
              {
                label: pickLocalizedText(lang, 'Capitale Iniziale', 'Starting Balance', 'Capital Inicial'),
                value: `${balanceEur.toLocaleString('it-IT')} €`,
                min: 200,
                max: 10000,
                step: 100,
                current: balanceEur,
                onChange: setBalanceEur,
              },
              {
                label: pickLocalizedText(lang, 'Rischio per Trade', 'Risk per Trade', 'Riesgo por Operación'),
                value: `${riskPct.toFixed(1)}%`,
                min: 0.5,
                max: 5,
                step: 0.5,
                current: riskPct,
                onChange: setRiskPct,
              },
              {
                label: pickLocalizedText(lang, 'Rapporto Rischio / Rendimento', 'Risk / Reward Ratio', 'Ratio Riesgo / Beneficio'),
                value: `1:${rewardRatio.toFixed(1)}`,
                min: 1,
                max: 4,
                step: 0.5,
                current: rewardRatio,
                onChange: setRewardRatio,
              },
              {
                label: pickLocalizedText(lang, 'Win Rate Stimato', 'Estimated Win Rate', 'Win Rate Estimado'),
                value: `${winRatePct}%`,
                min: 30,
                max: 70,
                step: 5,
                current: winRatePct,
                onChange: setWinRatePct,
              },
            ].map((slider) => (
              <div key={slider.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#C8D6EA] font-medium">{slider.label}</span>
                  <span className="font-mono font-bold text-[#59F6DB] tabular-nums">
                    {slider.value}
                  </span>
                </div>
                <input
                  type="range"
                  min={slider.min}
                  max={slider.max}
                  step={slider.step}
                  value={slider.current}
                  onChange={(e) => {
                    slider.onChange(Number(e.target.value));
                    onEngaged?.();
                  }}
                  className="w-full accent-[#59F6DB] cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div className="lg:col-span-6 rounded-xl bg-[#060A14] border border-white/[0.08] p-4 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-[#0E1728] border border-white/[0.07] p-2.5">
                <div className="text-[11px] text-[#A3B4CD]">
                  {pickLocalizedText(lang, 'Rischio / Trade', 'Risk / Trade', 'Riesgo / Op.')}
                </div>
                <div className="mt-0.5 text-base font-mono font-bold text-[#F1F6FF] tabular-nums">
                  -{sim.riskPerTradeEur.toFixed(0)} €
                </div>
              </div>
              <div className="rounded-lg bg-[#0E1728] border border-white/[0.07] p-2.5">
                <div className="text-[11px] text-[#A3B4CD]">
                  {pickLocalizedText(lang, 'Target / Trade', 'Target / Trade', 'Objetivo / Op.')}
                </div>
                <div className="mt-0.5 text-base font-mono font-bold text-[#57EDC4] tabular-nums">
                  +{sim.targetPerTradeEur.toFixed(0)} €
                </div>
              </div>
              <div className="rounded-lg bg-[#0E1728] border border-white/[0.07] p-2.5">
                <div className="text-[11px] text-[#A3B4CD]">
                  {pickLocalizedText(lang, 'Stima 20 Trade', '20-Trade Expectancy', 'Estimación 20 Ops')}
                </div>
                <div
                  className={`mt-0.5 text-base font-mono font-bold tabular-nums ${
                    sim.projected20TradesEur >= 0 ? 'text-[#57EDC4]' : 'text-[#FF8AA3]'
                  }`}
                >
                  {sim.projected20TradesEur >= 0 ? '+' : ''}
                  {sim.projected20TradesEur.toFixed(0)} €
                </div>
              </div>
              <div className="rounded-lg bg-[#0E1728] border border-white/[0.07] p-2.5">
                <div className="text-[11px] text-[#A3B4CD]">
                  {pickLocalizedText(lang, '5 Stop di Fila', '5-Loss Streak', '5 Stops Seguidos')}
                </div>
                <div
                  className={`mt-0.5 text-base font-mono font-bold tabular-nums ${
                    sim.riskLevel === 'danger'
                      ? 'text-[#FF8AA3]'
                      : sim.riskLevel === 'moderate'
                        ? 'text-[#388AF8]'
                        : 'text-[#59F6DB]'
                  }`}
                >
                  -{sim.fiveLossDrawdownPct.toFixed(1)}%
                </div>
              </div>
            </div>

            <svg viewBox="0 0 280 82" className="w-full h-20 overflow-visible" aria-hidden="true">
              <path
                d={curveSvgPath}
                fill="none"
                stroke={sim.projected20TradesEur >= 0 ? '#59F6DB' : '#FF8AA3'}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#A3B4CD]">
                {pickLocalizedText(
                  lang,
                  `Pari minimo: ${sim.breakevenWinRatePct.toFixed(1)}% win rate`,
                  `Breakeven: ${sim.breakevenWinRatePct.toFixed(1)}% win rate`,
                  `Empate mínimo: ${sim.breakevenWinRatePct.toFixed(1)}% win rate`
                )}
              </span>
              <button
                type="button"
                onClick={() => onNavigateToSection('calcolatore')}
                className="text-[#59F6DB] hover:text-white font-semibold inline-flex items-center gap-1"
              >
                <span>{pickLocalizedText(lang, 'Calcolatore Lotti', 'Full Calculator', 'Calculadora')}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: Fast Market IQ Flash Quiz */}
      {mode === 'quiz' && (
        <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 sm:p-5 space-y-4">
          {quizDone ? (
            <div className="text-center space-y-3 py-3">
              <div className="h-12 w-12 rounded-full bg-[#59F6DB]/15 border border-[#59F6DB]/45 text-[#59F6DB] inline-flex items-center justify-center mx-auto">
                <Trophy className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-display font-bold text-[#F1F6FF]">
                {pickLocalizedText(
                  lang,
                  `IQ Mercati: ${quizScore}/${MARKET_QUIZ_QUESTIONS.length} · Record: ${bestScore}/${MARKET_QUIZ_QUESTIONS.length}`,
                  `Market IQ: ${quizScore}/${MARKET_QUIZ_QUESTIONS.length} · Best: ${bestScore}/${MARKET_QUIZ_QUESTIONS.length}`,
                  `IQ Mercados: ${quizScore}/${MARKET_QUIZ_QUESTIONS.length} · Récord: ${bestScore}/${MARKET_QUIZ_QUESTIONS.length}`
                )}
              </h3>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="min-h-[38px] px-4 rounded-xl bg-[#080E1B] border border-white/[0.14] text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{pickLocalizedText(lang, 'Riprova', 'Retry', 'Reintentar')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToSection('academy')}
                  className="gold-metallic-btn min-h-[38px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <span>{pickLocalizedText(lang, 'Apri Academy Gratis', 'Open Free Academy', 'Abrir Academia Gratis')}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A3B4CD]">
                <span>
                  {pickLocalizedText(lang, 'Domanda', 'Question', 'Pregunta')} {quizIdx + 1}/{MARKET_QUIZ_QUESTIONS.length}
                </span>
                <span className="text-[#59F6DB]">
                  {pickLocalizedText(lang, 'Record', 'Best', 'Récord')}: {bestScore}/{MARKET_QUIZ_QUESTIONS.length}
                </span>
              </div>

              <h3 className="text-sm sm:text-base font-display font-semibold text-[#F1F6FF] leading-snug">
                {pickLocalizedText(
                  lang,
                  activeQuiz.questionIt,
                  activeQuiz.questionEn,
                  activeQuiz.questionEs
                )}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(lang === 'en'
                  ? activeQuiz.optionsEn
                  : lang === 'es'
                    ? activeQuiz.optionsEs
                    : activeQuiz.optionsIt
                ).map((opt, idx) => {
                  const reveal = quizChoice !== null;
                  const isCorrect = idx === activeQuiz.correctIndex;
                  const isPicked = quizChoice === idx;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={reveal}
                      onClick={() => handleQuizPick(idx)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold text-left transition-all ${
                        reveal
                          ? isCorrect
                            ? 'bg-[#57EDC4]/15 border-[#57EDC4] text-[#57EDC4]'
                            : isPicked
                              ? 'bg-[#FF8AA3]/15 border-[#FF8AA3] text-[#FF8AA3]'
                              : 'bg-[#060B15] border-white/[0.06] text-[#6B7280]'
                          : 'bg-[#060B15] border-white/[0.12] text-[#F1F6FF] hover:border-[#59F6DB]/60'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {quizChoice !== null && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                  <p className="text-xs text-[#C8D6EA] leading-relaxed">
                    {pickLocalizedText(
                      lang,
                      activeQuiz.explainIt,
                      activeQuiz.explainEn,
                      activeQuiz.explainEs
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuiz}
                    className="gold-metallic-btn min-h-[36px] px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span>
                      {quizIdx + 1 >= MARKET_QUIZ_QUESTIONS.length
                        ? pickLocalizedText(lang, 'Vedi Punteggio', 'See Score', 'Ver Puntos')
                        : pickLocalizedText(lang, 'Avanti', 'Next', 'Siguiente')}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};
